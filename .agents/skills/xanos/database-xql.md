# Database, Core Models & XQL Conventions

## 1. Core Database Singleton (`xanos/db`)
- `db` is stored on `globalThis.__XANOS_DB__` so it stays stable across HMR & SSR bundles.
- Utilities (`xanos/db/utils`): `generateOrgId()` (8-char `oid`), `generateBranchId()` (6-char `bid`), `toPublicUploadUrl(value)`.

## 2. All Core Models (`packages/xanos/src/db/schemas/`)

| Group | Models |
| --- | --- |
| **Auth** | `UserModel`, `UserProfileModel`, `SocialAccountModel`, `AuthTokenModel`, `UserSessionModel` |
| **Organization & Team** | `OrganizationModel`, `OrganizationAppModel`, `OrganizationSolutionModel`, `BranchModel`, `OrganizationIntegrationModel`, `OrganizationTeamModel`, `OrganizationTeamDepartmentModel`, `OrganizationTeamDesignationSchema` / `Model`, `UserOrganizationModel`, `OrganizationInvitationModel` |
| **Billing** | `WalletModel`, `WalletTransactionModel`, `UserUsageModel`, `UserRateModel` |
| **System & AI** | `AuditLogModel`, `NotificationModel`, `AiTaskModel`, `AiMessageModel`, `AiMemoryModel` |

Exported schemas: `UserSchema`, `OrganizationSchema`, `BranchSchema`, `UserOrganizationSchema`, `OrganizationTeamSchema`, `OrganizationTeamDepartmentSchema`, `OrganizationTeamDesignationSchema`.

Exported team types: `OrganizationTeamBloodGroup`, `OrganizationTeamEmploymentType`, `OrganizationTeamGender`, `OrganizationTeamPaymentMethod`, `OrganizationTeamStatus` (`"active" | "on_leave" | "inactive" | "terminated"`).

## 3. App Schema Conventions (`xansql`)
- Extend `Model` from `"xansql"`, export `db.model(Schema)` from `db.ts`.
- Standard columns: `id: XQL.id()`, `organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index()`, `createdAt: XQL.createdAt()`, `updatedAt: XQL.updatedAt()`.
- Add `.comment("...")` on columns whose purpose/values need explanation.
- Use `XQL.string(2000)` rather than `XQL.text()` when the `xansql` build lacks `.text()`.
- Use `XQL.photo()` / `XQL.file()` + `.transform(toPublicUploadUrl)` for R2-hosted files.
- **Polymorphic fields only for universal engines:** Only shared attachable engines (`tasks`, `ratings`) need `sourceApp` / `entityType` / `entityId`. Domain apps (`products`, `orders`, `customers`, `employees`) use direct foreign keys or domain enums (e.g., `productType: "course"` + `sourceApp` when reused by `lms`).
- **Relational join tables:** For many-to-many relationships (e.g., `TaskAssigneeSchema` → `task_assignees`), use a dedicated join table instead of JSON ID arrays.

## 4. Server-Side Pagination (`Model.paginate`)
```ts
const paged = await TaskModel.paginate({
  where,
  order: { [sortField]: sortDirection },
  page: Math.max(1, page),
  perpage: pageSize,
});
const rows = paged.results ?? [];
// returns: { results, total, page, pages }
```

## 5. Staff Single Source of Truth (`organization_teams`)
- `organization_teams` (`OrganizationTeamModel`) is the canonical directory for **every** staff member (both login-enabled and non-login).
- `member` (`user_organizations.id`) is nullable with `onDelete("SET NULL")`.
- Store `organization_teams.id` (NOT `users.id`) for staff assignment/target relations (`TaskAssigneeSchema.teamMember`, `employees` payroll/leaves/documents/performance).
- Reserve `UserSchema` for actor/audit fields (`createdBy`, `assignBy`, `respondedBy`, `ratedBy`).
- Before calling `Notification.toUser(userId, ...)`, verify the team member has a linked `userId > 0`.
