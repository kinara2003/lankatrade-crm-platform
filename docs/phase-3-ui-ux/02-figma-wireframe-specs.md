# Figma Wireframe Specifications & Layout Blueprints: LankaTrade Solutions CRM

**Document ID:** `LT-P3-WIREFRAMES-02`  
**Phase:** Phase 3 — UI/UX Design  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Canvas Standard:** Desktop `1440×900` (12-column grid, `24px` gutter), Tablet `768×1024`, Mobile `390×844`  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-3-ui-ux/01-design-system.md`

---

## Global App Shell Grid (Authenticated Screens)

All authenticated screens (Screens 2–8) share this persistent shell:
- **Left Sidebar (`240px` fixed on `lg+`, drawer on `< 1024px`):** `bg-slate-900`, LankaTrade Solutions logo + `"LKR Wholesale CRM"` subtitle, role-filtered nav items (`03-navigation-and-rbac-matrix.md`), and bottom user card showing active role pill.
- **Top Bar (`64px` height):** Screen title + breadcrumb (left), global search bar + quick `"+ New"` shortcut (center/right), role indicator pill + notification/overdue task badge + profile logout menu (far right).
- **Main Canvas (`12-column CSS grid` inside `max-w-7xl mx-auto p-6`):** All component specs below specify column spans (`col-span-X` out of `12`).

---

## Screen 1: Login Screen (`/login`)

### Layout Grid
- **Full-Viewport Split Layout (Desktop `1440×900`):**
  - Left Brand Panel (`col-span-5`, `bg-slate-900 text-white`): LankaTrade Solutions brand identity, Sri Lankan B2B wholesale context (*Electronics, Office Equipment & Business Supplies*), default `LKR` currency badge, security notice (*RBAC & Audit-Logged Platform*).
  - Right Auth Panel (`col-span-7`, `bg-slate-50`, centered card `max-w-md bg-white p-8 rounded-xl border border-slate-200`):

```text
+----------------------------------+------------------------------------------+
|  LANKATRADE SOLUTIONS            |   Sign in to LankaTrade CRM              |
|  B2B Wholesale Operations CRM    |   [Alert Banner: 401 / isActive=false]   |
|                                  |                                          |
|  - LKR Pipeline Governance       |   Email Address                          |
|  - Role-Based Security           |   [ nalin@lankatrade.lk               ]  |
|  - Local AI Draft Assistant      |                                          |
|                                  |   Password                               |
|  (Hidden on mobile < 768px)      |   [ ••••••••••••                 (eye) ]  |
|                                  |                                          |
|                                  |   [        Sign In  (Navy CTA)         ] |
|                                  |   Note: Accounts provisioned by IT Admin |
+----------------------------------+------------------------------------------+
```

### Component & Validation Specs
- **No Self-Registration Link:** User provisioning is strictly controlled by `ADMIN` (`Kasun Perera`).
- **Validation & States:**
  - Empty/malformed email triggers inline Zod error (`text-rose-600`).
  - Inactive user (`isActive: false`) displays rose alert banner: `"Account deactivated. Contact your LankaTrade Administrator."`
  - Loading state disables button and shows `"Signing in..."` spinner.

---

## Screen 2: Executive & Team Dashboard (`/dashboard`)

### Layout Grid (`12-Column Grid`)
- **Header Row (`col-span-12`):** Page Title (`"Sales & Operations Dashboard"`), Scope Indicator (`"Team Overview"` for `ADMIN`/`SALES_MANAGER` vs. `"My Pipeline"` for `SALES_REPRESENTATIVE`), Date Range filter (`This Month`, `This Quarter`, `YTD`, `All Time`), and Rep Filter dropdown (visible to `ADMIN` / `SALES_MANAGER` only).
- **KPI Section (`9 KPI Cards` in `grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4`):** Clean `3×3` matrix on desktop.
- **Recharts Analytics Section (`5 Recharts Visualizations` across `12-column grid`):**
  - Row 1: Chart 1 (`col-span-12 xl:col-span-7`) + Chart 2 (`col-span-12 xl:col-span-5`)
  - Row 2: Chart 3 (`col-span-12 lg:col-span-4`) + Chart 4 (`col-span-12 lg:col-span-4`) + Chart 5 (`col-span-12 lg:col-span-4`)

### The 9 KPI Cards (`tabular-nums`, `LKR` formatted)

| # | KPI Card Title | Metric Definition | Accent / Semantic Badge |
| :-: | :--- | :--- | :--- |
| **1** | **Open Pipeline Value** | Sum of `estimatedValue` / `dealValue` (`LKR`) across active open stages (`PROSPECTING`, `PROPOSAL_SENT`, `NEGOTIATION`) | Navy icon + active deal count |
| **2** | **Won Revenue (`LKR`)** | Sum of `dealValue` (`LKR`) for `WON` opportunities in selected period | Emerald badge (`+WON count`) |
| **3** | **Weighted Pipeline (`LKR`)** | Stage-weighted forecast value (`LKR`) across active stages | Blue info badge |
| **4** | **Win Rate (%)** | `WON / (WON + LOST) × 100` | Emerald (`>= 40%`) / Amber (`< 40%`) |
| **5** | **Average Deal Size (`LKR`)** | Mean `dealValue` (`LKR`) across closed `WON` opportunities | Slate / Navy |
| **6** | **Qualified Leads** | Count of active Leads in `QUALIFIED` status ready for `$transaction` conversion | Emerald `"Ready to Convert"` pill |
| **7** | **Lead Conversion Rate (%)** | `CONVERTED / Total Leads × 100` | Blue / Emerald indicator |
| **8** | **Overdue Follow-Up Tasks** | Count of open tasks (`PENDING`/`IN_PROGRESS`) with `dueDate < now` | Rose alert badge (`> 0` highlights red) |
| **9** | **Pending AI Draft Approvals** | Count of AI communication drafts awaiting human approval (`PENDING_APPROVAL`) | Amber badge linking to review queue |

### The 5 Recharts Visualizations

| # | Chart Title | Recharts Component | Axes / Series & Business Purpose |
| :-: | :--- | :--- | :--- |
| **1** | **Monthly `LKR` Won Revenue vs. Target / Closed Value** | `<ResponsiveContainer>` + `<AreaChart>` (or `<BarChart>`) | X: Month (`Jan–Dec`); Y: `LKR` (compact `LKR 1.2M` ticks, full `LKR` tooltip). Tracks monthly wholesale revenue trend. |
| **2** | **Pipeline Value by Stage (`LKR`)** | `<BarChart layout="vertical">` | Y: Stage (`PROSPECTING`, `PROPOSAL_SENT`, `NEGOTIATION`, `WON`, `LOST`); X: Sum in `LKR` + count tooltip. Excludes `isActive: false` records from open pipeline. |
| **3** | **Lead Qualification & Conversion Funnel** | `<BarChart>` (Ordered Funnel Bars) | Categories: `NEW` → `CONTACTED` → `QUALIFIED` → `CONVERTED` (with `UNQUALIFIED` callout). Shows drop-off before conversion gate. |
| **4** | **Lost Deal Root-Cause Breakdown** | `<PieChart>` (Donut `innerRadius={55}`) | Slices grouped by mandatory `lostReason` (Price, Credit Terms, Stock Availability, Competitor, Timing) with `LKR` lost value & % in tooltip. |
| **5** | **Rep Performance & Task Completion (`LKR`)** | `<ComposedChart>` / `<BarChart>` | X: Sales Rep (`Nalin`, `Amaya`, etc.); Bars: `WON` `LKR` value; Line/Secondary Bar: Task completion rate (% with `completedAt`). *(For `SALES_REPRESENTATIVE`, switches to Personal Weekly Activity & Task Completion trend.)* |

---

## Screen 3: Companies & Contacts Directory + Detail View (`/companies`, `/companies/:id`)

### 3A. Directory View (`/companies`)
- **Top Filter Bar (`col-span-12`):** Search by company name / BR number / contact email, Industry filter (`Corporate`, `SME`, `Retail Reseller`, `Institution`), Status toggle (`Active Only [Default]` / `Include Inactive`), Owner filter (`SALES_MANAGER`/`ADMIN`), and `"+ New Company"` CTA.
- **Directory Table (`col-span-12 bg-white rounded-lg border`):** Columns: Company Name, Industry, Primary Contact (Name + Phone), Active Opportunities Count, Won Revenue (`LKR`), Assigned Rep, Status Badge (`Active` / `Inactive`), Row Actions (`View`, `Edit`, `Deactivate` if permitted).

### 3B. Company Detail View (`/companies/:id`) — `8 + 4` Split Grid
```text
+---------------------------------------------+-------------------------------+
| [<- Back] Ceylon Tech Printers (Pvt) Ltd    | [AI Draft Follow-Up] [Edit]   |
| [Active Badge] | Owner: Nalin Fernando      | [Deactivate (Soft-Delete)]    |
+---------------------------------------------+-------------------------------+
| LEFT MAIN PANEL (col-span-12 xl:col-span-8) | RIGHT RAIL (col-span-4)       |
| Tabs: [Contacts (3)] [Opportunities (LKR)]  | ACTIVITY TIMELINE             |
|       [Tasks (4)]    [Wholesale Catalog Ref]| - Task Completed (completedAt)|
|                                             | - Opp Marked WON (LKR 1.25M)  |
| Tab Content Table / Cards                   | - AI Draft Approved by Nalin  |
| (+ Add Contact / + New Task buttons)        | - Lead Converted ($txn)       |
+---------------------------------------------+-------------------------------+
```
- **Activity Timeline (`col-span-4`):** Chronological vertical feed merging Tasks (`completedAt` badge), Opportunity stage transitions (`LKR`), AI draft approvals, and relevant `audit_logs` events.
- **Catalog Quick-Reference Tab/Drawer:** Links active `LKR` wholesale products (`Electronics`, `Office Equipment`, `Business Supplies`) for quoting context (managed in full Catalog tab/route by `ADMIN`/`SALES_MANAGER`).

---

## Screen 4: Leads List & Conversion Modal (`/leads`)

### Layout Grid (`12-Column Grid`)
- **Status Summary Tabs (`col-span-12`):** `All`, `NEW`, `CONTACTED`, `QUALIFIED` (highlighted Emerald count), `UNQUALIFIED`, `CONVERTED`.
- **Filter Bar:** Search input, Source filter (`Trade Expo`, `Referral`, `Inbound Web`, `Cold Call`), Assigned Rep filter, `"+ New Lead"` button.
- **Leads Table (`col-span-12`):**
  - Columns: Lead Company, Contact Name & Phone, Estimated Value (`LKR`), Source, Status Badge, Assigned Rep, Updated Date, Actions.
  - **Conversion Button Rule:** `"Convert to Opportunity"` button is **enabled only when `status === 'QUALIFIED'`**. For `NEW`, `CONTACTED`, `UNQUALIFIED`, or `CONVERTED`, the button is visually muted/disabled with tooltip: `"Only QUALIFIED leads can be converted"` (and backend still enforces `400`/`409`).
  - **Row Action:** `"AI Draft"` opens the slide-over Human-in-the-Loop AI Communication Drawer.

### Lead Conversion Modal (Triggered on `QUALIFIED` Leads)
- **Header:** `"Convert Qualified Lead to Opportunity"` + Badge `"Atomic Prisma $transaction"`.
- **Body (`space-y-4`):**
  1. **Company / Account Mapping:** Radio toggle — `"Create New Company Account"` (pre-filled from Lead) OR `"Link to Existing Active Company"` (searchable dropdown).
  2. **Primary Contact Preview:** Pre-filled Contact Name, Email, Phone.
  3. **New Opportunity Details:** Opportunity Title, Initial Stage (`PROSPECTING` default), Estimated Value (`LKR`, pre-filled), Target Close Date.
  4. **Governance Summary Box (`bg-blue-50 border-blue-200`):** `"Confirming will atomically create the Account/Contact/Opportunity in LKR, mark this Lead CONVERTED, and record an audit_logs entry."`
- **Footer:** `[Cancel]` `[Confirm Conversion (Navy CTA)]`.

---

## Screen 5: Opportunities Kanban Pipeline & List View (`/opportunities`)

### Layout Grid (`12-Column Grid`)
- **Toolbar (`col-span-12`):** View Switcher (`[Kanban Board]` | `[List View]`), Rep filter, Min/Max `LKR` filter, Status toggle (`Active` / `Include Soft-Deleted` for Manager/Admin), `"+ New Opportunity"` CTA.
- **Kanban Board View (Desktop `xl:` 5 Columns):**
  - Columns: `PROSPECTING` | `PROPOSAL_SENT` | `NEGOTIATION` | `WON` | `LOST`.
  - Each column header shows Stage Name, Deal Count, and Stage Sum (`LKR 3,450,000.00`).
  - Each Kanban Card (`bg-white p-3.5 rounded-lg border shadow-xs`) displays: Opportunity Title, Company Name, `LKR` Value (`tabular-nums font-semibold`), Assigned Rep avatar/initials, Expected Close Date, and quick menu (`Move Stage`, `AI Draft`, `View Detail`, `Deactivate`).
- **List View:** Sortable table showing Opportunity Title, Company, Stage Badge, Estimated/Deal Value (`LKR`), `wonLostDate`, `lostReason` (truncated with tooltip), Owner, and Actions.

### Guided Closure Modals (Enforcing Core Business Rules)
- **Move to `WON` Modal:**
  - Triggered whenever user drags/selects `WON`.
  - Mandatory Fields: **`dealValue` (`LKR`, `> 0`)** + **`wonLostDate` (`YYYY-MM-DD`)**.
  - Inline Zod validation prevents submission if either is blank or invalid.
- **Move to `LOST` Modal:**
  - Triggered whenever user drags/selects `LOST`.
  - Mandatory Field: **`lostReason`** (dropdown preset: *Price / Margin*, *Credit Terms*, *Stock / Lead Time*, *Lost to Competitor*, *Project Cancelled* + mandatory explanatory note).
- **AI Follow-Up Slide-Over Drawer (Shared across Leads & Opportunities):**
  - Displays template selector (`Quote Follow-Up`, `Negotiation Check-In`, `Qualification Intro`), Engine badge (`Deterministic Local Template Engine` or `Backend LLM`), editable Subject/Body, and mandatory **`"Approve Draft"`** action before `"Mark as Sent"` becomes active.

---

## Screen 6: Tasks & Activities Manager (`/tasks`)

### Layout Grid (`12-Column Grid`)
- **Summary Strip (`3 mini cards`, `col-span-12`):**
  1. **Overdue Tasks** (`bg-rose-50 border-rose-200 text-rose-800` when `> 0`)
  2. **Due Today** (`bg-amber-50 border-amber-200 text-amber-800`)
  3. **Completed This Week** (`bg-emerald-50 border-emerald-200 text-emerald-800`)
- **Filter Bar (`col-span-12`):** Quick filter pills (`All Open`, `Overdue Only`, `Due Today`, `Completed`), Priority filter (`HIGH`, `MEDIUM`, `LOW`), Linked Entity filter (`Lead`, `Opportunity`, `Company`), Assignee filter (Manager/Admin), `"+ New Task"` CTA.
- **Task List Table / Cards (`col-span-12`):**
  - Rows where `status !== 'COMPLETED' && status !== 'CANCELLED' && dueDate < today` display a **rose left border (`border-l-4 border-l-rose-500`)** and **`"OVERDUE"` rose badge** with days overdue (e.g., `"3 days overdue"`).
  - Columns: Completion Checkbox / Status Pill, Task Title & Linked CRM Record (clickable link to Lead/Opp/Company), Priority Badge, Due Date (`Overdue` indicator), Assignee, **`completedAt` Timestamp** (`"2026-12-01 14:20"` when `COMPLETED`, `"—"` otherwise), Actions (`Complete`, `Edit`).
- **Complete Task Behavior:** Clicking `"Mark Complete"` opens a lightweight confirmation/timestamp modal (pre-filled with current date/time) guaranteeing `completedAt` is captured and persisted before updating to `COMPLETED`.

---

## Screen 7: Reports & CSV Export Center (`/reports`)

### Layout Grid (`12-Column Grid`)
- **Header & Filter Panel (`col-span-12 bg-white p-4 rounded-lg border`):** Report Category Selector, Date Range (`From` – `To`), Rep Selector (Manager/Admin), Opportunity Stage / Lead Status filters, and **`"Export CSV"`** button.
- **Report Tabs (`col-span-12`):**
  1. **Sales Performance (`LKR`)** — Closed `WON` revenue by Rep and Month, average deal size (`LKR`), win rate.
  2. **Pipeline & Lost Reason Analysis** — Open pipeline aging + breakdown of `LOST` deals by `lostReason` and lost `LKR` value.
  3. **Lead Conversion & Activity SLA** — Lead conversion rates by source + Task completion (`completedAt` vs. `dueDate` on-time rate).
  4. **Wholesale Product Catalog (`LKR`)** — Active vs. discontinued (`isActive: false`) SKUs across Electronics, Office Equipment, and Business Supplies (with Admin/Manager `"Add Product"` / `"Deactivate"` actions).
- **Preview Table + CSV Export (`col-span-12`):** Displays exact rows matching active filters with `LKR` columns formatted cleanly (`1250000.00` numeric or `LKR` column) before downloading UTF-8 `.csv`.

---

## Screen 8: Admin User Management & Audit Log Viewer (`/admin`)

### Layout Grid (`12-Column Grid`, Tabbed Admin Console)

#### Tab A: User Management (`/admin/users` — `ADMIN` Only)
- **Header:** `"User Governance & RBAC"` + `"+ Provision User"` button.
- **Users Table (`col-span-12`):** Name, Email, Role Badge (`ADMIN` Navy, `SALES_MANAGER` Blue, `SALES_REPRESENTATIVE` Slate), Status (`Active` Emerald / `Inactive` Rose), Last Login, Actions (`Edit Role`, `Deactivate` / `Reactivate`).
- **Provision / Edit User Modal:** Name, Email, Temporary Password (hashed with `bcrypt`, required on create), Role (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`).
- **Deactivation Rule:** Clicking `"Deactivate"` sets `isActive: false` via confirmation modal—immediately blocking login and JWT access while preserving historical ownership.

#### Tab B: Audit Log Viewer (`/admin/audit-logs` — `ADMIN` & `SALES_MANAGER`)
- **Filter Bar (`col-span-12`):** Entity Type (`USER`, `ACCOUNT`, `CONTACT`, `PRODUCT`, `LEAD`, `OPPORTUNITY`, `TASK`, `AI_DRAFT`), Action Type (`LOGIN_BLOCKED`, `DEACTIVATED`, `LEAD_CONVERTED`, `OPPORTUNITY_WON`, `OPPORTUNITY_LOST`, `TASK_COMPLETED`, `AI_DRAFT_APPROVED`), Actor dropdown, Date Range.
- **Immutable Audit Table (`col-span-12`):**
  - Columns: Timestamp (UTC/Local), Actor (Name + Role), Action Badge, Entity Type & ID (`monospace`), Summary, `"Inspect Diff"` button.
  - **Slide-Over JSON Diff Drawer:** Displays `previousState` vs. `newState` side-by-side in monospace formatting. Zero edit/delete buttons exist anywhere in the Audit Log UI.
