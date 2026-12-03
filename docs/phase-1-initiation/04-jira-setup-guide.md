# Jira Cloud Scrum Setup Guide: LankaTrade Solutions CRM

**Document ID:** `LT-P1-JIRA-04`  
**Phase:** Phase 1 — Business Analysis & Project Initiation  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Reference Specification:** `PROJECT_CONTEXT.md`

---

## 1. Purpose

This guide provides step-by-step instructions to configure a **free Jira Cloud Scrum project** for **LankaTrade Solutions**, establishing traceability from Business Analysis requirements (`REQ-*`) through the **9 Epics**, **Sprint 1**, and **Sprint 2** aligned to the 4-week (80-hour) delivery plan.

---

## 2. Step-by-Step Jira Cloud Setup Instructions

### Step 1: Create Free Jira Cloud Site & Scrum Project
1. Navigate to Atlassian Jira Cloud Free Tier (`https://www.atlassian.com/software/jira/free`) and sign in or create an Atlassian account.
2. Create a site (e.g., `lankatrade-crm.atlassian.net`).
3. When prompted to create a project:
   - Choose **Software development** → **Scrum** template.
   - Select **Company-managed** (recommended for full workflow/board customization) or **Team-managed** (faster setup on free tier).
   - **Project Name:** `LankaTrade Solutions CRM`
   - **Project Key:** `LTC`

### Step 2: Configure Issue Types & Custom Traceability
1. Ensure the following standard issue types are active under **Project settings → Issue types**:
   - **Epic** (for the 9 functional domains)
   - **Story** (for user-facing requirements mapped to `REQ-*` IDs)
   - **Task** (for technical/QA/DevOps enablers)
   - **Bug** (for defect tracking during testing)
2. Adopt a strict naming convention for Stories/Tasks so requirement traceability is visible directly on the Scrum board:
   - Format: `[REQ-ID] Short Action Title`  
   - Example: `[REQ-LEAD-03] Convert QUALIFIED Lead to Opportunity via Prisma $transaction`
3. Enable **Story Points** estimation (Fibonacci scale: `1, 2, 3, 5, 8`) under **Board settings → Estimation** (1 Story Point ≈ 1.5–2 hours of focused engineering/QA effort).

### Step 3: Configure Scrum Board Columns & Workflow
Set up 4 clear workflow columns under **Board settings → Columns**:
1. **To Do** — Groomed backlog items ready for sprint pickup.
2. **In Progress** — Actively being implemented (backend, frontend, or test).
3. **In Review / Testing** — Implementation complete; awaiting Zod/Supertest/Playwright verification or phase gate check.
4. **Done** — Acceptance criteria satisfied, tests passing, and business rules verified.

### Step 4: Create the 9 Required Epics
Go to **Timeline** (or **Backlog → Epics panel**) and create all **9 Epics** below before adding Stories:

| Epic Key / ID | Epic Name | Business Goal & Pain Points Addressed | Linked Requirement Prefix |
| :--- | :--- | :--- | :--- |
| **EPIC-01** | Authentication, RBAC & User Governance | Secure login (`bcrypt` + JWT), backend RBAC (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`), and inactive user blocking (`isActive: false`). (*PP-06*) | `REQ-AUTH-*` |
| **EPIC-02** | B2B Account & Contact Management | Centralize Sri Lankan wholesale customer organizations and decision-maker contacts with soft-delete preservation. (*PP-01, PP-07*) | `REQ-ACCT-*` |
| **EPIC-03** | Wholesale Product Catalog (`LKR`) | Manage Electronics, Office Equipment, and Business Supplies catalog with `LKR` default pricing and soft-deletes. (*PP-03, PP-07*) | `REQ-PROD-*` |
| **EPIC-04** | Lead Intake, Qualification & Conversion | Track leads end-to-end and enforce that only `QUALIFIED` leads convert to Opportunities inside a Prisma `$transaction`. (*PP-01, PP-02*) | `REQ-LEAD-*` |
| **EPIC-05** | Opportunity Pipeline & Closure Governance | Manage B2B deal stages in `LKR`; enforce `dealValue` + `wonLostDate` on `WON` and `lostReason` on `LOST`. (*PP-03, PP-04*) | `REQ-OPP-*` |
| **EPIC-06** | Task Management & Follow-Up Tracking | Track sales follow-ups with due dates, assignments, and mandatory `completedAt` timestamp on `COMPLETED` tasks. (*PP-05*) | `REQ-TASK-*` |
| **EPIC-07** | Audit Logging & Historical Integrity | Record all critical state transitions in `audit_logs` and enforce `isActive: false` soft-deletes across business records. (*PP-07*) | `REQ-AUD-*` |
| **EPIC-08** | Sales Analytics & Executive Dashboard | Deliver Recharts dashboards for `LKR` revenue, pipeline stage distribution, conversion rates, and lost-reason insights. (*PP-03, PP-04*) | `REQ-DASH-*` |
| **EPIC-09** | AI-Assisted Communication Drafting | Provide deterministic local template drafting (zero paid API keys), optional backend-only LLM hook, and mandatory human approval before sending. (*PP-08*) | `REQ-AI-*` |

### Step 5: Configure Sprint 1 & Sprint 2 Structure
In **Backlog**, create two 2-week sprints (matching Weeks 1–4 / 40 hours each, noting Week 1 includes Phase 1–2 BA & design):

- **Sprint 1 — Foundation, Security & Core CRM Backend + Core Domain APIs** *(Target Capacity: ~24 Story Points)*
  - **Sprint Goal:** Stand up PostgreSQL + Prisma schema, `bcrypt`/JWT auth, backend RBAC middleware, `audit_logs` infrastructure, and fully tested REST APIs (`Zod` + `Vitest`/`Supertest`) enforcing every business rule in `PROJECT_CONTEXT.md`.
- **Sprint 2 — Interactive Frontend, Recharts Analytics, AI Assistant & E2E QA** *(Target Capacity: ~24 Story Points)*
  - **Sprint Goal:** Deliver the React + Vite + Tailwind CSS role-aware UI, pipeline/conversion/closure workflows, Recharts `LKR` dashboard, human-in-the-loop AI drafting workflow, Audit Log viewer, and passing Playwright E2E suite.

---

## 3. Initial Product Backlog Mapped to Requirement IDs

Create the following initial backlog items in Jira, link each to its corresponding **Epic**, assign **Priority**, **Story Points**, and **Sprint**, and attach the acceptance rule summary.

### Sprint 1 Backlog Items (Backend, Schema, Security & Core Business Logic)

| Requirement ID | Jira Summary | Epic | Type | Priority | Points | Sprint | Core Acceptance Rule |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `REQ-AUTH-01` | `[REQ-AUTH-01] User Registration/Provisioning & Login with bcrypt + JWT` | EPIC-01 | Story | Highest | 3 | Sprint 1 | Passwords hashed with `bcrypt`; JWT issued via HTTP-only cookie or Bearer; secrets via `dotenv`. |
| `REQ-AUTH-02` | `[REQ-AUTH-02] Block Inactive Users (isActive: false) at Login & Auth Middleware` | EPIC-01 | Story | Highest | 2 | Sprint 1 | Users with `isActive: false` receive `401`/`403` on login and any protected request. |
| `REQ-AUTH-03` | `[REQ-AUTH-03] Backend RBAC Middleware (ADMIN, SALES_MANAGER, SALES_REPRESENTATIVE)` | EPIC-01 | Story | Highest | 3 | Sprint 1 | Protected endpoints verify role claims on backend; unauthorized roles receive `403 Forbidden`. |
| `REQ-AUTH-04` | `[REQ-AUTH-04] Admin User Management & Soft-Deactivation` | EPIC-01 | Story | High | 2 | Sprint 1 | `ADMIN` can create users, update roles, and set `isActive: false` (never hard-delete), logged in `audit_logs`. |
| `REQ-ACCT-01` | `[REQ-ACCT-01] B2B Account & Contact CRUD with Soft-Delete (isActive: false)` | EPIC-02 | Story | High | 3 | Sprint 1 | Accounts/Contacts validate via Zod; deactivation sets `isActive: false` and writes `audit_logs`. |
| `REQ-PROD-01` | `[REQ-PROD-01] Wholesale Product Catalog in LKR with Soft-Delete` | EPIC-03 | Story | Medium | 2 | Sprint 1 | Products store unit prices in `LKR` default currency across Electronics, Office Equipment, Business Supplies; soft-delete only. |
| `REQ-LEAD-01` | `[REQ-LEAD-01] Lead Intake, Assignment & Status Lifecycle API` | EPIC-04 | Story | High | 2 | Sprint 1 | Leads validated with Zod; status transitions tracked; reps access scoped appropriately. |
| `REQ-LEAD-02` | `[REQ-LEAD-02] Enforce QUALIFIED-Only Lead Conversion via Prisma $transaction` | EPIC-04 | Story | Highest | 3 | Sprint 1 | Non-`QUALIFIED` lead conversion rejected (`400`/`409`); valid conversion creates Opportunity & updates Lead atomically in `$transaction`. |
| `REQ-OPP-01` | `[REQ-OPP-01] Opportunity Pipeline API & LKR Closure Validation (WON / LOST)` | EPIC-05 | Story | Highest | 3 | Sprint 1 | `WON` requires `dealValue` (`LKR`) & `wonLostDate`; `LOST` requires `lostReason`; validated by Zod & service layer. |
| `REQ-TASK-01` | `[REQ-TASK-01] Follow-Up Task API with Mandatory completedAt on COMPLETED` | EPIC-06 | Story | High | 2 | Sprint 1 | Transitioning task to `COMPLETED` enforces/records non-null `completedAt` timestamp. |
| `REQ-AUD-01` | `[REQ-AUD-01] Centralized Audit Logging Service (audit_logs)` | EPIC-07 | Task | Highest | 2 | Sprint 1 | All critical state changes (auth status, lead conversion, opp closure, soft-deletes) persist immutable `audit_logs`. |

### Sprint 2 Backlog Items (Frontend UI, Analytics, AI Assistant & E2E Verification)

| Requirement ID | Jira Summary | Epic | Type | Priority | Points | Sprint | Core Acceptance Rule |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `REQ-AUTH-05` | `[REQ-AUTH-05] Frontend Login, Session Handling & Role-Aware Navigation` | EPIC-01 | Story | Highest | 3 | Sprint 2 | React Router protects views by auth/role; clear session expiry and error handling. |
| `REQ-ACCT-02` | `[REQ-ACCT-02] Accounts, Contacts & LKR Product Catalog UI` | EPIC-02 / 03 | Story | High | 3 | Sprint 2 | Searchable tables, create/edit forms, soft-delete confirmation modals, `LKR` currency formatting. |
| `REQ-LEAD-03` | `[REQ-LEAD-03] Lead Management Board & One-Click Qualified Conversion UI` | EPIC-04 | Story | High | 3 | Sprint 2 | Conversion action disabled/blocked unless lead is `QUALIFIED`; displays atomic conversion result. |
| `REQ-OPP-02` | `[REQ-OPP-02] Opportunity Pipeline View & WON/LOST Guided Closure Modals` | EPIC-05 | Story | Highest | 3 | Sprint 2 | Marking `WON` prompts for `dealValue` (`LKR`) & `wonLostDate`; marking `LOST` prompts for `lostReason`. |
| `REQ-TASK-02` | `[REQ-TASK-02] Sales Follow-Up Task List & Completion Timestamp UI` | EPIC-06 | Story | High | 2 | Sprint 2 | Reps filter overdue/open tasks and mark `COMPLETED` with visible `completedAt` record. |
| `REQ-DASH-01` | `[REQ-DASH-01] Executive & Manager Analytics Dashboard (Recharts, LKR)` | EPIC-08 | Story | High | 3 | Sprint 2 | Recharts charts render `LKR` pipeline by stage, win/loss metrics, conversion funnel, and lost reasons. |
| `REQ-AUD-02` | `[REQ-AUD-02] Admin & Manager Audit Log Inspection View` | EPIC-07 | Story | Medium | 2 | Sprint 2 | Filterable `audit_logs` table restricted to `ADMIN` / `SALES_MANAGER`. |
| `REQ-AI-01` | `[REQ-AI-01] Deterministic Local AI Template Drafting Engine (Backend)` | EPIC-09 | Story | High | 3 | Sprint 2 | Generates context-aware outreach drafts with zero external API keys; optional backend-only LLM adapter behind env flag. |
| `REQ-AI-02` | `[REQ-AI-02] Human-in-the-Loop AI Draft Review & Approval UI` | EPIC-09 | Story | High | 2 | Sprint 2 | Drafts stay unapproved until a human edits/approves; approval action updates state and logs to `audit_logs`. |
| `REQ-QA-01` | `[REQ-QA-01] End-to-End Playwright Verification Suite & Final UAT` | All Epics | Task | Highest | 3 | Sprint 2 | Playwright tests cover login, inactive block, qualified conversion, `WON`/`LOST` rules, task completion, and AI approval flow. |

---

## 4. Jira Traceability Rule for Subsequent Phases

- Every requirement added during **Phase 2 (Requirements & System Design)** must map 1-to-1 to a `REQ-*` ID listed above (or expand the numbered sequence cleanly within the same 9 Epics).
- No Jira Story may move to **Done** until its automated Vitest/Supertest/Playwright checks pass and its business rules are verified against `PROJECT_CONTEXT.md`.
