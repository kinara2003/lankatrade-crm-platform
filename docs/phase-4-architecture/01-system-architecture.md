# System & Security Architecture: LankaTrade Solutions CRM

**Document ID:** `LT-P4-ARCH-01`  
**Phase:** Phase 4 — Database and System Architecture  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-2-requirements/01-brd-and-srs.md`, `docs/phase-3-ui-ux/03-navigation-and-rbac-matrix.md`

---

## 1. Three-Tier System Architecture

LankaTrade Solutions follows a clean, strictly separated **Three-Tier Architecture** using the fixed TypeScript stack:
1. **Presentation Tier (Client):** React, TypeScript, Vite, Tailwind CSS, React Router, Recharts.
2. **Application Tier (API & Business Logic):** Node.js, Express.js, TypeScript, Zod, `bcrypt`, JWT, RBAC middleware, Deterministic Local AI Template Engine (+ optional backend-only LLM adapter).
3. **Data Tier (Persistence):** PostgreSQL managed via Prisma ORM (with ACID `$transaction` support and append-only `audit_logs`).

```mermaid
flowchart TB
    subgraph T1["Tier 1: Presentation Tier (Browser / Vite React SPA)"]
        UI["React + TypeScript + Tailwind CSS UI"]
        ROUTER["React Router (Role-Aware Route Guards)"]
        CHARTS["Recharts Analytics (LKR Dashboards)"]
        HTTP["Typed API Client (JSON over HTTPS/HTTP)"]
        UI --> ROUTER
        UI --> CHARTS
        UI --> HTTP
    end

    subgraph T2["Tier 2: Application Tier (Node.js + Express.js + TypeScript)"]
        EXPRESS["Express App + CORS + Helmet + Cookie/JSON Parsers"]
        AUTH["Auth Middleware (JWT Verify + isActive Check)"]
        RBAC["RBAC Guard (ADMIN / SALES_MANAGER / SALES_REPRESENTATIVE)"]
        ZOD["Zod Validation Middleware (Body / Query / Params)"]
        CTRL["Controllers (HTTP Mapping)"]
        SVC["Domain Services (Business Rules & Ownership Checks)"]
        AI["AI Drafting Service (Deterministic Local Template Default + Optional Backend LLM)"]
        AUDIT["Audit Helper (audit_logs Writer)"]

        EXPRESS --> AUTH --> RBAC --> ZOD --> CTRL --> SVC
        SVC --> AI
        SVC --> AUDIT
    end

    subgraph T3["Tier 3: Data Tier (PostgreSQL + Prisma ORM)"]
        PRISMA["Prisma Client (Type-Safe Queries & $transaction)"]
        PG[("PostgreSQL Database (users, companies, contacts, products, leads, opportunities, tasks, activities, ai_drafts, audit_logs)")]
        PRISMA --> PG
    end

    HTTP -- "REST API (JWT Cookie / Bearer)" --> EXPRESS
    SVC --> PRISMA
    AUDIT --> PRISMA
```

### Architectural Rationale
- **Decoupled SPA + REST API:** Keeping React/Vite decoupled from Express.js enables independent Vitest/Supertest API testing and Playwright E2E testing without coupling business rules to UI rendering.
- **Service-Layer Centralization:** Business invariants (`QUALIFIED`-only `$transaction` conversion, `WON`/`LOST` closure requirements, `COMPLETED` `completedAt`, `isActive: false` soft-deletes, and `audit_logs` emission) live in backend Services rather than Controllers or React forms, ensuring zero bypass via direct API requests.

---

## 2. Backend Request Lifecycle

Every protected API request traverses an ordered middleware and service pipeline before touching PostgreSQL:

```mermaid
sequenceDiagram
    autonumber
    actor Client as React Client / API Caller
    participant Router as Express Router
    participant Auth as Auth Middleware (JWT + isActive)
    participant RBAC as RBAC Guard (Role Check)
    participant Zod as Zod Validator
    participant Ctrl as Controller
    participant Svc as Domain Service
    participant Prisma as Prisma ORM ($transaction)
    participant DB as PostgreSQL

    Client->>Router: HTTP Request (Cookie / Authorization: Bearer JWT)
    Router->>Auth: Verify JWT signature via dotenv secret
    Auth->>Prisma: Lookup user by sub (id)
    Prisma->>DB: SELECT id, role, is_active FROM users
    DB-->>Prisma: User row
    alt Missing/Invalid Token OR is_active == false
        Auth-->>Client: 401 Unauthorized / 403 Account Inactive
    else Active User
        Auth->>RBAC: Attach req.user { id, role, isActive }
        RBAC->>RBAC: Check allowedRoles.includes(req.user.role)
        alt Role Not Permitted
            RBAC-->>Client: 403 Forbidden
        else Role Permitted
            RBAC->>Zod: Validate req.body, req.query, req.params
            alt Validation Fails (incl. WON/LOST/COMPLETED rules)
                Zod-->>Client: 400 Bad Request (Structured Field Errors)
            else Valid Payload
                Zod->>Ctrl: Pass validated DTO
                Ctrl->>Svc: Invoke business operation(req.user, dto)
                Svc->>Svc: Enforce record ownership & domain preconditions
                Svc->>Prisma: Execute query or $transaction([domainWrite, auditLogWrite])
                Prisma->>DB: SQL BEGIN / INSERT / UPDATE / COMMIT
                DB-->>Prisma: Committed Result
                Prisma-->>Svc: Typed Entity
                Svc-->>Ctrl: Result DTO
                Ctrl-->>Client: 200 OK / 201 Created
            end
        end
    end
```

### Key Lifecycle Guarantees
1. **Live `isActive` Verification on Every Request:** Even if an employee holds a previously issued, unexpired JWT, `Auth Middleware` checks `user.isActive` in PostgreSQL on request resolution (or fast indexed lookup) so deactivated staff (`isActive: false`) are blocked immediately.
2. **Fail-Fast Validation:** `Zod` rejects malformed payloads and conditional closure violations (`WON` without `dealValue`/`wonLostDate`, `LOST` without `lostReason`) before hitting business logic or PostgreSQL.
3. **Atomic Domain + Audit Writes:** Critical state transitions (e.g., `LEAD_CONVERTED`, `OPPORTUNITY_WON`, `OPPORTUNITY_LOST`, `USER_DEACTIVATED`) pass the Prisma transaction client (`tx`) into the `audit_logs` helper so audit records never diverge from committed business state.

---

## 3. Security Architecture

| Security Control | Implementation Standard | Threats Mitigated |
| :--- | :--- | :--- |
| **Password Storage** | `bcrypt` hashing (`saltRounds >= 10`) on user creation/password reset; password hashes explicitly omitted from all API `select` projections and responses. | Credential leakage if DB dump occurs. |
| **Token & Session Handling** | Signed JWT (`HS256`) using `JWT_SECRET` from `.env` (`dotenv`); supports HTTP-only `SameSite=Lax` cookies and `Authorization: Bearer` headers (enabling seamless browser auth and Supertest API testing). | XSS token theft (HTTP-only cookies), forged tokens. |
| **Inactive User Blocking** | `isActive: false` users are rejected at `/api/auth/login` (and logged in `audit_logs` as `LOGIN_BLOCKED`) and in `authenticate` middleware. | Unauthorized access by former or suspended employees. |
| **Backend RBAC + Ownership Scoping** | `authorize(['ADMIN', 'SALES_MANAGER', ...])` middleware enforces role tiers; services additionally verify `ownerId === req.user.id` when `role === 'SALES_REPRESENTATIVE'`. | Privilege escalation and Horizontal IDOR (Insecure Direct Object Reference). |
| **Input & Query Sanitization** | Strict Zod schemas on all `body`, `params` (UUID validation), and `query` filters; Prisma parameterized queries prevent SQL injection. | SQL injection, mass assignment, type coercion bugs. |
| **Soft-Delete Preservation** | Business records (`users`, `companies`, `contacts`, `products`, `leads`, `opportunities`) expose deactivation (`isActive: false`) instead of `DELETE` SQL statements. | Accidental data destruction and historical `LKR` report tampering. |
| **Append-Only Audit Trail** | `audit_logs` only exposes `create` (internal service helper) and `GET` (for `ADMIN` & `SALES_MANAGER`); no `PATCH`/`DELETE` routes exist. | Audit tampering / repudiation. |
| **AI Secret & Dispatch Isolation** | Default deterministic local template engine requires zero API keys. Any optional LLM API key resides strictly in backend `.env` (`LLM_API_KEY`), never in Vite `VITE_*` client env vars. Drafts require explicit human approval before status can become `SENT`. | API key leakage in frontend bundle; unapproved `LKR` price quotes sent to clients. |
