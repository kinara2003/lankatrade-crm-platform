# Portfolio Case Study & LinkedIn Announcement

---

## Part A — Structured Portfolio Case Study

### 1. Problem Statement
**LankaTrade Solutions** (a simulated Sri Lankan B2B wholesale & distribution enterprise dealing in electronics, office equipment, and business supplies) faced four operational bottlenecks common across growing distribution teams:
1. **Lead Leakage & Unstructured Qualification:** Inbound inquiries and trade expo contacts were tracked ad hoc without enforcing qualification gates before entering revenue forecasts.
2. **Inconsistent LKR Pipeline Reporting:** Sales projections mixed unweighted totals and lacked formal closure rules (`WON` dates/values and `LOST` win-loss reasons).
3. **Zero Accountability Across Roles & Follow-Ups:** Managers lacked visibility into overdue rep tasks, while historical edits and deactivated records risked corrupting historical reports.
4. **Unsafe AI Adoption Risk:** Sales teams wanted follow-up drafting speed, but calling external LLM APIs directly from a frontend risks leaking API keys and hallucinating pricing commitments.

### 2. Business Analysis (BA) & Requirements Engineering
Before implementation, I produced a complete BA documentation suite (`docs/phase-1-initiation/` through `docs/phase-4-architecture/`):
- **Project Charter, Stakeholder Register & Scope/Risk Matrix** aligning three distinct personas: `ADMIN`, `SALES_MANAGER`, and `SALES_REPRESENTATIVE`.
- **BRD/SRS, Process Models & User Stories + RTM** codifying 8 non-negotiable business invariants (`LKR` default currency, `QUALIFIED`-only `$transaction` conversion, `WON`/`LOST` closure validation, `completedAt` task tracking, `isActive` login blocking, soft deletion, `audit_logs`, and human-in-the-loop AI).
- **Jira Setup Guide, Figma Wireframe Specs, Design System & RBAC Navigation Matrix** bridging product requirements directly into UI components and API endpoints.

### 3. System Architecture & Engineering Decisions
- **Database Integrity (PostgreSQL 16 + Prisma ORM):** Modeled 10 relational tables (`users`, `companies`, `contacts`, `products`, `leads`, `opportunities`, `tasks`, `activities`, `ai_drafts`, `audit_logs`). Used Prisma `$transaction` on `POST /api/leads/:id/convert` so lead state change, company/contact mapping, opportunity creation, activity logging, and audit recording succeed or roll back atomically.
- **API & Validation Layer (Express + TypeScript + Zod):** Enforced centralized `validate(...)` Zod middleware on every mutating route, service-level ownership & role scoping (`403 Forbidden`), dynamic PostgreSQL aggregations for 9 Dashboard KPIs and 5 charts, and RFC 4180 CSV generation with spreadsheet formula neutralization.
- **Zero-Cost Deterministic AI Architecture:** Implemented `aiAssistant.service.ts` with a deterministic context-grounded **Local Template Engine** as default (`AI_PROVIDER="local"`), fetching verified company/contact/activity/overdue-task context and requiring an explicit `POST /api/ai/drafts/:id/approve-and-log` human approval step.
- **Security Hardening:** Added `helmet`, strict `CORS_ORIGIN` checks (`403 CORS_FORBIDDEN`), `/api/auth/login` fixed-window rate limiting (`429 RATE_LIMITED`), recursive input sanitization (stripping `<script>`/HTML/C0 bytes while leaving passwords untouched), and production-safe error serialization (zero stack traces).

### 4. Verification & Measured Outcomes
- **Automated Backend Suite (Vitest + Supertest):** **9/9 test suites, 64/64 tests passing**, including a dedicated 18-scenario UAT matrix (`phase14-uat-matrix.test.ts`) and 14-test security hardening suite (`security-hardening.test.ts`).
- **End-to-End Browser Verification (Playwright Chromium):** Automated E2E test (`crm-workflow.spec.ts`) verified live SPA workflow from `/login` -> lead intake -> `QUALIFIED` conversion -> task completion -> live `/dashboard` KPI update in `9.2s`.
- **Full Documentation Traceability:** 19 structured BA, architecture, QA/UAT, and release deliverables bundled alongside production-compiled TypeScript workspaces.

---

## Part B — Ready-to-Publish LinkedIn Project Announcement

> **Post Draft (Copy & Customize Screenshot/Video Link):**
>
> Excited to share my latest Business Analysis + Full-Stack Engineering portfolio project: **LankaTrade Solutions — AI-Assisted B2B CRM & Operations Platform** *(independent simulated Sri Lankan wholesale distribution project)*.
>
> Rather than jumping straight into code, I structured the build across an end-to-end SDLC—from **Project Charter, BRD/SRS, Process Models, RTM, Jira Backlog & Figma Specs** all the way to a **TypeScript/PostgreSQL full-stack implementation and automated Playwright + Vitest suites**.
>
> **What I engineered & enforced:**
> - **RBAC & Governance (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`):** `bcrypt` + JWT authentication, immediate deactivation blocking (`isActive: false`), and immutable `audit_logs` with before/after JSON snapshots.
> - **Atomic Data Integrity:** Lead-to-Opportunity (`LKR`) conversion executes strictly inside a **Prisma `$transaction`** (only when `status === QUALIFIED`), alongside strict `WON`/`LOST` closure validation and soft deletion.
> - **PostgreSQL-Driven Analytics:** 9 live KPI cards, 5 Recharts visualizations, weighted LKR pipeline calculations, dynamic overdue task detection, and formula-safe CSV exports.
> - **Human-in-the-Loop AI Assistant:** Works 100% offline via a deterministic context-grounded template engine (no paid API keys needed), surfacing interaction summaries, rule-based next actions, and editable drafts requiring explicit human approval.
> - **Security & QA Verified:** Helmet, CORS whitelist, login rate limiting, HTML/script sanitization, **64/64 Vitest + Supertest integration tests**, and **Playwright Chromium E2E testing**.
>
> Check out the repository, architecture docs, UAT report, and setup instructions here: `<GitHub Repo URL>`
>
> #SoftwareEngineering #BusinessAnalysis #TypeScript #React #NodeJS #PostgreSQL #Prisma #Playwright #Vitest #FullStackDevelopment #PortfolioProject
