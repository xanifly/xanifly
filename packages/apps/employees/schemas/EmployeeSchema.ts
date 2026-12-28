import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import { toPublicUploadUrl } from "xanos/db/utils";
import EmployeeDepartmentSchema from "./EmployeeDepartmentSchema";
import EmployeeDesignationSchema from "./EmployeeDesignationSchema";
import EmployeeSalaryStructureSchema from "./EmployeeSalaryStructureSchema";

export type EmployeeStatus =
  | "active"
  | "probation"
  | "on_leave"
  | "suspended"
  | "resigned"
  | "terminated";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "intern"
  | "probation";

export type EmployeeGender = "male" | "female" | "other";

export type EmployeeBloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "O+"
  | "O-"
  | "AB+"
  | "AB-";

export type EmployeePaymentMethod =
  | "cash"
  | "bank"
  | "bkash"
  | "nagad"
  | "rocket";

class EmployeeSchema extends Model {
  table = "employees";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    user: XQL.one(UserSchema).nullable().onDelete("SET NULL").index(),
    department: XQL.one(EmployeeDepartmentSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    designation: XQL.one(EmployeeDesignationSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    salaryStructure: XQL.one(EmployeeSalaryStructureSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    avatar: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp"])
      .nullable()
      .transform(toPublicUploadUrl),
    employeeCode: XQL.string(40).nullable().index(),
    name: XQL.string(160),
    phone: XQL.string(40).nullable(),
    email: XQL.string(180).nullable(),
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
    managerId: XQL.number().int().nullable(),
    employmentType: XQL.enum([
      "full_time",
      "part_time",
      "contract",
      "intern",
      "probation",
    ] as const)
      .default("full_time")
      .index(),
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
    address: XQL.string(400).nullable(),
    emergencyContactName: XQL.string(140).nullable(),
    emergencyContactRelation: XQL.string(60).nullable(),
    emergencyContactPhone: XQL.string(40).nullable(),
    note: XQL.string(500).nullable(),
    joinedAt: XQL.date().nullable(),
    probationEndsAt: XQL.string(10).nullable(), // YYYY-MM-DD
    status: XQL.enum([
      "active",
      "probation",
      "on_leave",
      "suspended",
      "resigned",
      "terminated",
    ] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeeSchema;
