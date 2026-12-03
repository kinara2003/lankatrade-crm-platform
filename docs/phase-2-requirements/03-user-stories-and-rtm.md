# Agile User Stories & Requirements Traceability Matrix (RTM)

**Document ID:** `LT-P2-STORIES-RTM-03`  
**Phase:** Phase 2 — Requirements & Process Modelling  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-1-initiation/04-jira-setup-guide.md`, `docs/phase-2-requirements/01-brd-and-srs.md`

---

## 1. Agile User Stories & Gherkin Acceptance Criteria (Modules A–H)

### Module A: Authentication, RBAC & User Governance (`EPIC-01`)

#### `US-001` — Secure Login & Active Account Enforcement
> **As** a LankaTrade CRM user,  
> **I want** to log in securely with my email and password,  
> **So that** only active, authorized staff can access company CRM data.

```gherkin
Feature: User Authentication and Inactive User Blocking

  Scenario: Active user logs in with valid credentials
    Given a user exists with email "nalin@lankatrade.lk", a valid bcrypt password hash, role "SALES_REPRESENTATIVE", and isActive true
    When the user submits a POST request to "/api/auth/login" with valid credentials
    Then the API responds with HTTP 200 and issues a signed JWT
    And the response includes the user profile without the password hash

  Scenario: Inactive user attempts to log in
    Given a user exists with email "former.rep@lankatrade.lk" and isActive false
    When the user submits a POST request to "/api/auth/login" with otherwise valid credentials
    Then the API rejects the login with HTTP 401 or 403
    And an audit_logs entry is recorded for the blocked authentication attempt

  Scenario: Deactivated user attempts to reuse an existing JWT
    Given a user logged in earlier with a valid JWT
    And an ADMIN subsequently sets that user's isActive flag to false
    When the deactivated user calls any protected endpoint with the old JWT
    Then the auth middleware rejects the request with HTTP 401 or 403
```

#### `US-002` — Backend RBAC Enforcement & Admin User Management
> **As** an `ADMIN` (*Kasun Perera*),  
> **I want** to provision users, assign roles (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`), and deactivate users (`isActive: false`),  
> **So that** access permissions match staff responsibilities and historical ownership remains intact.

```gherkin
Feature: Admin User Governance and Backend RBAC

  Scenario: ADMIN creates a new Sales Representative
    Given I am authenticated as an active ADMIN
    When I send a POST request to "/api/users" with name, email, password, and role "SALES_REPRESENTATIVE"
    Then the user password is stored as a bcrypt hash
    And the response returns HTTP 201 with isActive true
    And an audit_logs record is created for USER_CREATED

  Scenario: SALES_REPRESENTATIVE attempts to create or deactivate a user
    Given I am authenticated as an active SALES_REPRESENTATIVE
    When I send a POST request to "/api/users" or PATCH "/api/users/:id/deactivate"
    Then the RBAC middleware rejects the request with HTTP 403 Forbidden

  Scenario: ADMIN deactivates a user instead of hard-deleting
    Given I am authenticated as an active ADMIN
    When I deactivate an existing user via the user deactivation endpoint
    Then the user record remains in PostgreSQL with isActive set to false
    And an audit_logs entry records the previous and new isActive state
```

---

### Module B: B2B Customer Accounts & Contacts (`EPIC-02`)

#### `US-003` — Manage B2B Wholesale Accounts & Contacts
> **As** a `SALES_REPRESENTATIVE` (*Nalin Fernando*),  
> **I want** to create and update Sri Lankan corporate Accounts and their Contacts,  
> **So that** all wholesale client details and decision-makers are centralized.

```gherkin
Feature: B2B Account and Contact Management

  Scenario: Sales Representative creates a new Account and primary Contact
    Given I am authenticated as an active SALES_REPRESENTATIVE
    When I create an Account "Ceylon Tech Printers (Pvt) Ltd" with valid Zod-checked fields
    And I add Contact "Ruwan Wijesinghe" with a valid email and phone number
    Then both records persist with isActive true and ownerId set appropriately

  Scenario: Sales Representative attempts to edit another rep's unassigned private account
    Given Account A is assigned to "Amaya Silva"
    And I am authenticated as "Nalin Fernando" (SALES_REPRESENTATIVE)
    When I attempt to PATCH Account A
    Then the backend responds with HTTP 403 Forbidden
```

#### `US-004` — Soft-Delete Inactive Accounts & Contacts
> **As** a `SALES_MANAGER` (*Dilani Jayawardena*),  
> **I want** to deactivate obsolete customer Accounts (`isActive: false`) instead of deleting them,  
> **So that** historical `LKR` deals tied to those accounts remain accurate in reports.

```gherkin
Feature: Soft-Deletion of Accounts and Contacts

  Scenario: Sales Manager deactivates an inactive wholesale Account
    Given an active Account exists with linked historical Opportunities
    And I am authenticated as an active SALES_MANAGER
    When I trigger deactivation on that Account
    Then the Account remains in the database with isActive false
    And historical Opportunities linked to that Account remain queryable
    And an audit_logs record is written for ACCOUNT_DEACTIVATED
```

---

### Module C: Wholesale Product Catalog & `LKR` Pricing (`EPIC-03`)

#### `US-005` — Maintain `LKR` Product Catalog with Soft-Delete
> **As** a `SALES_MANAGER` (*Dilani Jayawardena*),  
> **I want** to manage Electronics, Office Equipment, and Business Supplies SKUs priced in `LKR` and soft-delete discontinued items,  
> **So that** sales reps quote standardized Sri Lankan Rupee prices without breaking past deal references.

```gherkin
Feature: Wholesale Product Catalog in LKR

  Scenario: Manager adds a new wholesale product in LKR
    Given I am authenticated as an active SALES_MANAGER
    When I create Product SKU "LT-PRT-402" ("Laser Multifunction Printer") in category "Office Equipment" with unitPrice 185000
    Then the product is stored with currency "LKR" and isActive true

  Scenario: Manager discontinues a product via soft-delete
    Given Product "LT-PRT-402" exists with isActive true
    When I deactivate Product "LT-PRT-402"
    Then the product is marked isActive false (not removed from PostgreSQL)
    And active catalog dropdowns exclude "LT-PRT-402"
    And an audit_logs entry is created for PRODUCT_DEACTIVATED
```

---

### Module D: Lead Management & Transactional Conversion (`EPIC-04`)

#### `US-006` — Lead Intake & Qualification Progression
> **As** a `SALES_REPRESENTATIVE` (*Amaya Silva*),  
> **I want** to log B2B inquiries as Leads with estimated `LKR` values and update their qualification status,  
> **So that** management knows which inquiries are vetted for the sales pipeline.

```gherkin
Feature: Lead Lifecycle and Qualification

  Scenario: Representative creates a new Lead with default LKR currency
    Given I am authenticated as an active SALES_REPRESENTATIVE
    When I create a Lead for "Kandy Stationery Mart" with estimatedValue 450000
    Then the Lead is saved with status "NEW" and currency "LKR"

  Scenario: Representative qualifies a Lead after discovery call
    Given a Lead exists in status "CONTACTED" assigned to me
    When I update the Lead status to "QUALIFIED"
    Then the Lead status updates to "QUALIFIED"
    And an audit_logs record captures the status transition
```

#### `US-007` — Atomic Conversion of `QUALIFIED` Leads Only
> **As** a `SALES_REPRESENTATIVE` (*Nalin Fernando*),  
> **I want** to convert a `QUALIFIED` Lead into an Opportunity in one step,  
> **So that** the client Account, Contact, and `LKR` Opportunity are created cleanly without duplicate data entry.

```gherkin
Feature: Transactional Lead-to-Opportunity Conversion

  Scenario: Successfully convert a QUALIFIED Lead inside a Prisma $transaction
    Given Lead L1 is assigned to me and has status "QUALIFIED"
    When I submit a POST request to "/api/leads/L1/convert"
    Then inside a single Prisma $transaction:
      | Action                                                     |
      | Create or link Account and Contact records                 |
      | Create Opportunity in stage "PROSPECTING" with currency LKR|
      | Update Lead L1 status to "CONVERTED"                       |
      | Write an audit_logs entry for LEAD_CONVERTED               |
    And the API returns HTTP 201 with the created Opportunity

  Scenario: Reject conversion for non-QUALIFIED Lead
    Given Lead L2 has status "NEW" (or "CONTACTED", "UNQUALIFIED", or "CONVERTED")
    When I submit a POST request to "/api/leads/L2/convert"
    Then the API rejects the request with HTTP 400 or 409
    And no Opportunity, Account, or Contact records are created

  Scenario: Roll back entire conversion if transaction step fails
    Given Lead L1 has status "QUALIFIED"
    And a simulated database error occurs during Opportunity creation inside $transaction
    When I submit a POST request to "/api/leads/L1/convert"
    Then PostgreSQL rolls back all writes
    And Lead L1 remains in status "QUALIFIED"
```

---

### Module E: Opportunity Pipeline & Deal Closure (`EPIC-05`)

#### `US-008` — Enforce `WON` and `LOST` Closure Business Rules
> **As** a `SALES_MANAGER` (*Dilani Jayawardena*),  
> **I want** the system to enforce `dealValue` + `wonLostDate` on `WON` deals and `lostReason` on `LOST` deals,  
> **So that** `LKR` revenue forecasts and competitive loss reports are 100% complete.

```gherkin
Feature: Opportunity Closure Validation Rules

  Scenario: Reject marking Opportunity as WON without dealValue or wonLostDate
    Given an active Opportunity O1 in stage "NEGOTIATION"
    When a user submits a transition to stage "WON" without dealValue or without wonLostDate
    Then the API rejects the request with HTTP 400 Validation Error
    And Opportunity O1 remains in stage "NEGOTIATION"

  Scenario: Successfully close Opportunity as WON with LKR dealValue and wonLostDate
    Given an active Opportunity O1 in stage "NEGOTIATION"
    When a user submits stage "WON", dealValue 1250000, and wonLostDate "2026-12-01"
    Then Opportunity O1 persists with stage "WON", currency "LKR", dealValue 1250000, and wonLostDate
    And an audit_logs entry records OPPORTUNITY_WON

  Scenario: Reject marking Opportunity as LOST without lostReason
    Given an active Opportunity O2 in stage "PROPOSAL_SENT"
    When a user submits stage "LOST" with an empty or missing lostReason
    Then the API rejects the request with HTTP 400 Validation Error

  Scenario: Successfully close Opportunity as LOST with lostReason
    Given an active Opportunity O2 in stage "PROPOSAL_SENT"
    When a user submits stage "LOST" and lostReason "Competitor offered 60-day credit terms"
    Then Opportunity O2 persists with stage "LOST" and the specified lostReason
    And an audit_logs entry records OPPORTUNITY_LOST
```

---

### Module F: Task Management & Follow-Up Tracking (`EPIC-06`)

#### `US-009` — Follow-Up Task Completion with Mandatory `completedAt`
> **As** a `SALES_REPRESENTATIVE` (*Amaya Silva*),  
> **I want** to manage due-dated follow-up tasks linked to leads and opportunities and mark them `COMPLETED`,  
> **So that** my follow-ups stay on schedule and my completed activities are timestamped accurately.

```gherkin
Feature: Follow-Up Task Lifecycle and completedAt Enforcement

  Scenario: Complete a follow-up task and record completedAt timestamp
    Given Task T1 exists with status "IN_PROGRESS" assigned to me
    When I update Task T1 status to "COMPLETED" (providing or confirming completedAt)
    Then Task T1 persists with status "COMPLETED" and a non-null completedAt timestamp
    And an audit_logs entry is written for TASK_COMPLETED

  Scenario: Reject COMPLETED state if completedAt validation fails
    Given Task T2 exists with status "PENDING"
    When a direct API call attempts to persist status "COMPLETED" while forcing completedAt to null
    Then the validation/service layer rejects the invalid state with HTTP 400
```

---

### Module G: Audit Logging & Historical Analytics (`EPIC-07`, `EPIC-08`)

#### `US-010` — Inspect Immutable Audit Logs
> **As** an `ADMIN` or `SALES_MANAGER`,  
> **I want** to filter and inspect `audit_logs` across all critical state changes,  
> **So that** LankaTrade maintains financial and operational accountability.

```gherkin
Feature: Audit Trail Visibility and Immutability

  Scenario: Manager filters audit logs by entity type and action
    Given critical events have been logged in audit_logs
    And I am authenticated as SALES_MANAGER or ADMIN
    When I request GET "/api/audit-logs?entityType=OPPORTUNITY"
    Then the API returns HTTP 200 with matching immutable audit entries

  Scenario: Sales Representative is denied access to system audit logs
    Given I am authenticated as SALES_REPRESENTATIVE
    When I request GET "/api/audit-logs"
    Then the API returns HTTP 403 Forbidden
```

#### `US-011` — Executive & Sales Pipeline Dashboard in `LKR`
> **As** a `SALES_MANAGER` (*Dilani Jayawardena*),  
> **I want** an interactive Recharts dashboard displaying pipeline stages, `LKR` won revenue, lead conversion funnel, and lost reasons,  
> **So that** I can run weekly sales reviews with the Managing Director using live data.

```gherkin
Feature: Recharts LKR Analytics Dashboard

  Scenario: Manager views team-wide LKR analytics
    Given multiple active, WON, and LOST opportunities exist in PostgreSQL
    And I am authenticated as SALES_MANAGER
    When I navigate to the Analytics Dashboard
    Then Recharts visualizations render LKR totals by pipeline stage, won revenue, lead conversion counts, and lostReason distribution
    And soft-deleted (isActive: false) active-pipeline records are excluded from open pipeline totals
```

---

### Module H: AI-Assisted Communication Drafting (`EPIC-09`)

#### `US-012` — Local Template AI Drafting & Mandatory Human Approval
> **As** a `SALES_REPRESENTATIVE` (*Nalin Fernando*),  
> **I want** to generate a follow-up draft using the built-in local AI template engine and review/approve it before sending,  
> **So that** I save time writing client messages without needing paid API keys or risking unapproved commitments.

```gherkin
Feature: Deterministic AI Drafting and Human-in-the-Loop Approval

  Scenario: Generate outreach draft using deterministic local template engine (zero API keys)
    Given no external LLM API key is configured in ".env"
    And Opportunity O1 exists for "Ceylon Tech Printers" valued at LKR 1250000
    When I request an AI follow-up draft for Opportunity O1
    Then the backend deterministic template engine returns a formatted draft containing the client name and LKR amount
    And the draft is saved with status "PENDING_APPROVAL" (not sent)

  Scenario: Enforce human approval before marking AI draft as sent
    Given an AI draft D1 exists with status "PENDING_APPROVAL"
    When a user attempts to mark D1 as "SENT" without prior human approval
    Then the API rejects the request with HTTP 400 or 409
    When the user reviews, optionally edits, and submits explicit approval for D1
    Then D1 transitions to "APPROVED" with approvedById and approvedAt populated
    And an audit_logs record is created for AI_DRAFT_APPROVED
```

---

## 2. Requirements Traceability Matrix (RTM)

The RTM below guarantees 100% traceability from Phase 2 Functional/Non-Functional Requirements (`FR-*`, `NFR-*`) and Phase 1 Jira Requirements (`REQ-*`) to User Stories (`US-*`), Jira Epics (`EPIC-*`), and Planned Automated Test Cases (`TC-*`).

### 2.1 Functional Requirements Traceability

| FR ID | Phase 1 Req ID | Module | User Story | Jira Epic | Planned Test Case ID(s) | Test Layer |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-001** | `REQ-AUTH-01` | Module A | `US-001` | `EPIC-01` | `TC-UNIT-01`, `TC-API-01`, `TC-E2E-01` | Vitest / Supertest / Playwright |
| **FR-002** | `REQ-AUTH-02` | Module A | `US-001` | `EPIC-01` | `TC-API-02`, `TC-E2E-02` | Supertest / Playwright |
| **FR-003** | `REQ-AUTH-03` | Module A | `US-002` | `EPIC-01` | `TC-API-03`, `TC-API-04` | Supertest |
| **FR-004** | `REQ-AUTH-04` | Module A | `US-002` | `EPIC-01` | `TC-API-05`, `TC-E2E-03` | Supertest / Playwright |
| **FR-005** | `REQ-AUTH-05` | Module A | `US-001`, `US-002` | `EPIC-01` | `TC-E2E-01`, `TC-E2E-04` | Playwright |
| **FR-006** | `REQ-ACCT-01` | Module B | `US-003` | `EPIC-02` | `TC-API-06`, `TC-E2E-05` | Supertest / Playwright |
| **FR-007** | `REQ-ACCT-01` | Module B | `US-003` | `EPIC-02` | `TC-API-07` | Supertest |
| **FR-008** | `REQ-ACCT-01` | Module B | `US-004` | `EPIC-02` | `TC-API-08`, `TC-E2E-06` | Supertest / Playwright |
| **FR-009** | `REQ-ACCT-02` | Module B | `US-003` | `EPIC-02` | `TC-API-09` | Supertest |
| **FR-010** | `REQ-PROD-01` | Module C | `US-005` | `EPIC-03` | `TC-API-10` | Supertest |
| **FR-011** | `REQ-PROD-01` | Module C | `US-005` | `EPIC-03` | `TC-API-11`, `TC-E2E-07` | Supertest / Playwright |
| **FR-012** | `REQ-PROD-01` | Module C | `US-005` | `EPIC-03` | `TC-API-12` | Supertest |
| **FR-013** | `REQ-LEAD-01` | Module D | `US-006` | `EPIC-04` | `TC-API-13`, `TC-E2E-08` | Supertest / Playwright |
| **FR-014** | `REQ-LEAD-01` | Module D | `US-006` | `EPIC-04` | `TC-API-14` | Supertest |
| **FR-015** | `REQ-LEAD-02` | Module D | `US-007` | `EPIC-04` | `TC-UNIT-02`, `TC-API-15`, `TC-E2E-09` | Vitest / Supertest / Playwright |
| **FR-016** | `REQ-LEAD-02` | Module D | `US-007` | `EPIC-04` | `TC-API-16`, `TC-API-17` | Supertest (inc. rollback) |
| **FR-017** | `REQ-OPP-01` | Module E | `US-008` | `EPIC-05` | `TC-API-18`, `TC-E2E-10` | Supertest / Playwright |
| **FR-018** | `REQ-OPP-01` | Module E | `US-008` | `EPIC-05` | `TC-UNIT-03`, `TC-API-19`, `TC-E2E-11` | Vitest / Supertest / Playwright |
| **FR-019** | `REQ-OPP-01` | Module E | `US-008` | `EPIC-05` | `TC-UNIT-04`, `TC-API-20`, `TC-E2E-12` | Vitest / Supertest / Playwright |
| **FR-020** | `REQ-OPP-01` | Module E | `US-008` | `EPIC-05` | `TC-API-21` | Supertest |
| **FR-021** | `REQ-TASK-01` | Module F | `US-009` | `EPIC-06` | `TC-API-22`, `TC-E2E-13` | Supertest / Playwright |
| **FR-022** | `REQ-TASK-01` | Module F | `US-009` | `EPIC-06` | `TC-UNIT-05`, `TC-API-23`, `TC-E2E-14` | Vitest / Supertest / Playwright |
| **FR-023** | `REQ-TASK-02` | Module F | `US-009` | `EPIC-06` | `TC-API-24` | Supertest |
| **FR-024** | `REQ-AUD-01` | Module G | `US-010` | `EPIC-07` | `TC-UNIT-06`, `TC-API-25` | Vitest / Supertest |
| **FR-025** | `REQ-AUD-02` | Module G | `US-010` | `EPIC-07` | `TC-API-26`, `TC-E2E-15` | Supertest / Playwright |
| **FR-026** | `REQ-DASH-01` | Module G | `US-011` | `EPIC-08` | `TC-API-27`, `TC-E2E-16` | Supertest / Playwright |
| **FR-027** | `REQ-AI-01` | Module H | `US-012` | `EPIC-09` | `TC-UNIT-07`, `TC-API-28`, `TC-E2E-17` | Vitest / Supertest / Playwright |
| **FR-028** | `REQ-AI-01` | Module H | `US-012` | `EPIC-09` | `TC-UNIT-08` | Vitest (mocked backend LLM) |
| **FR-029** | `REQ-AI-02` | Module H | `US-012` | `EPIC-09` | `TC-API-29`, `TC-E2E-18` | Supertest / Playwright |

### 2.2 Non-Functional Requirements Traceability

| NFR ID | Category | Linked Epic(s) | Planned Test / Verification ID | Verification Mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **NFR-001** | Security (`bcrypt`) | `EPIC-01` | `TC-UNIT-01`, `TC-SEC-01` | Vitest password hash verification |
| **NFR-002** | Security (`dotenv` / Secrets) | All Epics | `TC-SEC-02` | Config/env inspection & bundle check |
| **NFR-003** | Security (Zod + RBAC) | All Epics | `TC-API-03`, `TC-API-04`, `TC-API-26` | Supertest `400`/`401`/`403` suite |
| **NFR-004** | Data Integrity (`$transaction`) | `EPIC-04`, `EPIC-07` | `TC-API-16`, `TC-API-17` | Supertest atomic commit & rollback tests |
| **NFR-005** | Auditability & Soft-Delete | `EPIC-07` | `TC-API-08`, `TC-API-12`, `TC-API-25` | Verify no hard-delete endpoints & append-only `audit_logs` |
| **NFR-006** | Performance (`< 300ms` / `< 500ms`) | `EPIC-08` | `TC-PERF-01` | API latency & Prisma index verification |
| **NFR-007** | Usability (`LKR` formatting) | All Epics | `TC-E2E-10`, `TC-E2E-16` | Playwright visual/DOM assertions |
| **NFR-008** | Maintainability (Strict TS) | All Epics | `TC-BUILD-01` | `tsc --noEmit` across backend & frontend |
| **NFR-009** | Zero-Cost Local Portability | All Epics | `TC-E2E-01`..`18` | Full local Vitest/Supertest/Playwright run |
| **NFR-010** | AI Fallback Reliability | `EPIC-09` | `TC-UNIT-08` | Vitest fallback test on disabled/failed LLM |
