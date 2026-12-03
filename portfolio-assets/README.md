# Portfolio Visual Evidence Assets (`/portfolio-assets`)

This directory stores visual exports (screenshots, diagrams, Jira board captures, and Figma exports) referenced in the **LankaTrade Solutions CRM** portfolio presentation, case study, and demo walkthrough.

> **Privacy & Hygiene Rule:** Before saving screenshots here, confirm zero personal tokens, production passwords, or private emails are visible. Only capture seeded simulated data (`LankaTrade@2026` demo accounts and synthetic `LKR` deals).

---

## Subfolder Guide

### 1. `screenshots/`
Store clean `1440×900` (or `1280×720`) PNG captures of the running application:
- `01-login-page.png` — Login screen with simulated credential guide
- `02-executive-dashboard.png` — Dashboard showing all 9 KPI cards (`LKR`) and 5 Recharts visualizations
- `03-leads-and-conversion-modal.png` — Leads table with `QUALIFIED` badge & atomic `$transaction` Convert modal
- `04-opportunities-kanban.png` — Drag-free Kanban pipeline board showing stage totals and weighted `LKR` values
- `05-tasks-overdue-alerting.png` — Tasks & Activities workspace highlighting overdue tasks in red/amber
- `06-ai-followup-assistant.png` — AI Follow-Up Assistant panel showing grounded summary, next actions, and human-approval draft editor
- `07-reports-csv-export.png` — Reports Center & `ADMIN` Audit Logs `beforeData`/`afterData` snapshot modal

### 2. `diagrams/`
Export SVG/PNG renders of technical and Business Analysis diagrams documented in Phase 2 and Phase 4:
- `01-system-architecture.png` — React SPA -> Express + Zod + RBAC Middleware -> Prisma ORM -> PostgreSQL 16
- `02-erd-10-tables.png` — Normalized 10-table PostgreSQL ERD (`users`, `companies`, `contacts`, `products`, `leads`, `opportunities`, `tasks`, `activities`, `ai_drafts`, `audit_logs`)
- `03-lead-conversion-bpmn.png` — As-Is vs. To-Be Lead-to-Opportunity `$transaction` process flow

### 3. `jira/`
Export captures from Jira / Agile planning based on `docs/phase-1-initiation/04-jira-setup-guide.md`:
- `01-jira-epics-roadmap.png` — Epics E1–E8 timeline across Phases 5–15
- `02-sprint-board.png` — Kanban/Scrum board with story points and acceptance criteria traceability
- `03-rtm-coverage-summary.png` — Requirements Traceability Matrix mapping user stories to Vitest/Playwright tests

### 4. `figma/`
Export UI/UX frames and design tokens based on `docs/phase-3-ui-ux/01-design-system.md` and `02-figma-wireframe-specs.md`:
- `01-design-system-tokens.png` — Brand Navy (`#1E3A8A`), Slate neutrals, `LKR` typography, and status badge palette
- `02-wireframe-flows.png` — Annotated Figma wireframes for Dashboard, Leads Drawer, Opportunities Kanban, and RBAC navigation
