-- ============================================================================
-- AI HRMS Portal - Fictional Sample Dataset (MySQL 8.0)
-- ============================================================================
-- Populates fictional HRMS records matching database/schema.sql.
-- Safe for public repositories: contains no real employee data, passwords,
-- API keys, or database credentials.
--
-- Execution Order:
--   1. database/schema.sql
--   2. database/sample_data.sql
--   3. database/queries.sql
-- ============================================================================

USE `innowell_hrms`;

SET NAMES utf8mb4;

START TRANSACTION;

-- ----------------------------------------------------------------------------
-- 1. Leave Types (Matches official HR leave policies in backend/seed.py)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `leave_types` (`id`, `name`, `code`, `default_annual_quota`) VALUES
  (1, 'General Leave', 'GL', 12),
  (2, 'Sick Leave', 'SL', 12),
  (3, 'Maternity Leave', 'ML', 90),
  (4, 'Leave Without Pay', 'LWP', 0);

-- ----------------------------------------------------------------------------
-- 2. Users (Fictional sample accounts across all 5 RBAC roles)
--    password_hash uses a non-functional placeholder bcrypt string.
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `users` (`id`, `name`, `email`, `password_hash`, `role`, `phone`, `address`, `is_profile_completed`, `created_at`) VALUES
  (1, 'Elena Vance', 'elena.vance@example.com', '$2b$10$SampleBcryptHashPlaceholderOnlyNotARealCredential0000', 'ADMIN', '+1 555-0101', '100 Horizon Way, Bengaluru', 1, '2026-01-10 09:00:00'),
  (2, 'Marcus Chen', 'marcus.chen@example.com', '$2b$10$SampleBcryptHashPlaceholderOnlyNotARealCredential0000', 'DIRECTOR', '+1 555-0102', '100 Horizon Way, Bengaluru', 1, '2026-01-10 09:05:00'),
  (3, 'Nadia Patel', 'nadia.patel@example.com', '$2b$10$SampleBcryptHashPlaceholderOnlyNotARealCredential0000', 'HR', '+1 555-0103', '200 Tech Park Blvd, Bengaluru', 1, '2026-01-10 09:10:00'),
  (4, 'Devon Brooks', 'devon.brooks@example.com', '$2b$10$SampleBcryptHashPlaceholderOnlyNotARealCredential0000', 'MANAGER', '+1 555-0104', '300 Innovation Campus, Bengaluru', 1, '2026-01-10 09:15:00'),
  (5, 'Arjun Kapoor', 'arjun.kapoor@example.com', '$2b$10$SampleBcryptHashPlaceholderOnlyNotARealCredential0000', 'EMPLOYEE', '+1 555-0105', '412 Maple Street, Bengaluru', 1, '2026-02-01 10:00:00'),
  (6, 'Sofia Martinez', 'sofia.martinez@example.com', '$2b$10$SampleBcryptHashPlaceholderOnlyNotARealCredential0000', 'EMPLOYEE', '+1 555-0106', '78 Oak Avenue, Bengaluru', 1, '2026-02-01 10:15:00'),
  (7, 'Liam OConnor', 'liam.oconnor@example.com', '$2b$10$SampleBcryptHashPlaceholderOnlyNotARealCredential0000', 'EMPLOYEE', '+1 555-0107', '19 Cedar Lane, Bengaluru', 0, '2026-03-15 11:00:00');

-- ----------------------------------------------------------------------------
-- 3. Employee Profiles (1:1 profile records & reporting hierarchy)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `employee_profiles` (`id`, `user_id`, `assigned_project`, `manager_id`, `tenure_start_date`, `previous_experience`, `education`, `domain`, `employment_type`) VALUES
  (1, 1, 'Core Platform Governance', NULL, '2023-01-15', '8+ years in Enterprise Systems', 'M.S. in Computer Science', 'Administration & Security', 'FULL_TIME'),
  (2, 2, 'Executive Strategy & Operations', NULL, '2022-06-01', '12+ years in Technology Leadership', 'MBA / B.Tech', 'Executive Management', 'FULL_TIME'),
  (3, 3, 'Global People Operations', 2, '2023-04-10', '6+ years in HR Analytics & Compliance', 'MBA in Human Resources', 'Human Resources', 'FULL_TIME'),
  (4, 4, 'AI Platform & Cloud Services', 2, '2023-03-01', '7+ years in Distributed Systems', 'B.Tech in Computer Science', 'Software Engineering', 'FULL_TIME'),
  (5, 5, 'AI Platform & Cloud Services', 4, '2024-01-20', '3+ years in Python & FastAPI', 'B.Tech in Computer Science', 'Software Engineering', 'FULL_TIME'),
  (6, 6, 'Autonomous RAG Workflows', 4, '2024-05-12', '4+ years in NLP & LangGraph', 'M.Tech in Artificial Intelligence', 'Artificial Intelligence', 'FULL_TIME'),
  (7, 7, 'Cloud Infrastructure Automation', 4, '2026-01-05', '1 year academic research', 'B.E. in Information Science', 'DevSecOps & Platform', 'INTERNSHIP');

-- ----------------------------------------------------------------------------
-- 4. Leave Balances (Current quota allocations)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `leave_balances` (`id`, `user_id`, `leave_type_id`, `remaining_days`, `month_year`) VALUES
  (1, 5, 1, 11.0, '2026-12'),
  (2, 5, 2, 10.0, '2026-12'),
  (3, 5, 3, 90.0, '2026-12'),
  (4, 5, 4, 0.0, '2026-12'),
  (5, 6, 1, 12.0, '2026-12'),
  (6, 6, 2, 12.0, '2026-12'),
  (7, 6, 3, 90.0, '2026-12'),
  (8, 6, 4, 0.0, '2026-12'),
  (9, 7, 1, 12.0, '2026-12'),
  (10, 7, 2, 12.0, '2026-12');

-- ----------------------------------------------------------------------------
-- 5. Leave Requests
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `leave_requests` (`id`, `user_id`, `leave_type_id`, `days_requested`, `start_date`, `end_date`, `status`, `ai_drafted_reason`, `hr_reason`, `reviewed_by`, `created_at`) VALUES
  (1, 5, 2, 2.0, '2026-11-10', '2026-11-11', 'APPROVED', 'Requesting 2 days of Sick Leave for medical recovery; sprint tasks handed over to Sofia.', 'Approved. Wishing you a speedy recovery.', 3, '2026-11-08 10:30:00'),
  (2, 5, 1, 1.0, '2026-12-21', '2026-12-21', 'PENDING', 'Requesting 1 day of General Leave for personal commitments; deployment coverage arranged.', NULL, NULL, '2026-12-10 14:15:00'),
  (3, 6, 1, 3.0, '2026-10-12', '2026-10-14', 'REJECTED', 'Requesting 3 days of General Leave during release freeze window.', 'Deferred due to critical Q4 release milestone; please reschedule post-release.', 4, '2026-10-05 09:45:00');

-- ----------------------------------------------------------------------------
-- 6. Meetings
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `meetings` (`id`, `title`, `subject`, `raw_input_text`, `parsed_datetime`, `organizer_id`, `attendee_id`, `attendee_email`, `date`, `start_time`, `end_time`, `duration_minutes`, `timezone`, `status`, `meeting_provider`, `teams_join_url`, `graph_event_id`, `participants_json`) VALUES
  (1, 'Q4 Backend Architecture Review', 'Q4 Backend Architecture Review', 'Meet with Devon tomorrow at 2 PM for 30 mins', '2026-12-17 14:00:00', 5, 4, 'devon.brooks@example.com', '2026-12-17', '02:00 PM', '02:30 PM', 30, 'Asia/Kolkata', 'scheduled', 'Microsoft Teams', 'https://teams.microsoft.com/l/meetup-join/sample-meeting-001', 'graph-evt-sample-001', JSON_ARRAY('arjun.kapoor@example.com', 'devon.brooks@example.com')),
  (2, 'RAG Pipeline & Policy Indexing Sync', 'RAG Pipeline & Policy Indexing Sync', 'Schedule sync with Nadia on Friday 11 AM for 45 mins', '2026-12-18 11:00:00', 6, 3, 'nadia.patel@example.com', '2026-12-18', '11:00 AM', '11:45 AM', 45, 'Asia/Kolkata', 'scheduled', 'Microsoft Teams', 'https://teams.microsoft.com/l/meetup-join/sample-meeting-002', 'graph-evt-sample-002', JSON_ARRAY('sofia.martinez@example.com', 'nadia.patel@example.com'));

-- ----------------------------------------------------------------------------
-- 7. Support Tickets
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `tickets` (`id`, `raised_by`, `category`, `severity`, `description`, `attachment_url`, `attachment_name`, `ai_summary`, `ai_explanation`, `resolution_remarks`, `status`, `assigned_to`, `created_at`) VALUES
  (1, 5, 'Software & Tools', 'HIGH', 'Requesting staging environment access tokens for automated API integration testing.', NULL, NULL, 'Staging environment credential provisioning request.', 'AI Diagnosis: Access authorization request requiring Manager or Admin approval.', 'Access tokens provisioned securely by Devon Brooks.', 'RESOLVED', 4, '2026-12-01 11:20:00'),
  (2, 6, 'IT Support', 'MEDIUM', 'Corporate VPN disconnects intermittently when pulling Docker images from internal registry.', NULL, 'vpn_diagnostics.png', 'Intermittent VPN disconnection impacting container registry access.', 'AI Diagnosis: Idle session timeout or MTU mismatch. Recommend MTU adjustment and cert refresh.', NULL, 'IN_PROGRESS', 1, '2026-12-12 16:05:00'),
  (3, 7, 'Payroll & Benefits', 'LOW', 'Need clarification on internship stipend disbursement schedule for December.', NULL, NULL, 'Stipend disbursement date inquiry.', 'AI Diagnosis: Standard payroll cycle question handled by HR Operations.', NULL, 'OPEN', 3, '2026-12-14 09:30:00');

-- ----------------------------------------------------------------------------
-- 8. Payroll
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `payroll` (`id`, `user_id`, `base_salary`, `allowances`, `deductions`, `net_pay`, `pay_period`, `created_at`) VALUES
  (1, 3, 135000.0, 15000.0, 9500.0, 140500.0, 'November 2026', '2026-11-30 18:00:00'),
  (2, 4, 150000.0, 18000.0, 11200.0, 156800.0, 'November 2026', '2026-11-30 18:00:00'),
  (3, 5, 95000.0, 12500.0, 8200.0, 99300.0, 'November 2026', '2026-11-30 18:00:00'),
  (4, 6, 102000.0, 12500.0, 8700.0, 105800.0, 'November 2026', '2026-11-30 18:00:00'),
  (5, 7, 35000.0, 2500.0, 500.0, 37000.0, 'November 2026', '2026-11-30 18:00:00');

-- ----------------------------------------------------------------------------
-- 9. Attendance
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `attendance` (`id`, `user_id`, `login_time`, `logout_time`, `date`) VALUES
  (1, 5, '2026-12-14 09:15:00', '2026-12-14 18:30:00', '2026-12-14'),
  (2, 5, '2026-12-15 09:10:00', '2026-12-15 18:20:00', '2026-12-15'),
  (3, 6, '2026-12-14 09:25:00', '2026-12-14 18:40:00', '2026-12-14'),
  (4, 6, '2026-12-15 09:05:00', '2026-12-15 18:15:00', '2026-12-15'),
  (5, 7, '2026-12-15 09:30:00', NULL, '2026-12-15');

-- ----------------------------------------------------------------------------
-- 10. Official Holidays (2026 Calendar)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `holidays` (`id`, `name`, `date`, `holiday_type`) VALUES
  (1, 'New Year''s Day', '2026-01-01', 'Public Holiday'),
  (2, 'Republic Day', '2026-01-26', 'National Gazetted Holiday'),
  (3, 'Independence Day', '2026-08-15', 'National Gazetted Holiday'),
  (4, 'Ganesh Chaturthi', '2026-09-14', 'Festival Holiday'),
  (5, 'Gandhi Jayanti', '2026-10-02', 'National Gazetted Holiday'),
  (6, 'Ayudha Pooja / Durga Pooja', '2026-10-19', 'Festival Holiday'),
  (7, 'Dussehra (Vijayadashami)', '2026-10-20', 'Gazetted Festival Holiday'),
  (8, 'Kannada Rajyotsava', '2026-11-01', 'State / Public Holiday'),
  (9, 'Diwali (Deepavali)', '2026-11-08', 'Gazetted Festival Holiday'),
  (10, 'Guru Nanak Jayanti', '2026-11-24', 'Gazetted Holiday'),
  (11, 'Christmas Day', '2026-12-25', 'Gazetted Holiday');

-- ----------------------------------------------------------------------------
-- 11. Job Postings (ATS)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `job_postings` (`id`, `title`, `department`, `location`, `employment_type`, `experience_range`, `salary_range`, `description`, `required_skills`, `status`, `created_by`, `created_at`) VALUES
  (1, 'Senior GenAI & LangGraph Engineer', 'Artificial Intelligence', 'Bengaluru / Hybrid', 'Full-Time', '3-6 years', '20-32 LPA', 'Design and deploy multi-agent LangGraph workflows, ChromaDB RAG pipelines, and FastAPI microservices.', JSON_ARRAY('Python', 'FastAPI', 'LangChain', 'LangGraph', 'RAG', 'ChromaDB', 'MySQL'), 'open', 1, '2026-11-01 10:00:00'),
  (2, 'Full-Stack React & Python Engineer', 'Software Engineering', 'Bengaluru / Hybrid', 'Full-Time', '2-4 years', '14-22 LPA', 'Build responsive SaaS dashboards in React and scalable Python FastAPI backends backed by MySQL 8.', JSON_ARRAY('React', 'JavaScript', 'Python', 'FastAPI', 'MySQL', 'REST API'), 'open', 1, '2026-11-05 11:30:00'),
  (3, 'People Operations & HR Analytics Specialist', 'Human Resources', 'Bengaluru', 'Full-Time', '2-5 years', '10-16 LPA', 'Lead employee onboarding, HR compliance, payroll reconciliation, and workforce analytics.', JSON_ARRAY('HR Operations', 'Payroll', 'Compliance', 'Analytics'), 'paused', 3, '2026-11-12 12:00:00');

-- ----------------------------------------------------------------------------
-- 12. Candidates (ATS)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `candidates` (`id`, `job_id`, `full_name`, `email`, `phone`, `resume_filename`, `resume_text`, `parsed_skills`, `years_experience`, `ai_match_score`, `ai_match_summary`, `stage`, `notes`) VALUES
  (1, 1, 'Rohan Verma', 'rohan.verma@example.com', '+1 555-0201', 'rohan_verma_cv.pdf', '4 years experience building FastAPI services, LangGraph agents, ChromaDB RAG pipelines, and MySQL schemas.', JSON_ARRAY('Python', 'FastAPI', 'LangGraph', 'RAG', 'ChromaDB', 'MySQL'), 4.0, 94.5, 'Strong match across LangGraph, FastAPI, ChromaDB RAG, and MySQL.', 'interview', 'Cleared technical round 1 with strong SQL optimization answers.'),
  (2, 1, 'Meera Iyer', 'meera.iyer@example.com', '+1 555-0202', 'meera_iyer_resume.pdf', '3 years experience in Python, NLP, LangChain, and relational databases.', JSON_ARRAY('Python', 'NLP', 'LangChain', 'SQL'), 3.0, 78.0, 'Solid NLP and LangChain foundation; evaluate production LangGraph experience.', 'screening', NULL),
  (3, 2, 'Kiran Deshmukh', 'kiran.deshmukh@example.com', '+1 555-0203', 'kiran_fullstack.docx', '3.5 years developing React dashboards, FastAPI APIs, and MySQL 8 data layers.', JSON_ARRAY('React', 'JavaScript', 'Python', 'FastAPI', 'MySQL'), 3.5, 91.0, 'Direct stack alignment across React, FastAPI, and MySQL.', 'offer', 'Offer letter approved by HR.');

-- ----------------------------------------------------------------------------
-- 13. Performance Reviews & OKRs
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `performance_reviews` (`id`, `user_id`, `reviewer_id`, `review_period`, `okr_title`, `okr_progress`, `self_rating`, `manager_rating`, `employee_self_review`, `manager_feedback`, `ai_feedback_summary`, `status`) VALUES
  (1, 5, 4, 'Q4 2026', 'Deliver FastAPI Row-Level Security & MySQL Pool Optimization', 85, 4.5, 4.6, 'Completed row-level isolation across payroll/attendance and optimized query indexes.', 'Strong ownership and measurable API latency reduction.', 'Arjun Kapoor achieved 85% OKR progress with strong backend reliability gains.', 'reviewed'),
  (2, 6, 4, 'Q4 2026', 'Deploy Policy RAG Pipeline with Document Chunk Citations', 90, 4.8, NULL, 'Implemented multi-format document extraction and ChromaDB hydration from MySQL.', NULL, NULL, 'submitted'),
  (3, 7, 4, 'Q4 2026', 'Automate CI/CD Container Security Checks', 45, 3.8, NULL, 'Set up automated linting and initial image scanning pipeline.', NULL, NULL, 'draft');

-- ----------------------------------------------------------------------------
-- 14. HR Documents (Policy & Handbook metadata + content for RAG)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `hr_documents` (`id`, `title`, `category`, `filename`, `file_type`, `file_size_bytes`, `content_text`, `chunk_count`, `is_indexed`, `uploaded_by`) VALUES
  (1, 'Leave & Holiday Policy 2026', 'Policy', 'Leave_Holiday_Policy_2026.txt', 'TXT', 512, 'Full-time employees receive 12 General Leave (GL) and 12 Sick Leave (SL) days annually, accrued monthly. Every Sunday and 2nd/4th Saturday are official company offs.', 2, 1, 3),
  (2, 'Hybrid Work & IT Security Handbook', 'Handbook', 'Hybrid_IT_Security_Handbook.txt', 'TXT', 480, 'Core collaboration hours are 10:00 AM to 4:00 PM IST. Internal repositories require VPN and MFA. Payroll and attendance enforce strict row-level isolation.', 2, 1, 3),
  (3, 'Compensation & Payroll Guidelines', 'Benefits', 'Compensation_Payroll_Guidelines.txt', 'TXT', 410, 'Salaries are disbursed on the last working day of each month. Payslips itemize Base Salary, Allowances, and statutory Deductions.', 1, 1, 3);

-- ----------------------------------------------------------------------------
-- 15. Notifications & Announcements
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `notifications` (`id`, `user_id`, `title`, `message`, `category`, `priority`, `is_read`, `link_tab`, `created_by`) VALUES
  (1, NULL, 'Welcome to AI HRMS Portal v2.0', 'Explore Policy RAG Q&A, Recruitment ATS, Performance OKRs, and HR Analytics.', 'announcement', 'info', 0, 'documents', 3),
  (2, NULL, 'Q4 2026 Performance Appraisal Window Open', 'Please submit your Q4 OKR progress and self-reviews by December 20, 2026.', 'performance', 'warning', 0, 'performance', 3),
  (3, 5, 'Leave Request Approved', 'Your 2-day Sick Leave request was approved by Nadia Patel.', 'leave', 'info', 1, 'leaves', 3);

-- ----------------------------------------------------------------------------
-- 16. Audit Logs
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `audit_logs` (`id`, `user_id`, `user_email`, `action`, `resource`, `details`, `ip_address`, `created_at`) VALUES
  (1, 1, 'elena.vance@example.com', 'JOB_POSTING_CREATED', 'recruitment/jobs/1', 'Created requisition ''Senior GenAI & LangGraph Engineer''', '127.0.0.1', '2026-11-01 10:00:05'),
  (2, 3, 'nadia.patel@example.com', 'HR_DOCUMENT_INDEXED', 'documents/1', 'Uploaded ''Leave & Holiday Policy 2026'' (TXT, 2 RAG chunks)', '127.0.0.1', '2026-11-02 09:30:00'),
  (3, 5, 'arjun.kapoor@example.com', 'USER_LOGIN', 'auth', 'Authenticated session (Employee)', '127.0.0.1', '2026-12-15 09:10:02');

COMMIT;
