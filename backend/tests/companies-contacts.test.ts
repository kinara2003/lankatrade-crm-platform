import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Module B — Companies & Contacts API (Integration)', () => {
  const passwordPlain = 'LankaTrade@2026';
  let managerToken = '';
  let repNalinToken = '';
  let repAmayaToken = '';
  let repNalinId = '';
  let amayaCompanyId = '';
  let nalinCompanyId = '';
  let createdCompanyId = '';
  let secondCompanyId = '';
  const createdContactIds: string[] = [];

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
    repNalinId = nalinRes.body.data.user.id;
    repAmayaToken = amayaRes.body.data.token;

    const amayaList = await request(app)
      .get('/api/companies?limit=1')
      .set('Authorization', `Bearer ${repAmayaToken}`);
    amayaCompanyId = amayaList.body.data.items[0].id;

    const nalinList = await request(app)
      .get('/api/companies?limit=1')
      .set('Authorization', `Bearer ${repNalinToken}`);
    nalinCompanyId = nalinList.body.data.items[0].id;
  });

  afterAll(async () => {
    const entityIds = [createdCompanyId, secondCompanyId, ...createdContactIds].filter(Boolean);
    if (entityIds.length > 0) {
      await prisma.auditLog.deleteMany({
        where: { entityId: { in: entityIds } },
      });
    }
    if (createdContactIds.length > 0) {
      await prisma.contact.deleteMany({ where: { id: { in: createdContactIds } } });
    }
    const compIds = [createdCompanyId, secondCompanyId].filter(Boolean);
    if (compIds.length > 0) {
      await prisma.contact.deleteMany({ where: { companyId: { in: compIds } } });
      await prisma.company.deleteMany({ where: { id: { in: compIds } } });
    }
    await prisma.$disconnect();
  });

  it('TC-API-06: paginates companies and respects role scope + status filter', async () => {
    const mgrPage1 = await request(app)
      .get('/api/companies?page=1&limit=5&isActive=all')
      .set('Authorization', `Bearer ${managerToken}`);

    expect(mgrPage1.status).toBe(200);
    expect(mgrPage1.body.data.items.length).toBe(5);
    expect(mgrPage1.body.meta.page).toBe(1);
    expect(mgrPage1.body.meta.limit).toBe(5);
    expect(mgrPage1.body.meta.total).toBeGreaterThanOrEqual(16);
    expect(mgrPage1.body.meta.totalPages).toBeGreaterThanOrEqual(4);

    // Rep only sees own active companies even if requesting isActive=all
    const repRes = await request(app)
      .get('/api/companies?isActive=all&limit=50')
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(repRes.status).toBe(200);
    for (const item of repRes.body.data.items) {
      expect(item.ownerId).toBe(repNalinId);
      expect(item.isActive).toBe(true);
    }
  });

  it('TC-API-09: blocks SALES_REPRESENTATIVE from accessing or editing another rep company', async () => {
    const detailRes = await request(app)
      .get(`/api/companies/${amayaCompanyId}`)
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(detailRes.status).toBe(403);

    const deactivateRes = await request(app)
      .patch(`/api/companies/${nalinCompanyId}/deactivate`)
      .set('Authorization', `Bearer ${repNalinToken}`);
    expect(deactivateRes.status).toBe(403);
  });

  it('enforces case-insensitive duplicate prevention on company name and registrationNo', async () => {
    const uniqueSuffix = Date.now();
    const createRes = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: `Test Wholesale Lanka ${uniqueSuffix}`,
        industry: 'Electronics Wholesale',
        registrationNo: `PV-TEST-${uniqueSuffix}`,
        phone: '+94 11 555 0101',
        city: 'Colombo',
      });

    expect(createRes.status).toBe(201);
    createdCompanyId = createRes.body.data.id;

    // Case-insensitive name collision
    const dupName = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: `test wholesale lanka ${uniqueSuffix}`,
        industry: 'Electronics Wholesale',
        phone: '+94 11 555 0102',
      });
    expect(dupName.status).toBe(409);
    expect(dupName.body.error.code).toBe('COMPANY_DUPLICATE');

    // Case-insensitive registrationNo collision
    const dupReg = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: `Different Name ${uniqueSuffix}`,
        industry: 'Electronics Wholesale',
        registrationNo: `pv-test-${uniqueSuffix}`,
        phone: '+94 11 555 0103',
      });
    expect(dupReg.status).toBe(409);
    expect(dupReg.body.error.code).toBe('COMPANY_DUPLICATE');
  });

  it('TC-API-07: prevents duplicate contact email within same company, allows across different companies', async () => {
    const email = `buyer.${Date.now()}@testlanka.lk`;

    const c1 = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        companyId: createdCompanyId,
        fullName: 'Kasuni Perera',
        jobTitle: 'Buyer',
        email,
        phone: '+94 77 111 2233',
        isPrimary: true,
      });
    expect(c1.status).toBe(201);
    createdContactIds.push(c1.body.data.id);

    // Same email (different case) inside SAME company must return 409
    const dupContact = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        companyId: createdCompanyId,
        fullName: 'Duplicate Buyer',
        email: email.toUpperCase(),
        phone: '+94 77 111 2244',
      });
    expect(dupContact.status).toBe(409);
    expect(dupContact.body.error.code).toBe('CONTACT_DUPLICATE');

    // Same email inside a DIFFERENT company succeeds
    const comp2 = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: `Second Test Co ${Date.now()}`,
        industry: 'Corporate',
        phone: '+94 11 555 0909',
      });
    expect(comp2.status).toBe(201);
    secondCompanyId = comp2.body.data.id;

    const c2 = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        companyId: secondCompanyId,
        fullName: 'Shared Group Buyer',
        email,
        phone: '+94 77 111 2255',
      });
    expect(c2.status).toBe(201);
    createdContactIds.push(c2.body.data.id);
  });

  it('TC-API-08: soft-deactivates company and contact with audit_logs entries', async () => {
    const deactContact = await request(app)
      .patch(`/api/contacts/${createdContactIds[0]}/deactivate`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(deactContact.status).toBe(200);
    expect(deactContact.body.data.isActive).toBe(false);

    const deactComp = await request(app)
      .patch(`/api/companies/${createdCompanyId}/deactivate`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(deactComp.status).toBe(200);
    expect(deactComp.body.data.isActive).toBe(false);

    const logs = await prisma.auditLog.findMany({
      where: {
        entityId: { in: [createdCompanyId, createdContactIds[0]] },
        action: { in: ['COMPANY_DEACTIVATED', 'CONTACT_DEACTIVATED'] },
      },
    });
    expect(logs.length).toBe(2);
  });

  it('returns unified chronological Company Activity History aggregating linked entities', async () => {
    const historyRes = await request(app)
      .get(`/api/companies/${nalinCompanyId}/history`)
      .set('Authorization', `Bearer ${repNalinToken}`);

    expect(historyRes.status).toBe(200);
    expect(Array.isArray(historyRes.body.data)).toBe(true);
    expect(historyRes.body.data.length).toBeGreaterThan(0);

    const kinds = new Set(historyRes.body.data.map((e: { kind: string }) => e.kind));
    expect(kinds.has('OPPORTUNITY')).toBe(true);
    expect(kinds.has('CONTACT')).toBe(true);
  });
});
