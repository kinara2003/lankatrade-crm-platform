# Scope Statement & Risk Register: LankaTrade Solutions CRM Platform

**Document ID:** `LT-P1-SCOPE-RISK-03`  
**Phase:** Phase 1 — Business Analysis & Project Initiation  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Reference Specification:** `PROJECT_CONTEXT.md`

---

## 1. Scope Boundaries (In-Scope vs. Out-of-Scope)

Clear scope boundaries protect the 4-week (80-hour) portfolio schedule against scope creep while guaranteeing full coverage of LankaTrade Solutions' 8 operational pain points.

### 1.1 In-Scope Deliverables

| Domain | Explicitly In-Scope Capabilities |
| :--- | :--- |
| **Authentication & RBAC** | User login/logout (`bcrypt` password hashing + JWT via HTTP-only cookies or Bearer); backend RBAC middleware enforcing `ADMIN`, `SALES_MANAGER`, and `SALES_REPRESENTATIVE`; blocking login for `isActive: false` users; Admin user provisioning and deactivation (`isActive: false`). |
| **B2B Accounts & Contacts** | CRUD and soft-delete (`isActive: false`) management for wholesale client organizations (corporate offices, SMEs, resellers) and their decision-maker contacts. |
| **Wholesale Product Catalog** | Catalog of LankaTrade's product lines (Electronics, Office Equipment, Business Supplies) priced in **`LKR`** (default currency) with soft-deletion (`isActive: false`) for discontinued items. |
| **Lead Management & Conversion** | Lead capture, status progression, qualification workflow, and atomic conversion of **`QUALIFIED` leads only** into Opportunities (and linked Account/Contact records) using a Prisma `$transaction`. |
| **Opportunity Pipeline** | Stage-based B2B deal tracking in `LKR`; mandatory `dealValue` and `wonLostDate` when closing as `WON`; mandatory `lostReason` when closing as `LOST`. |
| **Task & Follow-Up Tracking** | Follow-up tasks linked to leads, opportunities, or accounts; due dates, ownership, status progression, and mandatory `completedAt` timestamp upon transitioning to `COMPLETED`. |
| **Audit Logging (`audit_logs`)** | Automated, persistent `audit_logs` records for all critical state changes (user status/role changes, lead conversion, opportunity `WON`/`LOST` closures, soft-deletes, AI draft approvals), plus an Admin/Manager audit inspection view. |
| **Analytics Dashboard** | Interactive Recharts visualizations displaying `LKR` pipeline value by stage, won vs. lost trends, lead conversion funnel, lost-reason breakdown, and task completion metrics. |
| **AI Communication Assistant** | Deterministic local template engine (zero paid API keys) generating structured follow-up, qualification, and quote check-in drafts; optional backend-only LLM adapter behind environment configuration; mandatory human-in-the-loop review and approval state before marking a draft sent. |
| **Quality Assurance & Docs** | Zod input validation across all endpoints; Vitest unit/service tests; Supertest API integration tests; Playwright end-to-end tests; full BA, architecture, and setup documentation. |

### 1.2 Out-of-Scope Exclusions

| Excluded Area | Rationale for Exclusion |
| :--- | :--- |
| **Full ERP / Accounting General Ledger** | Double-entry bookkeeping, tax/VAT statutory filing, invoicing PDF generation, and payroll belong to dedicated accounting systems, not a Phase-1 CRM & Operations platform. |
| **Real-Time Warehouse / Stock Ledger** | Live barcode scanning, multi-warehouse bin transfers, and automated supplier purchase orders are outside the 80-hour scope (product catalog tracks reference pricing and active status only). |
| **Multi-Currency FX Engine** | Per `PROJECT_CONTEXT.md`, `LKR` is the fixed default currency; live foreign exchange conversion rates are excluded. |
| **Online Payment Gateway / E-Commerce** | B2B wholesale deals close via negotiated quotes and offline credit/bank settlements; online card checkout is out of scope. |
| **Autonomous Outbound Email / WhatsApp Dispatch** | The platform will **not** send emails or WhatsApp messages autonomously; per core governance rules, AI drafts require explicit human approval and no live SMTP/WhatsApp Business API integration is required for simulation. |
| **Native Mobile Applications (iOS / Android)** | Responsive web UI via Tailwind CSS in React + Vite covers desktop and tablet/mobile browser usage; native mobile apps are excluded. |
| **Hard-Delete Endpoints for Business Records** | Permanently purging business records is explicitly prohibited to protect historical `LKR` reporting and audit integrity. |

---

## 2. Project Assumptions

1. **Simulated Enterprise Dataset:** Client accounts, contacts, product SKUs, and `LKR` deal figures represent realistic Sri Lankan B2B wholesale operations simulated for portfolio demonstration—no confidential third-party commercial data is stored.
2. **Local & Free Tooling:** PostgreSQL runs locally (or via local container/instance), Jira Cloud uses the free tier, and all AI features operate locally out-of-the-box via the deterministic template engine with zero paid API keys required.
3. **Environment Budget:** Development capacity is fixed at **20 hours/week for 4 weeks (80 hours total)**, requiring strict MVP discipline and zero unapproved scope additions.
4. **Browser & Runtime Baseline:** Modern Chromium-based browser for Playwright E2E testing and Node.js LTS runtime with TypeScript strictness enabled.
5. **Sequential Verification:** Each phase waits for explicit user verification before proceeding to the next phase, ensuring design errors are caught early before code generation.

---

## 3. Risk Register

**Scoring Scale:** Likelihood (`1 = Low`, `2 = Medium`, `3 = High`) × Impact (`1 = Low`, `2 = Medium`, `3 = High`) → **Score (`1–9`)**.

| Risk ID | Category | Risk Description | Likelihood | Impact | Score | Mitigation Strategy | Contingency Plan | Owner |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| **RSK-01** | **Schedule** | **80-Hour Time Overrun:** Building 9 epics plus E2E tests in 80 hours could slip if UI polish or optional features expand unchecked. | 2 (Med) | 3 (High) | **6 (High)** | Enforce strict Jira Sprint 1/2 timeboxing; prioritize core business rule enforcement and clean functional UI over cosmetic extras; follow phase gates strictly. | Defer optional backend LLM connector or secondary chart filters to post-MVP backlog while keeping the deterministic local AI engine 100% complete. | Lead BA & Engineer |
| **RSK-02** | **Data Integrity** | **Partial Lead Conversion Writes:** If creating an Opportunity/Account and updating the Lead to `CONVERTED` run as separate queries, a mid-flight failure could leave orphaned or duplicated records. | 2 (Med) | 3 (High) | **6 (High)** | Mandate Prisma `$transaction` for all lead conversions and validate `status === 'QUALIFIED'` inside the transaction boundary before mutating state. | Roll back automatically on transaction error and return structured `409 Conflict` / `400 Bad Request` response verified by Supertest failure-injection tests. | Lead BA & Engineer |
| **RSK-03** | **Security / RBAC** | **Privilege Escalation or Inactive User Access:** Relying solely on frontend route guards or forgetting `isActive` checks on JWT verification could allow unauthorized mutations or disabled users to act. | 2 (Med) | 3 (High) | **6 (High)** | Centralize `authenticate` and `authorize(...roles)` Express middleware; re-verify user `isActive === true` on login and token resolution; write negative Supertest tests (`401`/`403`) for every protected route. | Immediately patch middleware guard and rotate JWT secret in `.env` during security verification review with IT Lead (`Kasun Perera`). | Kasun Perera / Lead Engineer |
| **RSK-04** | **Business Logic** | **Bypassed Closure / Completion Rules:** Missing `dealValue`/`wonLostDate` on `WON`, `lostReason` on `LOST`, or `completedAt` on `COMPLETED` tasks via direct API calls. | 2 (Med) | 2 (Med) | **4 (Med)** | Enforce conditional rules using Zod `.superRefine()` schemas at the API boundary **and** defensive checks in the backend service layer. | Add targeted unit/integration tests for each invalid payload combination to prevent regressions. | Dilani Jayawardena / Lead Engineer |
| **RSK-05** | **Reporting / Audit** | **Broken Historical Reports or Missing Audit Trail:** Accidental hard deletes or forgetting to write `audit_logs` on state transitions would corrupt financial/compliance trust. | 1 (Low) | 3 (High) | **3 (Med)** | Omit hard-delete repository methods for business entities (`isActive: false` only); invoke a shared audit helper inside the same Prisma `$transaction` as critical state mutations. | Add schema/code review checklist item verifying every `PATCH`/`DELETE`/transition endpoint emits an `audit_logs` record. | Sanjeewa Karunaratne / Lead Engineer |
| **RSK-06** | **AI Governance** | **External LLM Key Dependency or Unapproved AI Output:** Requiring a paid API key would break zero-cost evaluation; sending raw AI text risks inaccurate `LKR` quotes. | 2 (Med) | 2 (Med) | **4 (Med)** | Make deterministic local templates the primary default engine; isolate optional LLM calls strictly on the backend behind env flags; persist AI drafts in `PENDING_APPROVAL` state until a user explicitly approves. | If optional LLM credentials are absent or fail, gracefully fall back to the local template engine without breaking user workflows. | Rohan Wickramasinghe / Lead Engineer |
| **RSK-07** | **Technical / Test** | **Flaky E2E or Database Seed State Drift:** Playwright tests failing due to mutated test records or inconsistent local PostgreSQL state. | 2 (Med) | 2 (Med) | **4 (Med)** | Provide deterministic Prisma seed scripts and isolated test database reset/cleanup hooks before Vitest/Supertest/Playwright runs. | Run integration and E2E suites sequentially against a dedicated test DB schema configured in `.env.test`. | Lead BA & Engineer |
