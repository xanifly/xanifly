import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

export type TrainingStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "cancelled";

class EmployeeTrainingSchema extends Model {
  table = "employee_trainings";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    title: XQL.string(180),
    trainer: XQL.string(120).nullable(),
    startDate: XQL.string(10),
    endDate: XQL.string(10).nullable(),
    participantsCount: XQL.number().int().default(0),
    description: XQL.string(500).nullable(),
    status: XQL.enum([
      "scheduled",
      "in_progress",
      "completed",
      "cancelled",
    ] as const)
      .default("scheduled")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeeTrainingSchema;
