import db from "xanos/db";
import HrmTrainingSchema from "./schemas/HrmTrainingSchema";

export const HrmTrainingModel = db.model(HrmTrainingSchema);
export { HrmTrainingSchema };
export type { TrainingStatus } from "./schemas/HrmTrainingSchema";
export default db;
