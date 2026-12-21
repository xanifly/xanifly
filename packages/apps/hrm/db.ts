import db from "xanos/db";
import HrmEmployeeSchema from "./schemas/HrmEmployeeSchema";
import HrmAttendanceSchema from "./schemas/HrmAttendanceSchema";
import HrmPayrollSchema from "./schemas/HrmPayrollSchema";
import HrmDepartmentSchema from "./schemas/HrmDepartmentSchema";
import HrmDesignationSchema from "./schemas/HrmDesignationSchema";
import HrmShiftSchema from "./schemas/HrmShiftSchema";
import HrmLeaveSchema from "./schemas/HrmLeaveSchema";
import HrmSalaryStructureSchema from "./schemas/HrmSalaryStructureSchema";
import HrmExpenseClaimSchema from "./schemas/HrmExpenseClaimSchema";
import HrmDocumentSchema from "./schemas/HrmDocumentSchema";
import HrmLifecycleTaskSchema from "./schemas/HrmLifecycleTaskSchema";
import HrmJobSchema from "./schemas/HrmJobSchema";
import HrmApplicantSchema from "./schemas/HrmApplicantSchema";
import HrmPerformanceSchema from "./schemas/HrmPerformanceSchema";
import HrmTrainingSchema from "./schemas/HrmTrainingSchema";

export const HrmEmployeeModel = db.model(HrmEmployeeSchema);
export const HrmAttendanceModel = db.model(HrmAttendanceSchema);
export const HrmPayrollModel = db.model(HrmPayrollSchema);
export const HrmDepartmentModel = db.model(HrmDepartmentSchema);
export const HrmDesignationModel = db.model(HrmDesignationSchema);
export const HrmShiftModel = db.model(HrmShiftSchema);
export const HrmLeaveModel = db.model(HrmLeaveSchema);
export const HrmSalaryStructureModel = db.model(HrmSalaryStructureSchema);
export const HrmExpenseClaimModel = db.model(HrmExpenseClaimSchema);
export const HrmDocumentModel = db.model(HrmDocumentSchema);
export const HrmLifecycleTaskModel = db.model(HrmLifecycleTaskSchema);
export const HrmJobModel = db.model(HrmJobSchema);
export const HrmApplicantModel = db.model(HrmApplicantSchema);
export const HrmPerformanceModel = db.model(HrmPerformanceSchema);
export const HrmTrainingModel = db.model(HrmTrainingSchema);

export {
  HrmEmployeeSchema,
  HrmAttendanceSchema,
  HrmPayrollSchema,
  HrmDepartmentSchema,
  HrmDesignationSchema,
  HrmShiftSchema,
  HrmLeaveSchema,
  HrmSalaryStructureSchema,
  HrmExpenseClaimSchema,
  HrmDocumentSchema,
  HrmLifecycleTaskSchema,
  HrmJobSchema,
  HrmApplicantSchema,
  HrmPerformanceSchema,
  HrmTrainingSchema,
};

export type { EmployeeStatus } from "./schemas/HrmEmployeeSchema";
export type { AttendanceStatus } from "./schemas/HrmAttendanceSchema";
export type { PayrollStatus } from "./schemas/HrmPayrollSchema";
export type { LeaveType, LeaveStatus } from "./schemas/HrmLeaveSchema";
export type { ExpenseClaimStatus } from "./schemas/HrmExpenseClaimSchema";
export type { HrmDocumentType } from "./schemas/HrmDocumentSchema";
export type { LifecycleType, LifecycleTaskStatus } from "./schemas/HrmLifecycleTaskSchema";
export type { JobStatus } from "./schemas/HrmJobSchema";
export type { ApplicantStage } from "./schemas/HrmApplicantSchema";
export type { TrainingStatus } from "./schemas/HrmTrainingSchema";

export default db;
