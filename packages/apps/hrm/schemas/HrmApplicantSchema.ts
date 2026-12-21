import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import HrmJobSchema from "./HrmJobSchema";

export type ApplicantStage = "applied" | "screening" | "interview" | "offered" | "hired" | "rejected";

class HrmApplicantSchema extends Model {
  table = "hrm_applicants";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    job: XQL.one(HrmJobSchema).onDelete("CASCADE").index(),
    name: XQL.string(160),
    email: XQL.string(180).nullable(),
    phone: XQL.string(40).nullable(),
    stage: XQL.enum(["applied", "screening", "interview", "offered", "hired", "rejected"] as const)
      .default("applied")
      .index(),
    note: XQL.string(400).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmApplicantSchema;
