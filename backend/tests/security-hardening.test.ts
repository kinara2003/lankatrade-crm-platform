import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { errorHandler } from '../src/middleware/errorHandler';
import { createRateLimiter } from '../src/middleware/rateLimit.middleware';
import { sanitizeInputs, sanitizeString } from '../src/middleware/sanitize.middleware';
import { AppError } from '../src/utils/AppError';

describe('Phase 13 — Security, Validation & RBAC Hardening', () => {
  const passwordPlain = 'LankaTrade@2026';
  let adminToken = '';
  let managerToken = '';
  let nalinToken = '';
  let nalinId = '';
  let amayaId = '';
  let sampleLeadId = '';
  let sampleCompanyId = '';
  let sampleOppId = '';
  let sampleTaskId = '';
  let createdSanitizedCompanyId = '';

  beforeAll(async () => {
    const [adminRes, managerRes, repRes, amaya, lead, company, opp, task] =
      await Promise.all([
        request(app).post('/api/auth/login').send({
          email: 'kasun.admin@lankatrade.lk',
          password: passwordPlain,
        }),
        request(app).post('/api/auth/login').send({
          email: 'dilani.manager@lankatrade.lk',
          password: passwordPlain,
        }),
        request(app).post('/api/auth/login').send({
          email: 'nalin.rep@lankatrade.lk',
          password: passwordPlain,
        }),
        prisma.user.findUniqueOrThrow({ where: { email: 'amaya.rep@lankatrade.lk' } }),
        prisma.lead.findFirstOrThrow({ where: { isActive: true } }),
        prisma.company.findFirstOrThrow({ where: { isActive: true } }),
        prisma.opportunity.findFirstOrThrow({ where: { isActive: true } }),
        prisma.task.findFirstOrThrow({ where: { isActive: true } }),
      ]);

    expect(adminRes.status).toBe(200);
    expect(managerRes.status).toBe(200);
    expect(repRes.status).toBe(200);

    adminToken = adminRes.body.data.token;
    managerToken = managerRes.body.data.token;
    nalinToken = repRes.body.data.token;
    nalinId = repRes.body.data.user.id;
    amayaId = amaya.id;
    sampleLeadId = lead.id;
    sampleCompanyId = company.id;
    sampleOppId = opp.id;
    sampleTaskId = task.id;
  });

  afterAll(async () => {
    if (createdSanitizedCompanyId) {
      await prisma.auditLog.deleteMany({
        where: { entityId: createdSanitizedCompanyId },
      });
      await prisma.company.deleteMany({
        where: { id: createdSanitizedCompanyId },
      });
    }
  });

  describe('HTTP Headers, CORS & Error Handling', () => {
    it('sets Helmet security headers and strips x-powered-by', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBeDefined();
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('rejects disallowed CORS origins with HTTP 403 CORS_FORBIDDEN', async () => {
      const res = await request(app)
        .get('/api/health')
        .set('Origin', 'https://untrusted-origin.example');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CORS_FORBIDDEN');
    });

    it('returns HTTP 400 INVALID_JSON on malformed JSON without leaking stack traces', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": "nalin.rep@lankatrade.lk",');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_JSON');
      expect(JSON.stringify(res.body)).not.toContain('SyntaxError');
      expect(JSON.stringify(res.body)).not.toContain('at ');
    });

    it('returns structured 404 ROUTE_NOT_FOUND for unknown API paths', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    });

    it('never exposes stack traces or internal details when NODE_ENV=production', async () => {
      const miniApp = express();
      miniApp.get('/boom', () => {
        throw new Error('Sensitive DB password or internal stack info');
      });
      miniApp.get('/app-detail', () => {
        throw new AppError(400, 'BAD_INPUT', 'Validation issue', {
          internalField: 'secret',
        });
      });
      miniApp.use(errorHandler);

      const originalEnv = env.NODE_ENV;
      env.NODE_ENV = 'production';
      try {
        const boomRes = await request(miniApp).get('/boom');
        expect(boomRes.status).toBe(500);
        expect(boomRes.body.error.code).toBe('INTERNAL_SERVER_ERROR');
        expect(boomRes.body.error.stack).toBeUndefined();
        expect(JSON.stringify(boomRes.body)).not.toContain('Sensitive DB password');

        const appDetailRes = await request(miniApp).get('/app-detail');
        expect(appDetailRes.status).toBe(400);
        expect(appDetailRes.body.error.details).toBeUndefined();
      } finally {
        env.NODE_ENV = originalEnv;
      }
    });
  });

  describe('Rate Limiting & Input Sanitization', () => {
    it('emits rate-limit headers on POST /api/auth/login', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nalin.rep@lankatrade.lk',
        password: 'wrong-password-check',
      });

      expect(res.status).toBe(401);
      expect(res.headers['x-ratelimit-limit']).toBeDefined();
      expect(res.headers['x-ratelimit-remaining']).toBeDefined();
    });

    it('blocks brute-force bursts with HTTP 429 RATE_LIMITED and Retry-After', async () => {
      const miniApp = express();
      miniApp.use(
        '/limited',
        createRateLimiter({ windowMs: 60_000, max: 3, message: 'Slow down' }),
        (_req, res) => {
          res.status(200).json({ ok: true });
        }
      );
      miniApp.use(errorHandler);

      await request(miniApp).get('/limited').expect(200);
      await request(miniApp).get('/limited').expect(200);
      await request(miniApp).get('/limited').expect(200);

      const blocked = await request(miniApp).get('/limited');
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe('RATE_LIMITED');
      expect(blocked.headers['retry-after']).toBeDefined();
    });

    it('sanitizes HTML/script tags and null bytes while preserving passwords', () => {
      expect(sanitizeString('  <b>Ceylon</b><script>alert(1)</script> Trade\x00  ')).toBe(
        'Ceylon Trade'
      );
      expect(sanitizeString('Pass<Word>!#1\x00', 'password')).toBe('Pass<Word>!#1');

      const miniApp = express();
      miniApp.use(express.json());
      miniApp.use(sanitizeInputs);
      miniApp.post('/echo', (req, res) => {
        res.status(200).json({ body: req.body, query: req.query });
      });

      return request(miniApp)
        .post('/echo?q=%3Cscript%3Ebad()%3C/script%3Ehello')
        .send({
          name: '<img src=x onerror=alert(1)>Colombo Port',
          password: 'Keep<Exact>123!',
        })
        .expect(200)
        .then((res) => {
          expect(res.body.body.name).toBe('Colombo Port');
          expect(res.body.body.password).toBe('Keep<Exact>123!');
          expect(res.body.query.q).toBe('hello');
        });
    });

    it('persists sanitized company name through live POST /api/companies validation', async () => {
      const res = await request(app)
        .post('/api/companies')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: '<script>evil()</script>Serendib Maritime (Pvt) Ltd',
          industry: '<b>Logistics</b>',
          phone: '+94 11 234 5678',
          city: 'Colombo',
          ownerId: nalinId,
        });

      expect(res.status).toBe(201);
      createdSanitizedCompanyId = res.body.data.id;
      expect(res.body.data.name).toBe('Serendib Maritime (Pvt) Ltd');
      expect(res.body.data.industry).toBe('Logistics');
    });

    it('rejects unexpected body fields on POST /api/auth/logout and bad payloads on POST/PATCH routes', async () => {
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({ unexpectedField: 'tamper' });
      expect(logoutRes.status).toBe(400);
      expect(logoutRes.body.error.code).toBe('VALIDATION_ERROR');

      const badOppRes = await request(app)
        .post('/api/opportunities')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'X',
          companyId: 'not-a-uuid',
          dealValue: -500,
        });
      expect(badOppRes.status).toBe(400);
      expect(badOppRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('RBAC Enforcement Matrix (403 Forbidden)', () => {
    it('denies SALES_REPRESENTATIVE access to Admin user governance endpoints', async () => {
      const listRes = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(listRes.status).toBe(403);

      const createRes = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({
          name: 'Unauthorized User',
          email: 'unauth@lankatrade.lk',
          password: 'Password123',
          role: 'ADMIN',
        });
      expect(createRes.status).toBe(403);

      const statusRes = await request(app)
        .patch(`/api/users/${amayaId}/status`)
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({ isActive: false });
      expect(statusRes.status).toBe(403);
    });

    it('restricts GET /api/audit-logs strictly to ADMIN (403 for Manager & Rep)', async () => {
      const repRes = await request(app)
        .get('/api/audit-logs')
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(repRes.status).toBe(403);

      const managerRes = await request(app)
        .get('/api/audit-logs')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(managerRes.status).toBe(403);

      const adminRes = await request(app)
        .get('/api/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
    });

    it('forbids SALES_REPRESENTATIVE from reassigning owners or soft-deactivating records', async () => {
      const leadReassign = await request(app)
        .patch(`/api/leads/${sampleLeadId}`)
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({ ownerId: amayaId });
      expect(leadReassign.status).toBe(403);

      const leadCreateForOther = await request(app)
        .post('/api/leads')
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({
          companyName: 'Forbidden Reassign Co',
          contactName: 'Saman',
          phone: '+94 77 123 4567',
          source: 'WEBSITE',
          ownerId: amayaId,
        });
      expect(leadCreateForOther.status).toBe(403);

      const companyReassign = await request(app)
        .patch(`/api/companies/${sampleCompanyId}`)
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({ ownerId: amayaId });
      expect(companyReassign.status).toBe(403);

      const companyDeactivate = await request(app)
        .patch(`/api/companies/${sampleCompanyId}/deactivate`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(companyDeactivate.status).toBe(403);

      const oppReassign = await request(app)
        .patch(`/api/opportunities/${sampleOppId}`)
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({ ownerId: amayaId });
      expect(oppReassign.status).toBe(403);

      const oppDeactivate = await request(app)
        .patch(`/api/opportunities/${sampleOppId}/deactivate`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(oppDeactivate.status).toBe(403);

      const taskReassign = await request(app)
        .patch(`/api/tasks/${sampleTaskId}`)
        .set('Authorization', `Bearer ${nalinToken}`)
        .send({ assignedToId: amayaId });
      expect(taskReassign.status).toBe(403);

      const taskDeactivate = await request(app)
        .patch(`/api/tasks/${sampleTaskId}/deactivate`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(taskDeactivate.status).toBe(403);
    });

    it('forbids SALES_REPRESENTATIVE from querying another rep scope in dashboard or reports', async () => {
      const dashRes = await request(app)
        .get(`/api/dashboard/metrics?ownerId=${amayaId}`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(dashRes.status).toBe(403);

      const leadRptRes = await request(app)
        .get(`/api/reports/leads?ownerId=${amayaId}`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(leadRptRes.status).toBe(403);

      const oppRptRes = await request(app)
        .get(`/api/reports/opportunities?ownerId=${amayaId}`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(oppRptRes.status).toBe(403);

      const empRptRes = await request(app)
        .get(`/api/reports/employee-activity?ownerId=${amayaId}`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(empRptRes.status).toBe(403);

      const overdueRptRes = await request(app)
        .get(`/api/reports/overdue-tasks?assignedToId=${amayaId}`)
        .set('Authorization', `Bearer ${nalinToken}`);
      expect(overdueRptRes.status).toBe(403);
    });
  });
});
