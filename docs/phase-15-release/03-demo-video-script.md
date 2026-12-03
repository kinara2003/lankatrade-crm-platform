# LankaTrade Solutions CRM — 6-Minute Demo Video Script

**Target Duration:** 6:00 minutes  
**Recording Setup:** VS Code / Terminal, Browser (`http://localhost:5175`), docs open in Markdown preview  
**Tone:** Clear, technical-yet-business-oriented (Software Engineering + Business Analysis)

---

## Segment 1 (0:00 – 0:45) — Business Problem & Simulated Context
| Screen Action | Narration |
|---|---|
| Show root `README.md` banner and `PROJECT_CONTEXT.md`. | "Hi, I'm presenting **LankaTrade Solutions**, an independent simulated portfolio project built to combine Business Analysis and Full-Stack Software Engineering." |
| Highlight `LKR` currency & 3 roles section. | "LankaTrade Solutions represents a medium-sized Sri Lankan B2B wholesale distributor supplying electronics, office equipment, and business supplies. Before this system, sales teams tracked leads in disconnected spreadsheets—causing lost follow-ups, inconsistent LKR pipeline forecasting, and zero audit accountability." |

---

## Segment 2 (0:45 – 1:30) — BA, Jira & UI/UX Architecture Artifacts
| Screen Action | Narration |
|---|---|
| Briefly scroll `docs/phase-1-initiation/04-jira-setup-guide.md` and `docs/phase-2-requirements/03-user-stories-and-rtm.md`. | "Before writing application code, I executed formal BA phases: Project Charter, Stakeholder Register, BRD/SRS, process models, user stories mapped in a Requirements Traceability Matrix, and a Jira sprint backlog." |
| Show `docs/phase-3-ui-ux/02-figma-wireframe-specs.md` and `docs/phase-4-architecture/02-erd-and-schema-design.md`. | "I translated those requirements into Figma wireframe specs, RBAC navigation matrices, and a normalized 10-table PostgreSQL ERD enforced through Prisma ORM and Zod validation." |

---

## Segment 3 (1:30 – 3:15) — Live Sales Rep Workflow & Atomic `$transaction` Conversion
| Screen Action | Narration |
|---|---|
| Open `/login`, type `nalin.rep@lankatrade.lk` / `LankaTrade@2026`, click **Sign In**. | "Let's sign in as Nalin Perera, a Sales Representative. Notice RBAC hides Admin routes right away while scoping data strictly to Nalin's pipeline." |
| Go to **Leads** (`/leads`), click **New Lead**, fill out a Sri Lankan wholesale lead in `LKR`, submit. Hover over the disabled **Convert** button. | "Here I create a new B2B lead in Sri Lankan Rupees (`LKR`). Notice the **Convert** button stays locked while the lead is `NEW`—enforcing our rule that only `QUALIFIED` leads can enter the opportunity pipeline." |
| Change status dropdown from `NEW` -> `QUALIFIED`. Click **Convert**, review modal, click **Confirm Conversion**. | "Once Nalin qualifies the lead, **Convert** unlocks. Confirming executes a single atomic Prisma `$transaction`: setting the lead to `CONVERTED`, creating the linked Company and Contact, opening a `QUALIFICATION` Opportunity in `LKR`, logging a `CONVERSION` activity, and writing an `audit_logs` record." |
| Navigate to **Opportunities** (`/opportunities`), toggle **Kanban** and **Table**, show weighted `LKR` totals, click **Mark Lost/Won** modal. | "In the Opportunities Kanban Board, each column computes total and probability-weighted LKR values (`dealValue * probability / 100`). Moving to `WON` requires `dealValue > 0` and `wonLostDate`, while `LOST` mandates a non-empty `lostReason`." |

---

## Segment 4 (3:15 – 4:15) — Tasks, Overdue Alerting & Human-in-the-Loop AI Assistant
| Screen Action | Narration |
|---|---|
| Go to **Tasks & Activities** (`/tasks`), click **Overdue Tasks** tab, check off a task checkbox. | "Overdue tasks (`dueDate < NOW()` while open) are highlighted automatically. Completing a task stamps `completedAt` on the backend and clears the overdue indicator." |
| Open a Lead Detail Drawer or Opportunity Detail, open **AI Follow-Up Assistant**, click **Generate Follow-Up Assist**. | "Next, let's look at the AI Follow-Up Assistant. It runs 100% offline using a deterministic local template engine grounded strictly in verified CRM facts—never inventing discounts or dates—with an optional backend-only `LLM_API_KEY` enhancement hook." |
| Edit subject/body slightly, click **Approve & Log Follow-Up Activity**. | "Crucially, it never auto-sends emails. A human rep must review and approve the draft before logging a `FOLLOW_UP` activity and writing an `AI_DRAFT_APPROVED` audit entry." |

---

## Segment 5 (4:15 – 5:10) — Manager Analytics, CSV Export & Admin Governance
| Screen Action | Narration |
|---|---|
| Log out, sign in as `kasun.admin@lankatrade.lk`. Open **Dashboard** (`/dashboard`) and **Reports** (`/reports`), click **Export CSV**. | "Signing in as Admin Kasun Jayasuriya unlocks company-wide scope across all 9 live PostgreSQL KPIs and 5 Recharts visualizations, plus formula-safe RFC 4180 CSV exports." |
| Open **User Management** (`/admin/users`) and **Audit Logs** (`/admin/audit-logs`), inspect one `beforeData`/`afterData` modal. | "Admins can provision or immediately deactivate accounts—blocking active JWT sessions—and inspect immutable `audit_logs` snapshots, routes that return HTTP `403 Forbidden` to Sales Reps." |

---

## Segment 6 (5:10 – 6:00) — Security Hardening & Automated Test Verification
| Screen Action | Narration |
|---|---|
| Show terminal running `npm run test:backend` (9 files, 64 tests passing) and `npm --workspace=frontend run test:e2e` (Playwright passing). | "Finally, let's run our automated test suites: Vitest and Supertest execute 64 unit, business-rule, RBAC, and security-hardening tests—covering Helmet headers, CORS rejection, login rate limiting, script sanitization, and zero stack-trace leaks—while Playwright runs a live Chromium end-to-end journey from login to dashboard KPI verification." |
| Return to `README.md` or `/dashboard`. | "Thank you for watching. All BA documentation, ERD specs, source code, and UAT reports are linked in the repository." |
