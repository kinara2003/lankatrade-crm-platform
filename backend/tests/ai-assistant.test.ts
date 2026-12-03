import { AiDraftStatus, AiEngineSource } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import app from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { buildDeterministicAssist } from '../src/services/aiAssistant.service';

describe('Module G / Phase 12 — Deterministic Template Engine (Unit)', () => {
  it('TC-UNIT-07: generates discovery call suggestion for NEW lead with 0 activities using only verified facts', () => {
    const out = buildDeterministicAssist({
      targetType: 'LEAD',
      targetId: '00000000-0000-4000-8000-000000000001',
      companyName: 'Galle Hardware Hub',
      contactName: 'Ruwan Silva',
      contactTitle: null,
      productName: 'Commercial 2KVA Online UPS Backup Unit',
      productSku: 'LT-ELC-102',
      statusOrStage: 'NEW',
      amountLkr: 540000,
      ownerName: 'Nalin Fernando',
      recentActivities: [],
      overdueTasks: [],
      openTasksCount: 0,
      lostReason: null,
    });

    expect(out.engineSource).toBe(AiEngineSource.LOCAL_TEMPLATE);
    expect(out.interactionSummary[0]).toContain('No customer interactions logged yet');
    expect(out.suggestedNextActions[0]).toContain('introductory discovery call');
    expect(out.emailDraft.body).toContain('Ruwan Silva');
    expect(out.emailDraft.body).toContain('Galle Hardware Hub');
    expect(out.emailDraft.body).toContain('LKR 540,000.00');
  });
});

describe('Module G / Phase 12 — AI Follow-Up Assistant & Human Approval (Integration)', () => {
  const passwordPlain = 'LankaTrade@2026';
  let repNalinToken = '';
  let repAmayaToken = '';
  let nalinNewLeadId = '';
  let nalinOppId = '';
  let amayaLeadId = '';
  const createdDraftIds: string[] = [];
  const createdActivityIds: string[] = [];

  beforeAll(async () => {
    const [nalinRes, amayaRes] = await Promise.all([
      request(app).post('/api/auth/login').send({
        email: 'nalin.rep@lankatrade.lk',
        password: passwordPlain,
      }),
      request(app).post('/api/auth/login').send({
        email: 'amaya.rep@lankatrade.lk',
        password: passwordPlain,
      }),
    ]);

    repNalinToken = nalinRes.body.data.token;
    repAmayaToken = amayaRes.body.data.token;

    const [nalinLeads, nalinOpps, amayaLeads] = await Promise.all([
      request(app)
        .get('/api/leads?status=NEW&limit=1')
        .set('Authorization', `Bearer ${repNalinToken}`),
      request(app)
        .get('/api/opportunities?limit=1')
        .set('Authorization', `Bearer ${repNalinToken}`),
      request(app)
        .get('/api/leads?limit=1')
        .set('Authorization', `Bearer ${repAmayaToken}`),
    ]);

    nalinNewLeadId = nalinLeads.body.data.items[0].id;
    nalinOppId = nalinOpps.body.data.items[0].id;
    amayaLeadId = amayaLeads.body.data.items[0].id;
  });

  afterAll(async () => {
    const entityIds = [...createdDraftIds, ...createdActivityIds];
    if (entityIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { entityId: { in: entityIds } },
      });
    }
    if (createdActivityIds.length > 0) {
      await prisma.activity.deleteMany({ where: { id: { in: createdActivityIds } } });
    }
    if (createdDraftIds.length > 0) {
      await prisma.aiDraft.deleteMany({ where: { id: { in: createdDraftIds } } });
    }
    await prisma.$disconnect();
  });

  it('TC-API-28: generates offline LOCAL_TEMPLATE assist, enforces RBAC, and falls back gracefully on LLM error', async () => {
    // Rep cannot generate assist for another rep's lead
    const forbidden = await request(app)
      .post('/api/ai/generate-assist')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ targetType: 'LEAD', targetId: amayaLeadId });
    expect(forbidden.status).toBe(403);

    // Offline local template assist on Lead
    const leadAssist = await request(app)
      .post('/api/ai/generate-assist')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ targetType: 'LEAD', targetId: nalinNewLeadId, tone: 'PROFESSIONAL' });

    expect(leadAssist.status).toBe(201);
    expect(leadAssist.body.data.engineSource).toBe(AiEngineSource.LOCAL_TEMPLATE);
    expect(leadAssist.body.data.status).toBe(AiDraftStatus.PENDING_APPROVAL);
    expect(leadAssist.body.data.interactionSummary.length).toBeGreaterThan(0);
    expect(leadAssist.body.data.suggestedNextActions.length).toBeGreaterThan(0);
    createdDraftIds.push(leadAssist.body.data.draftId);

    // Simulate optional LLM failure -> must fall back seamlessly to LOCAL_TEMPLATE
    const prevKey = env.LLM_API_KEY;
    env.LLM_API_KEY = 'sk-simulated-invalid-key';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Simulated LLM outage'));

    try {
      const oppAssist = await request(app)
        .post('/api/ai/generate-assist')
        .set('Authorization', `Bearer ${repNalinToken}`)
        .send({ targetType: 'OPPORTUNITY', targetId: nalinOppId, tone: 'EXECUTIVE' });

      expect(oppAssist.status).toBe(201);
      expect(oppAssist.body.data.engineSource).toBe(AiEngineSource.LOCAL_TEMPLATE);
      expect(oppAssist.body.data.status).toBe(AiDraftStatus.PENDING_APPROVAL);
      createdDraftIds.push(oppAssist.body.data.draftId);
    } finally {
      fetchSpy.mockRestore();
      env.LLM_API_KEY = prevKey;
    }
  });

  it('TC-API-29: enforces human review before approving draft and logging FOLLOW_UP activity', async () => {
    const genRes = await request(app)
      .post('/api/ai/generate-assist')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ targetType: 'OPPORTUNITY', targetId: nalinOppId, tone: 'CONCISE' });

    const draftId = genRes.body.data.draftId as string;
    createdDraftIds.push(draftId);

    const editedSubject = `Approved Check-In: ${genRes.body.data.verifiedContext.companyName}`;
    const editedBody = `${genRes.body.data.emailDraft.body}\n\n(Reviewed and approved by Nalin)`;

    const approveRes = await request(app)
      .post(`/api/ai/drafts/${draftId}/approve-and-log`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ subject: editedSubject, body: editedBody });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.draft.status).toBe(AiDraftStatus.APPROVED);
    expect(approveRes.body.data.draft.approvedAt).toBeTruthy();
    expect(approveRes.body.data.activity.type).toBe('FOLLOW_UP');
    createdActivityIds.push(approveRes.body.data.activity.id);

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: draftId, action: 'AI_DRAFT_APPROVED' },
    });
    expect(audit).not.toBeNull();

    // Repeat approval must fail with 409
    const repeatApprove = await request(app)
      .post(`/api/ai/drafts/${draftId}/approve-and-log`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ subject: editedSubject, body: editedBody });
    expect(repeatApprove.status).toBe(409);
  });
});
