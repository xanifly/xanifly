import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import EmployeeSchema from "./EmployeeSchema";

class EmployeePerformanceSchema extends Model {
  table = "employee_performance_reviews";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    employee: XQL.one(EmployeeSchema).onDelete("CASCADE").index(),
    period: XQL.string(40), // e.g. Q4 2026
    rating: XQL.number().int().default(3), // 1-5
    goals: XQL.string(400).nullable(),
    feedback: XQL.string(600).nullable(),
    reviewerName: XQL.string(120).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeePerformanceSchema;
