# Navigation & RBAC Permissions Matrix: LankaTrade Solutions CRM

**Document ID:** `LT-P3-NAV-RBAC-03`  
**Phase:** Phase 3 — UI/UX Design  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-2-requirements/01-brd-and-srs.md`, `docs/phase-3-ui-ux/02-figma-wireframe-specs.md`

---

## 1. Security Principle: UI Convenience vs. Backend Enforcement

- **Frontend Role Gating:** Sidebar links, route guards (`React Router`), and action buttons adapt cleanly to the authenticated user's role (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`) to prevent clutter and accidental clicks.
- **Authoritative Backend RBAC:** Every REST API endpoint independently enforces JWT validity, `isActive === true`, and RBAC role/ownership middleware. Hiding a button in Figma/React **never** replaces backend `401 Unauthorized` / `403 Forbidden` enforcement.

---

## 2. Left Sidebar & Top-Bar Navigation Visibility

### 2.1 Left Sidebar Navigation (`240px`)

| Nav Group | Sidebar Item | Route | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Notes / Scope Behavior |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Core** | **Dashboard** | `/dashboard` | Visible *(Team)* | Visible *(Team)* | Visible *(My Pipeline)* | Team-wide KPIs/charts for Admin & Manager; rep-scoped metrics for Rep. |
| **CRM** | **Leads** | `/leads` | Visible *(All)* | Visible *(All)* | Visible *(Assigned)* | Includes `QUALIFIED`-only Convert button. |
| **CRM** | **Opportunities** | `/opportunities` | Visible *(All)* | Visible *(All)* | Visible *(Assigned)* | Kanban + List view with `WON`/`LOST` closure rules. |
| **CRM** | **Companies & Contacts** | `/companies` | Visible *(All)* | Visible *(All)* | Visible *(Assigned / Directory)* | Detail view includes Activity Timeline & Contacts. |
| **Operations** | **Tasks & Activities** | `/tasks` | Visible *(All)* | Visible *(All)* | Visible *(Assigned)* | Highlights overdue tasks and enforces `completedAt`. |
| **Intelligence** | **Reports & CSV Center** | `/reports` | Visible *(Full)* | Visible *(Full)* | Visible *(Personal + Catalog)* | Includes Product Catalog (`LKR`) tab; Rep sees personal export/catalog only. |
| **Governance** | **Audit Logs** | `/admin/audit-logs` | Visible | Visible | **Hidden** (`403` on route/API) | Immutable `audit_logs` viewer. |
| **Governance** | **User Management** | `/admin/users` | Visible | **Hidden** (`403` on route/API) | **Hidden** (`403` on route/API) | Provision users, change roles, toggle `isActive`. |

### 2.2 Top Utility Bar Controls (`64px`)

| Top-Bar Element | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Behavior |
| :--- | :---: | :---: | :---: | :--- |
| **Global Search** | Visible *(All active CRM)* | Visible *(All active CRM)* | Visible *(Scoped records)* | Searches Companies, Contacts, Leads, Opportunities. |
| **Quick `"+ New"` Menu** | `Lead`, `Company`, `Opp`, `Task`, `Product`, `User` | `Lead`, `Company`, `Opp`, `Task`, `Product` | `Lead`, `Company`, `Opp`, `Task` | Only renders creation shortcuts the active role can submit. |
| **Overdue Tasks Bell Badge** | Team overdue count | Team overdue count | Personal overdue count | Navigates to `/tasks?filter=overdue`. |
| **Pending AI Drafts Pill** | Team pending drafts | Team pending drafts | Personal pending drafts | Navigates to pending AI human-approval queue. |
| **Role Badge & User Menu** | `ADMIN` (Navy badge) | `SALES_MANAGER` (Blue badge) | `SALES_REPRESENTATIVE` (Slate badge) | Displays signed-in user name, role, and `Sign Out` button. |

---

## 3. Screen-by-Screen Action Button Permissions Matrix

Legend: **Allow (All)** = Allowed across all records | **Allow (Own)** = Allowed on records owned/assigned to user | **Allow** = Action permitted | **Deny** = Hidden/Disabled in UI & `403` on Backend.

### 3.1 Companies, Contacts & Wholesale Catalog (`LKR`)

| Action / Button | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Business Rule / Enforcement |
| :--- | :---: | :---: | :---: | :--- |
| View Active Companies & Contacts | Allow (All) | Allow (All) | Allow (Own) | Active (`isActive: true`) shown by default. |
| Toggle `"Include Inactive"` Filter | Allow | Allow | Deny | Historical soft-deleted inspection for oversight roles. |
| `+ New Company` / `+ New Contact` | Allow | Allow | Allow | Zod validated; assigns owner. |
| `Edit` Company / Contact | Allow (All) | Allow (All) | Allow (Own) | Ownership verified in backend service. |
| `Deactivate (Soft-Delete)` Company / Contact | Allow | Allow | **Deny** | Sets `isActive: false` + writes `audit_logs`. Never hard-deletes. |
| Browse Active Wholesale Products (`LKR`) | Allow | Allow | Allow | Displays `LKR` pricing across 3 categories. |
| `+ Add Product` / `Edit Product` / `Deactivate Product` | Allow | Allow | **Deny** | Soft-delete sets `isActive: false` + writes `audit_logs`. |

### 3.2 Leads & Conversion Workflow

| Action / Button | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Business Rule / Enforcement |
| :--- | :---: | :---: | :---: | :--- |
| View Leads | Allow (All) | Allow (All) | Allow (Own) | Filtered by status tabs. |
| `+ New Lead` | Allow | Allow | Allow | Defaults currency to `LKR`, status to `NEW`. |
| `Edit Lead` / Change Status (`CONTACTED`, `QUALIFIED`, `UNQUALIFIED`) | Allow (All) | Allow (All) | Allow (Own) | Status transitions logged in `audit_logs`. |
| `Reassign Lead Owner` | Allow | Allow | **Deny** | Target user must have `isActive: true`. |
| `Convert to Opportunity` Modal Button | Allow *(if `QUALIFIED`)* | Allow *(if `QUALIFIED`)* | Allow (Own, *if `QUALIFIED`*) | **Disabled/blocked unless `status === 'QUALIFIED'`**. Executes inside Prisma `$transaction`. |
| `Deactivate (Soft-Delete)` Lead | Allow | Allow | **Deny** | Sets `isActive: false` + writes `audit_logs`. |

### 3.3 Opportunities Pipeline & Closure

| Action / Button | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Business Rule / Enforcement |
| :--- | :---: | :---: | :---: | :--- |
| View Opportunities (Kanban & List) | Allow (All) | Allow (All) | Allow (Own) | Values displayed in `LKR` (`tabular-nums`). |
| `+ New Opportunity` | Allow | Allow | Allow | Defaults currency to `LKR`. |
| Move Stage (`PROSPECTING` / `PROPOSAL_SENT` / `NEGOTIATION`) | Allow (All) | Allow (All) | Allow (Own) | Logs critical stage transitions. |
| Close as `WON` | Allow (All) | Allow (All) | Allow (Own) | Opens modal requiring **`dealValue` (`LKR`)** + **`wonLostDate`**. |
| Close as `LOST` | Allow (All) | Allow (All) | Allow (Own) | Opens modal requiring **`lostReason`**. |
| `Reassign Opportunity` | Allow | Allow | **Deny** | Only active reps selectable. |
| `Deactivate (Soft-Delete)` Opportunity | Allow | Allow | **Deny** | Sets `isActive: false` + writes `audit_logs`. |

### 3.4 Tasks & Activities

| Action / Button | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Business Rule / Enforcement |
| :--- | :---: | :---: | :---: | :--- |
| View Tasks & Overdue Indicators | Allow (All) | Allow (All) | Allow (Own) | Overdue rows highlighted in Rose. |
| `+ New Task` | Allow *(assign any active user)* | Allow *(assign any active user)* | Allow *(assign self)* | Linked to Lead, Opportunity, or Company. |
| `Mark Complete` (`COMPLETED`) | Allow (All) | Allow (All) | Allow (Own) | Captures/enforces mandatory **`completedAt`** timestamp + writes `audit_logs`. |
| `Cancel / Deactivate Task` | Allow (All) | Allow (All) | Allow (Own) | Preserves task record for reporting. |

### 3.5 AI Communication Assistant (Human-in-the-Loop)

| Action / Button | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Business Rule / Enforcement |
| :--- | :---: | :---: | :---: | :--- |
| `Generate AI Draft` (Local Template Engine / Optional Backend LLM) | Allow | Allow | Allow (Own records) | Zero paid API keys required; saves as `PENDING_APPROVAL`. |
| `Edit Draft` | Allow | Allow | Allow (Own drafts) | Resets/preserves approval requirement prior to send. |
| `Approve Draft` | Allow | Allow | Allow (Own drafts) | Mandatory explicit human approval (`approvedById`, `approvedAt`) + writes `audit_logs`. |
| `Mark Sent / Dispatch` | Allow *(only if `APPROVED`)* | Allow *(only if `APPROVED`)* | Allow *(own, only if `APPROVED`)* | **Disabled/blocked** until draft status is `APPROVED`. |

### 3.6 Reports, CSV Export, User Admin & Audit Logs

| Action / Button | `ADMIN` | `SALES_MANAGER` | `SALES_REPRESENTATIVE` | Business Rule / Enforcement |
| :--- | :---: | :---: | :---: | :--- |
| View Team Reports & Recharts Analytics | Allow | Allow | **Deny** *(sees Personal Metrics only)* | Team aggregates scoped on backend. |
| `Export CSV` | Allow (All reports) | Allow (All reports) | Allow (Personal pipeline/tasks only) | Exports UTF-8 CSV in `LKR`. |
| View & Filter `audit_logs` | Allow | Allow | **Deny** | `403 Forbidden` for `SALES_REPRESENTATIVE`. |
| `Inspect JSON Diff` (`audit_logs`) | Allow | Allow | **Deny** | Read-only drawer; no edit/delete exists. |
| `+ Provision User` / `Edit User Role` / `Toggle isActive` | Allow | **Deny** | **Deny** | `ADMIN`-only governance; writes `audit_logs`. |
