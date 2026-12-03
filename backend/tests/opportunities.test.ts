import { OpportunityStage } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { computeWeightedValue } from '../src/services/opportunity.service';
import { createOpportunitySchema } from '../src/validators/opportunity.validator';

describe('Module D / Phase 9 — Weighted Formula & Date Validation (Unit)', () => {
  it('TC-UNIT-03: computes weighted pipeline value as dealValue * (probability / 100)', () => {
    expect(computeWeightedValue(1500000, 40)).toBe(600000);
    expect(computeWeightedValue(875000, 60)).toBe(525000);
    expect(computeWeightedValue(1250000, 100)).toBe(1250000);
    expect(computeWeightedValue(500000, 0)).toBe(0);
  });

  it('rejects invalid calendar expectedCloseDate strings', () => {
    const res = createOpportunitySchema.safeParse({
      body: {
        title: 'Invalid Date Deal',
        companyId: '00000000-0000-4000-8000-000000000001',
        dealValue: 500000,
        expectedCloseDate: '2026-02-30',
      },
    });
    expect(res.success).toBe(false);
  });
});

describe('Module D / Phase 9 — Opportunities Pipeline & Closure Rules (Integration)', () => {
  const passwordPlain = 'LankaTrade@2026';
  let managerToken = '';
  let repNalinToken = '';
  let repAmayaToken = '';
  let nalinCompanyId = '';
  let amayaOppId = '';
  const createdOppIds: string[] = [];

  beforeAll(async () => {
    const [mgrRes, nalinRes, amayaRes] = await Promise.all([
      request(app).post('/api/auth/login').send({
        email: 'dilani.manager@lankatrade.lk',
        password: passwordPlain,
      }),
      request(app).post('/api/auth/login').send({
        email: 'nalin.rep@lankatrade.lk',
        password: passwordPlain,
      }),
      request(app).post('/api/auth/login').send({
        email: 'amaya.rep@lankatrade.lk',
        password: passwordPlain,
      }),
    ]);

    managerToken = mgrRes.body.data.token;
    repNalinToken = nalinRes.body.data.token;
    repAmayaToken = amayaRes.body.data.token;

    const compRes = await request(app)
      .get('/api/companies?limit=1')
      .set('Authorization', `Bearer ${repNalinToken}`);
    nalinCompanyId = compRes.body.data.items[0].id;

    const amayaOpps = await request(app)
      .get('/api/opportunities?limit=1')
      .set('Authorization', `Bearer ${repAmayaToken}`);
    amayaOppId = amayaOpps.body.data.items[0].id;
  });

  afterAll(async () => {
    if (createdOppIds.length > 0) {
      await prisma.activity.deleteMany({
        where: { opportunityId: { in: createdOppIds } },
      });
      await prisma.auditLog.deleteMany({
        where: { entityId: { in: createdOppIds } },
      });
      await prisma.opportunity.deleteMany({
        where: { id: { in: createdOppIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('TC-API-18: creates opportunity in LKR, returns Kanban stageSummaries, and enforces role scope', async () => {
    const createRes = await request(app)
      .post('/api/opportunities')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        title: `Colombo Bulk UPS Rollout ${Date.now()}`,
        companyId: nalinCompanyId,
        stage: OpportunityStage.PROPOSAL,
        dealValue: 1000000,
        probability: 60,
        expectedCloseDate: '2026-12-20',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.currency).toBe('LKR');
    expect(createRes.body.data.weightedValue).toBe(600000);
    createdOppIds.push(createRes.body.data.id);

    const listRes = await request(app)
      .get('/api/opportunities')
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.stageSummaries.length).toBe(6);

    // Rep cannot view another rep's opportunity
    const forbidden = await request(app)
      .get(`/api/opportunities/${amayaOppId}`)
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('TC-API-19: enforces dealValue > 0 and wonLostDate when moving to WON and logs audit_logs', async () => {
    const createRes = await request(app)
      .post('/api/opportunities')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        title: `Galle Copier Deal ${Date.now()}`,
        companyId: nalinCompanyId,
        stage: OpportunityStage.NEGOTIATION,
        dealValue: 850000,
      });
    const oppId = createRes.body.data.id as string;
    createdOppIds.push(oppId);

    // Missing wonLostDate -> 400
    const missingDate = await request(app)
      .patch(`/api/opportunities/${oppId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ stage: OpportunityStage.WON, dealValue: 850000 });
    expect(missingDate.status).toBe(400);

    // Missing dealValue -> 400
    const missingVal = await request(app)
      .patch(`/api/opportunities/${oppId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ stage: OpportunityStage.WON, wonLostDate: '2026-12-03' });
    expect(missingVal.status).toBe(400);

    // Valid WON transition -> 200, probability=100, weightedValue=dealValue, audit_logs written
    const wonRes = await request(app)
      .patch(`/api/opportunities/${oppId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        stage: OpportunityStage.WON,
        dealValue: 890000,
        wonLostDate: '2026-12-03',
      });
    expect(wonRes.status).toBe(200);
    expect(wonRes.body.data.stage).toBe(OpportunityStage.WON);
    expect(wonRes.body.data.probability).toBe(100);
    expect(wonRes.body.data.weightedValue).toBe(890000);

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: oppId, action: 'OPPORTUNITY_WON' },
    });
    expect(audit).not.toBeNull();
  });

  it('TC-API-20 & TC-API-21: enforces lostReason on LOST, logs audit_logs, and restricts deactivation', async () => {
    const createRes = await request(app)
      .post('/api/opportunities')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        title: `Kandy Tender Opportunity ${Date.now()}`,
        companyId: nalinCompanyId,
        stage: OpportunityStage.NEEDS_ANALYSIS,
        dealValue: 620000,
      });
    const oppId = createRes.body.data.id as string;
    createdOppIds.push(oppId);

    // Missing lostReason -> 400
    const missingReason = await request(app)
      .patch(`/api/opportunities/${oppId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ stage: OpportunityStage.LOST, lostReason: '' });
    expect(missingReason.status).toBe(400);

    // Valid LOST -> 200, probability=0, weightedValue=0
    const lostRes = await request(app)
      .patch(`/api/opportunities/${oppId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        stage: OpportunityStage.LOST,
        lostReason: 'Competitor offered 60-day credit terms',
      });
    expect(lostRes.status).toBe(200);
    expect(lostRes.body.data.probability).toBe(0);
    expect(lostRes.body.data.weightedValue).toBe(0);

    const auditLost = await prisma.auditLog.findFirst({
      where: { entityId: oppId, action: 'OPPORTUNITY_LOST' },
    });
    expect(auditLost).not.toBeNull();

    // Rep cannot soft-deactivate; Manager can
    const repDeact = await request(app)
      .patch(`/api/opportunities/${oppId}/deactivate`)
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(repDeact.status).toBe(403);

    const mgrDeact = await request(app)
      .patch(`/api/opportunities/${oppId}/deactivate`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrDeact.status).toBe(200);
    expect(mgrDeact.body.data.isActive).toBe(false);
  });
});
