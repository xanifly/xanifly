import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { toPublicUploadUrl } from "xanos/db/utils";
import EmployeeSchema from "./EmployeeSchema";

export const EMPLOYEE_DOCUMENT_TYPES = [
  "nid_card",
  "passport",
  "driving_license",
  "birth_certificate",
  "resume_cv",
  "offer_letter",
  "appointment_letter",
  "contract",
  "nda",
  "academic_certificate",
  "experience_certificate",
  "training_certificate",
  "tin_certificate",
  "bank_document",
  "medical_report",
  "police_clearance",
  "visa_work_permit",
  "salary_slip",
  "promotion_letter",
  "warning_letter",
  "resignation_letter",
  "id_card",
  "certificate",
  "other",
] as const;

export type EmployeeDocumentType = (typeof EMPLOYEE_DOCUMENT_TYPES)[number];

class EmployeeDocumentSchema extends Model {
  table = "employee_documents";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    employee: XQL.one(EmployeeSchema).onDelete("CASCADE").index(),
    title: XQL.string(180),
    type: XQL.enum(EMPLOYEE_DOCUMENT_TYPES).default("nid_card").index(),
    fileUrl: XQL.file(10 * 1024 * 1024)
      .mime([
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
      ])
      .nullable()
      .transform(toPublicUploadUrl),
    expiresAt: XQL.string(10).nullable(), // YYYY-MM-DD
    note: XQL.string(300).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeeDocumentSchema;
