import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { loginSchema } from '../src/validators/auth.validator';
import { createUserSchema } from '../src/validators/user.validator';

describe('Module A — Zod Validators (Unit)', () => {
  it('TC-UNIT-01: validates and normalizes login email', () => {
    const parsed = loginSchema.parse({
      body: { email: '  NALIN.REP@LANKATRADE.LK ', password: 'LankaTrade@2026' },
    });
    expect(parsed.body.email).toBe('nalin.rep@lankatrade.lk');
  });

  it('rejects weak password shorter than 8 chars on user creation', () => {
    const result = createUserSchema.safeParse({
      body: {
        name: 'Test User',
        email: 'test@lankatrade.lk',
        password: 'short',
        role: Role.SALES_REPRESENTATIVE,
      },
    });
    expect(result.success).toBe(false);
  });
});

describe('Module A — Auth, Inactive Blocking & RBAC Middleware (Integration)', () => {
  const passwordPlain = 'LankaTrade@2026';
  let adminToken = '';
  let managerToken = '';
  let repToken = '';
  let tempUserId = '';
  const tempEmail = `temp.rep.${Date.now()}@lankatrade.lk`;

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'kasun.admin@lankatrade.lk',
      password: passwordPlain,
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.data.token;

    const managerRes = await request(app).post('/api/auth/login').send({
      email: 'dilani.manager@lankatrade.lk',
      password: passwordPlain,
    });
    expect(managerRes.status).toBe(200);
    managerToken = managerRes.body.data.token;

    const repRes = await request(app).post('/api/auth/login').send({
      email: 'nalin.rep@lankatrade.lk',
      password: passwordPlain,
    });
    expect(repRes.status).toBe(200);
    repToken = repRes.body.data.token;
  });

  afterAll(async () => {
    if (tempUserId) {
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorId: tempUserId }, { entityId: tempUserId }] },
      });
      await prisma.user.deleteMany({ where: { id: tempUserId } });
    }
    await prisma.$disconnect();
  });

  it('TC-API-01: returns 401 on wrong password and never exposes passwordHash', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nalin.rep@lankatrade.lk',
      password: 'WrongPassword123',
    });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${repToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.passwordHash).toBeUndefined();
  });

  it('TC-API-02: blocks inactive user (isActive: false) from logging in and logs LOGIN_BLOCKED', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'ruwan.inactive@lankatrade.lk',
      password: passwordPlain,
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');

    const auditEntry = await prisma.auditLog.findFirst({
      where: { action: 'LOGIN_BLOCKED', entityType: 'USER' },
      orderBy: { createdAt: 'desc' },
    });
    expect(auditEntry).not.toBeNull();
  });

  it('TC-API-03: enforces RBAC (SALES_REPRESENTATIVE and SALES_MANAGER cannot create users)', async () => {
    const repCreate = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        name: 'Unauthorized Rep Create',
        email: 'unauth@lankatrade.lk',
        password: 'Password123!',
        role: Role.SALES_REPRESENTATIVE,
      });
    expect(repCreate.status).toBe(403);

    const mgrCreate = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Unauthorized Mgr Create',
        email: 'unauth2@lankatrade.lk',
        password: 'Password123!',
        role: Role.SALES_REPRESENTATIVE,
      });
    expect(mgrCreate.status).toBe(403);
  });

  it('TC-API-04: rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  it('TC-API-05: ADMIN provisions user with bcrypt hash, deactivates them, and blocks existing JWT immediately', async () => {
    const createRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Temp Sales Rep',
        email: tempEmail,
        password: 'TempPassword@123',
        role: Role.SALES_REPRESENTATIVE,
      });

    expect(createRes.status).toBe(201);
    tempUserId = createRes.body.data.id;
    expect(createRes.body.data.isActive).toBe(true);

    const dbUser = await prisma.user.findUnique({ where: { id: tempUserId } });
    expect(dbUser).not.toBeNull();
    expect(await bcrypt.compare('TempPassword@123', dbUser!.passwordHash)).toBe(true);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: tempEmail,
      password: 'TempPassword@123',
    });
    expect(loginRes.status).toBe(200);
    const tempJwt = loginRes.body.data.token;

    const deactivateRes = await request(app)
      .patch(`/api/users/${tempUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.isActive).toBe(false);

    // Existing JWT must immediately fail with 403 ACCOUNT_INACTIVE
    const staleMeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tempJwt}`);
    expect(staleMeRes.status).toBe(403);
    expect(staleMeRes.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});
