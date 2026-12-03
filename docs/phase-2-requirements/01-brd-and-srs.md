# Business Requirements Document (BRD) & Software Requirements Specification (SRS)

**Document ID:** `LT-P2-BRD-SRS-01`  
**Phase:** Phase 2 — Requirements & Process Modelling  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-1-initiation/01-project-charter.md`–`04-jira-setup-guide.md`

---

## 1. Business Requirements Document (BRD) Summary

### 1.1 Business Context & Purpose
**LankaTrade Solutions** supplies electronics, office equipment, and business supplies to B2B clients across Sri Lanka. This BRD/SRS translates the 8 operational pain points (`PP-01`–`PP-08`) and 7 business objectives (`OBJ-01`–`OBJ-07`) identified in Phase 1 into verifiable software requirements.

### 1.2 High-Level Business Requirements (BR)

| BR ID | Business Requirement | Linked Pain Points | Linked Objective |
| :--- | :--- | :--- | :--- |
| **BR-01** | Centralize B2B lead intake, account/contact profiles, and wholesale product pricing in **`LKR`**. | PP-01, PP-03 | OBJ-01, OBJ-02 |
| **BR-02** | Enforce structured lead qualification so only **`QUALIFIED`** leads convert atomically into Opportunities. | PP-02 | OBJ-01 |
| **BR-03** | Require complete closure data (`dealValue` + `wonLostDate` for `WON`; `lostReason` for `LOST`) to stabilize `LKR` forecasting. | PP-03, PP-04 | OBJ-02 |
| **BR-04** | Track sales follow-up tasks with mandatory `completedAt` timestamps upon completion. | PP-05 | OBJ-03 |
| **BR-05** | Enforce backend RBAC (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`) and block `isActive: false` users from logging in. | PP-06 | OBJ-04 |
| **BR-06** | Preserve historical reporting via soft-deletion (`isActive: false`) and record all critical state changes in `audit_logs`. | PP-07 | OBJ-04, OBJ-05 |
| **BR-07** | Accelerate client outreach safely via a zero-API-key deterministic local AI template engine (with optional backend-only LLM hook) gated by mandatory human approval. | PP-08 | OBJ-06 |

---

## 2. System Actors & Role Boundaries (SRS Context)

| Role Identifier | Organizational Persona | Scope of Authority |
| :--- | :--- | :--- |
| **`ADMIN`** | IT & Systems Lead (*Kasun Perera*) | Full system administration: user provisioning, role assignment, user/record soft-deactivation (`isActive: false`), full CRM CRUD, audit log inspection, AI drafting/approval. |
| **`SALES_MANAGER`** | Head of Sales (*Dilani Jayawardena*) | Team-wide sales oversight: view/manage all leads, opportunities, accounts, contacts, tasks, and products; approve/reassign deals; inspect `audit_logs` and Recharts executive analytics. Cannot alter `ADMIN` user governance/system accounts unless explicitly permitted. |
| **`SALES_REPRESENTATIVE`** | Senior / Junior Sales Reps (*Nalin Fernando*, *Amaya Silva*) | Operational sales execution: manage assigned leads, convert `QUALIFIED` leads, manage assigned opportunities and tasks, view active catalog (`LKR`), generate and explicitly approve AI drafts for their assigned records. Cannot deactivate users, view system-wide `audit_logs`, or access unassigned private admin functions. |

---

## 3. Functional Requirements Catalogue (Modules A–H)

All functional requirements below carry a unique `FR-xxx` ID and map to Phase 1 Jira requirement IDs (`REQ-*`).

### Module A: Authentication, RBAC & User Governance (`EPIC-01` / `REQ-AUTH-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-001** | `REQ-AUTH-01` | Users shall authenticate via email and password against the backend `/api/auth/login` endpoint. | Passwords must be verified against `bcrypt` hashes; JWT issued via HTTP-only cookie or `Authorization: Bearer` token using `dotenv` secret. | Must |
| **FR-002** | `REQ-AUTH-02` | The system shall reject authentication and API access for any user whose `isActive` flag is `false`. | Login must return `401`/`403` for `isActive: false`; auth middleware must re-verify `isActive` on protected requests. | Must |
| **FR-003** | `REQ-AUTH-03` | The backend shall enforce Role-Based Access Control (RBAC) across all protected routes for `ADMIN`, `SALES_MANAGER`, and `SALES_REPRESENTATIVE`. | Unauthorized roles receive `403 Forbidden`; unauthenticated requests receive `401 Unauthorized`. | Must |
| **FR-004** | `REQ-AUTH-04` | `ADMIN` users shall create new user accounts, update user roles, and deactivate/reactivate users (`isActive`). | Never hard-delete users; password input validated with Zod; role/status mutations write to `audit_logs`. | Must |
| **FR-005** | `REQ-AUTH-05` | The frontend shall provide login, logout, current-user session hydration (`/api/auth/me`), and role-aware navigation guards. | UI guards mirror backend permissions for UX; backend remains authoritative boundary. | Must |

### Module B: B2B Customer Accounts & Contacts (`EPIC-02` / `REQ-ACCT-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-006** | `REQ-ACCT-01` | Authorized users shall create, view, search, and update B2B Customer Account records (company name, industry, BR/tax ref, phone, address, assigned owner). | Inputs validated via Zod; supports Sri Lankan corporate/SME/reseller segments. | Must |
| **FR-007** | `REQ-ACCT-01` | Authorized users shall create, view, and update Contact records linked to a Customer Account (name, job title, email, phone, primary contact flag). | Each Contact belongs to an Account; email/phone formats validated via Zod. | Must |
| **FR-008** | `REQ-ACCT-01` | Authorized users (`ADMIN`, `SALES_MANAGER`) shall deactivate (soft-delete) Accounts and Contacts by setting `isActive: false`. | Hard-deletion is prohibited; deactivated records are excluded from active dropdowns while preserved for historical opportunities; writes `audit_logs`. | Must |
| **FR-009** | `REQ-ACCT-02` | `SALES_REPRESENTATIVE` users shall view and update accounts/contacts assigned to them (or active shared directory per RBAC policy), while unauthorized edits return `403`. | Record-level ownership checked in backend service layer. | Must |

### Module C: Wholesale Product Catalog & `LKR` Pricing (`EPIC-03` / `REQ-PROD-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-010** | `REQ-PROD-01` | `ADMIN` and `SALES_MANAGER` users shall create and update wholesale Products across categories (`Electronics`, `Office Equipment`, `Business Supplies`). | SKU must be unique; unit price stored in **`LKR`** (`currency` defaults to `'LKR'`) and validated as positive decimal/numeric via Zod. | Must |
| **FR-011** | `REQ-PROD-01` | All authenticated active users shall browse and filter active Products in `LKR`. | Default listing displays active (`isActive: true`) items formatted in `LKR`. | Must |
| **FR-012** | `REQ-PROD-01` | `ADMIN` and `SALES_MANAGER` users shall soft-delete discontinued Products (`isActive: false`). | Preserves historical Opportunity line/reference integrity; writes `audit_logs`. | Must |

### Module D: Lead Management & Transactional Conversion (`EPIC-04` / `REQ-LEAD-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-013** | `REQ-LEAD-01` | Authorized users shall capture and update Leads (company name, contact name, email/phone, source, estimated value in `LKR`, status, assigned rep). | Valid lead statuses: `NEW`, `CONTACTED`, `QUALIFIED`, `UNQUALIFIED`, `CONVERTED`. Default currency `LKR`. | Must |
| **FR-014** | `REQ-LEAD-01` | `SALES_MANAGER` and `ADMIN` shall assign or reassign Leads to active `SALES_REPRESENTATIVE` users. | Cannot assign lead to an `isActive: false` user; reassignment writes to `audit_logs`. | Must |
| **FR-015** | `REQ-LEAD-02` | The system shall allow Lead-to-Opportunity conversion **only** when the Lead status is `QUALIFIED`. | Attempting to convert `NEW`, `CONTACTED`, `UNQUALIFIED`, or already `CONVERTED` leads must fail with `400`/`409`. | Must |
| **FR-016** | `REQ-LEAD-02` | Lead conversion shall execute inside a **Prisma `$transaction`** that atomically creates/links Account & Contact (if needed), creates the new Opportunity (`LKR`), sets Lead status to `CONVERTED` (linking converted references/timestamp), and writes `audit_logs`. | All database writes succeed together or roll back completely on error. | Must |

### Module E: Opportunity Pipeline & Deal Closure (`EPIC-05` / `REQ-OPP-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-017** | `REQ-OPP-01` | Authorized users shall view and advance Opportunities through active pipeline stages (`PROSPECTING`, `PROPOSAL_SENT`, `NEGOTIATION`, `WON`, `LOST`) with `LKR` values. | Currency defaults to `LKR`; stage transitions validated by Zod and service rules. | Must |
| **FR-018** | `REQ-OPP-01` | Transitioning an Opportunity to `WON` shall require a valid positive `dealValue` (`LKR`) and a `wonLostDate`. | Backend Zod `.superRefine()` and service validation reject `WON` updates missing either field; writes `audit_logs`. | Must |
| **FR-019** | `REQ-OPP-01` | Transitioning an Opportunity to `LOST` shall require a non-empty `lostReason` (and record `wonLostDate` if provided or defaulted on closure). | Backend rejects `LOST` updates without `lostReason`; writes `audit_logs`. | Must |
| **FR-020** | `REQ-OPP-01` | `ADMIN` and `SALES_MANAGER` users shall soft-delete invalid/cancelled Opportunities (`isActive: false`). | Soft-deleted opportunities excluded from active pipeline metrics while retained for audit/history; writes `audit_logs`. | Must |

### Module F: Task Management & Follow-Up Tracking (`EPIC-06` / `REQ-TASK-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-021** | `REQ-TASK-01` | Authorized users shall create and update follow-up Tasks (`title`, `description`, `dueDate`, `priority`, `status`: `PENDING` / `IN_PROGRESS` / `COMPLETED` / `CANCELLED`) linked to a Lead, Opportunity, or Account. | At least one owner (`assignedToId`) must be an active user; validated via Zod. | Must |
| **FR-022** | `REQ-TASK-01` | Transitioning a Task to `COMPLETED` shall require and persist a `completedAt` timestamp. | If client submits `COMPLETED` without `completedAt` (or server sets/validates `completedAt`), backend guarantees `completedAt` is non-null upon persistence (or enforces explicit `completedAt` validation per API contract); writes `audit_logs`. | Must |
| **FR-023** | `REQ-TASK-02` | Users shall filter tasks by status, due date (e.g., overdue, due today, upcoming), and assignee (scoped by RBAC). | `SALES_REPRESENTATIVE` sees assigned tasks; `SALES_MANAGER` and `ADMIN` see team-wide tasks. | Must |

### Module G: Audit Logging & Historical Analytics (`EPIC-07` & `EPIC-08` / `REQ-AUD-*`, `REQ-DASH-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-024** | `REQ-AUD-01` | The system shall write an immutable record to `audit_logs` for every critical state change (user login blocks/role/status changes, soft-deletions, lead qualification & conversion, opportunity `WON`/`LOST` closures, task completion, AI draft approvals). | Record captures `actorId`, `action`, `entityType`, `entityId`, `previousState`/`newState` (JSON metadata), and `createdAt`. | Must |
| **FR-025** | `REQ-AUD-02` | `ADMIN` and `SALES_MANAGER` users shall query and inspect `audit_logs` via API and UI filters (by entity type, actor, action, date range). | `SALES_REPRESENTATIVE` requests to `audit_logs` endpoint must return `403 Forbidden`. | Must |
| **FR-026** | `REQ-DASH-01` | The system shall provide aggregated analytics endpoints and Recharts dashboards displaying: total pipeline value (`LKR`), won revenue (`LKR`), pipeline by stage, lead conversion funnel, lost-reason breakdown, and task completion metrics. | Metrics respect RBAC scoping (team-wide for `ADMIN`/`SALES_MANAGER`; personal for `SALES_REPRESENTATIVE`) and exclude soft-deleted (`isActive: false`) records from active open pipeline while preserving historical closed `WON`/`LOST` totals per reporting rules. | Must |

### Module H: AI-Assisted Communication Drafting (`EPIC-09` / `REQ-AI-*`)

| FR ID | Jira Req ID | Requirement Description | Business Rule / Validation | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **FR-027** | `REQ-AI-01` | Authorized users shall generate contextual B2B communication drafts (follow-up email, quote check-in, qualification outreach) for a Lead or Opportunity using a **deterministic local template engine** by default. | Must work offline with **zero paid API keys**; populates `LKR` values, client contact name, and product/deal context cleanly. | Must |
| **FR-028** | `REQ-AI-01` | The backend may optionally invoke an external LLM provider **only** via backend environment configuration, falling back seamlessly to the local template engine if unconfigured or unavailable. | Provider API keys must never appear in frontend bundles, responses, or client code. | Should |
| **FR-029** | `REQ-AI-02` | Every generated AI draft shall enter a `DRAFT` / `PENDING_APPROVAL` state and **must require explicit human review/approval** (`approvedById`, `approvedAt`) before being marked `APPROVED` / `SENT`. | Unapproved drafts cannot transition directly to `SENT`; approval and send-marking actions write to `audit_logs`. | Must |

---

## 4. Non-Functional Requirements Catalogue (`NFR-001` Onward)

| NFR ID | Category | Requirement Description | Verification Method |
| :--- | :--- | :--- | :--- |
| **NFR-001** | **Security (Authentication)** | All user passwords shall be hashed using `bcrypt` with a minimum cost factor of `10` (`saltRounds >= 10`); plaintext passwords must never be stored or logged. | Code inspection + Vitest auth service test. |
| **NFR-002** | **Security (Tokens & Secrets)** | JWT signing secrets, database URLs, and optional LLM keys shall be loaded exclusively from `.env` via `dotenv` and never committed to source control. | Repository scan + `.env.example` check. |
| **NFR-003** | **Security (RBAC & Input Validation)** | Every API endpoint must validate request params, query, and body using **Zod** schemas and enforce RBAC middleware before executing controller/service logic. | Supertest negative tests (`400`, `401`, `403`). |
| **NFR-004** | **Data Integrity (ACID)** | Multi-step business operations—specifically Lead-to-Opportunity conversion and associated `audit_logs` writes—must execute within PostgreSQL ACID transactions via Prisma `$transaction`. | Supertest concurrency/failure rollback tests. |
| **NFR-005** | **Auditability & Compliance** | `audit_logs` records shall be append-only (no `UPDATE` or `DELETE` endpoints exposed) and business entities shall use `isActive: false` soft-deletion to preserve historical `LKR` reporting. | API route inspection + Supertest assertions. |
| **NFR-006** | **Performance** | Standard CRUD and filtered list API endpoints shall respond in `< 300 ms` under local simulated dataset loads (up to 1,000 records); dashboard aggregation queries shall respond in `< 500 ms`. | Local API timing checks / Prisma query indexing. |
| **NFR-007** | **Usability & Accessibility** | The React + Tailwind CSS UI shall render cleanly on desktop (`1280×800+`) and tablet viewports, format all monetary values explicitly in `LKR` (e.g., `LKR 250,000.00`), and display actionable validation messages for business-rule errors. | Playwright E2E UI checks + manual review. |
| **NFR-008** | **Maintainability & Type Safety** | Both frontend and backend shall use strict TypeScript (`strict: true`), modular layered architecture (Routes → Controllers → Services → Prisma), and shared clean error handling. | `tsc --noEmit` build check in CI/local verification. |
| **NFR-009** | **Testability & Zero-Cost Portability** | The entire application and test suite (Vitest, Supertest, Playwright) must run locally against PostgreSQL with zero paid third-party subscriptions or external AI API keys required. | Clean environment setup & full test suite run. |
| **NFR-010** | **Reliability (AI Fallback)** | If an optional backend LLM call fails, times out, or is disabled, the AI drafting service shall fall back deterministically to the local template engine with zero unhandled exceptions. | Vitest unit test mocking LLM failure/disabled env. |
