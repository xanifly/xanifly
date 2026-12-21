-- up
ALTER TABLE `hrm_employees` ADD COLUMN `managerId` INT NULL;

CREATE TABLE IF NOT EXISTS `hrm_departments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_departments_organization` (`organization`),
  `name` VARCHAR(120) NOT NULL,
  `description` VARCHAR(300) NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_hrm_departments_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_departments_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_designations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_designations_organization` (`organization`),
  `department` INT NULL,
  INDEX `idx_hrm_designations_department` (`department`),
  `title` VARCHAR(120) NOT NULL,
  `description` VARCHAR(300) NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_hrm_designations_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_designations_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_designations_department` FOREIGN KEY (`department`) REFERENCES `hrm_departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_shifts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_shifts_organization` (`organization`),
  `name` VARCHAR(100) NOT NULL,
  `startTime` VARCHAR(10) NOT NULL DEFAULT '09:00',
  `endTime` VARCHAR(10) NOT NULL DEFAULT '18:00',
  `graceMinutes` INT NOT NULL DEFAULT 15,
  `workDays` VARCHAR(80) NOT NULL DEFAULT 'Sat,Sun,Mon,Tue,Wed,Thu',
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_hrm_shifts_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_shifts_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_leaves` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_leaves_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_hrm_leaves_branch` (`branch`),
  `employee` INT NOT NULL,
  INDEX `idx_hrm_leaves_employee` (`employee`),
  `type` ENUM('casual', 'sick', 'annual', 'unpaid', 'emergency') NOT NULL DEFAULT 'casual',
  INDEX `idx_hrm_leaves_type` (`type`),
  `startDate` VARCHAR(10) NOT NULL,
  `endDate` VARCHAR(10) NOT NULL,
  `days` INT NOT NULL DEFAULT 1,
  `reason` VARCHAR(400) NULL,
  `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  INDEX `idx_hrm_leaves_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_leaves_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_leaves_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_leaves_employee` FOREIGN KEY (`employee`) REFERENCES `hrm_employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_salary_structures` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_salary_structures_organization` (`organization`),
  `name` VARCHAR(120) NOT NULL,
  `baseSalary` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `housingAllowance` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `transportAllowance` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `medicalAllowance` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `taxDeduction` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `otherDeduction` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `note` VARCHAR(300) NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_hrm_salary_structures_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_salary_structures_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_expense_claims` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_expense_claims_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_hrm_expense_claims_branch` (`branch`),
  `employee` INT NOT NULL,
  INDEX `idx_hrm_expense_claims_employee` (`employee`),
  `title` VARCHAR(180) NOT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'General',
  `amount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `date` VARCHAR(10) NOT NULL,
  `note` VARCHAR(400) NULL,
  `status` ENUM('pending', 'approved', 'rejected', 'paid') NOT NULL DEFAULT 'pending',
  INDEX `idx_hrm_expense_claims_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_expense_claims_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_expense_claims_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_expense_claims_employee` FOREIGN KEY (`employee`) REFERENCES `hrm_employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_documents` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_documents_organization` (`organization`),
  `employee` INT NOT NULL,
  INDEX `idx_hrm_documents_employee` (`employee`),
  `title` VARCHAR(180) NOT NULL,
  `type` ENUM('contract', 'id_card', 'certificate', 'offer_letter', 'other') NOT NULL DEFAULT 'contract',
  INDEX `idx_hrm_documents_type` (`type`),
  `fileUrl` VARCHAR(500) NULL,
  `expiresAt` VARCHAR(10) NULL,
  `note` VARCHAR(300) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_documents_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_documents_employee` FOREIGN KEY (`employee`) REFERENCES `hrm_employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_lifecycle_tasks` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_lifecycle_tasks_organization` (`organization`),
  `employee` INT NOT NULL,
  INDEX `idx_hrm_lifecycle_tasks_employee` (`employee`),
  `type` ENUM('onboarding', 'offboarding') NOT NULL DEFAULT 'onboarding',
  INDEX `idx_hrm_lifecycle_tasks_type` (`type`),
  `title` VARCHAR(200) NOT NULL,
  `dueDate` VARCHAR(10) NULL,
  `status` ENUM('pending', 'in_progress', 'completed') NOT NULL DEFAULT 'pending',
  INDEX `idx_hrm_lifecycle_tasks_status` (`status`),
  `note` VARCHAR(300) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_lifecycle_tasks_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_lifecycle_tasks_employee` FOREIGN KEY (`employee`) REFERENCES `hrm_employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_jobs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_jobs_organization` (`organization`),
  `title` VARCHAR(160) NOT NULL,
  `department` VARCHAR(100) NULL,
  `location` VARCHAR(120) NULL,
  `employmentType` ENUM('full_time', 'part_time', 'contract', 'intern') NOT NULL DEFAULT 'full_time',
  `openings` INT NOT NULL DEFAULT 1,
  `description` VARCHAR(800) NULL,
  `status` ENUM('open', 'paused', 'closed') NOT NULL DEFAULT 'open',
  INDEX `idx_hrm_jobs_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_jobs_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_applicants` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_applicants_organization` (`organization`),
  `job` INT NOT NULL,
  INDEX `idx_hrm_applicants_job` (`job`),
  `name` VARCHAR(160) NOT NULL,
  `email` VARCHAR(180) NULL,
  `phone` VARCHAR(40) NULL,
  `stage` ENUM('applied', 'screening', 'interview', 'offered', 'hired', 'rejected') NOT NULL DEFAULT 'applied',
  INDEX `idx_hrm_applicants_stage` (`stage`),
  `note` VARCHAR(400) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_applicants_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_applicants_job` FOREIGN KEY (`job`) REFERENCES `hrm_jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_performance_reviews` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_performance_reviews_organization` (`organization`),
  `employee` INT NOT NULL,
  INDEX `idx_hrm_performance_reviews_employee` (`employee`),
  `period` VARCHAR(40) NOT NULL,
  `rating` INT NOT NULL DEFAULT 3,
  `goals` VARCHAR(400) NULL,
  `feedback` VARCHAR(600) NULL,
  `reviewerName` VARCHAR(120) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_performance_reviews_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_performance_reviews_employee` FOREIGN KEY (`employee`) REFERENCES `hrm_employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_trainings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_trainings_organization` (`organization`),
  `title` VARCHAR(180) NOT NULL,
  `trainer` VARCHAR(120) NULL,
  `startDate` VARCHAR(10) NOT NULL,
  `endDate` VARCHAR(10) NULL,
  `participantsCount` INT NOT NULL DEFAULT 0,
  `description` VARCHAR(500) NULL,
  `status` ENUM('scheduled', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
  INDEX `idx_hrm_trainings_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_trainings_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `hrm_trainings`;

DROP TABLE IF EXISTS `hrm_performance_reviews`;

DROP TABLE IF EXISTS `hrm_applicants`;

DROP TABLE IF EXISTS `hrm_jobs`;

DROP TABLE IF EXISTS `hrm_lifecycle_tasks`;

DROP TABLE IF EXISTS `hrm_documents`;

DROP TABLE IF EXISTS `hrm_expense_claims`;

DROP TABLE IF EXISTS `hrm_salary_structures`;

DROP TABLE IF EXISTS `hrm_leaves`;

DROP TABLE IF EXISTS `hrm_shifts`;

DROP TABLE IF EXISTS `hrm_designations`;

DROP TABLE IF EXISTS `hrm_departments`;

ALTER TABLE `hrm_employees` DROP COLUMN `managerId`;
