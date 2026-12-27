import db from "xanos/db";
import HrmJobSchema from "./schemas/HrmJobSchema";
import HrmApplicantSchema from "./schemas/HrmApplicantSchema";

export const HrmJobModel = db.model(HrmJobSchema);
export const HrmApplicantModel = db.model(HrmApplicantSchema);

export { HrmJobSchema, HrmApplicantSchema };
export type { JobStatus } from "./schemas/HrmJobSchema";
export type { ApplicantStage } from "./schemas/HrmApplicantSchema";

export default db;
