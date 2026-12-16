-- ============================================================================
-- AI HRMS Portal - MySQL 8.0 Database Schema
-- ============================================================================
-- Matches the SQLAlchemy ORM definitions in:
--   - backend/models.py
--   - backend/database.py
--   - backend/main.py (ensure_schema_updated)
--
-- Execution Order:
--   1. database/schema.sql
--   2. database/sample_data.sql
--   3. database/queries.sql
--
-- Note on ENUM values:
--   SQLAlchemy's SQLEnum(PythonEnum) maps Python Enum member names by default
--   (e.g., 'EMPLOYEE', 'FULL_TIME', 'PENDING', 'IN_PROGRESS'). Keeping these
--   exact ENUM literals ensures full compatibility between raw SQL scripts
--   and the FastAPI + SQLAlchemy backend.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `innowell_hrms`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `innowell_hrms`;

SET NAMES utf8mb4;

-- ----------------------------------------------------------------------------
-- 1. users (Core authentication, RBAC roles, and contact metadata)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('EMPLOYEE', 'HR', 'MANAGER', 'ADMIN', 'DIRECTOR') NOT NULL DEFAULT 'EMPLOYEE',
  `phone` VARCHAR(50) NULL,
  `address` TEXT NULL,
  `is_profile_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `ix_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. employee_profiles (1:1 employee details and self-referencing manager link)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `employee_profiles` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `assigned_project` VARCHAR(255) NULL DEFAULT 'Unassigned',
  `manager_id` INT NULL,
  `tenure_start_date` DATE NULL,
  `previous_experience` TEXT NULL,
  `education` VARCHAR(255) NULL,
  `domain` VARCHAR(255) NULL,
  `employment_type` ENUM('FULL_TIME', 'INTERNSHIP') NULL DEFAULT 'FULL_TIME',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employee_profiles_user_id` (`user_id`),
  KEY `ix_employee_profiles_manager_id` (`manager_id`),
  CONSTRAINT `fk_employee_profiles_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_employee_profiles_manager`
    FOREIGN KEY (`manager_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. leave_types (Official leave policy categories & default annual quotas)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_types` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `code` VARCHAR(20) NOT NULL,
  `default_annual_quota` INT NULL DEFAULT 12,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_leave_types_code` (`code`),
  CONSTRAINT `chk_leave_types_quota` CHECK (`default_annual_quota` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. leave_balances (Per-user remaining leave balance per leave type)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_balances` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `leave_type_id` INT NOT NULL,
  `remaining_days` FLOAT NULL DEFAULT 0.0,
  `month_year` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_leave_balances_user_id` (`user_id`),
  KEY `ix_leave_balances_leave_type_id` (`leave_type_id`),
  CONSTRAINT `fk_leave_balances_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_leave_balances_leave_type`
    FOREIGN KEY (`leave_type_id`) REFERENCES `leave_types` (`id`),
  CONSTRAINT `chk_leave_balances_remaining` CHECK (`remaining_days` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. leave_requests (Leave applications, AI-drafted reasons, and HR reviews)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `leave_type_id` INT NOT NULL,
  `days_requested` FLOAT NOT NULL,
  `start_date` DATE NULL,
  `end_date` DATE NULL,
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NULL DEFAULT 'PENDING',
  `ai_drafted_reason` TEXT NULL,
  `hr_reason` TEXT NULL,
  `reviewed_by` INT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_leave_requests_user_id` (`user_id`),
  KEY `ix_leave_requests_leave_type_id` (`leave_type_id`),
  KEY `ix_leave_requests_status` (`status`),
  CONSTRAINT `fk_leave_requests_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_leave_requests_leave_type`
    FOREIGN KEY (`leave_type_id`) REFERENCES `leave_types` (`id`),
  CONSTRAINT `fk_leave_requests_reviewer`
    FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`),
  CONSTRAINT `chk_leave_requests_days` CHECK (`days_requested` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. meetings (AI-parsed meeting schedules & Microsoft Teams integration)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `meetings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `subject` VARCHAR(255) NULL,
  `raw_input_text` TEXT NULL,
  `parsed_datetime` DATETIME NOT NULL,
  `organizer_id` INT NOT NULL,
  `attendee_id` INT NULL,
  `attendee_email` VARCHAR(255) NULL,
  `date` DATE NULL,
  `start_time` VARCHAR(20) NULL,
  `end_time` VARCHAR(20) NULL,
  `duration_minutes` INT NULL DEFAULT 30,
  `timezone` VARCHAR(50) NULL DEFAULT 'Asia/Kolkata',
  `status` VARCHAR(50) NULL DEFAULT 'scheduled',
  `meeting_provider` VARCHAR(50) NULL DEFAULT 'Microsoft Teams',
  `teams_join_url` TEXT NULL,
  `graph_event_id` VARCHAR(255) NULL,
  `graph_online_meeting_id` VARCHAR(255) NULL,
  `participants_json` JSON NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_meetings_organizer_id` (`organizer_id`),
  KEY `ix_meetings_attendee_id` (`attendee_id`),
  CONSTRAINT `fk_meetings_organizer`
    FOREIGN KEY (`organizer_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_meetings_attendee`
    FOREIGN KEY (`attendee_id`) REFERENCES `users` (`id`),
  CONSTRAINT `chk_meetings_duration` CHECK (`duration_minutes` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. tickets (Intelligent support desk with AI triage & LONGTEXT attachments)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tickets` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `raised_by` INT NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `severity` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NULL DEFAULT 'MEDIUM',
  `description` TEXT NOT NULL,
  `attachment_url` LONGTEXT NULL,
  `attachment_name` VARCHAR(255) NULL,
  `ai_summary` TEXT NULL,
  `ai_explanation` TEXT NULL,
  `resolution_remarks` TEXT NULL,
  `status` ENUM('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED') NULL DEFAULT 'OPEN',
  `assigned_to` INT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_tickets_raised_by` (`raised_by`),
  KEY `ix_tickets_severity` (`severity`),
  KEY `ix_tickets_status` (`status`),
  KEY `ix_tickets_assigned_to` (`assigned_to`),
  CONSTRAINT `fk_tickets_raised_by`
    FOREIGN KEY (`raised_by`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tickets_assigned_to`
    FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. payroll (Employee compensation records with strict row-level isolation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `payroll` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `base_salary` FLOAT NOT NULL,
  `allowances` FLOAT NULL DEFAULT 0.0,
  `deductions` FLOAT NULL DEFAULT 0.0,
  `net_pay` FLOAT NOT NULL,
  `pay_period` VARCHAR(50) NOT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_payroll_user_id` (`user_id`),
  CONSTRAINT `fk_payroll_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_payroll_amounts` CHECK (
    `base_salary` > 0 AND `allowances` >= 0 AND `deductions` >= 0
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. attendance (Daily clock-in / clock-out timestamps per employee)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attendance` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `login_time` DATETIME NULL,
  `logout_time` DATETIME NULL,
  `date` DATE NOT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_attendance_user_id` (`user_id`),
  KEY `ix_attendance_date` (`date`),
  CONSTRAINT `fk_attendance_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. holidays (Official gazetted and festival holiday calendar)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `holidays` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `date` DATE NOT NULL,
  `holiday_type` VARCHAR(50) NULL DEFAULT 'Public Holiday',
  PRIMARY KEY (`id`),
  KEY `ix_holidays_date` (`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. job_postings (Enterprise ATS job requisitions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `job_postings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `department` VARCHAR(120) NOT NULL,
  `location` VARCHAR(120) NULL DEFAULT 'Bengaluru / Hybrid',
  `employment_type` VARCHAR(50) NULL DEFAULT 'Full-Time',
  `experience_range` VARCHAR(60) NULL DEFAULT '2-5 years',
  `salary_range` VARCHAR(80) NULL DEFAULT '12-22 LPA',
  `description` TEXT NOT NULL,
  `required_skills` JSON NULL,
  `status` VARCHAR(30) NULL DEFAULT 'open',
  `created_by` INT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_job_postings_department` (`department`),
  KEY `ix_job_postings_status` (`status`),
  CONSTRAINT `fk_job_postings_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  CONSTRAINT `chk_job_postings_status` CHECK (`status` IN ('open', 'paused', 'closed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. candidates (ATS applicants, resume text, and AI match scoring)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `candidates` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `job_id` INT NOT NULL,
  `full_name` VARCHAR(180) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(50) NULL,
  `resume_filename` VARCHAR(255) NULL,
  `resume_text` LONGTEXT NULL,
  `parsed_skills` JSON NULL,
  `years_experience` FLOAT NULL DEFAULT 0.0,
  `ai_match_score` FLOAT NULL DEFAULT 0.0,
  `ai_match_summary` TEXT NULL,
  `stage` VARCHAR(40) NULL DEFAULT 'applied',
  `notes` TEXT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_candidates_job_id` (`job_id`),
  KEY `ix_candidates_email` (`email`),
  KEY `ix_candidates_stage` (`stage`),
  CONSTRAINT `fk_candidates_job`
    FOREIGN KEY (`job_id`) REFERENCES `job_postings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_candidates_stage` CHECK (
    `stage` IN ('applied', 'screening', 'interview', 'offer', 'hired', 'rejected')
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. performance_reviews (Employee OKRs, self-reviews, and manager appraisals)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `performance_reviews` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `reviewer_id` INT NULL,
  `review_period` VARCHAR(60) NOT NULL,
  `okr_title` VARCHAR(255) NOT NULL,
  `okr_progress` INT NULL DEFAULT 0,
  `self_rating` FLOAT NULL,
  `manager_rating` FLOAT NULL,
  `employee_self_review` TEXT NULL,
  `manager_feedback` TEXT NULL,
  `ai_feedback_summary` TEXT NULL,
  `status` VARCHAR(30) NULL DEFAULT 'draft',
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_performance_reviews_user_id` (`user_id`),
  KEY `ix_performance_reviews_status` (`status`),
  CONSTRAINT `fk_performance_reviews_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_performance_reviews_reviewer`
    FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`),
  CONSTRAINT `chk_performance_okr_progress` CHECK (`okr_progress` BETWEEN 0 AND 100),
  CONSTRAINT `chk_performance_self_rating` CHECK (`self_rating` IS NULL OR (`self_rating` >= 1.0 AND `self_rating` <= 5.0)),
  CONSTRAINT `chk_performance_manager_rating` CHECK (`manager_rating` IS NULL OR (`manager_rating` >= 1.0 AND `manager_rating` <= 5.0)),
  CONSTRAINT `chk_performance_status` CHECK (`status` IN ('draft', 'submitted', 'reviewed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. hr_documents (Policy/handbook documents persisted for ChromaDB RAG sync)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `hr_documents` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `category` VARCHAR(80) NULL DEFAULT 'Policy',
  `filename` VARCHAR(255) NOT NULL,
  `file_type` VARCHAR(20) NOT NULL,
  `file_size_bytes` INT NULL DEFAULT 0,
  `content_text` LONGTEXT NULL,
  `chunk_count` INT NULL DEFAULT 0,
  `is_indexed` TINYINT(1) NULL DEFAULT 0,
  `uploaded_by` INT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_hr_documents_category` (`category`),
  CONSTRAINT `fk_hr_documents_uploaded_by`
    FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 15. notifications (User alerts and company-wide announcements where user_id IS NULL)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NULL,
  `title` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `category` VARCHAR(50) NULL DEFAULT 'announcement',
  `priority` VARCHAR(20) NULL DEFAULT 'info',
  `is_read` TINYINT(1) NULL DEFAULT 0,
  `link_tab` VARCHAR(50) NULL,
  `created_by` INT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_notifications_user_id` (`user_id`),
  KEY `ix_notifications_category` (`category`),
  KEY `ix_notifications_is_read` (`is_read`),
  KEY `ix_notifications_created_at` (`created_at`),
  CONSTRAINT `fk_notifications_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_notifications_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  CONSTRAINT `chk_notifications_priority` CHECK (`priority` IN ('info', 'warning', 'urgent'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 16. password_reset_tokens (Hashed one-time OTP codes with expiry)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `token_hash` VARCHAR(128) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used` TINYINT(1) NULL DEFAULT 0,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_password_reset_tokens_user_id` (`user_id`),
  KEY `ix_password_reset_tokens_token_hash` (`token_hash`),
  CONSTRAINT `fk_password_reset_tokens_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 17. audit_logs (Security & operational audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NULL,
  `user_email` VARCHAR(255) NULL,
  `action` VARCHAR(100) NOT NULL,
  `resource` VARCHAR(120) NOT NULL,
  `details` TEXT NULL,
  `ip_address` VARCHAR(64) NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_audit_logs_user_id` (`user_id`),
  KEY `ix_audit_logs_action` (`action`),
  KEY `ix_audit_logs_created_at` (`created_at`),
  CONSTRAINT `fk_audit_logs_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 18. microsoft_tokens (Per-user Microsoft Graph OAuth tokens)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `microsoft_tokens` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `access_token` TEXT NOT NULL,
  `refresh_token` TEXT NULL,
  `updated_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_microsoft_tokens_user_id` (`user_id`),
  CONSTRAINT `fk_microsoft_tokens_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
