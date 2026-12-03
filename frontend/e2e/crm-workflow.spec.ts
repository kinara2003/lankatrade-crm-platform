import { expect, test } from '@playwright/test';

test.describe('Phase 14 — LankaTrade CRM End-to-End Core Journey', () => {
  const uniqueTag = Date.now();
  const leadCompany = `Galle Hardware E2E ${uniqueTag}`;
  const oppTitle = `Galle Warehouse Equipment ${uniqueTag}`;
  const taskTitle = `Confirm Galle LKR Quote ${uniqueTag}`;

  let adminToken = '';
  let createdLeadId = '';
  let createdOppId = '';
  let createdCompanyId = '';
  let createdTaskId = '';

  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post('http://localhost:4000/api/auth/login', {
      data: {
        email: 'kasun.admin@lankatrade.lk',
        password: 'LankaTrade@2026',
      },
    });
    expect(loginRes.ok()).toBe(true);
    const body = await loginRes.json();
    adminToken = body.data.token;
  });

  test.afterAll(async ({ request }) => {
    const headers = { Authorization: `Bearer ${adminToken}` };
    if (createdTaskId) {
      await request.patch(
        `http://localhost:4000/api/tasks/${createdTaskId}/deactivate`,
        { headers }
      );
    }
    if (createdOppId) {
      await request.patch(
        `http://localhost:4000/api/opportunities/${createdOppId}/deactivate`,
        { headers }
      );
    }
    if (createdLeadId) {
      await request.patch(
        `http://localhost:4000/api/leads/${createdLeadId}/deactivate`,
        { headers }
      );
    }
    if (createdCompanyId) {
      await request.patch(
        `http://localhost:4000/api/companies/${createdCompanyId}/deactivate`,
        { headers }
      );
    }
  });

  test('login -> create lead -> qualify -> convert to opportunity -> complete task -> verify dashboard update', async ({
    page,
  }) => {
    // 1. Login as Sales Representative Nalin Perera
    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: /sign in to your account/i })
    ).toBeVisible();

    await page.locator('#email').fill('nalin.rep@lankatrade.lk');
    await page.locator('#password').fill('LankaTrade@2026');

    const [baselineMetricsResp] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/dashboard/metrics') && res.status() === 200
      ),
      page.getByRole('button', { name: 'Sign In' }).click(),
    ]);

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByText('Executive & Team Operations Analytics (LKR)')
    ).toBeVisible();

    const baselineJson = await baselineMetricsResp.json();
    const baselineOpenOpps: number = baselineJson.data.kpis.openOpportunities;

    // 2. Navigate to Leads and create a new Lead
    await page.getByRole('link', { name: 'Leads' }).first().click();
    await expect(page).toHaveURL(/\/leads/);

    await page.getByRole('button', { name: 'New Lead' }).click();
    const leadModal = page.locator('form').filter({
      has: page.getByRole('button', { name: 'Create Lead' }),
    });
    const leadInputs = leadModal.locator('input');
    await leadInputs.nth(0).fill(leadCompany);
    await leadInputs.nth(1).fill('Kasun Wijeratne');
    await leadInputs.nth(2).fill('+94 91 224 8899');
    await leadInputs.nth(3).fill(`kasun.${uniqueTag}@gallehardware.lk`);
    await leadInputs.nth(4).fill('750000');

    const [createLeadRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/leads') &&
          res.request().method() === 'POST' &&
          res.status() === 201
      ),
      leadModal.getByRole('button', { name: 'Create Lead' }).click(),
    ]);
    const createdLeadJson = await createLeadRes.json();
    createdLeadId = createdLeadJson.data.id;

    const leadRow = page.locator('tr', { hasText: leadCompany });
    await expect(leadRow).toBeVisible();

    // Verify Convert is disabled while status is NEW
    const convertBtn = leadRow.getByRole('button', { name: 'Convert' });
    await expect(convertBtn).toBeDisabled();

    // 3. Qualify the Lead (NEW -> QUALIFIED)
    const statusSelect = leadRow.getByLabel(`Change status for ${leadCompany}`);
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/leads/${createdLeadId}`) &&
          res.request().method() === 'PATCH' &&
          res.status() === 200
      ),
      statusSelect.selectOption('QUALIFIED'),
    ]);

    await expect(convertBtn).toBeEnabled();

    // 4. Convert QUALIFIED Lead to Opportunity (LKR) via atomic $transaction
    await convertBtn.click();
    const convertModal = page.locator('form').filter({
      has: page.getByRole('button', { name: 'Confirm Conversion' }),
    });
    await expect(convertModal).toBeVisible();

    await convertModal.getByPlaceholder('Industry *').fill('Hardware & Supplies');
    await convertModal.getByPlaceholder('City (e.g. Colombo)').fill('Galle');
    await convertModal.locator('input[type="number"]').fill('850000');
    // Set unique opportunity title
    const titleInput = convertModal
      .locator('div')
      .filter({ hasText: /^Opportunity Title \*/ })
      .locator('input');
    await titleInput.fill(oppTitle);

    const [convertRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/leads/${createdLeadId}/convert`) &&
          res.request().method() === 'POST' &&
          res.status() === 201
      ),
      convertModal.getByRole('button', { name: 'Confirm Conversion' }).click(),
    ]);
    const convertJson = await convertRes.json();
    createdOppId = convertJson.data.opportunity.id;
    createdCompanyId = convertJson.data.lead.convertedCompanyId;

    await expect(page.getByText(/Converted .*Galle Hardware E2E/i)).toBeVisible();

    // Verify converted Opportunity appears in Opportunities Pipeline
    await page.getByRole('link', { name: 'Opportunities' }).first().click();
    await expect(page).toHaveURL(/\/opportunities/);
    await expect(page.getByText(oppTitle)).toBeVisible();

    // 5. Create and Complete a Task linked to the new Opportunity
    await page.getByRole('link', { name: 'Tasks & Activities' }).first().click();
    await expect(page).toHaveURL(/\/tasks/);

    await page.getByRole('button', { name: 'New Task' }).click();
    const taskModal = page.locator('form').filter({
      has: page.getByRole('button', { name: 'Create Task' }),
    });
    await taskModal
      .getByPlaceholder('e.g. Send revised LKR wholesale quote')
      .fill(taskTitle);
    await taskModal.locator('input[type="datetime-local"]').fill('2026-12-20T14:30');

    const [createTaskRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/tasks') &&
          res.request().method() === 'POST' &&
          res.status() === 201
      ),
      taskModal.getByRole('button', { name: 'Create Task' }).click(),
    ]);
    const createTaskJson = await createTaskRes.json();
    createdTaskId = createTaskJson.data.id;

    await expect(page.getByText(taskTitle)).toBeVisible();

    // Mark task COMPLETED via quick completion button
    const completeBtn = page.getByRole('button', {
      name: `Mark "${taskTitle}" completed`,
    });
    const [completeTaskRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/tasks/${createdTaskId}`) &&
          res.request().method() === 'PATCH' &&
          res.status() === 200
      ),
      completeBtn.click(),
    ]);
    const completeTaskJson = await completeTaskRes.json();
    expect(completeTaskJson.data.status).toBe('COMPLETED');
    expect(completeTaskJson.data.completedAt).toBeTruthy();

    // 6. Verify Dashboard KPI reflects the newly created Open Opportunity
    const [updatedDashRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/dashboard/metrics') && res.status() === 200
      ),
      page.getByRole('link', { name: 'Dashboard' }).first().click(),
    ]);
    await expect(page).toHaveURL(/\/dashboard/);

    const updatedJson = await updatedDashRes.json();
    expect(updatedJson.data.kpis.openOpportunities).toBeGreaterThanOrEqual(
      baselineOpenOpps + 1
    );
    await expect(page.getByText('Open Opportunities')).toBeVisible();
    await expect(page.getByText('Open Pipeline Value (LKR)')).toBeVisible();
  });
});
