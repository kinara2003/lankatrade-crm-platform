import { ActivityType, TaskPriority, TaskStatus } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { computeIsOverdue } from '../src/services/task.service';

describe('Module E / Phase 10 — Overdue Logic (Unit)', () => {
  it('TC-UNIT-05: dynamically detects overdue tasks only when open (TODO/IN_PROGRESS) and past dueDate', () => {
    const yesterday = new Date(Date.now() - 86_400_000);
    const tomorrow = new Date(Date.now() + 86_400_000);

    expect(computeIsOverdue({ status: TaskStatus.TODO, dueDate: yesterday })).toBe(true);
    expect(computeIsOverdue({ status: TaskStatus.IN_PROGRESS, dueDate: yesterday })).toBe(true);
    expect(computeIsOverdue({ status: TaskStatus.TODO, dueDate: tomorrow })).toBe(false);
    expect(computeIsOverdue({ status: TaskStatus.COMPLETED, dueDate: yesterday })).toBe(false);
    expect(computeIsOverdue({ status: TaskStatus.CANCELLED, dueDate: yesterday })).toBe(false);
  });
});

describe('Module E / Phase 10 — Tasks & Activities API (Integration)', () => {
  const passwordPlain = 'LankaTrade@2026';
  let managerToken = '';
  let repNalinToken = '';
  let repAmayaToken = '';
  let repAmayaId = '';
  let nalinCompanyId = '';
  let nalinOppId = '';
  let amayaCompanyId = '';
  const createdTaskIds: string[] = [];
  const createdActivityIds: string[] = [];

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
    repAmayaId = amayaRes.body.data.user.id;

    const [nalinComp, nalinOpp, amayaComp] = await Promise.all([
      request(app)
        .get('/api/companies?limit=1')
        .set('Authorization', `Bearer ${repNalinToken}`),
      request(app)
        .get('/api/opportunities?limit=1')
        .set('Authorization', `Bearer ${repNalinToken}`),
      request(app)
        .get('/api/companies?limit=1')
        .set('Authorization', `Bearer ${repAmayaToken}`),
    ]);

    nalinCompanyId = nalinComp.body.data.items[0].id;
    nalinOppId = nalinOpp.body.data.items[0].id;
    amayaCompanyId = amayaComp.body.data.items[0].id;
  });

  afterAll(async () => {
    const entityIds = [...createdTaskIds, ...createdActivityIds];
    if (entityIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { entityId: { in: entityIds } },
      });
    }
    if (createdActivityIds.length > 0) {
      await prisma.activity.deleteMany({ where: { id: { in: createdActivityIds } } });
    }
    if (createdTaskIds.length > 0) {
      await prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it('TC-API-22 & TC-API-23: creates polymorphic URGENT overdue task and auto-sets completedAt on COMPLETED', async () => {
    const yesterdayIso = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

    const createRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        title: `Urgent Follow-Up Quote ${Date.now()}`,
        priority: TaskPriority.URGENT,
        status: TaskStatus.TODO,
        dueDate: yesterdayIso,
        companyId: nalinCompanyId,
        opportunityId: nalinOppId,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isOverdue).toBe(true);
    expect(createRes.body.data.completedAt).toBeNull();
    const taskId = createRes.body.data.id as string;
    createdTaskIds.push(taskId);

    // Explicitly passing completedAt: null on COMPLETED must fail 400
    const invalidComplete = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ status: TaskStatus.COMPLETED, completedAt: null });
    expect(invalidComplete.status).toBe(400);

    // Completing without explicit completedAt auto-stamps completedAt and clears isOverdue
    const completeRes = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({ status: TaskStatus.COMPLETED });

    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe(TaskStatus.COMPLETED);
    expect(completeRes.body.data.completedAt).toBeTruthy();
    expect(completeRes.body.data.isOverdue).toBe(false);

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: taskId, action: 'TASK_COMPLETED' },
    });
    expect(audit).not.toBeNull();
  });

  it('TC-API-24: enforces manager monitoring filters and blocks rep team queries', async () => {
    const repTeam = await request(app)
      .get('/api/tasks?view=team')
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(repTeam.status).toBe(403);

    const mgrOverdue = await request(app)
      .get(`/api/tasks?view=team&overdue=true&assignedToId=${repAmayaId}`)
      .set('Authorization', `Bearer ${managerToken}`);

    expect(mgrOverdue.status).toBe(200);
    expect(mgrOverdue.body.data.items.length).toBeGreaterThan(0);
    for (const item of mgrOverdue.body.data.items) {
      expect(item.assignedToId).toBe(repAmayaId);
      expect(item.isOverdue).toBe(true);
    }
  });

  it('logs FOLLOW_UP and CALL activities tied to entities and enforces validation/RBAC', async () => {
    // Missing entity link -> 400
    const missingLink = await request(app)
      .post('/api/activities')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        type: ActivityType.FOLLOW_UP,
        subject: 'Orphaned activity test',
      });
    expect(missingLink.status).toBe(400);

    // Rep logging on another rep's company -> 403
    const crossRep = await request(app)
      .post('/api/activities')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        type: ActivityType.CALL,
        subject: 'Unauthorized company call',
        companyId: amayaCompanyId,
      });
    expect(crossRep.status).toBe(403);

    // Valid FOLLOW_UP activity
    const validRes = await request(app)
      .post('/api/activities')
      .set('Authorization', `Bearer ${repNalinToken}`)
      .send({
        type: ActivityType.FOLLOW_UP,
        subject: `Sent revised LKR quotation ${Date.now()}`,
        summary: 'Confirmed delivery SLA to Colombo 03.',
        companyId: nalinCompanyId,
        opportunityId: nalinOppId,
      });

    expect(validRes.status).toBe(201);
    expect(validRes.body.data.type).toBe(ActivityType.FOLLOW_UP);
    createdActivityIds.push(validRes.body.data.id);
  });
});
