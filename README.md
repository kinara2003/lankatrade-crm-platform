# LankaTrade Solutions — AI-Assisted CRM & Business Operations Management Platform

> **Portfolio & Simulation Disclaimer:** LankaTrade Solutions is an **independent simulated portfolio project** built to demonstrate end-to-end Business Analysis (BA) and Full-Stack Software Engineering (SE) delivery. Company records, contacts, Sri Lankan Rupee (`LKR`) revenue figures, and user accounts in seed data are synthetic.

![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_4.21-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6.6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3.24-3E67B1?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-64%2F64_Passing-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E_Verified-2EAD33?style=flat-square&logo=playwright&logoColor=white)

---

## Overview

**LankaTrade Solutions** is a simulated medium-sized Sri Lankan B2B wholesale & distribution company supplying electronics, office equipment, and business supplies. This platform replaces fragmented spreadsheets and informal follow-ups with an audit-logged, role-governed CRM featuring:

- **RBAC Access Control (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`):** Enforced across Express middleware and service queries, with `bcrypt` password hashing, JWT authentication, and immediate session/login blocking when `isActive = false`.
- **B2B Customer & Contact Governance:** Duplicate-guarded `companies` and `contacts`, chronological activity timelines, and soft deactivation (`isActive: false`) preserving historical metrics.
- **Transactional Lead-to-Opportunity Conversion:** Strict state validation allowing only `QUALIFIED` leads to convert inside a Prisma `$transaction`, atomically updating lead status to `CONVERTED`, provisioning/linking the Company & Contact, creating an `LKR` Opportunity in `QUALIFICATION`, logging a `CONVERSION` activity, and writing an `audit_logs` record.
- **LKR Sales Pipeline (Kanban + Filterable Table):** Weighted pipeline forecasting (`dealValue * (probability / 100)`), strict `WON` (`dealValue > 0` + `wonLostDate`) and `LOST` (`lostReason` required) validation.
- **Task & Activity Execution:** Polymorphic tasks linked to companies, leads, or opportunities; dynamic overdue flagging (`dueDate < NOW()` on `TODO` / `IN_PROGRESS` / `PENDING`); automatic `completedAt` stamping on `COMPLETED`; and team monitoring for managers.
- **Executive Analytics & CSV Export Center:** Live PostgreSQL KPI cards, 5 Recharts visualizations, filterable Lead/Opportunity/Employee Activity/Overdue Task reports, RFC 4180 formula-safe CSV exports, and an `ADMIN`-only Audit Log viewer.
- **Deterministic AI Follow-Up Assistant:** Context-grounded **local template fallback engine** (works 100% offline with zero API keys) plus an optional backend-only `LLM_API_KEY` hook. Never auto-sends—every draft requires explicit human editing/approval before logging a `FOLLOW_UP` activity.
- **Security Hardening:** `helmet`, strict CORS origin whitelist (`403 CORS_FORBIDDEN`), `/api/auth/login` brute-force rate limiter (`429 RATE_LIMITED`), HTML/script input sanitization, Zod validation on all mutating routes, and production-safe error responses without stack trace leakage.

---

## Architecture Summary

```text
React + TypeScript SPA (Vite, Tailwind, Recharts, React Router)
        │  HTTPS / REST JSON (/api/* proxy in dev, Authorization: Bearer JWT)
        ▼
Express REST API (helmet, cors, rateLimiter, sanitizeInputs, Zod validate, authenticate, authorize)
        │  Service Layer + Prisma ORM ($transaction, groupBy, aggregate)
        ▼
PostgreSQL 16 (users, companies, contacts, products, leads, opportunities, tasks, activities, ai_drafts, audit_logs)
```

---

## Executive Dashboard KPI Formulas (PostgreSQL / Prisma)

All 9 KPI cards on `/dashboard` are computed dynamically in `backend/src/services/dashboard.service.ts` scoped by date range (`startDate`/`endDate`) and caller role (team/filtered scope for `ADMIN`/`SALES_MANAGER`; personal `user.id` scope for `SALES_REPRESENTATIVE`):

| # | KPI Card | Exact Formula / Prisma Query |
|---|---|---|
| 1 | **Total Active Companies** | `COUNT(companies)` where `isActive = true` (+ scope + `createdAt` range) |
| 2 | **Total Active Contacts** | `COUNT(contacts)` where `isActive = true` and parent `company.isActive = true` |
| 3 | **New Leads** | `COUNT(leads)` where `isActive = true` AND `status = 'NEW'` |
| 4 | **Qualified Leads** | `COUNT(leads)` where `isActive = true` AND `status = 'QUALIFIED'` |
| 5 | **Open Opportunities** | `COUNT(opportunities)` where `isActive = true` AND `stage NOT IN ('WON', 'LOST')` |
| 6 | **Open Pipeline Value (LKR)** | `SUM(COALESCE(dealValue, estimatedValue))` across active open-stage opportunities |
| 7 | **Won Revenue (LKR)** | `SUM(COALESCE(dealValue, estimatedValue))` where `isActive = true`, `stage = 'WON'` (filtered by `wonLostDate` range) |
| 8 | **Lead Conversion Rate (%)** | `totalLeads > 0 ? ROUND((convertedLeads / totalLeads) * 100, 1) : 0` |
| 9 | **Overdue Tasks** | `COUNT(tasks)` where `isActive = true`, `status IN ('TODO', 'PENDING', 'IN_PROGRESS')`, and `dueDate < NOW()` |

---

## Local Setup & Seed Instructions

### Prerequisites
- Node.js `>= 20` and npm `>= 10`
- Docker Desktop (or local PostgreSQL 16 instance)

### 1. Start PostgreSQL Database
```bash
docker compose up -d
```
*(Starts `lankatrade-postgres` on `localhost:5432` with database `lankatrade_crm`.)*

### 2. Install Dependencies & Configure Environment
```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
> **Note:** No paid LLM or external API keys are required (`AI_PROVIDER="local"` by default). Never commit `.env` files.

### 3. Generate Prisma Client, Run Migrations & Seed Demo Data
```bash
npm --workspace=backend run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### 4. Start Backend & Frontend Development Servers
Open two terminals at the repository root:
```bash
# Terminal 1 — Express API on http://localhost:4000
npm run dev:backend

# Terminal 2 — Vite React SPA on http://localhost:5173
npm run dev:frontend
```

---

## Demo Login Credentials (All 3 Roles)

Seeded by `backend/prisma/seed.ts` (all demo accounts share password `LankaTrade@2026`):

| Role | Name | Email | Password | Access Scope |
|---|---|---|---|---|
| **ADMIN** | Kasun Jayasuriya | `kasun.admin@lankatrade.lk` | `LankaTrade@2026` | Global CRM data, User Governance, Audit Logs, Reports |
| **SALES_MANAGER** | Dilani Wickramasinghe | `dilani.manager@lankatrade.lk` | `LankaTrade@2026` | Team pipeline, lead/record reassignment, team task monitoring, Reports |
| **SALES_REPRESENTATIVE** | Nalin Perera | `nalin.rep@lankatrade.lk` | `LankaTrade@2026` | Personal assigned leads, opportunities, companies, tasks & AI drafting |
| **SALES_REPRESENTATIVE** | Amaya Fernando | `amaya.rep@lankatrade.lk` | `LankaTrade@2026` | Personal assigned pipeline (useful for cross-rep isolation testing) |
| **INACTIVE (Blocked)** | Ruwan Silva | `ruwan.inactive@lankatrade.lk` | `LankaTrade@2026` | `isActive: false` — blocked at login (`403 ACCOUNT_INACTIVE`) |

---

## Automated Testing & Verification Commands

### Backend Unit, Security, RBAC & API Integration Tests (Vitest + Supertest)
Covers 9 test files (`64/64` tests passing), including all 18 Phase 14 UAT scenarios and Phase 13 security hardening assertions:
```bash
npm run test:backend
```

### Frontend End-to-End Tests (Playwright Chromium)
Tests the full browser workflow (`Login -> Create Lead -> Qualify -> Convert to Opportunity -> Complete Task -> Verify Dashboard Update`):
```bash
# Ensure PostgreSQL and backend API (http://localhost:4000) are running
npx --workspace=frontend playwright install chromium
npm --workspace=frontend run test:e2e
```

### Typecheck & Production Build Verification
```bash
npm --workspace=backend run typecheck && npm --workspace=frontend run typecheck
npm run build
```

---

## Portfolio Documentation Index (Phases 1–15)

- **Phase 1 — Initiation:** [Project Charter](docs/phase-1-initiation/01-project-charter.md) · [Stakeholder Register](docs/phase-1-initiation/02-stakeholder-register.md) · [Scope & Risks](docs/phase-1-initiation/03-scope-and-risks.md) · [Jira Setup Guide](docs/phase-1-initiation/04-jira-setup-guide.md)
- **Phase 2 — Requirements & BA:** [BRD & SRS](docs/phase-2-requirements/01-brd-and-srs.md) · [Process Models](docs/phase-2-requirements/02-process-models.md) · [User Stories & RTM](docs/phase-2-requirements/03-user-stories-and-rtm.md)
- **Phase 3 — UI/UX Specs:** [Design System](docs/phase-3-ui-ux/01-design-system.md) · [Figma Wireframe Specs](docs/phase-3-ui-ux/02-figma-wireframe-specs.md) · [Navigation & RBAC Matrix](docs/phase-3-ui-ux/03-navigation-and-rbac-matrix.md)
- **Phase 4 — Architecture:** [System Architecture](docs/phase-4-architecture/01-system-architecture.md) · [ERD & Schema Design](docs/phase-4-architecture/02-erd-and-schema-design.md) · [API Specification](docs/phase-4-architecture/03-api-specification.md)
- **Phase 14 — QA & UAT:** [Test Plan & UAT Report](docs/phase-14-testing/test-plan-and-uat-report.md)
- **Phase 15 — Release & Portfolio:** [User Manual](docs/phase-15-release/01-user-manual.md) · [Deployment Plan](docs/phase-15-release/02-deployment-plan.md) · [Demo Video Script](docs/phase-15-release/03-demo-video-script.md) · [Portfolio Case Study & LinkedIn Post](docs/phase-15-release/04-portfolio-case-study-and-linkedin.md)
