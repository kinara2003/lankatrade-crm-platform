import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { buildCsv } from '../src/utils/csv';

describe('Modules F & H / Phase 11 — CSV Utility (Unit)', () => {
  it('generates RFC 4180 UTF-8 CSV and neutralizes formula prefixes', () => {
    const csv = buildCsv(
      [{ name: 'Ceylon, "Tech"', formula: '=SUM(A1:A2)', amount: -500 }],
      [
        { header: 'Name', accessor: (r) => r.name },
        { header: 'Formula', accessor: (r) => r.formula },
        { header: 'Amount', accessor: (r) => r.amount },
      ]
    );
    expect(csv).toContain('"Ceylon, ""Tech"""');
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain('-500');
  });
});

describe('Modules F & H / Phase 11 — Dashboard Metrics, Reports & Audit Logs (Integration)', () => {
  const passwordPlain = 'LankaTrade@2026';
  let adminToken = '';
  let managerToken = '';
  let repNalinToken = '';

  beforeAll(async () => {
    const [admRes, mgrRes, repRes] = await Promise.all([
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
    ]);

    adminToken = admRes.body.data.token;
    managerToken = mgrRes.body.data.token;
    repNalinToken = repRes.body.data.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('TC-API-27: returns all 9 KPIs and 5 charts scoped by role and date range', async () => {
    const [mgrRes, repRes] = await Promise.all([
      request(app)
        .get('/api/dashboard/metrics')
        .set('Authorization', `Bearer ${managerToken}`),
      request(app)
        .get('/api/dashboard/metrics')
        .set('Authorization', `Bearer ${repNalinToken}`),
    ]);

    expect(mgrRes.status).toBe(200);
    expect(mgrRes.body.data.scope).toBe('TEAM');
    expect(mgrRes.body.data.currency).toBe('LKR');

    const kpis = mgrRes.body.data.kpis;
    expect(kpis.totalActiveCompanies).toBeGreaterThanOrEqual(15);
    expect(kpis.totalActiveContacts).toBeGreaterThanOrEqual(25);
    expect(kpis.newLeads).toBeGreaterThan(0);
    expect(kpis.qualifiedLeads).toBeGreaterThan(0);
    expect(kpis.openOpportunities).toBeGreaterThan(0);
    expect(kpis.openPipelineValueLkr).toBeGreaterThan(0);
    expect(kpis.wonRevenueLkr).toBeGreaterThan(0);
    expect(kpis.leadConversionRate).toBeGreaterThan(0);
    expect(kpis.overdueTasks).toBeGreaterThan(0);

    const charts = mgrRes.body.data.charts;
    expect(charts.leadsBySource.length).toBeGreaterThan(0);
    expect(charts.opportunitiesByStage.length).toBe(6);
    expect(charts.monthlyWonRevenue.length).toBeGreaterThan(0);
    expect(charts.taskCompletionByEmployee.length).toBeGreaterThanOrEqual(2);
    expect(charts.weightedVsTotalPipeline.length).toBe(4);

    // Rep scope is personal (fewer companies than team-wide)
    expect(repRes.status).toBe(200);
    expect(repRes.body.data.scope).toBe('PERSONAL');
    expect(repRes.body.data.kpis.totalActiveCompanies).toBeLessThan(
      kpis.totalActiveCompanies
    );

    // Date filter for a future window yields 0 deals
    const futureRes = await request(app)
      .get('/api/dashboard/metrics?startDate=2030-01-01&endDate=2030-01-31')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(futureRes.status).toBe(200);
    expect(futureRes.body.data.kpis.wonRevenueLkr).toBe(0);
  });

  it('generates Lead, Opportunity, Employee Activity, and Overdue Task reports + CSV exports', async () => {
    const endpoints = [
      '/api/reports/leads',
      '/api/reports/opportunities',
      '/api/reports/employee-activity',
      '/api/reports/overdue-tasks',
    ];

    for (const ep of endpoints) {
      const jsonRes = await request(app)
        .get(ep)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(jsonRes.status).toBe(200);
      expect(Array.isArray(jsonRes.body.data)).toBe(true);
      expect(jsonRes.body.data.length).toBeGreaterThan(0);

      const csvRes = await request(app)
        .get(`${ep}?format=csv`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text.length).toBeGreaterThan(20);
    }
  });

  it('TC-API-25 & TC-API-26: enforces ADMIN-only access on /api/audit-logs and exports CSV', async () => {
    const repDeny = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(repDeny.status).toBe(403);

    const mgrDeny = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrDeny.status).toBe(403);

    const admJson = await request(app)
      .get('/api/audit-logs?limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(admJson.status).toBe(200);
    expect(admJson.body.data.items.length).toBeGreaterThan(0);

    const admCsv = await request(app)
      .get('/api/audit-logs?format=csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(admCsv.status).toBe(200);
    expect(admCsv.headers['content-type']).toContain('text/csv');
    expect(admCsv.text).toContain('Timestamp,Actor,Role,Action');
  });
});
