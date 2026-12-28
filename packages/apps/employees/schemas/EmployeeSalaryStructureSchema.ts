import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

class EmployeeSalaryStructureSchema extends Model {
  table = "employee_salary_structures";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(120),
    baseSalary: XQL.number().decimal(14, 2).default(0),
    housingAllowance: XQL.number().decimal(14, 2).default(0),
    transportAllowance: XQL.number().decimal(14, 2).default(0),
    medicalAllowance: XQL.number().decimal(14, 2).default(0),
    taxDeduction: XQL.number().decimal(14, 2).default(0),
    otherDeduction: XQL.number().decimal(14, 2).default(0),
    note: XQL.string(300).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeeSalaryStructureSchema;
