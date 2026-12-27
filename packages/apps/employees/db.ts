import db from "xanos/db";
import HrmEmployeeSchema from "./schemas/HrmEmployeeSchema";
import HrmDepartmentSchema from "./schemas/HrmDepartmentSchema";
import HrmDesignationSchema from "./schemas/HrmDesignationSchema";
import HrmDocumentSchema from "./schemas/HrmDocumentSchema";
import HrmLifecycleTaskSchema from "./schemas/HrmLifecycleTaskSchema";

export const HrmEmployeeModel = db.model(HrmEmployeeSchema);
export const HrmDepartmentModel = db.model(HrmDepartmentSchema);
export const HrmDesignationModel = db.model(HrmDesignationSchema);
export const HrmDocumentModel = db.model(HrmDocumentSchema);
export const HrmLifecycleTaskModel = db.model(HrmLifecycleTaskSchema);

export {
  HrmEmployeeSchema,
  HrmDepartmentSchema,
  HrmDesignationSchema,
  HrmDocumentSchema,
  HrmLifecycleTaskSchema,
};

export type { EmployeeStatus } from "./schemas/HrmEmployeeSchema";
export type { HrmDocumentType } from "./schemas/HrmDocumentSchema";
export type { LifecycleType, LifecycleTaskStatus } from "./schemas/HrmLifecycleTaskSchema";

export default db;
