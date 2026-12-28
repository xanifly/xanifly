# Database (`db`, Schemas, Models & Utils)

Core Xansql database singleton, schemas, models, and ID/upload helpers.

**Import:**
- `import db, { OrganizationTeamModel, UserModel, ... } from "xanos";`
- `import db, { OrganizationTeamModel, ... } from "xanos/db";`
- `import { generateOrgId, generateBranchId, toPublicUploadUrl } from "xanos/db/utils";`

## Singleton Instance

`db` is a global `Xansql` singleton stored on `globalThis.__XANOS_DB__` to remain stable across HMR and bundled chunks.

## Exported Schemas

- `UserSchema`
- `OrganizationSchema`
- `BranchSchema`
- `UserOrganizationSchema`
- `OrganizationTeamSchema`
- `OrganizationTeamDepartmentSchema`
- `OrganizationTeamDesignationSchema`

## Exported Team Types

- `OrganizationTeamBloodGroup`
- `OrganizationTeamEmploymentType`
- `OrganizationTeamGender`
- `OrganizationTeamPaymentMethod`
- `OrganizationTeamStatus` (`"active" | "on_leave" | "inactive" | "terminated"`)

## Exported Models

| Group | Models |
| --- | --- |
| **Auth** | `UserModel`, `UserProfileModel`, `SocialAccountModel`, `AuthTokenModel`, `UserSessionModel` |
| **Organization & Team** | `OrganizationModel`, `OrganizationAppModel`, `OrganizationSolutionModel`, `BranchModel`, `OrganizationIntegrationModel`, `OrganizationTeamModel`, `OrganizationTeamDepartmentModel`, `OrganizationTeamDesignationModel`, `UserOrganizationModel`, `OrganizationInvitationModel` |
| **Billing** | `WalletModel`, `WalletTransactionModel`, `UserUsageModel`, `UserRateModel` |
| **System & AI** | `AuditLogModel`, `NotificationModel`, `AiTaskModel`, `AiMessageModel`, `AiMemoryModel` |

> **Note:** `organization_teams` is the single source of truth for all staff/team/employee records. `member` (`user_organizations.id`) is nullable with `onDelete("SET NULL")`.

## Database Utilities (`xanos/db/utils`)

| Function | Signature | Description |
| --- | --- | --- |
| `generateOrgId` | `() => string` | Generates a random 8-char alphanumeric org ID (`oid`). |
| `generateBranchId` | `() => string` | Generates a random 6-char alphanumeric branch ID (`bid`). |
| `toPublicUploadUrl` | `(value: unknown) => string \| null` | Passes through full URLs (`http(s)://`, `data:`, `blob:`, `/...`), resolves R2 keys via `R2_PUBLIC_URL`, or falls back to `/uploads/...`. |
