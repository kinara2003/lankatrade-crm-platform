# Business Process & Use Case Models: LankaTrade Solutions CRM

**Document ID:** `LT-P2-PROCESS-02`  
**Phase:** Phase 2 — Requirements & Process Modelling  
**Version:** 1.0  
**Last Updated:** 2026-12-01  
**References:** `PROJECT_CONTEXT.md`, `docs/phase-2-requirements/01-brd-and-srs.md`

> **Diagram Compatibility Note:** All diagrams below use standard Mermaid `flowchart` syntax with quoted node labels and zero HTML tags so they render cleanly in Markdown viewers and import reliably into **diagrams.net (draw.io)**.

---

## 1. As-Is Sales & Follow-Up Process (Current State Bottlenecks)

This model illustrates LankaTrade Solutions' fragmented pre-CRM workflow across spreadsheets, personal messages, and manual reviews, highlighting the root causes of operational pain points `PP-01`–`PP-08`.

```mermaid
flowchart TD
    A["B2B Inquiry Arrives (Phone / Email / Trade Expo)"] --> B["Sales Rep Logs Inquiry in Personal Excel or WhatsApp Notes"]
    B --> C{"Informal Follow-Up Remembered?"}
    C -- "No" --> D["Bottleneck: Missed Follow-Up and Lost Inquiry (PP-01, PP-05)"]
    C -- "Yes" --> E["Rep Manually Drafts Email or Quote Without Standard Template (PP-08)"]
    E --> F["Unqualified Inquiry Treated as Active Deal in Master Spreadsheet (PP-02)"]
    F --> G{"Deal Outcome?"}
    G -- "Closed Won" --> H["Manual LKR Estimate Entered; Date or Value Often Missing (PP-03)"]
    G -- "Closed Lost" --> I["Row Marked Lost or Deleted Without Reason (PP-04, PP-07)"]
    H --> J["Weekly Spreadsheet Merge by Head of Sales"]
    I --> J
    D --> J
    J --> K["Bottleneck: Corrupt Historical LKR Reports, Zero Audit Trail, Uncontrolled File Access (PP-06, PP-07)"]
```

### Key As-Is Bottlenecks Identified
1. **No Qualification Gate:** Unqualified prospects enter pipeline spreadsheets, distorting `LKR` revenue forecasts.
2. **Spreadsheet Collisions & Hard Deletes:** Deleting lost rows or deactivated customers breaks historical reporting and eliminates audit history.
3. **Unstructured Follow-Ups:** No enforced due dates or `completedAt` timestamps exist, causing silent drop-offs.
4. **Unreviewed Manual Messaging:** Reps spend excessive time writing repetitive follow-ups with inconsistent pricing/terms.

---

## 2. To-Be Lead-to-Opportunity CRM Workflow (Target State)

This model defines the governed, database-enforced workflow implemented by the LankaTrade CRM platform, incorporating RBAC, Prisma `$transaction` conversion, closure validations, `audit_logs`, and human-in-the-loop AI drafting.

```mermaid
flowchart TD
    S(["Start: Authenticated Active User (isActive = true)"]) --> A["Capture Lead in CRM (LKR Estimate, Status = NEW)"]
    A --> B["Assign Lead to Active Sales Rep"]
    B --> C["Create Follow-Up Task (Due Date Assigned)"]
    C --> D["Optional: Generate AI Follow-Up Draft (Local Template Engine)"]
    D --> E{"Human Review and Explicit Approval?"}
    E -- "Edit / Reject" --> D
    E -- "Approved" --> F["Mark Draft Approved / Sent + Write audit_logs"]
    F --> G["Complete Task (Mandatory completedAt Timestamp) + Write audit_logs"]
    G --> H{"Lead Qualification Assessment"}
    H -- "Not Ready" --> I["Update Status to CONTACTED or UNQUALIFIED"]
    H -- "Meets B2B Criteria" --> J["Update Lead Status to QUALIFIED + Write audit_logs"]
    J --> K{"Convert Lead to Opportunity?"}
    K -- "Status != QUALIFIED" --> L["Reject Conversion (HTTP 400/409 Error)"]
    K -- "Status == QUALIFIED" --> M["Execute Prisma $transaction: Create Account/Contact/Opportunity (LKR), Set Lead = CONVERTED, Write audit_logs"]
    M --> N["Advance Opportunity Pipeline (PROSPECTING -> PROPOSAL_SENT -> NEGOTIATION)"]
    N --> O{"Deal Closure Decision"}
    O -- "Mark WON" --> P{"dealValue (LKR) and wonLostDate Provided?"}
    P -- "No" --> Q["Reject Closure (HTTP 400 Validation Error)"]
    P -- "Yes" --> R["Save WON Opportunity + Write audit_logs"]
    O -- "Mark LOST" --> T{"lostReason Provided?"}
    T -- "No" --> U["Reject Closure (HTTP 400 Validation Error)"]
    T -- "Yes" --> V["Save LOST Opportunity + Write audit_logs"]
    R --> W(["Update Recharts LKR Executive Analytics"])
    V --> W
```

### Target-State Governance Highlights
- **Hard Backend Enforcement:** Invalid lead conversions (`!= QUALIFIED`), missing `WON` fields (`dealValue`, `wonLostDate`), missing `LOST` fields (`lostReason`), and missing `completedAt` timestamps are blocked at the API/service boundary.
- **Transactional Atomicity:** Lead conversion runs inside a single Prisma `$transaction` so Account, Contact, Opportunity, Lead status, and `audit_logs` never drift out of sync.
- **Human-in-the-Loop AI:** The deterministic local template engine drafts messages instantly with zero paid API keys, while human approval remains a mandatory gate before dispatch.

---

## 3. System Use Case Diagram (RBAC Role Boundaries)

The Use Case Diagram below maps interactions across the three backend-enforced roles (`ADMIN`, `SALES_MANAGER`, `SALES_REPRESENTATIVE`) within the LankaTrade CRM system boundary.

```mermaid
flowchart LR
    REP["Actor: SALES_REPRESENTATIVE (Nalin / Amaya)"]
    MGR["Actor: SALES_MANAGER (Dilani)"]
    ADM["Actor: ADMIN (Kasun)"]

    subgraph SYS["LankaTrade Solutions CRM & Operations Platform"]
        UC1(["UC-01: Login & Session Auth (isActive = true)"])
        UC2(["UC-02: Manage Assigned Leads & Qualify"])
        UC3(["UC-03: Convert QUALIFIED Lead ($transaction)"])
        UC4(["UC-04: Manage Opportunities & Close WON/LOST (LKR)"])
        UC5(["UC-05: Manage Follow-Up Tasks (completedAt)"])
        UC6(["UC-06: Browse Active Accounts, Contacts & LKR Catalog"])
        UC7(["UC-07: Generate & Approve AI Communication Drafts"])
        UC8(["UC-08: View Team Pipeline & Recharts LKR Analytics"])
        UC9(["UC-09: Manage Wholesale Products & Soft-Delete Records"])
        UC10(["UC-10: Inspect Immutable audit_logs"])
        UC11(["UC-11: Provision Users, Roles & Deactivate Accounts"])
    end

    REP --> UC1
    REP --> UC2
    REP --> UC3
    REP --> UC4
    REP --> UC5
    REP --> UC6
    REP --> UC7

    MGR --> UC1
    MGR --> UC2
    MGR --> UC3
    MGR --> UC4
    MGR --> UC5
    MGR --> UC6
    MGR --> UC7
    MGR --> UC8
    MGR --> UC9
    MGR --> UC10

    ADM --> UC1
    ADM --> UC6
    ADM --> UC8
    ADM --> UC9
    ADM --> UC10
    ADM --> UC11
```

### Role Segregation Summary
- **`SALES_REPRESENTATIVE`:** Executes daily B2B sales operations on assigned records (leads, `QUALIFIED` conversions, `LKR` opportunities, `COMPLETED` tasks, and human-approved AI drafts). Cannot soft-delete catalog/accounts globally, cannot inspect system `audit_logs`, and cannot manage users.
- **`SALES_MANAGER`:** Inherits sales execution capabilities plus team-wide oversight, product catalog & soft-delete governance, Recharts executive analytics, and `audit_logs` inspection.
- **`ADMIN`:** Owns user lifecycle (`ADMIN` provisioning, role updates, `isActive: false` deactivation), soft-delete governance, `audit_logs` inspection, and system-wide visibility.
