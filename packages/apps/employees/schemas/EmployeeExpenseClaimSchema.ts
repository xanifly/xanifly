import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, OrganizationTeamSchema } from "xanos/db";

export type ExpenseClaimStatus = "pending" | "approved" | "rejected" | "paid";

class EmployeeExpenseClaimSchema extends Model {
  table = "employee_expense_claims";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    employee: XQL.one(OrganizationTeamSchema).onDelete("CASCADE").index(),
    title: XQL.string(180),
    category: XQL.string(80).default("General"),
    amount: XQL.number().decimal(14, 2).default(0),
    date: XQL.string(10), // YYYY-MM-DD
    note: XQL.string(400).nullable(),
    status: XQL.enum(["pending", "approved", "rejected", "paid"] as const)
      .default("pending")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeeExpenseClaimSchema;
