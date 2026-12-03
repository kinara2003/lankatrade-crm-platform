# REST API Contract Specification: LankaTrade Solutions CRM

**Document ID:** `LT-P4-API-03`  
**Phase:** Phase 4 — Database and System Architecture  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Base URL:** `/api/v1` (or `/api` — standardized JSON envelope)  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-2-requirements/01-brd-and-srs.md`, `docs/phase-4-architecture/02-erd-and-schema-design.md`

---

## 1. API Conventions & Standard Response Envelope

- **Authentication:** Every endpoint (except `POST /api/auth/login` and `GET /api/health`) requires a valid JWT (HTTP-only cookie or `Authorization: Bearer <token>`) **and** an active user (`isActive === true`).
- **Default Currency:** All monetary input/output fields default to **`LKR`**.
- **Success Envelope:** `{ "success": true, "data": <payload>, "meta": <optional pagination> }`
- **Error Envelope:** `{ "success": false, "error": { "code": "<ERROR_CODE>", "message": "<human-readable>", "details": <optional Zod field issues> } }`
- **Standard Error Codes:**
  - `400 Bad Request` — Zod schema or business-rule validation failure (`WON` missing `dealValue`/`wonLostDate`, `LOST` missing `lostReason`, etc.)
  - `401 Unauthorized` — Missing/expired/invalid JWT, bad login credentials, or inactive user login attempt
  - `403 Forbidden` — Insufficient RBAC role, ownership mismatch, or deactivated user token
  - `404 Not Found` — Target UUID does not exist
  - `409 Conflict` — Duplicate `email`/`sku`, converting non-`QUALIFIED` lead, or marking unapproved AI draft `SENT`

---

## 2. Module-by-Module REST API Contract Table (Modules A–H)

### Module A: Authentication, RBAC & User Governance (`EPIC-01`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | None | `200` `{ status: "ok", db: "connected" }` | `503` |
| `POST` | `/api/auth/login` | Public | Body: `{ email: string (email), password: string (min 1) }` | `200` Sets HTTP-only JWT cookie + returns `{ token, user: { id, name, email, role, isActive } }` | `400`, `401` (bad credentials), `403` (`isActive: false` — writes `audit_logs`) |
| `POST` | `/api/auth/logout` | Any Active Role | None | `200` Clears JWT cookie `{ message: "Logged out" }` | `401` |
| `GET` | `/api/auth/me` | Any Active Role | None | `200` `{ id, name, email, role, isActive, lastLoginAt }` | `401`, `403` |
| `GET` | `/api/users` | `ADMIN`, `SALES_MANAGER` *(active assignee lookup)* | Query: `{ role?, isActive?, search? }` | `200` Array of users (excluding `passwordHash`) | `401`, `403` |
| `POST` | `/api/users` | `ADMIN` | Body: `{ name, email, password (min 8), role: Role }` | `201` Created user (hashed via `bcrypt`) + writes `audit_logs` | `400`, `401`, `403`, `409` (email exists) |
| `PATCH` | `/api/users/:id` | `ADMIN` | Params: `{ id: uuid }`; Body: `{ name?, role?, password? }` | `200` Updated user + writes `audit_logs` on role change | `400`, `401`, `403`, `404` |
| `PATCH` | `/api/users/:id/status` | `ADMIN` | Params: `{ id: uuid }`; Body: `{ isActive: boolean }` | `200` Soft-deactivates/reactivates user + writes `audit_logs` | `400` (cannot deactivate self), `401`, `403`, `404` |

### Module B: B2B Customer Accounts, Contacts & Activities (`EPIC-02`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/companies` | Any Active Role *(Rep: own only)* | Query: `{ search?, industry?, isActive? (default true), ownerId?, page?, limit? }` | `200` Paginated companies with contact counts & won `LKR` sum | `401`, `403` |
| `GET` | `/api/companies/:id` | Any Active Role *(Rep: own only)* | Params: `{ id: uuid }` | `200` Company detail + contacts + opportunities + tasks + chronological `activities` | `401`, `403`, `404` |
| `POST` | `/api/companies` | Any Active Role | Body: `{ name, industry, registrationNo?, phone, address?, city?, ownerId? }` | `201` Created company (`isActive: true`) + writes `audit_logs` | `400`, `401`, `403` |
| `PATCH` | `/api/companies/:id` | Any Active Role *(Rep: own only)* | Params: `{ id: uuid }`; Body: partial company fields | `200` Updated company | `400`, `401`, `403`, `404` |
| `PATCH` | `/api/companies/:id/deactivate` | `ADMIN`, `SALES_MANAGER` | Params: `{ id: uuid }` | `200` Sets `isActive: false` (soft-delete) + writes `audit_logs` | `401`, `403`, `404` |
| `GET` | `/api/contacts` | Any Active Role *(Rep: own company)* | Query: `{ companyId?, search?, isActive? }` | `200` List of contacts | `401`, `403` |
| `POST` | `/api/contacts` | Any Active Role *(Rep: own company)* | Body: `{ companyId: uuid, fullName, jobTitle?, email?, phone, isPrimary? }` | `201` Created contact (`isActive: true`) | `400`, `401`, `403`, `404` |
| `PATCH` | `/api/contacts/:id` | Any Active Role *(Rep: own company)* | Params: `{ id: uuid }`; Body: partial contact fields | `200` Updated contact | `400`, `401`, `403`, `404` |
| `PATCH` | `/api/contacts/:id/deactivate` | `ADMIN`, `SALES_MANAGER` | Params: `{ id: uuid }` | `200` Sets `isActive: false` + writes `audit_logs` | `401`, `403`, `404` |
| `GET` | `/api/activities` | Any Active Role *(scoped)* | Query: `{ companyId?, leadId?, opportunityId? }` | `200` Chronological timeline entries (`occurredAt DESC`) | `401`, `403` |
| `POST` | `/api/activities` | Any Active Role *(scoped)* | Body: `{ type: ActivityType, subject, summary?, occurredAt?, companyId?, contactId?, leadId?, opportunityId? }` | `201` Created activity record | `400`, `401`, `403` |

### Module C: Wholesale Product Catalog (`LKR`) (`EPIC-03`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Any Active Role | Query: `{ category?, search?, isActive? (default true) }` | `200` List of products priced in `LKR` | `401`, `403` |
| `POST` | `/api/products` | `ADMIN`, `SALES_MANAGER` | Body: `{ sku, name, category: ProductCategory, unitPrice: number (> 0), currency?: "LKR" }` | `201` Created product (`currency: "LKR"`, `isActive: true`) + `audit_logs` | `400`, `401`, `403`, `409` (duplicate SKU) |
| `PATCH` | `/api/products/:id` | `ADMIN`, `SALES_MANAGER` | Params: `{ id: uuid }`; Body: partial product fields | `200` Updated product | `400`, `401`, `403`, `404`, `409` |
| `PATCH` | `/api/products/:id/deactivate` | `ADMIN`, `SALES_MANAGER` | Params: `{ id: uuid }` | `200` Sets `isActive: false` + writes `audit_logs` | `401`, `403`, `404` |

### Module D: Lead Management & Transactional Conversion (`EPIC-04`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/leads` | Any Active Role *(Rep: own only)* | Query: `{ status?, source?, ownerId?, search?, isActive? }` | `200` Paginated leads with `LKR` estimates | `401`, `403` |
| `POST` | `/api/leads` | Any Active Role | Body: `{ companyName, contactName, email?, phone, source, estimatedValue (>= 0), currency?: "LKR", productId?, ownerId? }` | `201` Created lead (`status: "NEW"`, `currency: "LKR"`) | `400`, `401`, `403` |
| `PATCH` | `/api/leads/:id` | Any Active Role *(Rep: own only; reassign: Manager/Admin)* | Params: `{ id: uuid }`; Body: `{ status?, estimatedValue?, ownerId?, ... }` | `200` Updated lead; writes `audit_logs` on status/owner change | `400`, `401`, `403`, `404` |
| `POST` | `/api/leads/:id/convert` | Any Active Role *(Rep: own only)* | Params: `{ id: uuid }`; Body: `{ existingCompanyId?: uuid, opportunityTitle, estimatedValue (> 0), expectedCloseDate?, productId? }` | `201` Executes Prisma `$transaction` creating Company/Contact/Opportunity (`LKR`), setting Lead `CONVERTED`, writing Activity & `audit_logs` | `400`, `401`, `403`, `404`, `409` (Lead `status !== 'QUALIFIED'` or already converted) |
| `PATCH` | `/api/leads/:id/deactivate` | `ADMIN`, `SALES_MANAGER` | Params: `{ id: uuid }` | `200` Sets `isActive: false` + writes `audit_logs` | `401`, `403`, `404` |

### Module E: Opportunity Pipeline & Closure Rules (`EPIC-05`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/opportunities` | Any Active Role *(Rep: own only)* | Query: `{ stage?, ownerId?, minLkr?, maxLkr?, isActive?, search? }` | `200` Opportunities grouped/listed with `LKR` totals | `401`, `403` |
| `POST` | `/api/opportunities` | Any Active Role | Body: `{ title, companyId: uuid, contactId?, productId?, estimatedValue (> 0), currency?: "LKR", stage?: "PROSPECTING"|"PROPOSAL_SENT"|"NEGOTIATION", expectedCloseDate? }` | `201` Created opportunity (`currency: "LKR"`) | `400`, `401`, `403`, `404` |
| `PATCH` | `/api/opportunities/:id` | Any Active Role *(Rep: own only; reassign: Manager/Admin)* | Params: `{ id: uuid }`; Body: partial fields + Zod `.superRefine()`: if `stage === 'WON'`, **requires `dealValue (> 0)` & `wonLostDate`**; if `stage === 'LOST'`, **requires non-empty `lostReason`** | `200` Updated opportunity; writes `Activity` & `audit_logs` on stage/closure change | `400` (missing `WON`/`LOST` required fields), `401`, `403`, `404` |
| `PATCH` | `/api/opportunities/:id/deactivate` | `ADMIN`, `SALES_MANAGER` | Params: `{ id: uuid }` | `200` Sets `isActive: false` + writes `audit_logs` | `401`, `403`, `404` |

### Module F: Task Management & Follow-Up SLA (`EPIC-06`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | Any Active Role *(Rep: own only)* | Query: `{ status?, filter?: "overdue"|"today"|"upcoming", priority?, assignedToId?, leadId?, opportunityId?, companyId? }` | `200` Tasks with computed `isOverdue` indicator | `401`, `403` |
| `POST` | `/api/tasks` | Any Active Role *(Rep: assign self only)* | Body: `{ title, description?, priority?, dueDate, assignedToId?, companyId?, leadId?, opportunityId? }` | `201` Created task (`status: "PENDING"`) | `400`, `401`, `403` |
| `PATCH` | `/api/tasks/:id` | Any Active Role *(Rep: own only)* | Params: `{ id: uuid }`; Body: `{ title?, status?, priority?, dueDate?, completedAt? }` — **if `status === 'COMPLETED'`, enforces non-null `completedAt` (validated or stamped)** | `200` Updated task with `completedAt`; writes `audit_logs` on `COMPLETED` | `400` (`COMPLETED` missing valid `completedAt`), `401`, `403`, `404` |

### Module G: Audit Logs, Analytics Dashboard & CSV Reports (`EPIC-07`, `EPIC-08`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/audit-logs` | `ADMIN`, `SALES_MANAGER` | Query: `{ entityType?, entityId?, action?, actorId?, from?, to?, page?, limit? }` | `200` Paginated immutable `audit_logs` entries with actor details | `401`, `403` (`SALES_REPRESENTATIVE` denied) |
| `GET` | `/api/dashboard/analytics` | Any Active Role *(Rep: own metrics; Manager/Admin: team or `?ownerId=`)* | Query: `{ range?: "month"|"quarter"|"ytd"|"all", ownerId? }` | `200` `{ kpis: { 9 KPI fields in LKR/%/counts }, charts: { monthlyWonLkr, pipelineByStage, leadFunnel, lostReasons, repPerformance } }` | `401`, `403` |
| `GET` | `/api/reports/export` | Any Active Role *(Rep: personal only)* | Query: `{ reportType: "sales"|"pipeline"|"leads"|"tasks"|"products", from?, to?, ownerId? }` | `200` `text/csv` attachment with `LKR` values | `400`, `401`, `403` |

### Module H: AI-Assisted Communication Drafting (`EPIC-09`)

| Method | Endpoint | Required Role | Request Body / Query Schema (Zod) | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/ai-drafts` | Any Active Role *(Rep: own only)* | Query: `{ status?, leadId?, opportunityId? }` | `200` List of AI communication drafts | `401`, `403` |
| `POST` | `/api/ai-drafts/generate` | Any Active Role *(scoped to Lead/Opp)* | Body: `{ templateType: AiTemplateType, leadId?: uuid, opportunityId?: uuid, customContext? }` | `201` Generates draft via deterministic local template engine (or optional backend LLM with fallback), saved as `status: "PENDING_APPROVAL"` | `400`, `401`, `403`, `404` |
| `PATCH` | `/api/ai-drafts/:id` | Any Active Role *(Rep: own only)* | Params: `{ id: uuid }`; Body: `{ subject?, body? }` | `200` Updates draft text while retaining `PENDING_APPROVAL` (editing resets prior approval if any) | `400`, `401`, `403`, `404` |
| `POST` | `/api/ai-drafts/:id/approve` | Any Active Role *(Rep: own only)* | Params: `{ id: uuid }`; Body: `{ approved: true }` | `200` Transitions `PENDING_APPROVAL` → `APPROVED` with `approvedById` & `approvedAt`; writes `audit_logs` | `400`, `401`, `403`, `404`, `409` |
| `POST` | `/api/ai-drafts/:id/send` | Any Active Role *(Rep: own only)* | Params: `{ id: uuid }` | `200` Transitions `APPROVED` → `SENT` (`sentAt`), logs `Activity` & `audit_logs` | `401`, `403`, `404`, `409` (rejected if not `APPROVED`) |
