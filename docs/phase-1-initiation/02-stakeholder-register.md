# Stakeholder Register: LankaTrade Solutions CRM Platform

**Document ID:** `LT-P1-STAKEHOLDER-02`  
**Phase:** Phase 1 — Business Analysis & Project Initiation  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Reference Specification:** `PROJECT_CONTEXT.md`

---

## 1. Stakeholder Register Matrix

| ID | Name | Organizational Role | Project Role | Platform RBAC Role | Power / Interest Grid | Communication Needs (Channel, Frequency, Format) | Key Concerns & Success Expectations |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **STK-01** | **Rohan Wickramasinghe** | Managing Director | Executive Sponsor | N/A (Executive Oversight) | **High Power / High Interest** *(Manage Closely)* | Bi-weekly executive review (End of Sprint 1 & Sprint 2); concise status dashboard & milestone summary. | Accurate `LKR` revenue forecasting; clear ROI on sales productivity; zero paid external AI API costs; delivery within the 4-week (80h) plan. |
| **STK-02** | **Dilani Jayawardena** | Head of Sales | Product Owner / Sales SME | `SALES_MANAGER` | **High Power / High Interest** *(Manage Closely)* | Twice-weekly working sessions & end-of-phase demos; backlog prioritization in Jira & acceptance reviews. | Only `QUALIFIED` leads enter the opportunity pipeline; mandatory `lostReason` analytics; team-wide visibility on overdue follow-up tasks; accurate Recharts pipeline views. |
| **STK-03** | **Kasun Perera** | IT & Systems Lead | Technical & Security Reviewer | `ADMIN` | **High Power / High Interest** *(Manage Closely)* | Weekly architecture & security check-in; PR/design spec walkthroughs and `.env` / PostgreSQL readiness reviews. | Strict backend RBAC enforcement; `bcrypt` + JWT hygiene; immediate blocking of `isActive: false` users; zero frontend LLM key exposure; clean Prisma migrations. |
| **STK-04** | **Sanjeewa Karunaratne** | Finance & Compliance Officer | Audit & Reporting Stakeholder | N/A (Audit Consumer) | **High Power / Low Interest** *(Keep Satisfied)* | End-of-sprint compliance brief; audit log schema and sample export verification. | Complete `audit_logs` on all critical state changes; mandatory `dealValue` (`LKR`) and `wonLostDate` on `WON` deals; soft-deletes (`isActive: false`) preserving historical ledger/sales figures. |
| **STK-05** | **Nalin Fernando** | Senior Sales Representative | Lead Pilot End-User | `SALES_REPRESENTATIVE` | **Low Power / High Interest** *(Keep Informed)* | Weekly usability feedback session; UAT test script walkthroughs. | Fast lead-to-opportunity conversion without duplicate data entry; clear visibility of assigned B2B accounts; practical AI draft templates that still let reps edit and approve before sending. |
| **STK-06** | **Amaya Silva** | Junior Sales Representative | End-User Representative | `SALES_REPRESENTATIVE` | **Low Power / High Interest** *(Keep Informed)* | Sprint 2 UI walkthrough & UAT session; quick-reference user guide. | Intuitive task reminders with clear due dates; easy client lookup across electronics and office supply accounts; clear validation error messages when fields are missing. |
| **STK-07** | **Tharindu Bandara** | Operations & Inventory Coordinator | Wholesale Catalog SME | N/A (Catalog Data Input) | **Low Power / Low Interest** *(Monitor)* | Ad-hoc email/Slack check-in during Phase 2 & Sprint 1 seeding; release announcement. | Accurate SKU/category representation (`Electronics`, `Office Equipment`, `Business Supplies`) in `LKR`; ensuring discontinued SKUs are soft-deleted (`isActive: false`) rather than erased. |
| **STK-08** | **Lead BA & Full-Stack Engineer** | Portfolio Project Lead | BA, Architect, Developer & QA | Implementer | **High Power / High Interest** *(Core Delivery)* | Daily self-managed Jira board updates; formal phase gate sign-off submissions to Sponsor/User. | Strict adherence to `PROJECT_CONTEXT.md` constraints, clean modular TypeScript code, comprehensive Vitest/Supertest/Playwright coverage, and phase-gated verification. |

---

## 2. Power / Interest Grid Classification

```
       HIGH POWER
           │
           │  KEEP SATISFIED                  MANAGE CLOSELY
           │  • Sanjeewa Karunaratne          • Rohan Wickramasinghe (MD)
           │    (Finance & Compliance)        • Dilani Jayawardena (Head of Sales)
           │                                  • Kasun Perera (IT & Systems Lead)
           │                                  • Lead BA & Full-Stack Engineer
           ├──────────────────────────────────────────────────────────────────
           │  MONITOR                         KEEP INFORMED
           │  • Tharindu Bandara              • Nalin Fernando (Senior Sales Rep)
           │    (Operations & Inventory)      • Amaya Silva (Junior Sales Rep)
           │
       LOW POWER
                   LOW INTEREST                              HIGH INTEREST
```

---

## 3. Stakeholder Engagement & Conflict Resolution Strategy

1. **Speed vs. Governance Tension (Sales Reps vs. Head of Sales & Finance):**  
   - *Conflict:* Sales reps (`STK-05`, `STK-06`) want minimal friction when updating deals, whereas `STK-02` and `STK-04` mandate `lostReason`, `dealValue`, `wonLostDate`, and `completedAt`.  
   - *Resolution:* Enforce rules strictly on the backend (Zod + service layer) while designing focused, single-step UI modals in React that prompt only for the exact required field when transitioning status (e.g., `WON`, `LOST`, `COMPLETED`).
2. **AI Automation vs. Brand/Pricing Risk (Sales vs. Management):**  
   - *Conflict:* Reps want fast AI-generated outreach, but management (`STK-01`, `STK-02`) cannot risk unapproved `LKR` price quotes or hallucinations being emailed automatically.  
   - *Resolution:* Implement a deterministic local template engine by default (predictable, zero external cost) with a mandatory **Human-in-the-Loop Approval** workflow before any communication is marked approved/sent.
3. **Data Cleanup vs. Audit History (IT/Sales vs. Finance):**  
   - *Conflict:* Users want to "delete" obsolete customers or inactive employees, which threatens historical reporting.  
   - *Resolution:* Expose only "Deactivate" (`isActive: false`) actions in the UI and API, accompanied by `audit_logs` entries recording the actor, timestamp, and state change.
