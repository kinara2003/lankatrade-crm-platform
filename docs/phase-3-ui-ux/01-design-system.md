# UI/UX Design System: LankaTrade Solutions CRM

**Document ID:** `LT-P3-DESIGN-SYS-01`  
**Phase:** Phase 3 — UI/UX Design  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**Target Stack:** React, TypeScript, Vite, Tailwind CSS, Recharts  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-2-requirements/01-brd-and-srs.md`

---

## 1. Design Philosophy & Aesthetic Direction

- **Persona Alignment:** Built for B2B wholesale sales teams, managers, and system admins in Sri Lanka (*LankaTrade Solutions*) handling high-value `LKR` quotes across electronics, office equipment, and business supplies.
- **Visual Tone:** Clean, high-clarity **Enterprise B2B SaaS** aesthetic—restrained neutral surfaces (`slate`), authoritative navigation/primary brand accents (`navy` / deep `slate-900`), unambiguous semantic feedback (`emerald`, `amber`, `rose`), and crisp tabular numerals (`tabular-nums`) for `LKR` financial figures.
- **Zero-Friction Governance:** Business rules from `PROJECT_CONTEXT.md` (e.g., `QUALIFIED`-only conversion, `WON` requiring `dealValue` + `wonLostDate`, `LOST` requiring `lostReason`, `COMPLETED` requiring `completedAt`, and human approval before AI dispatch) are surfaced through explicit status badges, guided modals, and clear inline feedback rather than silent failures.

---

## 2. Color Palette & Semantic Tokens

All colors map directly to Tailwind CSS utility scales so Figma design tokens translate 1-to-1 into Phase 4 frontend components.

### 2.1 Brand, Surface & Neutral Scale (`Navy` & `Slate`)

| Token Role | Name | Hex | Tailwind Class Equivalent | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Brand / Sidebar** | Deep Navy | `#0F172A` | `bg-slate-900` | Left sidebar shell, primary header emphasis |
| **Primary Interactive** | Lanka Navy | `#1E3A8A` | `bg-blue-900` / `text-blue-900` | Primary CTAs, active nav accent, focus rings |
| **Primary Hover** | Royal Navy | `#1D4ED8` | `hover:bg-blue-700` | Hover state for primary buttons |
| **App Canvas** | Soft Slate | `#F8FAFC` | `bg-slate-50` | Main application background |
| **Card / Panel Surface** | Pure White | `#FFFFFF` | `bg-white` | KPI cards, tables, Kanban cards, modals |
| **Subtle Surface / Table Header** | Muted Slate | `#F1F5F9` | `bg-slate-100` | Table headers, secondary panels, skeleton base |
| **Border / Divider** | Hairline Slate | `#E2E8F0` | `border-slate-200` | Card borders, input borders, grid dividers |
| **Primary Text** | Ink Slate | `#0F172A` | `text-slate-900` | Headings, primary data values, `LKR` totals |
| **Secondary Text** | Body Slate | `#475569` | `text-slate-600` | Labels, table metadata, helper text |
| **Muted / Disabled Text** | Muted Slate | `#94A3B8` | `text-slate-400` | Placeholders, inactive timestamps |

### 2.2 Semantic Status & Badge Palette (`Emerald`, `Amber`, `Rose`, `Slate`)

| Semantic Intent | Status Examples | Background | Text | Border | Tailwind Classes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Success / Positive** | `QUALIFIED`, `WON`, `COMPLETED`, `APPROVED`, `Active (isActive: true)` | `#ECFDF5` | `#047857` | `#A7F3D0` | `bg-emerald-50 text-emerald-700 border-emerald-200` |
| **Warning / Attention** | `CONTACTED`, `NEGOTIATION`, `PENDING_APPROVAL`, `Due Today`, `At Risk` | `#FFFBEB` | `#B45309` | `#FDE68A` | `bg-amber-50 text-amber-700 border-amber-200` |
| **Danger / Overdue / Lost** | `LOST`, `Overdue Task`, `Blocked / Validation Error`, `Inactive (isActive: false)` | `#FFF1F2` | `#BE123C` | `#FECDD3` | `bg-rose-50 text-rose-700 border-rose-200` |
| **Info / Active Pipeline** | `NEW`, `PROSPECTING`, `PROPOSAL_SENT`, `IN_PROGRESS` | `#EFF6FF` | `#1D4ED8` | `#BFDBFE` | `bg-blue-50 text-blue-700 border-blue-200` |
| **Neutral / Archived** | `UNQUALIFIED`, `CONVERTED`, `CANCELLED`, `Soft-Deleted` | `#F1F5F9` | `#475569` | `#CBD5E1` | `bg-slate-100 text-slate-600 border-slate-300` |

### 2.3 Recharts Series Palette
Consistent chart color sequence across the 5 dashboard visualizations:
1. `#1E3A8A` (Navy — Primary Pipeline / Active `LKR`)
2. `#059669` (Emerald — `WON` Revenue / Qualified)
3. `#D97706` (Amber — `NEGOTIATION` / Pending)
4. `#2563EB` (Royal Blue — `PROPOSAL_SENT` / Target)
5. `#E11D48` (Rose — `LOST` / Overdue)
6. `#64748B` (Slate — `UNQUALIFIED` / Other)

---

## 3. Typography Scale & Financial Formatting

- **Primary Font Family:** `Inter, ui-sans-serif, system-ui, -apple-system, sans-serif`
- **Monospace Font Family:** `JetBrains Mono, ui-monospace, SFMono-Regular, monospace` (for SKUs, `REQ-*` / entity IDs, and `audit_logs` JSON payload previews).
- **Financial Rule (`LKR`):** Every monetary value, KPI card, table cell, and chart tooltip **must** apply `font-variant-numeric: tabular-nums` (`tabular-nums`) and explicit `LKR` prefix formatting (e.g., `LKR 1,250,000.00` or compact `LKR 1.25M` on tight axis ticks with full `LKR` value in tooltips).

| Style Token | Size / Line Height | Weight | Tailwind Class | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Page Title (H1)** | `24px / 32px` | `700 (Bold)` | `text-2xl font-bold tracking-tight text-slate-900` | Screen header titles |
| **Section Title (H2)** | `18px / 28px` | `600 (Semibold)` | `text-lg font-semibold text-slate-900` | Card & chart headers, modal titles |
| **Card / Group Title (H3)** | `15px / 22px` | `600 (Semibold)` | `text-sm font-semibold text-slate-800` | Sub-panels, timeline groups |
| **KPI Metric Value** | `24px / 32px` | `700 (Bold)` | `text-2xl font-bold tabular-nums text-slate-900` | Primary KPI figures (`LKR` & counts) |
| **Body Default** | `14px / 20px` | `400 (Regular)` | `text-sm text-slate-700` | Table cells, form inputs, descriptions |
| **Label / Table Header** | `12px / 16px` | `600 (Semibold)` | `text-xs font-semibold uppercase tracking-wider text-slate-500` | Table `<th>`, KPI labels, form labels |
| **Caption / Badge / Timestamp** | `12px / 16px` | `500 (Medium)` | `text-xs font-medium text-slate-500` | Status pills, `completedAt`, audit timestamps |

---

## 4. Layout Grid, Spacing & Responsive Breakpoints

### 4.1 Spacing System (`4px / 8px` Base Unit)
- **App Shell:**
  - Fixed Left Sidebar: `240px` (`w-60`) on desktop (`lg+`), collapsible slide-over drawer on `< 1024px`.
  - Top Utility Bar: `64px` (`h-16`) sticky header containing breadcrumbs/screen title, global quick-search, active role badge (`ADMIN` / `SALES_MANAGER` / `SALES_REPRESENTATIVE`), and user profile menu.
  - Main Content Container: `p-6` (`24px`) on desktop, `p-4` (`16px`) on mobile/tablet, max content width `1440px` (`max-w-7xl mx-auto`).
- **Component Spacing:**
  - Grid gap between cards/charts: `gap-4` (`16px`) or `gap-6` (`24px`).
  - Internal card padding: `p-5` (`20px`) for KPI/chart cards; `p-6` (`24px`) for modals and detail panels.
  - Form field vertical rhythm: `space-y-4` (`16px`); input height `40px` (`h-10`); border radius `8px` (`rounded-lg`) for cards/inputs, `9999px` (`rounded-full`) for status badges.

### 4.2 Responsive Breakpoints (Tailwind CSS)

| Breakpoint | Width | Layout Adaptation |
| :--- | :--- | :--- |
| **Mobile (`base` / `< 640px`)** | `< 640px` | Single-column stack (`grid-cols-1`); sidebar hidden behind hamburger drawer; tables scroll horizontally inside `overflow-x-auto` wrapper. |
| **Tablet (`md` / `>= 768px`)** | `768px–1023px` | 2-column KPI grid (`md:grid-cols-2`); 2-column form layouts; slide-over detail drawers (`max-w-lg`). |
| **Desktop (`lg` / `>= 1024px`)** | `1024px–1279px` | Persistent `240px` sidebar; 3-column KPI grid (`lg:grid-cols-3` for 9 KPIs = clean `3×3` grid); 2-column chart grid. |
| **Wide Desktop (`xl` / `>= 1280px`)** | `>= 1280px` | Full 12-column grid (`grid-cols-12`), horizontal 5-column Opportunities Kanban board without cramped cards, split detail + activity timeline layout (`8 + 4` columns). |

---

## 5. Standard Component States

Every screen in `02-figma-wireframe-specs.md` must implement these 4 standardized UI states:

### 5.1 Loading State
- **Page / Table / KPI Cards:** Neutral pulsing skeleton placeholders (`animate-pulse bg-slate-200 rounded`) matching the exact card/row dimensions to prevent layout shift (CLS).
- **Button / Mutation Submit:** Inline spinner inside the clicked button (`disabled` attribute active + label change, e.g., `"Converting..."`, `"Saving..."`) to prevent duplicate submissions—especially critical for Lead `$transaction` conversion.

### 5.2 Empty State
- Centered container (`py-12 px-6 text-center border border-dashed border-slate-300 rounded-lg bg-white`) containing:
  1. Muted outline icon (`40px`, `text-slate-400`).
  2. Clear title (e.g., `"No qualified leads ready for conversion"`).
  3. Explanatory subtext (e.g., `"Only leads marked QUALIFIED can be converted into Opportunities."`).
  4. Role-permitted primary CTA (e.g., `"+ New Lead"` or `"Clear Filters"`).

### 5.3 Error State
- **Form / Field Validation (Zod / Business Rules):** `border-rose-500` input ring + `12px` `text-rose-600` helper text directly beneath the offending field (e.g., `"dealValue in LKR and wonLostDate are required when marking an opportunity WON."`).
- **API / Authorization / Network Failure Banner:** Dismissible alert box (`bg-rose-50 border border-rose-200 text-rose-800 rounded-lg p-4`) with human-readable cause and a `"Retry"` action (or `"Session expired — Sign in again"` for `401`).
- **Inactive Account Login Error:** Explicit alert on Login screen when backend rejects `isActive: false` (`"Your account has been deactivated. Contact your LankaTrade Administrator."`).

### 5.4 Confirmation Modals
All high-impact mutations use a centered backdrop modal (`bg-slate-900/50 backdrop-blur-xs`, `max-w-md` or `max-w-lg`, keyboard `Esc` closeable unless submitting):

| Modal Type | Visual Accent | Required Controls & Behavior |
| :--- | :--- | :--- |
| **Soft-Delete (`isActive: false`)** | Amber/Rose warning icon | Explicitly states record will be **deactivated (soft-deleted)** to preserve historical `LKR` reporting and `audit_logs`, never erased. Primary button: `"Deactivate Record"`. |
| **Lead Conversion (`$transaction`)** | Navy/Emerald icon | Displayed **only** for `QUALIFIED` leads. Previews target Account, Contact, and initial Opportunity (`LKR`) created atomically. Primary button: `"Confirm Conversion"`. |
| **Opportunity `WON` Closure** | Emerald badge | Required inputs: `dealValue (LKR)` (numeric > 0) and `wonLostDate` (date picker). Submit disabled/validated until both are populated. |
| **Opportunity `LOST` Closure** | Rose badge | Required input: `lostReason` (structured dropdown + custom detail text). Submit disabled/validated until `lostReason` is provided. |
| **AI Draft Human Approval** | Navy/Amber badge | Shows editable AI draft body, source template/engine indicator (`Local Template Engine`), and mandatory checkbox/button: `"Approve & Mark Ready to Send"`. Cannot mark `SENT` prior to approval. |
