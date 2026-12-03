# Project Charter: LankaTrade Solutions — AI-Assisted CRM & Business Operations Management Platform

**Document ID:** `LT-P1-CHARTER-01`  
**Phase:** Phase 1 — Business Analysis & Project Initiation  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Reference Specification:** `PROJECT_CONTEXT.md`

---

## 1. Executive Summary

**LankaTrade Solutions** is a medium-sized Sri Lankan wholesale and B2B distribution company supplying electronics, office equipment, and business supplies to corporate offices, SMEs, retail resellers, and institutions across Sri Lanka. As order volumes and B2B client accounts have grown, the sales and operations teams have outgrown ad-hoc spreadsheets, disconnected email threads, and informal messaging apps.

This project charters the analysis, design, and implementation of the **LankaTrade Solutions — AI-Assisted CRM & Business Operations Management Platform**: a custom, full-stack web application built on a fixed modern TypeScript stack (React, Vite, Tailwind CSS, Node.js, Express.js, PostgreSQL, Prisma ORM). The platform centralizes lead intake, structured qualification, transactional opportunity conversion (`LKR`), task follow-up tracking, role-based access control (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`), immutable audit logging (`audit_logs`), and a human-in-the-loop AI communication drafting assistant that runs locally by default with zero paid API key dependencies.

Executed over a disciplined **4-week (80-hour / 20 hours per week)** delivery schedule, this independent simulated portfolio project demonstrates end-to-end Business Analysis rigor alongside production-aligned Software Engineering practices.

---

## 2. Business Problem Statement

### Current-State Diagnosis
LankaTrade Solutions currently manages its B2B wholesale sales cycle across siloed Excel workbooks, personal phone contacts, and manual email follow-ups. Management lacks real-time visibility into pipeline health in `LKR`, sales representatives lose context during lead handoffs, and no enforced governance exists to prevent accidental record deletion or unreviewed client communications.

### LankaTrade's 8 Operational Pain Points

| Pain Point ID | Operational Pain Point | Business Impact | Target Platform Resolution |
| :--- | :--- | :--- | :--- |
| **PP-01** | **Fragmented Lead Capture & Tracking** | Inbound B2B inquiries from trade expos, referrals, and phone calls are scattered across spreadsheets and personal notes, causing missed follow-ups. | Centralized Lead entity with structured status lifecycle (`NEW`, `CONTACTED`, `QUALIFIED`, `UNQUALIFIED`, `CONVERTED`). |
| **PP-02** | **Uncontrolled Lead-to-Deal Handoffs** | Unqualified inquiries are prematurely treated as active deals, inflating pipeline forecasts and wasting senior sales effort. | Enforce business rule that **only `QUALIFIED` leads** can convert to Opportunities, executed atomically via a Prisma `$transaction`. |
| **PP-03** | **Inaccurate `LKR` Pipeline & Revenue Forecasting** | Deals are marked closed without standardized values or dates, making monthly `LKR` revenue projections unreliable for Managing Director reviews. | Enforce mandatory `dealValue` (in `LKR`) and `wonLostDate` when marking any Opportunity as `WON`. |
| **PP-04** | **Zero Root-Cause Visibility on Lost Deals** | When wholesale bids are lost to competitors on price, stock availability, or credit terms, no structured reason is captured for strategy refinement. | Enforce mandatory `lostReason` whenever an Opportunity transitions to `LOST`. |
| **PP-05** | **Missed Follow-Ups & Unaccountable Task Ownership** | Follow-up calls, quotation dispatches, and site visits lack due dates and completion timestamps, leading to stalled wholesale orders. | Dedicated Task & Follow-Up module enforcing a mandatory `completedAt` timestamp upon transitioning to `COMPLETED`. |
| **PP-06** | **Lack of Role-Based Access & Account Governance** | All staff share the same unprotected files; former or inactive staff retain access to sensitive wholesale pricing and client lists. | Backend-enforced RBAC middleware (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`) and login blocking for `isActive: false` users. |
| **PP-07** | **Historical Reporting Corruption from Hard Deletes** | Deleting outdated clients, products, or contacts breaks historical sales reports and destroys referential context for prior `LKR` deals. | Soft-deletion policy (`isActive: false`) on deactivated business records plus immutable `audit_logs` on all critical state changes. |
| **PP-08** | **Slow, Inconsistent Client Outreach Without Review** | Sales reps spend excessive time drafting routine quote follow-ups and qualification emails, risking tone inconsistencies or unapproved commitments. | Deterministic local AI template engine (zero paid API keys) with optional backend-only LLM integration and **mandatory human approval** before sending. |

---

## 3. Measurable Business Objectives

Each objective directly addresses one or more pain points and can be objectively verified through automated tests and acceptance criteria:

1. **OBJ-01 — 100% Centralized & Transactional Lead Conversion:** Eliminate partial or invalid lead conversions by enforcing via backend API and Prisma `$transaction` that 100% of converted opportunities originate from `QUALIFIED` leads.
2. **OBJ-02 — 100% Closure Data Completeness (`LKR`):** Achieve 100% completeness on closed opportunity records by blocking `WON` transitions lacking `dealValue` (`LKR`) and `wonLostDate`, and blocking `LOST` transitions lacking `lostReason`.
3. **OBJ-03 — Enforced Follow-Up Accountability:** Ensure 100% of `COMPLETED` sales tasks capture an accurate `completedAt` timestamp for SLA and activity reporting.
4. **OBJ-04 — Zero Unauthorized Access & Full Auditability:** Enforce backend RBAC across all protected endpoints (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`), block 100% of `isActive: false` authentication attempts, and log 100% of critical state transitions in `audit_logs`.
5. **OBJ-05 — Historical Reporting Preservation:** Maintain 100% referential integrity for historical `LKR` revenue and pipeline analytics by replacing destructive deletes with `isActive: false` soft-deletion.
6. **OBJ-06 — Safe, Zero-Cost AI Drafting Productivity:** Deliver deterministic local AI email/follow-up drafting available out-of-the-box with zero external API keys, enforcing a 100% human-in-the-loop approval step before any draft can be marked sent/dispatched.
7. **OBJ-07 — Portfolio-Grade Quality Verification:** Achieve automated verification coverage across unit/integration tests (Vitest + Supertest) and core end-to-end user journeys (Playwright) within the 80-hour budget.

---

## 4. Success Criteria & Definition of Done

The project will be declared successful when all of the following gates pass:

- **Functional & Business Rule Gate:** Every rule in `PROJECT_CONTEXT.md` Section 5 is enforced at the database/service/validation boundary (Zod + Prisma + Express middleware), not merely hidden in React UI controls.
- **Security Gate:** Passwords hashed with `bcrypt`; JWT authentication enforced via HTTP-only cookies or Bearer tokens; inactive users (`isActive: false`) rejected at login and middleware verification; secrets isolated via `dotenv`.
- **Analytics & UX Gate:** Real-time sales pipeline, `LKR` revenue metrics, conversion funnel, and lost-reason summaries render accurately via Recharts in a responsive React + Tailwind CSS interface.
- **Testing Gate:** Automated Vitest unit/service tests, Supertest API integration tests (explicitly asserting RBAC 401/403 denials and business rule 400/422 rejections), and Playwright E2E flows pass cleanly.
- **Governance Gate:** All phase deliverables are reviewed and verified sequentially by the project sponsor/user without skipping phases.

---

## 5. Project Organization & Key Stakeholders (Simulated)

| Stakeholder Name | Organizational Title | Project Role | Platform RBAC Mapping |
| :--- | :--- | :--- | :--- |
| **Rohan Wickramasinghe** | Managing Director | Executive Sponsor & Business Owner | Read-only executive reporting consumer (via Manager/Admin exports) |
| **Dilani Jayawardena** | Head of Sales | Primary Business SME & Product Owner | `SALES_MANAGER` |
| **Kasun Perera** | IT & Systems Lead | Technical Governance & Security Reviewer | `ADMIN` |
| **Nalin Fernando** | Senior Sales Representative | Lead Sales Pilot User & Workflow Validator | `SALES_REPRESENTATIVE` |
| **Amaya Silva** | Junior Sales Representative | End-User Representative (Usability & AI Drafting) | `SALES_REPRESENTATIVE` |
| **Tharindu Bandara** | Operations & Inventory Coordinator | Product Catalog & Wholesale Supply SME | Indirect / Catalog Input |
| **Sanjeewa Karunaratne** | Finance & Compliance Officer | Audit Trail & `LKR` Reporting Reviewer | Audit Reviewer |
| **Lead BA & Full-Stack Engineer** | Project Lead (Portfolio Author) | Business Analysis, Architecture, Dev & QA | System Implementer |

---

## 6. High-Level 4-Week Schedule (80 Hours Total / 20 Hours per Week)

The delivery plan is structured into sequential, phase-gated milestones. **No phase begins until the preceding phase passes user verification.**

| Week | Effort | Phase / Sprint Focus | Key Deliverables | Milestone Gate |
| :--- | :--- | :--- | :--- | :--- |
| **Week 1** | 20 hrs | **Phase 1: Initiation & Phase 2: Requirements / Data Design** | Project Charter, Stakeholder Register, Scope & Risk Register, Jira Setup Guide; Functional Requirements (`REQ-*`), ERD / Prisma Schema design, RBAC Matrix, API Contract Spec. | Phase 1 Sign-off → Phase 2 Sign-off |
| **Week 2** | 20 hrs | **Phase 3 (Sprint 1): Backend Core, Auth, RBAC & Core CRM APIs** | PostgreSQL + Prisma migrations & seed (`LKR` wholesale data), `bcrypt`/JWT auth, RBAC middleware, `audit_logs` service, Account/Contact/Product/Lead/Opportunity/Task REST APIs + Zod validation + Vitest/Supertest suite. | Sprint 1 Backend Verification |
| **Week 3** | 20 hrs | **Phase 4 (Sprint 2 Part A): Frontend Core, Pipeline UI & Analytics** | React + Vite + TypeScript + Tailwind CSS app shell, Auth flows, Role-aware navigation, Lead qualification & `$transaction` conversion UI, Opportunity pipeline (`WON`/`LOST` modals), Task completion (`completedAt`), Recharts `LKR` dashboard. | Frontend Core Verification |
| **Week 4** | 20 hrs | **Phase 5 (Sprint 2 Part B): AI Assistant, Audit UI & Full QA** | Deterministic local AI template drafting service + human-in-the-loop approval UI (optional backend LLM hook), Audit Log viewer, Soft-delete admin controls, Playwright E2E test suite, README & portfolio documentation. | Final UAT & Portfolio Sign-off |

---

## 7. Charter Authorization

This Project Charter establishes the baseline authority, scope boundaries, and phase-gated governance for **LankaTrade Solutions**. Any modification to the fixed tech stack, RBAC roles, or core business rules requires formal revision to `PROJECT_CONTEXT.md`.
