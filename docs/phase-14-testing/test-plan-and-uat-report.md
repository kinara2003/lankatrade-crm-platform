# Phase 14 — Test Plan, Test Case Catalogue & UAT Execution Report

**Project:** LankaTrade Solutions — AI-Assisted CRM & Business Operations Management Platform  
**Reference Specification:** `PROJECT_CONTEXT.md` (Single Source of Truth)  
**Test Execution Date:** 2026-12-03  
**Environment:** PostgreSQL 16 (`localhost:5432/lankatrade_crm`), Express REST API (`http://localhost:4000`), React/Vite Frontend (`http://localhost:5175`), Vitest `3.2.7` + Supertest `7.0.0`, Playwright `1.65.2` (Chromium)

---

## 1. Formal Test Plan

### 1.1 Objectives & Scope
The objective of Phase 14 Testing and User Acceptance Testing (UAT) is to verify end-to-end functional correctness, business rule enforcement (`PROJECT_CONTEXT.md` Section 5), Role-Based Access Control (RBAC), data integrity (PostgreSQL + Prisma transactions), security hardening, and UI workflow continuity before final project sign-off.

**In-Scope Modules:**
- **Module A:** Authentication (`bcrypt` + JWT), Inactive User Blocking, User Governance (`ADMIN` only), RBAC Middleware.
- **Module B:** B2B Companies & Contacts Management, duplicate guards, soft deactivation, unified history.
- **Module C:** Lead Intake (`LKR`), status transitions, Manager/Admin reassignment, atomic Prisma `$transaction` conversion (`QUALIFIED` only).
- **Module D:** Sales Opportunities Pipeline (`LKR`), weighted pipeline formula, `WON`/`LOST` closure validation, Kanban & Table UI.
- **Module E:** Task & Activity Management, polymorphic entity linking, automatic `completedAt`, dynamic overdue detection.
- **Modules F & H:** Executive Dashboard (9 KPIs, 5 charts), Role-Scoped Reports, CSV Exports, `ADMIN`-only Audit Logs.
- **Module G:** AI Follow-Up Assistant (`LOCAL_TEMPLATE` offline engine + Human-in-the-Loop approval gate).
- **Phase 13 Security Hardening:** `helmet`, CORS origin restriction, login rate limiting, input sanitization, strict Zod validation, production-safe error responses.

### 1.2 Testing Strategy & Layers
| Layer | Tooling | Location | Focus |
| :--- | :--- | :--- | :--- |
| **Unit & Validator Tests** | Vitest + Zod | `backend/tests/*.test.ts` | Schema parsing, weighted formula, overdue logic, RFC 4180 CSV escaping, local AI template determinism, HTML/script sanitizer |
| **API Integration & Business Rules** | Vitest + Supertest + Prisma | `backend/tests/phase14-uat-matrix.test.ts` & modular suites | HTTP status codes, PostgreSQL persistence, `$transaction` rollback, RBAC `403`, rate limiting, `audit_logs` |
| **End-to-End Browser Flow** | Playwright (Chromium) | `frontend/e2e/crm-workflow.spec.ts` | Multi-page SPA navigation, UI state transitions, forms, API hydration, dashboard KPI updates |
| **User Acceptance Testing (UAT)** | Manual + Automated Scripted | Section 3 below | Business stakeholder verification against Sri Lankan wholesale (`LKR`) scenarios |

### 1.3 Test Environment & Seeded Personas
| Persona | Email | Password | Role | Account Status |
| :--- | :--- | :--- | :--- | :--- |
| Kasun Jayasuriya | `kasun.admin@lankatrade.lk` | `LankaTrade@2026` | `ADMIN` | Active |
| Dilani Wickramasinghe | `dilani.manager@lankatrade.lk` | `LankaTrade@2026` | `SALES_MANAGER` | Active |
| Nalin Perera | `nalin.rep@lankatrade.lk` | `LankaTrade@2026` | `SALES_REPRESENTATIVE` | Active |
| Amaya Fernando | `amaya.rep@lankatrade.lk` | `LankaTrade@2026` | `SALES_REPRESENTATIVE` | Active |
| Ruwan Silva | `ruwan.inactive@lankatrade.lk` | `LankaTrade@2026` | `SALES_REPRESENTATIVE` | **Inactive (`isActive: false`)** |

### 1.4 Entry & Exit Criteria
- **Entry Criteria:** TypeScript checks (`tsc --noEmit`) and production builds (`npm run build`) succeed across both workspaces; PostgreSQL container running with seeded data (`npm run prisma:seed`).
- **Exit Criteria:** 100% pass rate across all backend Vitest suites (`9/9` files, `64/64` tests), 100% pass rate on Playwright E2E core workflow (`1/1` spec), zero unresolved critical/high security or business-rule defects, and synthetic test data cleaned up post-run.

---

## 2. Test Case Catalogue (Traceability to Business Rules)

| UAT ID | Scenario Title | Module / Rule Covered | Automated Spec Reference |
| :--- | :--- | :--- | :--- |
| **UAT-01** | Auth Valid Login (`bcrypt` + JWT) | Auth & Security Standard | `phase14-uat-matrix.test.ts` (Scenario 01), `auth.test.ts` |
| **UAT-02** | Auth Invalid Password Rejection | Auth Security (`401`) | `phase14-uat-matrix.test.ts` (Scenario 02), `auth.test.ts` |
| **UAT-03** | Inactive User Blocked (`isActive: false`) | Business Rule 5 (`ACCOUNT_INACTIVE`) | `phase14-uat-matrix.test.ts` (Scenario 03), `auth.test.ts` |
| **UAT-04** | RBAC `403 Forbidden` Enforcement | Section 4 RBAC Matrix | `phase14-uat-matrix.test.ts` (Scenario 04), `security-hardening.test.ts` |
| **UAT-05** | Company Creation & Duplicate Prevention | Module B (`409 CONFLICT`) | `phase14-uat-matrix.test.ts` (Scenario 05), `companies-contacts.test.ts` |
| **UAT-06** | Contact Creation Linked to Company | Module B (`contacts` -> `companies`) | `phase14-uat-matrix.test.ts` (Scenario 06), `companies-contacts.test.ts` |
| **UAT-07** | Lead Creation (`LKR`) & Qualification Flow | Module C + Business Rule 1 | `phase14-uat-matrix.test.ts` (Scenario 07), `leads.test.ts` |
| **UAT-08** | Invalid Lead Status Conversion Guard (`400`) | Business Rule 2 (`LEAD_NOT_QUALIFIED`) | `phase14-uat-matrix.test.ts` (Scenario 08), `leads.test.ts` |
| **UAT-09** | Atomic `QUALIFIED` Lead `$transaction` Conversion | Business Rule 2 & 7 | `phase14-uat-matrix.test.ts` (Scenario 09), `leads.test.ts` |
| **UAT-10** | Opportunity Stage Updates & Weighted LKR Value | Module D (`dealValue * probability/100`) | `phase14-uat-matrix.test.ts` (Scenario 10), `opportunities.test.ts` |
| **UAT-11** | Opportunity `WON` Closure Validation | Business Rule 3 (`dealValue > 0` & `wonLostDate`) | `phase14-uat-matrix.test.ts` (Scenario 11), `opportunities.test.ts` |
| **UAT-12** | Opportunity `LOST` Closure Validation | Business Rule 3 (`lostReason` required) | `phase14-uat-matrix.test.ts` (Scenario 12), `opportunities.test.ts` |
| **UAT-13** | Manager Task Assignment & `completedAt` Stamp | Module E + Business Rule 4 | `phase14-uat-matrix.test.ts` (Scenario 13), `tasks-activities.test.ts` |
| **UAT-14** | Dynamic Overdue Task Detection & Clearing | Module E (`dueDate < NOW()`) | `phase14-uat-matrix.test.ts` (Scenario 14), `tasks-activities.test.ts` |
| **UAT-15** | Dashboard KPI Live PostgreSQL Aggregation | Module F (`wonRevenueLkr`, `openOpportunities`) | `phase14-uat-matrix.test.ts` (Scenario 15), `dashboard-reports.test.ts` |
| **UAT-16** | AI Follow-Up Draft Generation (Local Engine) | Module G + Business Rule 8 | `phase14-uat-matrix.test.ts` (Scenario 16), `ai-assistant.test.ts` |
| **UAT-17** | Strict Zod Validation Error Formatting (`400`) | Phase 13 Input Validation | `phase14-uat-matrix.test.ts` (Scenario 17), `security-hardening.test.ts` |
| **UAT-18** | Audit Log Creation & `ADMIN`-Only Retrieval | Module H + Business Rule 7 | `phase14-uat-matrix.test.ts` (Scenario 18), `dashboard-reports.test.ts` |
| **E2E-01** | Browser UI Lead-to-Opportunity-to-Task-to-Dashboard | Full Stack SPA + REST + DB | `frontend/e2e/crm-workflow.spec.ts` |

---

## 3. UAT Execution Template & Recorded Results

> **Execution Summary:**
> - **Backend Suite (`npm run test:backend`):** **9 / 9 test files passed, 64 / 64 tests passed** (0 failed, 0 skipped).
> - **Frontend E2E Suite (`npm --workspace=frontend run test:e2e`):** **1 / 1 Playwright Chromium spec passed** (9.2s spec runtime, 13.0s total).

| Test ID | Preconditions | Steps | Expected Result | Actual Result | Pass/Fail |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UAT-01** | Active seeded user `nalin.rep@lankatrade.lk` exists in PostgreSQL. | Send `POST /api/auth/login` with valid email and `LankaTrade@2026`. | HTTP `200`; response contains JWT `token` and sanitized `user` with `passwordHash` omitted. | HTTP `200`, JWT string returned, `passwordHash` undefined. | **PASS** |
| **UAT-02** | Active seeded user `nalin.rep@lankatrade.lk` exists. | Send `POST /api/auth/login` with wrong password `WrongPassword!99`. | HTTP `401 Unauthorized`; login rejected without issuing token. | HTTP `401` (`success: false`) returned. | **PASS** |
| **UAT-03** | Seeded inactive user `ruwan.inactive@lankatrade.lk` has `isActive: false`. | Send `POST /api/auth/login` with valid password for inactive user. | Login blocked with HTTP `403 ACCOUNT_INACTIVE`; audit record `LOGIN_BLOCKED` created. | HTTP `403` with error code `ACCOUNT_INACTIVE` returned. | **PASS** |
| **UAT-04** | Authenticated as `SALES_REPRESENTATIVE` (`nalin.rep@lankatrade.lk`). | Request `GET /api/users` and `GET /api/audit-logs`. | Both endpoints return HTTP `403 Forbidden`. | Both requests returned HTTP `403`. | **PASS** |
| **UAT-05** | Authenticated sales user; unique company name prepared. | `POST /api/companies` with valid details; repeat `POST /api/companies` with lowercase duplicate name. | First request returns HTTP `201`; duplicate returns HTTP `409 CONFLICT`. | Created with HTTP `201`; case-insensitive duplicate rejected with HTTP `409`. | **PASS** |
| **UAT-06** | Active company exists from UAT-05. | `POST /api/contacts` with `companyId`, `fullName`, `email`, `phone`, `isPrimary: true`. | HTTP `201`; contact persisted linked to target `companyId`. | HTTP `201` returned with matching `companyId`. | **PASS** |
| **UAT-07** | Authenticated sales rep. | `POST /api/leads` (`estimatedValue: 650000`), then `PATCH /api/leads/:id` setting `status: CONTACTED`. | HTTP `201` with `currency: 'LKR'` and `status: 'NEW'`; HTTP `200` updating to `CONTACTED`. | Lead created in `LKR` (`NEW`), transitioned to `CONTACTED`. | **PASS** |
| **UAT-08** | Lead exists with status `CONTACTED` (not `QUALIFIED`). | Send `POST /api/leads/:id/convert`. | Rejected with HTTP `400 LEAD_NOT_QUALIFIED`; no Opportunity created. | HTTP `400` (`LEAD_NOT_QUALIFIED`) returned. | **PASS** |
| **UAT-09** | Lead updated to `status: QUALIFIED`. | `PATCH` to `QUALIFIED`, then `POST /api/leads/:id/convert` (`estimatedValue: 800000`). | HTTP `201`; `$transaction` sets lead `CONVERTED` and creates `Opportunity` in `QUALIFICATION` (`LKR`). | Lead marked `CONVERTED`; linked Opportunity created in `QUALIFICATION` (`LKR`). | **PASS** |
| **UAT-10** | Open Opportunity created from UAT-09. | `PATCH /api/opportunities/:id` with `stage: PROPOSAL`, `dealValue: 900000`, `probability: 60`. | HTTP `200`; `weightedValue` equals `900000 * 0.60 = 540000`. | HTTP `200`; `stage: PROPOSAL` and `weightedValue: 540000`. | **PASS** |
| **UAT-11** | Open Opportunity exists. | Attempt `PATCH` to `WON` with `dealValue: 0`; then retry with `dealValue: 900000` and `wonLostDate: '2026-12-03'`. | Zero-value WON fails HTTP `400`; valid closure returns HTTP `200` with `probability: 100`. | Invalid WON returned `400`; valid WON returned `200` (`probability: 100`). | **PASS** |
| **UAT-12** | Secondary open Opportunity exists. | Attempt `PATCH` to `LOST` with blank `lostReason`; retry with `'Budget frozen until Q1 2027'`. | Blank reason fails HTTP `400`; valid closure returns HTTP `200` persisting `lostReason`. | Blank `lostReason` returned `400`; valid closure returned `200`. | **PASS** |
| **UAT-13** | Authenticated as `SALES_MANAGER`; target rep & Opportunity exist. | `POST /api/tasks` assigned to Nalin with past `dueDate` (`-24h`) and `URGENT` priority. | HTTP `201`; `assignedToId` matches rep and `isOverdue` evaluates `true`. | HTTP `201` with `isOverdue: true` and `assignedToId` set to Nalin. | **PASS** |
| **UAT-14** | Overdue `TODO` task exists from UAT-13. | Query `GET /api/tasks?view=overdue`, then `PATCH /api/tasks/:id` with `status: COMPLETED`. | Overdue list includes task; after `COMPLETED`, `completedAt` is auto-set and `isOverdue` is `false`. | Task appeared in `?view=overdue`; `COMPLETED` stamped `completedAt` and cleared `isOverdue`. | **PASS** |
| **UAT-15** | Baseline dashboard `wonRevenueLkr` captured before UAT-11 (`900,000 LKR` won deal). | `GET /api/dashboard/metrics` as `nalin.rep@lankatrade.lk`. | HTTP `200`; `kpis.wonRevenueLkr` increased by at least `900000`. | Verified `wonRevenueLkr >= baseline + 900000`. | **PASS** |
| **UAT-16** | `LLM_API_KEY` empty (default offline mode); Opportunity exists. | `POST /api/ai/generate-assist` with `targetType: 'OPPORTUNITY'`, `tone: 'PROFESSIONAL'`. | HTTP `201`; `engineSource: 'LOCAL_TEMPLATE'`, `status: 'PENDING_APPROVAL'`, draft cites `LKR`. | Returned HTTP `201` (`LOCAL_TEMPLATE`, `PENDING_APPROVAL`, LKR draft & next actions). | **PASS** |
| **UAT-17** | Authenticated user. | Send invalid `POST /api/leads` (`companyName: 'A'`, negative `estimatedValue`) & rep `?ownerId=` dashboard override. | Zod failure returns `400 VALIDATION_ERROR`; cross-rep override returns `403`. | Returned `400 VALIDATION_ERROR` with `fieldErrors` and `403 FORBIDDEN`. | **PASS** |
| **UAT-18** | Lead conversion & Opportunity `WON` transitions executed; authenticated as `ADMIN`. | Query `GET /api/audit-logs?entityType=OPPORTUNITY&limit=50`. | HTTP `200`; returned audit log entries include `convertedOpportunityId`. | HTTP `200` with matching `audit_logs` records returned. | **PASS** |
| **E2E-01** | PostgreSQL seeded; Backend (`:4000`) & Frontend (`:5175`) running. | Browser Chromium: Login (`/login`) -> Dashboard -> Leads -> Create Lead -> Qualify (`QUALIFIED`) -> Convert Modal -> Verify `/opportunities` -> Tasks -> Create & Complete Task -> Dashboard KPI check. | All UI screens update smoothly; Convert button unlocks only when `QUALIFIED`; task completes with `completedAt`; Dashboard `Open Opportunities` increments `>= baseline + 1`. | Playwright Chromium completed full flow in `9.2s` (`1 passed`). | **PASS** |

---

## 4. Test Execution Commands

### Run Backend Unit, Security & API Integration Tests (Vitest + Supertest)
```bash
npm run test:backend
```
*(Or from `/backend`: `npm test` / `npm run test:watch`)*

### Run Frontend End-to-End Tests (Playwright Chromium)
Ensure PostgreSQL and Backend API (`http://localhost:4000`) are running (Playwright will reuse or start Vite on `http://localhost:5175`):
```bash
# First-time browser setup (already installed on this workstation):
npx --workspace=frontend playwright install chromium

# Execute E2E test suite:
npm --workspace=frontend run test:e2e
```

---

## 5. UAT Sign-Off Block

| Role | Reviewer Name | Review Status | Date |
| :--- | :--- | :--- | :--- |
| **Project Author / BA-SE** | Implemented & Verified Automated Matrix | Approved (Automated Pass 65/65) | 2026-12-03 |
| **Product Stakeholder / UAT Reviewer** | _Pending User Sign-Off_ | _Awaiting Confirmation_ | __________ |
