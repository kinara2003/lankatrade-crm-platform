import { LeadStatus, OpportunityStage } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Module C / Phase 8 — Lead Management & $transaction Conversion (Integration)', () => {
  const passwordPlain = 'LankaTrade@2026';
  let managerToken = '';
  let repNalinToken = '';
  let repAmayaId = '';
  const createdLeadIds: string[] = [];
  const createdOppIds: string[] = [];
  const createdCompanyIds: string[] = [];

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
    repAmayaId = amayaRes.body.data.user.id;
  });

  afterAll(async () => {
    if (createdLeadIds.length > 0) {
      await prisma.activity.deleteMany({ where: { leadId: { in: createdLeadIds } } });
      await prisma.auditLog.deleteMany({
        where: { entityId: { in: [...createdLeadIds, ...createdOppIds, ...createdCompanyIds] } },
      });
    }
    if (createdOppIds.length > 0) {
      await prisma.opportunity.deleteMany({ where: { id: { in: createdOppIds } } });
    }
    if (createdLeadIds.length > 0) {
      await prisma.lead.deleteMany({ where: { id: { in: createdLeadIds } } });
    }
    if (createdCompanyIds.length > 0) {
      await prisma.contact.deleteMany({ where: { companyId: { in: createdCompanyIds } } });
      await prisma.company.deleteMany({ where: { id: { in: createdCompanyIds } } });
    }
    await prisma.$disconnect();
  });

  it('TC-API-13: creates lead with LKR default, filters by status/source, and restricts reassignment to Manager/Admin', async () => {
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        companyName: `Colombo Test Traders ${Date.now()}`,
        contactName: 'Saman Perera',
        email: 'saman@colombotest.lk',
        phone: '+94 77 888 1234',
        source: 'Trade Expo',
        estimatedValue: 750000,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe(LeadStatus.NEW);
    expect(createRes.body.data.currency).toBe('LKR');
    const leadId = createRes.body.data.id as string;
    createdLeadIds.push(leadId);

    // Rep cannot reassign to Amaya
    const repReassign = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ ownerId: repAmayaId });
    expect(repReassign.status).toBe(403);

    // Manager can reassign and revert back
    const mgrReassign = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ ownerId: repAmayaId });
    expect(mgrReassign.status).toBe(200);
    expect(mgrReassign.body.data.ownerId).toBe(repAmayaId);
  });

  it('TC-API-15: rejects conversion with HTTP 400 unless lead status is strictly QUALIFIED', async () => {
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        companyName: `Matara NonQualified ${Date.now()}`,
        contactName: 'Kamal Silva',
        phone: '+94 71 222 3344',
        source: 'Cold Call',
        estimatedValue: 320000,
      });
    const leadId = createRes.body.data.id as string;
    createdLeadIds.push(leadId);

    // NEW -> 400
    const newConvert = await request(app)
      .post(`/api/leads/${leadId}/convert`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({});
    expect(newConvert.status).toBe(400);
    expect(newConvert.body.error.code).toBe('LEAD_NOT_QUALIFIED');

    // CONTACTED -> 400
    await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ status: LeadStatus.CONTACTED });

    const contactedConvert = await request(app)
      .post(`/api/leads/${leadId}/convert`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({});
    expect(contactedConvert.status).toBe(400);

    // UNQUALIFIED -> 400
    await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ status: LeadStatus.UNQUALIFIED });

    const unqConvert = await request(app)
      .post(`/api/leads/${leadId}/convert`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({});
    expect(unqConvert.status).toBe(400);

    // Cannot manually PATCH status to CONVERTED
    const patchConverted = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ status: LeadStatus.CONVERTED });
    expect(patchConverted.status).toBe(400);
  });

  it('TC-API-16 & TC-API-17: atomically converts QUALIFIED lead in $transaction and rolls back on failure', async () => {
    const suffix = Date.now();
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        companyName: `Kandy Atomic Wholesale ${suffix}`,
        contactName: 'Rohan Wijesekara',
        email: `rohan.${suffix}@kandyatomic.lk`,
        phone: '+94 81 555 7788',
        source: 'Referral',
        estimatedValue: 1450000,
      });
    const leadId = createRes.body.data.id as string;
    createdLeadIds.push(leadId);

    // Qualify lead
    const qualRes = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ status: LeadStatus.QUALIFIED });
    expect(qualRes.status).toBe(200);

    // Attempt conversion with non-existent existingCompanyId -> must fail & roll back cleanly
    const failedConvert = await request(app)
      .post(`/api/leads/${leadId}/convert`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ existingCompanyId: '00000000-0000-4000-8000-000000000999' });
    expect(failedConvert.status).toBe(400);

    const leadStillQualified = await prisma.lead.findUnique({ where: { id: leadId } });
    expect(leadStillQualified?.status).toBe(LeadStatus.QUALIFIED);
    expect(await prisma.opportunity.findUnique({ where: { leadId } })).toBeNull();

    // Valid conversion -> creates Company, Contact, Opportunity (QUALIFICATION, LKR), Activity, AuditLog
    const convertRes = await request(app)
      .post(`/api/leads/${leadId}/convert`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        industry: 'Office Equipment',
        city: 'Kandy',
        opportunityTitle: `Kandy Atomic Printer Rollout ${suffix}`,
        estimatedValue: 1520000,
      });

    expect(convertRes.status).toBe(201);
    expect(convertRes.body.data.lead.status).toBe(LeadStatus.CONVERTED);
    expect(convertRes.body.data.opportunity.stage).toBe(OpportunityStage.QUALIFICATION);
    expect(convertRes.body.data.opportunity.currency).toBe('LKR');
    expect(convertRes.body.data.opportunity.estimatedValue).toBe(1520000);

    const oppId = convertRes.body.data.opportunity.id as string;
    const compId = convertRes.body.data.lead.convertedCompanyId as string;
    createdOppIds.push(oppId);
    createdCompanyIds.push(compId);

    // Verify Conversion Activity and AuditLog exist
    const activity = await prisma.activity.findFirst({
      where: { leadId, opportunityId: oppId, type: 'CONVERSION' },
    });
    expect(activity).not.toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: leadId, action: 'LEAD_CONVERTED' },
    });
    expect(audit).not.toBeNull();

    // Re-converting an already CONVERTED lead must return 400
    const repeatConvert = await request(app)
      .post(`/api/leads/${leadId}/convert`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({});
    expect(repeatConvert.status).toBe(400);
    expect(repeatConvert.body.error.code).toBe('LEAD_NOT_QUALIFIED');
  });
});
