import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema } from "xanos/db";
import EmployeeSchema from "./EmployeeSchema";
import EmployeeSalaryStructureSchema from "./EmployeeSalaryStructureSchema";

export type PayrollStatus = "pending" | "paid";

class EmployeePayrollSchema extends Model {
  table = "employee_payrolls";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    employee: XQL.one(EmployeeSchema).onDelete("CASCADE").index(),
    salaryStructure: XQL.one(EmployeeSalaryStructureSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    month: XQL.string(7).index(), // YYYY-MM
    baseSalary: XQL.number().decimal(14, 2).default(0),
    bonus: XQL.number().decimal(14, 2).default(0),
    deduction: XQL.number().decimal(14, 2).default(0),
    netAmount: XQL.number().decimal(14, 2).default(0),
    status: XQL.enum(["pending", "paid"] as const)
      .default("pending")
      .index(),
    paidAt: XQL.date().nullable(),
    note: XQL.string(300).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeePayrollSchema;
