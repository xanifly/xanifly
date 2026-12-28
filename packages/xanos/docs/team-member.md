# Team Member Drawer (`TeamMemberFormSheet` / `core:team-member`)

Self-contained Add / Edit Team Member drawer backed by core `organization_teams`, `organization_team_departments`, `organization_team_designations`, `user_organizations`, and `organization_invitations`.

**Import:**
```ts
import {
  Drawer,
  TeamMemberFormSheet,
  TeamMemberFormContent,
  TeamMemberDrawer,
  type TeamDepartmentOption,
  type TeamDesignationOption,
  type TeamMemberDrawerProps,
  type TeamMemberFormProps,
  type TeamMemberFormSheetProps,
  type TeamMemberSaveResult,
  type UnifiedTeamMemberRow,
} from "xanos";
```

## Features

- **Auto-loading:** When `departments`, `designations`, `branches`, `existingMembers`, `installedApps`, or `member` (with `teamId`) are omitted, loads them automatically from workspace context & DB.
- **3 Profile Tabs (Add & Edit):**
  - `General` — Login access toggle (owners only), avatar/name/phone/email (non-login), branch, status, department, designation (cross-filtered with clear buttons).
  - `Personal & ID` — Employee code, NID/passport, DOB, gender, blood group, employment type, joined date, probation end.
  - `Address & Emergency` — Address, emergency contact, internal note.
- **2-Step Flow for Login Access:** When `Allow login access` is enabled (or editing a non-owner login member), Step 1 shows a **`Next`** button and Step 2 renders `AppPermissionCards`.
- **Safe Invites:** If optional fields are filled during a login invitation, creates and links an `organization_teams` row immediately so data is preserved when the invite is accepted.

## Usage

### 1. Via Global `Drawer` (Recommended)
```ts
// Create non-login staff member (e.g. from Employees app)
Drawer.open(
  "core:team-member",
  { defaultAllowLogin: false },
  {
    title: "Add Employee",
    description: "Add a team member with department, designation, and personal details.",
    onSuccess: (res) => {
      // res?: { teamId: number | null; kind: "team" | "invite" }
      reload();
    },
  },
);

// Edit an existing member by ID
Drawer.open(
  "core:team-member",
  { mode: "edit", teamId: emp.teamId },
  { title: "Edit Employee", onSuccess: reload },
);
```

### 2. Via Direct Sheet Component
```tsx
<TeamMemberFormSheet
  open={open}
  onOpenChange={setOpen}
  defaultAllowLogin={false}
  onSuccess={(res) => reload()}
/>
```
