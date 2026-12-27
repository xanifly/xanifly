import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

export type JobStatus = "open" | "paused" | "closed";

class HrmJobSchema extends Model {
  table = "hrm_jobs";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    title: XQL.string(160),
    department: XQL.string(100).nullable(),
    location: XQL.string(120).nullable(),
    employmentType: XQL.enum(["full_time", "part_time", "contract", "intern"] as const)
      .default("full_time"),
    openings: XQL.number().int().default(1),
    description: XQL.string(800).nullable(),
    status: XQL.enum(["open", "paused", "closed"] as const)
      .default("open")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmJobSchema;
