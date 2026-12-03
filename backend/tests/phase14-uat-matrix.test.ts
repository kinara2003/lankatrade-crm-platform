import { LeadStatus, OpportunityStage, TaskPriority, TaskStatus } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Phase 14 — UAT Test Matrix (All 18 Core Backend Scenarios)', () => {
  const passwordPlain = 'LankaTrade@2026';
  const suffix = Date.now();

  let adminToken = '';
  let managerToken = '';
  let repToken = '';
  let repId = '';
  let amayaId = '';

  let createdCompanyId = '';
  let createdContactId = '';
  let createdLeadId = '';
  let convertedCompanyId = '';
  let convertedOpportunityId = '';
  let secondaryOpportunityId = '';
  let overdueTaskId = '';
  let aiDraftId = '';
  let initialDashboardMetrics: {
    wonRevenueLkr: number;
    overdueTasks: number;
    openOpportunities: number;
  } | null = null;

  beforeAll(async () => {
    const [adminRes, managerRes, repRes, amaya] = await Promise.all([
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
    ]);

    expect(adminRes.status).toBe(200);
    expect(managerRes.status).toBe(200);
    expect(repRes.status).toBe(200);

    adminToken = adminRes.body.data.token;
    managerToken = managerRes.body.data.token;
    repToken = repRes.body.data.token;
    repId = repRes.body.data.user.id;
    amayaId = amaya.id;

    const baselineRes = await request(app)
      .get('/api/dashboard/metrics')
      .set('Authorization', `Bearer ${repToken}`);
    expect(baselineRes.status).toBe(200);
    initialDashboardMetrics = baselineRes.body.data.kpis;
  });

  afterAll(async () => {
    const entityIds = [
      createdCompanyId,
      createdContactId,
      createdLeadId,
      convertedCompanyId,
      convertedOpportunityId,
      secondaryOpportunityId,
      overdueTaskId,
    ].filter(Boolean);

    if (aiDraftId) {
      await prisma.aiDraft.deleteMany({ where: { id: aiDraftId } });
    }
    if (entityIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { entityId: { in: entityIds } },
      });
    }
    const activityOr = [
      ...(createdLeadId ? [{ leadId: createdLeadId }] : []),
      ...(convertedOpportunityId ? [{ opportunityId: convertedOpportunityId }] : []),
      ...(convertedCompanyId ? [{ companyId: convertedCompanyId }] : []),
    ];
    if (activityOr.length > 0) {
      await prisma.activity.deleteMany({
        where: { OR: activityOr },
      });
    }
    if (overdueTaskId) {
      await prisma.task.deleteMany({ where: { id: overdueTaskId } });
    }
    if (convertedOpportunityId || secondaryOpportunityId) {
      await prisma.opportunity.deleteMany({
        where: {
          id: {
            in: [convertedOpportunityId, secondaryOpportunityId].filter(Boolean),
          },
        },
      });
    }
    if (createdLeadId) {
      await prisma.lead.deleteMany({ where: { id: createdLeadId } });
    }
    const companyIdsToClean = [createdCompanyId, convertedCompanyId].filter(Boolean);
    if (companyIdsToClean.length > 0) {
      await prisma.contact.deleteMany({
        where: {
          OR: [
            ...(createdContactId ? [{ id: createdContactId }] : []),
            { companyId: { in: companyIdsToClean } },
          ],
        },
      });
      await prisma.company.deleteMany({
        where: { id: { in: companyIdsToClean } },
      });
    }
  });

  it('Scenario 01: Auth valid login returns JWT and sanitized user without passwordHash', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nalin.rep@lankatrade.lk',
      password: passwordPlain,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTypeOf('string');
    expect(res.body.data.user.email).toBe('nalin.rep@lankatrade.lk');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('Scenario 02: Auth invalid password returns HTTP 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nalin.rep@lankatrade.lk',
      password: 'WrongPassword!99',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('Scenario 03: Inactive user (isActive: false) is blocked from login', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'ruwan.inactive@lankatrade.lk',
      password: passwordPlain,
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('Scenario 04: RBAC enforces 403 Forbidden for SALES_REPRESENTATIVE on admin & cross-rep controls', async () => {
    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${repToken}`);
    expect(usersRes.status).toBe(403);

    const auditRes = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${repToken}`);
    expect(auditRes.status).toBe(403);
  });

  it('Scenario 05: Company creation & case-insensitive duplicate prevention', async () => {
    const companyName = `Kandy Wholesale Matrix ${suffix}`;
    const createRes = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        name: companyName,
        industry: 'Wholesale & Distribution',
        registrationNo: `PV-UAT-${suffix}`,
        phone: '+94 81 222 3344',
        city: 'Kandy',
      });

    expect(createRes.status).toBe(201);
    createdCompanyId = createRes.body.data.id;

    const dupRes = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        name: companyName.toLowerCase(),
        industry: 'Wholesale & Distribution',
        phone: '+94 81 222 3344',
      });

    expect(dupRes.status).toBe(409);
  });

  it('Scenario 06: Contact creation linked to company', async () => {
    const res = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        companyId: createdCompanyId,
        fullName: 'Chaminda Bandara',
        jobTitle: 'Head of Procurement',
        email: `chaminda.${suffix}@kandywholesale.lk`,
        phone: '+94 77 310 4455',
        isPrimary: true,
      });

    expect(res.status).toBe(201);
    createdContactId = res.body.data.id;
    expect(res.body.data.companyId).toBe(createdCompanyId);
  });

  it('Scenario 07: Lead creation in LKR and status progression (NEW -> CONTACTED -> QUALIFIED)', async () => {
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        companyName: `Matara Electronics Hub ${suffix}`,
        contactName: 'Thilina Jayasinghe',
        email: `thilina.${suffix}@matarahub.lk`,
        phone: '+94 41 224 5566',
        source: 'Inbound Web',
        estimatedValue: 650000,
      });

    expect(createRes.status).toBe(201);
    createdLeadId = createRes.body.data.id;
    expect(createRes.body.data.currency).toBe('LKR');
    expect(createRes.body.data.status).toBe(LeadStatus.NEW);

    const contactedRes = await request(app)
      .patch(`/api/leads/${createdLeadId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({ status: LeadStatus.CONTACTED });
    expect(contactedRes.status).toBe(200);
    expect(contactedRes.body.data.status).toBe(LeadStatus.CONTACTED);
  });

  it('Scenario 08: Lead conversion rejected with HTTP 400 when status is not QUALIFIED', async () => {
    const res = await request(app)
      .post(`/api/leads/${createdLeadId}/convert`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        industry: 'Electronics',
        city: 'Matara',
        estimatedValue: 650000,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('LEAD_NOT_QUALIFIED');
  });

  it('Scenario 09: QUALIFIED lead converts atomically via Prisma $transaction into Opportunity', async () => {
    const qualifyRes = await request(app)
      .patch(`/api/leads/${createdLeadId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({ status: LeadStatus.QUALIFIED });
    expect(qualifyRes.status).toBe(200);

    const convertRes = await request(app)
      .post(`/api/leads/${createdLeadId}/convert`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        industry: 'Electronics',
        city: 'Matara',
        opportunityTitle: `Matara POS Rollout ${suffix}`,
        estimatedValue: 800000,
      });

    expect(convertRes.status).toBe(201);
    expect(convertRes.body.data.lead.status).toBe(LeadStatus.CONVERTED);
    expect(convertRes.body.data.opportunity.stage).toBe(OpportunityStage.QUALIFICATION);
    expect(convertRes.body.data.opportunity.currency).toBe('LKR');

    convertedOpportunityId = convertRes.body.data.opportunity.id;
    convertedCompanyId = convertRes.body.data.lead.convertedCompanyId;
  });

  it('Scenario 10: Opportunity stage updates & weighted pipeline calculation', async () => {
    const res = await request(app)
      .patch(`/api/opportunities/${convertedOpportunityId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        stage: OpportunityStage.PROPOSAL,
        dealValue: 900000,
        probability: 60,
        expectedCloseDate: '2026-12-30',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.stage).toBe(OpportunityStage.PROPOSAL);
    expect(Number(res.body.data.weightedValue)).toBe(540000);
  });

  it('Scenario 11: Opportunity WON closure validation requires dealValue > 0 and wonLostDate', async () => {
    const invalidWon = await request(app)
      .patch(`/api/opportunities/${convertedOpportunityId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        stage: OpportunityStage.WON,
        dealValue: 0,
      });
    expect(invalidWon.status).toBe(400);

    const validWon = await request(app)
      .patch(`/api/opportunities/${convertedOpportunityId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        stage: OpportunityStage.WON,
        dealValue: 900000,
        wonLostDate: '2026-12-03',
      });
    expect(validWon.status).toBe(200);
    expect(validWon.body.data.stage).toBe(OpportunityStage.WON);
    expect(Number(validWon.body.data.probability)).toBe(100);
  });

  it('Scenario 12: Opportunity LOST closure validation requires non-empty lostReason', async () => {
    const secondaryCreate = await request(app)
      .post('/api/opportunities')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        title: `Secondary Printer Bid ${suffix}`,
        companyId: createdCompanyId,
        estimatedValue: 350000,
        dealValue: 350000,
        probability: 40,
      });
    expect(secondaryCreate.status).toBe(201);
    secondaryOpportunityId = secondaryCreate.body.data.id;

    const invalidLost = await request(app)
      .patch(`/api/opportunities/${secondaryOpportunityId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        stage: OpportunityStage.LOST,
        lostReason: '   ',
      });
    expect(invalidLost.status).toBe(400);

    const validLost = await request(app)
      .patch(`/api/opportunities/${secondaryOpportunityId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        stage: OpportunityStage.LOST,
        lostReason: 'Budget frozen until Q1 2027',
        wonLostDate: '2026-12-03',
      });
    expect(validLost.status).toBe(200);
    expect(validLost.body.data.lostReason).toBe('Budget frozen until Q1 2027');
  });

  it('Scenario 13: Task assignment by Manager & automatic completedAt on COMPLETED', async () => {
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const createRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        title: `UAT Overdue Follow-up ${suffix}`,
        priority: TaskPriority.URGENT,
        status: TaskStatus.TODO,
        dueDate: yesterday,
        assignedToId: repId,
        opportunityId: convertedOpportunityId,
      });

    expect(createRes.status).toBe(201);
    overdueTaskId = createRes.body.data.id;
    expect(createRes.body.data.assignedToId).toBe(repId);
    expect(createRes.body.data.isOverdue).toBe(true);
  });

  it('Scenario 14: Overdue detection clears once task is marked COMPLETED with completedAt', async () => {
    const overdueRes = await request(app)
      .get('/api/tasks?view=overdue')
      .set('Authorization', `Bearer ${repToken}`);
    expect(overdueRes.status).toBe(200);
    expect(
      overdueRes.body.data.items.some((t: { id: string }) => t.id === overdueTaskId)
    ).toBe(true);

    const completeRes = await request(app)
      .patch(`/api/tasks/${overdueTaskId}`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({ status: TaskStatus.COMPLETED });

    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe(TaskStatus.COMPLETED);
    expect(completeRes.body.data.completedAt).toBeTruthy();
    expect(completeRes.body.data.isOverdue).toBe(false);
  });

  it('Scenario 15: Dashboard KPI calculations reflect newly won LKR revenue', async () => {
    const res = await request(app)
      .get('/api/dashboard/metrics')
      .set('Authorization', `Bearer ${repToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.kpis.wonRevenueLkr).toBeGreaterThanOrEqual(
      (initialDashboardMetrics?.wonRevenueLkr ?? 0) + 900000
    );
    expect(res.body.data.charts.opportunitiesByStage).toBeInstanceOf(Array);
  });

  it('Scenario 16: AI draft generation returns grounded offline template with pending approval', async () => {
    const res = await request(app)
      .post('/api/ai/generate-assist')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        targetType: 'OPPORTUNITY',
        targetId: convertedOpportunityId,
        tone: 'PROFESSIONAL',
      });

    expect(res.status).toBe(201);
    aiDraftId = res.body.data.draftId;
    expect(res.body.data.engineSource).toBe('LOCAL_TEMPLATE');
    expect(res.body.data.status).toBe('PENDING_APPROVAL');
    expect(res.body.data.suggestedNextActions.length).toBeGreaterThan(0);
    expect(res.body.data.emailDraft.body).toContain('LKR');
  });

  it('Scenario 17: Invalid Zod inputs across endpoints fail with HTTP 400 VALIDATION_ERROR', async () => {
    const badLead = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        companyName: 'A',
        contactName: '',
        phone: '12',
        estimatedValue: -100,
      });
    expect(badLead.status).toBe(400);
    expect(badLead.body.error.code).toBe('VALIDATION_ERROR');
    expect(badLead.body.error.details.fieldErrors).toBeDefined();

    const badRepOverride = await request(app)
      .get(`/api/dashboard/metrics?ownerId=${amayaId}`)
      .set('Authorization', `Bearer ${repToken}`);
    expect(badRepOverride.status).toBe(403);
  });

  it('Scenario 18: Audit logs capture lead conversion & opportunity closure and are visible to ADMIN', async () => {
    const res = await request(app)
      .get('/api/audit-logs?entityType=OPPORTUNITY&limit=50')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    expect(
      res.body.data.items.some(
        (log: { entityId: string }) => log.entityId === convertedOpportunityId
      )
    ).toBe(true);
  });
});
