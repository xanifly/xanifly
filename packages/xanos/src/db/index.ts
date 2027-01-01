import Xansql from "xansql";
import config from "./config";
import UserSchema from "./schemas/auth/UserSchema";
import UserProfileSchema from "./schemas/auth/UserProfileSchema";
import SocialAccountSchema from "./schemas/auth/SocialAccountSchema";
import AuthTokenSchema from "./schemas/auth/AuthTokenSchema";
import UserSessionSchema from "./schemas/auth/UserSessionSchema";
import OrganizationSchema from "./schemas/organization/OrganizationSchema";
import OrganizationAppSchema from "./schemas/organization/OrganizationAppSchema";
import OrganizationSolutionSchema from "./schemas/organization/OrganizationSolutionSchema";
import BranchSchema from "./schemas/organization/BranchSchema";
import OrganizationIntegrationSchema from "./schemas/organization/OrganizationIntegrationSchema";
import OrganizationOfficeHourSchema from "./schemas/organization/OrganizationOfficeHourSchema";
import OrganizationTeamDepartmentSchema from "./schemas/organization/OrganizationTeamDepartmentSchema";
import OrganizationTeamDesignationSchema from "./schemas/organization/OrganizationTeamDesignationSchema";
import OrganizationTeamSchema from "./schemas/organization/OrganizationTeamSchema";
import UserOrganizationSchema from "./schemas/organization/UserOrganizationSchema";
import OrganizationInvitationSchema from "./schemas/organization/OrganizationInvitationSchema";
import WalletSchema from "./schemas/billing/WalletSchema";
import WalletTransactionSchema from "./schemas/billing/WalletTransactionSchema";
import UserUsageSchema from "./schemas/billing/UserUsageSchema";
import UserRateSchema from "./schemas/billing/UserRateSchema";
import AuditLogSchema from "./schemas/system/AuditLogSchema";
import NotificationSchema from "./schemas/system/NotificationSchema";
import AiTaskSchema from "./schemas/system/AiTaskSchema";
import AiMessageSchema from "./schemas/system/AiMessageSchema";
import AiMemorySchema from "./schemas/system/AiMemorySchema";
import SettingSchema from "./schemas/system/SettingSchema";

const GLOBAL_DB_KEY = "__XANOS_DB__";
type GlobalWithDb = typeof globalThis & {
  [GLOBAL_DB_KEY]?: Xansql;
};

const g = globalThis as GlobalWithDb;
export const db: Xansql = g[GLOBAL_DB_KEY] ?? (g[GLOBAL_DB_KEY] = new Xansql(config));

export {
  UserSchema,
  OrganizationSchema,
  BranchSchema,
  UserOrganizationSchema,
  OrganizationTeamSchema,
  OrganizationTeamDepartmentSchema,
  OrganizationTeamDesignationSchema,
  OrganizationOfficeHourSchema,
  SettingSchema,
};
export type {
  OrganizationTeamBloodGroup,
  OrganizationTeamEmploymentType,
  OrganizationTeamGender,
  OrganizationTeamPaymentMethod,
  OrganizationTeamStatus,
} from "./schemas/organization/OrganizationTeamSchema";
export { toPublicUploadUrl } from "./utils";
export const UserModel = db.model(UserSchema);
export const UserProfileModel = db.model(UserProfileSchema);
export const SocialAccountModel = db.model(SocialAccountSchema);
export const AuthTokenModel = db.model(AuthTokenSchema);
export const UserSessionModel = db.model(UserSessionSchema);
export const OrganizationModel = db.model(OrganizationSchema);
export const OrganizationAppModel = db.model(OrganizationAppSchema);
export const OrganizationSolutionModel = db.model(OrganizationSolutionSchema);
export const BranchModel = db.model(BranchSchema);
export const OrganizationIntegrationModel = db.model(
  OrganizationIntegrationSchema,
);
export const OrganizationOfficeHourModel = db.model(
  OrganizationOfficeHourSchema,
);
export const UserOrganizationModel = db.model(UserOrganizationSchema);
export const OrganizationTeamModel = db.model(OrganizationTeamSchema);
export const OrganizationTeamDepartmentModel = db.model(
  OrganizationTeamDepartmentSchema,
);
export const OrganizationTeamDesignationModel = db.model(
  OrganizationTeamDesignationSchema,
);
export const OrganizationInvitationModel = db.model(OrganizationInvitationSchema);
export const WalletModel = db.model(WalletSchema);
export const WalletTransactionModel = db.model(WalletTransactionSchema);
export const UserUsageModel = db.model(UserUsageSchema);
export const UserRateModel = db.model(UserRateSchema);
export const AuditLogModel = db.model(AuditLogSchema);
export const NotificationModel = db.model(NotificationSchema);
export const AiTaskModel = db.model(AiTaskSchema);
export const AiMessageModel = db.model(AiMessageSchema);
export const AiMemoryModel = db.model(AiMemorySchema);
export const SettingModel = db.model(SettingSchema);

export default db;
