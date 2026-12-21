import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import HrmEmployeeSchema from "./HrmEmployeeSchema";

export type HrmDocumentType = "contract" | "id_card" | "certificate" | "offer_letter" | "other";

class HrmDocumentSchema extends Model {
  table = "hrm_documents";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    employee: XQL.one(HrmEmployeeSchema).onDelete("CASCADE").index(),
    title: XQL.string(180),
    type: XQL.enum(["contract", "id_card", "certificate", "offer_letter", "other"] as const)
      .default("contract")
      .index(),
    fileUrl: XQL.string(500).nullable(),
    expiresAt: XQL.string(10).nullable(), // YYYY-MM-DD
    note: XQL.string(300).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmDocumentSchema;
