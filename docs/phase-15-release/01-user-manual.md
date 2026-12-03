# LankaTrade Solutions CRM — End-User Manual

**Version:** 1.0.0  
**Audience:** `ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`  
**Currency Standard:** Sri Lankan Rupee (`LKR`)  

---

## 1. Getting Started & Signing In

1. Open the CRM web application (`/login`).
2. Enter your corporate **Email Address** and **Password**.
3. Click **Sign In**.
   - If your account has been deactivated (`isActive = false`), sign-in is blocked immediately (`ACCOUNT_INACTIVE`). Contact your `ADMIN` to reactivate access.
   - Repeated failed login attempts (>10 within 15 minutes in non-test environments) trigger temporary brute-force rate limiting (`429 RATE_LIMITED`).

---

## 2. Role Permissions at a Glance

| Capability | Sales Representative (`SALES_REPRESENTATIVE`) | Sales Manager (`SALES_MANAGER`) | Administrator (`ADMIN`) |
| :--- | :---: | :---: | :---: |
| View Personal Dashboard & Reports | Yes | Yes | Yes |
| Filter Dashboard/Reports Across All Reps | No | Yes | Yes |
| Create / Update Own Leads, Companies, Contacts | Yes | Yes | Yes |
| Reassign Lead / Company / Opportunity / Task Owner | No | Yes | Yes |
| Soft-Deactivate Business Records (`isActive: false`) | No | Yes | Yes |
| View Team & Overdue Tasks Across Reps | No | Yes | Yes |
| Manage CRM Users (`/admin/users`) | No | No | Yes |
| Inspect & Export Audit Logs (`/admin/audit-logs`) | No | No | Yes |

---

## 3. Sales Representative Workflows

### 3.1 Managing Leads & Transactional Conversion (`/leads`)
1. Click **Leads** in the left navigation sidebar.
2. Click **New Lead** to capture **Company Name**, **Contact Name**, **Phone**, optional **Email**, **Source** (`Inbound Web`, `Trade Expo`, `Referral`, `Cold Call`), and **Estimated Value (LKR)**.
3. As you follow up, update the inline status selector from `NEW` -> `CONTACTED` -> `QUALIFIED` (or `UNQUALIFIED`).
4. Click any lead row to open the **Lead Detail Drawer**:
   - Log `CALL`, `EMAIL`, `MEETING`, or `NOTE` interactions.
   - Use the **AI Follow-Up Assistant** panel (Section 6).
5. **Convert to Opportunity (`QUALIFIED` only):**
   - Notice the **Convert** button remains disabled unless lead status is strictly `QUALIFIED`.
   - Click **Convert**, select **Create New Company** or **Link Existing Company**, confirm the **Opportunity Title** and **Estimated Deal Value (LKR)**, and click **Confirm Conversion**.
   - The backend atomically marks the lead `CONVERTED`, creates/links the Company & Contact, creates an `LKR` Opportunity in `QUALIFICATION`, logs a `CONVERSION` activity, and writes an `audit_logs` record.

### 3.2 Managing Sales Opportunities (`/opportunities`)
1. Open **Opportunities** to toggle between the **Kanban Pipeline Board** (`QUALIFICATION`, `NEEDS_ANALYSIS`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`) and the **Filterable Table View**.
2. Inspect stage column headers showing deal counts, total `LKR` value, and weighted pipeline `LKR` (`dealValue * probability / 100`).
3. Move stages using quick transition controls:
   - Moving to **WON** prompts for **Final Deal Value (LKR) > 0** and **Won Date (`wonLostDate`)**.
   - Moving to **LOST** requires a mandatory non-empty **Lost Reason (`lostReason`)**.

### 3.3 Managing Companies & Contacts (`/companies` & `/companies/:id`)
1. Open **Companies & Contacts** to search active B2B accounts by name, registration number, industry, or city.
2. Click **New Company** (duplicate company names and registration numbers are prevented automatically).
3. Click any company to open its detail view (`/companies/:id`), add primary/secondary **Contacts**, and review the unified chronological **Activity & History Timeline**.

### 3.4 Daily Tasks & Overdue Execution (`/tasks`)
1. Open **Tasks & Activities** and use tabs:
   - **My Tasks:** Your assigned open and completed work.
   - **Overdue Tasks:** Tasks highlighted in red/amber where `dueDate < NOW()` and status is `TODO` or `IN_PROGRESS`.
2. Click the quick completion checkbox (`Mark "..." completed`) next to a task to mark it `COMPLETED`—the system automatically stamps `completedAt` and clears its overdue flag.
3. Click **Log Activity** to record customer calls, emails, meetings, or follow-up notes tied to any Company, Lead, or Opportunity.

---

## 4. Sales Manager Workflows (`SALES_MANAGER`)

In addition to all Sales Representative capabilities:
1. **Team Reassignment:** Open any Lead, Company, Opportunity, or Task modal and select a new owner/assignee from the **Assigned Owner** dropdown.
2. **Team Task & Overdue Monitoring:** On `/tasks`, switch to the **Team Tasks** tab and filter by **Employee** or **Overdue Only** to spot stalled follow-ups.
3. **Executive & Team Analytics (`/dashboard` & `/reports`):**
   - Filter all 9 KPI cards and 5 charts by **Date Range** (`All Time`, `30d`, `90d`, `YTD`) and **Employee Scope**.
   - Open **Reports & Catalog** (`/reports`) to export Lead, Opportunity, Employee Activity, and Overdue Task datasets via **Export CSV** (RFC 4180 UTF-8 with spreadsheet formula injection protection).
4. **Soft-Deactivation Governance:** Use **Deactivate** actions on duplicate or closed-out business records (`isActive = false`) without erasing historical revenue or audit logs.

---

## 5. System Administrator Workflows (`ADMIN`)

In addition to all Sales Manager capabilities:
1. **User Provisioning & Governance (`/admin/users`):**
   - Click **New User Account** to provision employees (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`) with a minimum 8-character password.
   - Click **Edit** to update user names, roles, or reset passwords.
   - Click **Deactivate / Activate** to immediately revoke or restore login and active JWT access (self-deactivation is blocked to prevent admin lockout).
2. **Immutable Audit Log Inspection (`/admin/audit-logs`):**
   - Filter security and state-change events (`LOGIN_SUCCESS`, `LOGIN_BLOCKED`, `USER_CREATED`, `LEAD_CONVERTED`, `OPPORTUNITY_WON`, `OPPORTUNITY_LOST`, `TASK_COMPLETED`, `AI_DRAFT_APPROVED`, etc.) by date range, entity type, action, actor, or keyword.
   - Click **Inspect** on any row to review JSON `beforeData` and `afterData` snapshots, or click **Export CSV** for compliance reporting.

---

## 6. AI Follow-Up Assistant (Human-in-the-Loop)

Available inside **Lead Detail Drawer** and **Opportunity Detail Modal**:
1. Select tone (`PROFESSIONAL`, `CONCISE`, or `EXECUTIVE`) and click **Generate Follow-Up Assist**.
2. Review three grounded sections generated from verified CRM facts:
   - **Recent Interaction Summary** (recent calls/emails/notes and overdue task counts).
   - **Rule-Based Suggested Next Actions** (deterministic guidance based on current stage/status).
   - **Editable Email Draft** (no fabricated pricing or unauthorized commitments).
3. Either click **Copy Draft** to paste into your corporate email client, or edit the Subject/Body and click **Approve & Log Follow-Up Activity** to record explicit human approval (`AI_DRAFT_APPROVED`) and create a `FOLLOW_UP` activity log. The CRM never sends emails autonomously.
