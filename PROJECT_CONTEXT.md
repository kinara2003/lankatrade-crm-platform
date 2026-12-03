# PROJECT_CONTEXT.md — Permanent Reference Specification

> **Status:** Permanent Workspace Specification (Single Source of Truth)  
> **Scope:** All architecture, database design, API contracts, business logic, testing, and AI features in this repository must strictly conform to this document.

---

## 1. Project Identity

- **Project Name:** LankaTrade Solutions — AI-Assisted CRM & Business Operations Management Platform
- **Project Type:** Independent simulated portfolio project
- **Domain Context:** Medium-sized Sri Lankan wholesale & distribution company supplying electronics, office equipment, and business supplies.

---

## 2. Developer Profile & Collaboration Standard

- **Profile:** Undergraduate Software Engineering student with Business Analyst (BA) internship exposure.
- **Explanation Requirement:** Always explain architectural decisions, SQL/Prisma relations, and business logic clearly **before or alongside** generating files. Explanations should connect technical implementation choices back to business requirements, data integrity, and maintainability.

---

## 3. Fixed Tech Stack

All implementation phases must adhere strictly to the following technology stack without introducing unapproved frameworks or replacements:

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, React Router, Recharts |
| **Backend** | Node.js, Express.js, TypeScript, REST APIs, Zod |
| **Database** | PostgreSQL, Prisma ORM |
| **Security** | `bcrypt`, JWT (HTTP-only cookies or Bearer), RBAC middleware, `dotenv` |
| **Testing** | Vitest, Supertest, Playwright |

---

## 4. Roles & Access Control (RBAC)

The following roles **must be enforced in backend middleware** (never solely on the frontend):

1. `ADMIN`
2. `SALES_MANAGER`
3. `SALES_REPRESENTATIVE`

### Security Standards
- Passwords must be hashed using `bcrypt`.
- Authentication must use JWT (via HTTP-only cookies or `Authorization: Bearer` header).
- Environment configuration and secrets must be managed via `dotenv` (never hardcoded or committed).
- Inactive user accounts (`isActive: false`) must be blocked at authentication and token verification.

---

## 5. Core Business Rules

Every service, controller, validation schema (Zod), and database model (Prisma) must enforce these invariants:

1. **Default Currency:** `LKR` (Sri Lankan Rupee) is the default currency across pricing, deals, and reporting.
2. **Lead Conversion Integrity:**
   - Only `QUALIFIED` leads can be converted to Opportunities.
   - Lead-to-Opportunity conversion **must** execute inside a Prisma `$transaction` to guarantee atomicity across related records.
3. **Opportunity Closure Validation:**
   - `WON` opportunities **require** both `dealValue` and `wonLostDate`.
   - `LOST` opportunities **require** `lostReason`.
4. **Task Completion Tracking:**
   - `COMPLETED` tasks **require** a `completedAt` timestamp.
5. **User Account Status:**
   - Inactive users (`isActive: false`) **cannot log in**.
6. **Soft-Deletion Policy:**
   - Deactivated business records are soft-deleted (`isActive: false`) rather than hard-deleted in order to preserve historical reporting and referential integrity.
7. **Audit Trail (`audit_logs`):**
   - All critical state changes must write a record to `audit_logs`.
8. **AI Assistance & Human-in-the-Loop Policy:**
   - AI features **must default** to a deterministic local template engine (requiring zero paid API keys).
   - Optional LLM integration is permitted **backend-only** (never exposing provider keys or direct calls in the frontend).
   - All AI-generated communications or actions **must require explicit human approval** before sending.

---

## 6. Execution & Governance Rule

- **Strict Phase Gating:** Never skip ahead across phases.
- **Verification Gate:** Wait for explicit user verification and sign-off after completing each phase before starting the next phase.
