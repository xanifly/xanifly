import { Model, XQL } from "xansql";
import { toPublicUploadUrl } from "../../utils";
import BranchSchema from "./BranchSchema";
import OrganizationSchema from "./OrganizationSchema";
import OrganizationTeamDepartmentSchema from "./OrganizationTeamDepartmentSchema";
import OrganizationTeamDesignationSchema from "./OrganizationTeamDesignationSchema";
import UserOrganizationSchema from "./UserOrganizationSchema";

export type OrganizationTeamStatus =
  | "active"
  | "on_leave"
  | "inactive"
  | "terminated";

export type OrganizationTeamEmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "intern"
  | "probation";

export type OrganizationTeamGender = "male" | "female" | "other";

export type OrganizationTeamBloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "O+"
  | "O-"
  | "AB+"
  | "AB-";

export type OrganizationTeamPaymentMethod =
  | "cash"
  | "bank"
  | "bkash"
  | "nagad"
  | "rocket";

class OrganizationTeamSchema extends Model {
  table = "organization_teams";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).nullable().onDelete("SET NULL").index(),
    // Linked to user_organizations when this team member has login access; null for non-login staff.
    member: XQL.one(UserOrganizationSchema)
      .nullable()
      .unique()
      .onDelete("SET NULL")
      .index(),
    department: XQL.one(OrganizationTeamDepartmentSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    designation: XQL.one(OrganizationTeamDesignationSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    managerId: XQL.number().int().nullable(),
    // Basic identity (used for non-login staff; login members use their users profile)
    name: XQL.string(160),
    phone: XQL.string(40).nullable(),
    email: XQL.string(180).nullable(),
    avatar: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp"])
      .nullable()
      .transform(toPublicUploadUrl),
    status: XQL.enum(["active", "on_leave", "inactive", "terminated"] as const)
      .default("active")
      .index(),
    // Optional personal / ID / job details
    employeeCode: XQL.string(40).nullable().index(),
    dateOfBirth: XQL.string(10).nullable(), // YYYY-MM-DD
    gender: XQL.enum(["male", "female", "other"] as const).nullable(),
    nidNumber: XQL.string(60).nullable(),
    bloodGroup: XQL.enum([
      "A+",
      "A-",
      "B+",
      "B-",
      "O+",
      "O-",
      "AB+",
      "AB-",
    ] as const).nullable(),
    employmentType: XQL.enum([
      "full_time",
      "part_time",
      "contract",
      "intern",
      "probation",
    ] as const)
      .default("full_time")
      .index(),
    joinedAt: XQL.date().nullable(),
    probationEndsAt: XQL.string(10).nullable(), // YYYY-MM-DD
    // Optional payroll & bank details (UI gated behind employees:payroll)
    salaryStructureId: XQL.number().int().nullable(),
    baseSalary: XQL.number().decimal(14, 2).default(0),
    paymentMethod: XQL.enum([
      "cash",
      "bank",
      "bkash",
      "nagad",
      "rocket",
    ] as const).default("cash"),
    bankName: XQL.string(120).nullable(),
    bankAccountName: XQL.string(160).nullable(),
    bankAccountNumber: XQL.string(80).nullable(),
    // Optional address, emergency contact & notes
    address: XQL.string(400).nullable(),
    emergencyContactName: XQL.string(140).nullable(),
    emergencyContactRelation: XQL.string(60).nullable(),
    emergencyContactPhone: XQL.string(40).nullable(),
    note: XQL.string(500).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationTeamSchema;
