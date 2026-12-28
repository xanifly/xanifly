import db from "xanos/db";
import EmployeeApplicantSchema from "./schemas/EmployeeApplicantSchema";
import EmployeeDepartmentSchema from "./schemas/EmployeeDepartmentSchema";
import EmployeeDesignationSchema from "./schemas/EmployeeDesignationSchema";
import EmployeeDocumentSchema from "./schemas/EmployeeDocumentSchema";
import EmployeeExpenseClaimSchema from "./schemas/EmployeeExpenseClaimSchema";
import EmployeeJobSchema from "./schemas/EmployeeJobSchema";
import EmployeeLeaveSchema from "./schemas/EmployeeLeaveSchema";
import EmployeeLifecycleTaskSchema from "./schemas/EmployeeLifecycleTaskSchema";
import EmployeePayrollSchema from "./schemas/EmployeePayrollSchema";
import EmployeePerformanceSchema from "./schemas/EmployeePerformanceSchema";
import EmployeeSalaryStructureSchema from "./schemas/EmployeeSalaryStructureSchema";
import EmployeeSchema from "./schemas/EmployeeSchema";
import EmployeeTrainingSchema from "./schemas/EmployeeTrainingSchema";

export const EmployeeModel = db.model(EmployeeSchema);
export const EmployeeDepartmentModel = db.model(EmployeeDepartmentSchema);
export const EmployeeDesignationModel = db.model(EmployeeDesignationSchema);
export const EmployeeDocumentModel = db.model(EmployeeDocumentSchema);
export const EmployeeLifecycleTaskModel = db.model(EmployeeLifecycleTaskSchema);
export const EmployeeLeaveModel = db.model(EmployeeLeaveSchema);
export const EmployeeSalaryStructureModel = db.model(EmployeeSalaryStructureSchema);
export const EmployeePayrollModel = db.model(EmployeePayrollSchema);
export const EmployeeExpenseClaimModel = db.model(EmployeeExpenseClaimSchema);
export const EmployeePerformanceModel = db.model(EmployeePerformanceSchema);
export const EmployeeTrainingModel = db.model(EmployeeTrainingSchema);
export const EmployeeJobModel = db.model(EmployeeJobSchema);
export const EmployeeApplicantModel = db.model(EmployeeApplicantSchema);

export {
  EmployeeApplicantSchema,
  EmployeeDepartmentSchema,
  EmployeeDesignationSchema,
  EmployeeDocumentSchema,
  EmployeeExpenseClaimSchema,
  EmployeeJobSchema,
  EmployeeLeaveSchema,
  EmployeeLifecycleTaskSchema,
  EmployeePayrollSchema,
  EmployeePerformanceSchema,
  EmployeeSalaryStructureSchema,
  EmployeeSchema,
  EmployeeTrainingSchema,
};

export type {
  EmployeeBloodGroup,
  EmployeeGender,
  EmployeePaymentMethod,
  EmployeeStatus,
  EmploymentType,
} from "./schemas/EmployeeSchema";
export type { EmployeeDocumentType } from "./schemas/EmployeeDocumentSchema";
export type {
  LifecycleTaskStatus,
  LifecycleType,
} from "./schemas/EmployeeLifecycleTaskSchema";
export type { LeaveStatus, LeaveType } from "./schemas/EmployeeLeaveSchema";
export type { PayrollStatus } from "./schemas/EmployeePayrollSchema";
export type { ExpenseClaimStatus } from "./schemas/EmployeeExpenseClaimSchema";
export type { TrainingStatus } from "./schemas/EmployeeTrainingSchema";
export type { JobStatus } from "./schemas/EmployeeJobSchema";
export type { ApplicantStage } from "./schemas/EmployeeApplicantSchema";

export default db;
