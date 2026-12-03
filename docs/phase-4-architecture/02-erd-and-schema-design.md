# Entity-Relationship Diagram (ERD) & Database Schema Design

**Document ID:** `LT-P4-SCHEMA-02`  
**Phase:** Phase 4 — Database and System Architecture  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Database Engine:** PostgreSQL via Prisma ORM  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-2-requirements/01-brd-and-srs.md`

---

## 1. Entity-Relationship Diagram (Mermaid `erDiagram`)

The schema centers on the 8 core operational tables (`users`, `companies`, `contacts`, `leads`, `opportunities`, `tasks`, `activities`, `audit_logs`) plus supporting tables for Module C (`products`) and Module H (`ai_drafts`).

```mermaid
erDiagram
    USERS {
        uuid id PK
        string name
        string email UK
        string password_hash
        enum role
        boolean is_active
        timestamp last_login_at
        timestamp created_at
        timestamp updated_at
    }

    COMPANIES {
        uuid id PK
        string name
        string industry
        string registration_no
        string phone
        string address
        string city
        uuid owner_id FK
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    CONTACTS {
        uuid id PK
        uuid company_id FK
        string full_name
        string job_title
        string email
        string phone
        boolean is_primary
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    PRODUCTS {
        uuid id PK
        string sku UK
        string name
        enum category
        decimal unit_price
        string currency
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    LEADS {
        uuid id PK
        string company_name
        string contact_name
        string email
        string phone
        string source
        decimal estimated_value
        string currency
        enum status
        uuid owner_id FK
        uuid product_id FK
        uuid converted_company_id FK
        uuid converted_contact_id FK
        timestamp converted_at
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    OPPORTUNITIES {
        uuid id PK
        string title
        uuid company_id FK
        uuid contact_id FK
        uuid lead_id FK
        uuid product_id FK
        uuid owner_id FK
        enum stage
        decimal estimated_value
        decimal deal_value
        string currency
        date expected_close_date
        date won_lost_date
        string lost_reason
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    TASKS {
        uuid id PK
        string title
        string description
        enum priority
        enum status
        timestamp due_date
        timestamp completed_at
        uuid assigned_to_id FK
        uuid company_id FK
        uuid lead_id FK
        uuid opportunity_id FK
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    ACTIVITIES {
        uuid id PK
        enum type
        string subject
        string summary
        timestamp occurred_at
        uuid user_id FK
        uuid company_id FK
        uuid contact_id FK
        uuid lead_id FK
        uuid opportunity_id FK
        timestamp created_at
    }

    AI_DRAFTS {
        uuid id PK
        enum template_type
        enum engine_source
        enum status
        string subject
        text body
        uuid created_by_id FK
        uuid approved_by_id FK
        timestamp approved_at
        timestamp sent_at
        uuid lead_id FK
        uuid opportunity_id FK
        timestamp created_at
        timestamp updated_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string action
        string entity_type
        uuid entity_id
        jsonb previous_state
        jsonb new_state
        string ip_address
        timestamp created_at
    }

    USERS ||--o{ COMPANIES : "owns"
    USERS ||--o{ LEADS : "owns"
    USERS ||--o{ OPPORTUNITIES : "owns"
    USERS ||--o{ TASKS : "assigned_to"
    USERS ||--o{ ACTIVITIES : "performs"
    USERS ||--o{ AI_DRAFTS : "authors_or_approves"
    USERS ||--o{ AUDIT_LOGS : "triggers"

    COMPANIES ||--o{ CONTACTS : "employs"
    COMPANIES ||--o{ OPPORTUNITIES : "has"
    COMPANIES ||--o{ TASKS : "relates_to"
    COMPANIES ||--o{ ACTIVITIES : "logs"
    COMPANIES ||--o{ LEADS : "converted_company"

    CONTACTS ||--o{ OPPORTUNITIES : "primary_contact"
    CONTACTS ||--o{ ACTIVITIES : "involves"
    CONTACTS ||--o{ LEADS : "converted_contact"

    PRODUCTS ||--o{ LEADS : "interest_in"
    PRODUCTS ||--o{ OPPORTUNITIES : "quoted_product"

    LEADS ||--o| OPPORTUNITIES : "converts_to"
    LEADS ||--o{ TASKS : "generates"
    LEADS ||--o{ ACTIVITIES : "tracks"
    LEADS ||--o{ AI_DRAFTS : "drafts_for"

    OPPORTUNITIES ||--o{ TASKS : "requires"
    OPPORTUNITIES ||--o{ ACTIVITIES : "tracks"
    OPPORTUNITIES ||--o{ AI_DRAFTS : "drafts_for"
```

---

## 2. Shared PostgreSQL Enums & Conventions

### 2.1 Database Enums (Prisma `enum` Definitions)

| Enum Name | Values | Usage |
| :--- | :--- | :--- |
| **`Role`** | `ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE` | Enforced in backend RBAC middleware (`users.role`). |
| **`ProductCategory`** | `ELECTRONICS`, `OFFICE_EQUIPMENT`, `BUSINESS_SUPPLIES` | LankaTrade's 3 wholesale catalog divisions (`products.category`). |
| **`LeadStatus`** | `NEW`, `CONTACTED`, `QUALIFIED`, `UNQUALIFIED`, `CONVERTED` | Only `QUALIFIED` permits `$transaction` conversion (`leads.status`). |
| **`OpportunityStage`** | `PROSPECTING`, `PROPOSAL_SENT`, `NEGOTIATION`, `WON`, `LOST` | Pipeline stages (`opportunities.stage`). |
| **`TaskPriority`** | `LOW`, `MEDIUM`, `HIGH` | Prioritization for follow-up queues (`tasks.priority`). |
| **`TaskStatus`** | `PENDING`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED` | `COMPLETED` mandates non-null `completed_at` (`tasks.status`). |
| **`ActivityType`** | `CALL`, `EMAIL`, `MEETING`, `NOTE`, `STAGE_CHANGE`, `CONVERSION` | Chronological Company/Lead/Opportunity timeline (`activities.type`). |
| **`AiTemplateType`** | `QUALIFICATION_OUTREACH`, `QUOTE_FOLLOW_UP`, `NEGOTIATION_CHECKIN` | Deterministic local template category (`ai_drafts.template_type`). |
| **`AiEngineSource`** | `LOCAL_TEMPLATE`, `LLM_BACKEND` | Tracks whether local engine or optional backend LLM generated draft. |
| **`AiDraftStatus`** | `PENDING_APPROVAL`, `APPROVED`, `SENT`, `REJECTED` | Enforces human approval before `SENT` transition. |

### 2.2 Global Modeling Standards
- **Primary Keys:** Every table uses `UUID` (`@id @default(uuid())`) to prevent sequential ID enumeration across API endpoints.
- **Snake-Case SQL Mapping:** Prisma models use camelCase TypeScript fields mapped to snake_case PostgreSQL tables/columns (`@@map("audit_logs")`, `@map("is_active")`).
- **Monetary Precision (`LKR`):** All financial columns (`unit_price`, `estimated_value`, `deal_value`) use `Decimal(14, 2)` (`NUMERIC(14,2)`) rather than floating point to prevent rounding drift in `LKR` reporting, paired with `currency` defaulting to `'LKR'`.
- **Soft-Delete Flag (`is_active`):** Business entities include `is_active BOOLEAN NOT NULL DEFAULT true` (never hard-deleted via API) with `onDelete: Restrict` on financial/ownership foreign keys.

---

## 3. Table-by-Table Data Dictionary

### 3.1 `users` (Module A — Auth & Governance)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique user identifier. |
| `name` | `VARCHAR(120)` | NOT NULL | Full display name (e.g., *Dilani Jayawardena*). |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL | Login identifier (case-insensitive normalized). |
| `password_hash` | `VARCHAR(255)` | NOT NULL | `bcrypt` hash (`saltRounds >= 10`). Never serialized in API responses. |
| `role` | `Role` | NOT NULL | `ADMIN`, `SALES_MANAGER`, or `SALES_REPRESENTATIVE`. |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft-deactivation flag; `false` blocks login & JWT verification. |
| `last_login_at` | `TIMESTAMPTZ` | NULLABLE | Updated upon successful authentication. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `UNIQUE(email)`, `INDEX(role, is_active)` — fast login lookup and active rep dropdown filtering.

### 3.2 `companies` (Module B — B2B Wholesale Accounts)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique company identifier. |
| `name` | `VARCHAR(200)` | NOT NULL | Registered B2B client name. |
| `industry` | `VARCHAR(100)` | NOT NULL | Segment (e.g., Corporate, SME, Retail Reseller, Institution). |
| `registration_no` | `VARCHAR(60)` | NULLABLE | Sri Lankan Business Registration (BR) reference. |
| `phone` | `VARCHAR(30)` | NOT NULL | Primary office line. |
| `address` / `city` | `VARCHAR(255)` / `VARCHAR(100)` | NULLABLE | Delivery/billing location (e.g., Colombo, Kandy, Galle). |
| `owner_id` | `UUID` | FK → `users.id` (Restrict), NOT NULL | Assigned account owner. |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft-delete flag preserving historical deals. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `INDEX(owner_id, is_active)`, `INDEX(name)` — supports RBAC-scoped directory views and fast search.

### 3.3 `contacts` (Module B — Decision Makers)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique contact identifier. |
| `company_id` | `UUID` | FK → `companies.id` (Restrict), NOT NULL | Parent B2B company. |
| `full_name` | `VARCHAR(120)` | NOT NULL | Contact person's full name. |
| `job_title` | `VARCHAR(100)` | NULLABLE | Procurement Manager, IT Director, etc. |
| `email` | `VARCHAR(255)` | NULLABLE | Business email. |
| `phone` | `VARCHAR(30)` | NOT NULL | Direct phone/mobile. |
| `is_primary` | `BOOLEAN` | NOT NULL, DEFAULT `false` | Marks primary point of contact for the company. |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft-delete flag. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `INDEX(company_id, is_active)`, `INDEX(email)` — fast loading of active company contacts.

### 3.4 `products` (Module C — Wholesale Catalog in `LKR`)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique product identifier. |
| `sku` | `VARCHAR(60)` | UNIQUE, NOT NULL | Stock Keeping Unit (e.g., `LT-PRT-402`). |
| `name` | `VARCHAR(180)` | NOT NULL | Wholesale product name. |
| `category` | `ProductCategory` | NOT NULL | `ELECTRONICS`, `OFFICE_EQUIPMENT`, `BUSINESS_SUPPLIES`. |
| `unit_price` | `DECIMAL(14,2)` | NOT NULL | Standard wholesale unit price in `LKR`. |
| `currency` | `VARCHAR(3)` | NOT NULL, DEFAULT `'LKR'` | Fixed default currency (`LKR`). |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft-delete flag for discontinued SKUs. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `UNIQUE(sku)`, `INDEX(category, is_active)` — category filtering in catalog and quote context.

### 3.5 `leads` (Module D — Intake & Qualification Gate)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique lead identifier. |
| `company_name` | `VARCHAR(200)` | NOT NULL | Prospective B2B organization name. |
| `contact_name` | `VARCHAR(120)` | NOT NULL | Prospective buyer name. |
| `email` / `phone` | `VARCHAR(255)` / `VARCHAR(30)` | NULLABLE / NOT NULL | Lead contact channels. |
| `source` | `VARCHAR(80)` | NOT NULL | Trade Expo, Referral, Inbound Web, Cold Call. |
| `estimated_value` | `DECIMAL(14,2)` | NOT NULL, DEFAULT `0` | Initial deal estimate in `LKR`. |
| `currency` | `VARCHAR(3)` | NOT NULL, DEFAULT `'LKR'` | Default `LKR`. |
| `status` | `LeadStatus` | NOT NULL, DEFAULT `'NEW'` | Only `QUALIFIED` leads may convert. |
| `owner_id` | `UUID` | FK → `users.id` (Restrict), NOT NULL | Assigned Sales Rep / Manager. |
| `product_id` | `UUID` | FK → `products.id` (SetNull), NULLABLE | Primary wholesale product interest. |
| `converted_company_id` | `UUID` | FK → `companies.id` (SetNull), NULLABLE | Set atomically during `$transaction` conversion. |
| `converted_contact_id` | `UUID` | FK → `contacts.id` (SetNull), NULLABLE | Set atomically during `$transaction` conversion. |
| `converted_at` | `TIMESTAMPTZ` | NULLABLE | Timestamp of `$transaction` conversion. |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft-delete flag. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `INDEX(owner_id, status, is_active)`, `INDEX(status, is_active)` — powers status tabs (`QUALIFIED`, `NEW`) and rep-scoped lists.

### 3.6 `opportunities` (Module E — Pipeline & Closure Rules)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique opportunity identifier. |
| `title` | `VARCHAR(200)` | NOT NULL | Deal title (e.g., `"Q4 Office Printer Rollout"`). |
| `company_id` | `UUID` | FK → `companies.id` (Restrict), NOT NULL | Linked B2B account. |
| `contact_id` | `UUID` | FK → `contacts.id` (SetNull), NULLABLE | Primary deal contact. |
| `lead_id` | `UUID` | FK → `leads.id` (Restrict), UNIQUE, NULLABLE | Guarantees 1-to-1 idempotency if created via Lead conversion. |
| `product_id` | `UUID` | FK → `products.id` (SetNull), NULLABLE | Primary quoted wholesale product line. |
| `owner_id` | `UUID` | FK → `users.id` (Restrict), NOT NULL | Responsible deal owner. |
| `stage` | `OpportunityStage` | NOT NULL, DEFAULT `'PROSPECTING'` | Pipeline stage (`PROSPECTING`..`WON`/`LOST`). |
| `estimated_value` | `DECIMAL(14,2)` | NOT NULL | Forecast deal amount in `LKR`. |
| `deal_value` | `DECIMAL(14,2)` | NULLABLE | **Required when `stage = WON`** (`LKR`). |
| `currency` | `VARCHAR(3)` | NOT NULL, DEFAULT `'LKR'` | Default `LKR`. |
| `expected_close_date` | `DATE` | NULLABLE | Forecast closing date. |
| `won_lost_date` | `DATE` | NULLABLE | **Required when `stage = WON`** (also recorded on `LOST` closure). |
| `lost_reason` | `TEXT` | NULLABLE | **Required when `stage = LOST`**. |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft-delete flag preserving historical `WON`/`LOST` figures. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `UNIQUE(lead_id)` (prevents double conversion of the same lead at DB level!), `INDEX(owner_id, stage, is_active)`, `INDEX(stage, won_lost_date)` — accelerates Kanban board grouping and Recharts monthly `LKR` revenue aggregations.

### 3.7 `tasks` (Module F — Follow-Up SLA Tracking)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique task identifier. |
| `title` | `VARCHAR(200)` | NOT NULL | Actionable task title. |
| `description` | `TEXT` | NULLABLE | Detailed follow-up instructions. |
| `priority` | `TaskPriority` | NOT NULL, DEFAULT `'MEDIUM'` | `LOW`, `MEDIUM`, `HIGH`. |
| `status` | `TaskStatus` | NOT NULL, DEFAULT `'PENDING'` | `PENDING`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`. |
| `due_date` | `TIMESTAMPTZ` | NOT NULL | Target SLA deadline (drives Overdue highlights). |
| `completed_at` | `TIMESTAMPTZ` | NULLABLE | **Required when `status = COMPLETED`**. |
| `assigned_to_id` | `UUID` | FK → `users.id` (Restrict), NOT NULL | Responsible active user. |
| `company_id` / `lead_id` / `opportunity_id` | `UUID` | FKs (SetNull), NULLABLE | Contextual CRM entity link(s). |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `true` | Soft-delete flag. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `INDEX(assigned_to_id, status, due_date)`, `INDEX(opportunity_id)`, `INDEX(lead_id)` — enables sub-millisecond overdue task queries (`status IN ('PENDING','IN_PROGRESS') AND due_date < NOW()`).

### 3.8 `activities` (Module B/D/E — Chronological CRM Timeline)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique activity identifier. |
| `type` | `ActivityType` | NOT NULL | `CALL`, `EMAIL`, `MEETING`, `NOTE`, `STAGE_CHANGE`, `CONVERSION`. |
| `subject` | `VARCHAR(200)` | NOT NULL | Short timeline headline. |
| `summary` | `TEXT` | NULLABLE | Detailed interaction notes. |
| `occurred_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Timestamp displayed on Company Detail timeline. |
| `user_id` | `UUID` | FK → `users.id` (Restrict), NOT NULL | User who logged/performed the activity. |
| `company_id` / `contact_id` / `lead_id` / `opportunity_id` | `UUID` | FKs (SetNull), NULLABLE | Linked CRM entity context. |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | Record creation timestamp. |

- **Indexes:** `INDEX(company_id, occurred_at DESC)`, `INDEX(opportunity_id, occurred_at DESC)`, `INDEX(lead_id, occurred_at DESC)` — renders Company/Deal activity timelines in descending chronological order without full-table scans.

### 3.9 `ai_drafts` (Module H — Human-in-the-Loop AI Outreach)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique draft identifier. |
| `template_type` | `AiTemplateType` | NOT NULL | Template selected (`QUOTE_FOLLOW_UP`, etc.). |
| `engine_source` | `AiEngineSource` | NOT NULL, DEFAULT `'LOCAL_TEMPLATE'` | `LOCAL_TEMPLATE` (default) or `LLM_BACKEND`. |
| `status` | `AiDraftStatus` | NOT NULL, DEFAULT `'PENDING_APPROVAL'` | Must transition to `APPROVED` before `SENT`. |
| `subject` / `body` | `VARCHAR(255)` / `TEXT` | NOT NULL | Editable communication content. |
| `created_by_id` | `UUID` | FK → `users.id` (Restrict), NOT NULL | User who generated the draft. |
| `approved_by_id` | `UUID` | FK → `users.id` (Restrict), NULLABLE | User who explicitly approved the draft. |
| `approved_at` | `TIMESTAMPTZ` | NULLABLE | Human approval timestamp. |
| `sent_at` | `TIMESTAMPTZ` | NULLABLE | Recorded only after `APPROVED`. |
| `lead_id` / `opportunity_id` | `UUID` | FKs (SetNull), NULLABLE | Target Lead or Opportunity. |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | NOT NULL | Audit timestamps. |

- **Indexes:** `INDEX(status, created_by_id)`, `INDEX(opportunity_id)`, `INDEX(lead_id)` — powers the Pending AI Draft Approvals KPI and entity drawers.

### 3.10 `audit_logs` (Module G — Immutable Compliance Trail)
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique audit event identifier. |
| `actor_id` | `UUID` | FK → `users.id` (Restrict), NULLABLE | User triggering event (`NULL` only for failed login on unknown email). |
| `action` | `VARCHAR(80)` | NOT NULL | Standardized verb (`LOGIN_BLOCKED`, `USER_DEACTIVATED`, `LEAD_CONVERTED`, `OPPORTUNITY_WON`, `OPPORTUNITY_LOST`, `TASK_COMPLETED`, `AI_DRAFT_APPROVED`, `RECORD_DEACTIVATED`). |
| `entity_type` | `VARCHAR(60)` | NOT NULL | Target domain (`USER`, `COMPANY`, `CONTACT`, `PRODUCT`, `LEAD`, `OPPORTUNITY`, `TASK`, `AI_DRAFT`). |
| `entity_id` | `UUID` | NULLABLE | ID of mutated record. |
| `previous_state` | `JSONB` | NULLABLE | Snapshot of key fields before mutation. |
| `new_state` | `JSONB` | NULLABLE | Snapshot of key fields after mutation. |
| `ip_address` | `VARCHAR(45)` | NULLABLE | Client IPv4/IPv6 from Express request context. |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` | Immutable event timestamp. |

- **Indexes:** `INDEX(entity_type, entity_id, created_at DESC)`, `INDEX(actor_id, created_at DESC)`, `INDEX(action, created_at DESC)` — enables rapid Admin/Manager filtering in the Audit Log Viewer across growing log volumes.
