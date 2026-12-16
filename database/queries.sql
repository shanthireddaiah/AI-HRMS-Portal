-- ============================================================================
-- AI HRMS Portal - Core MySQL Queries & Operations
-- ============================================================================
-- Maps directly to the SQLAlchemy ORM queries executed by the FastAPI routers:
--   - auth_router.py, employees_router.py, leaves_router.py
--   - payroll_attendance_router.py, tickets_router.py, meetings_router.py
--   - recruitment_router.py, performance_router.py, documents_router.py
--   - notifications_router.py, analytics_router.py, agentic_services.py
--
-- Execution Order:
--   1. database/schema.sql
--   2. database/sample_data.sql
--   3. database/queries.sql
-- ============================================================================

USE `innowell_hrms`;

SET NAMES utf8mb4;

-- ============================================================================
-- SECTION 1: SELECT & JOIN QUERIES (Directory, RBAC, & Operational Lookups)
-- ============================================================================

-- 1.1 Employee Directory with Profile & Self-Joined Manager Name
--     (Matches: employees_router.py -> list_employees, auth_router.py -> get_current_user_profile)
SELECT
  u.id,
  u.name,
  u.email,
  u.role,
  u.phone,
  u.is_profile_completed,
  ep.assigned_project,
  ep.domain,
  ep.employment_type,
  ep.tenure_start_date,
  mgr.id AS manager_id,
  mgr.name AS manager_name
FROM users u
LEFT JOIN employee_profiles ep ON ep.user_id = u.id
LEFT JOIN users mgr ON mgr.id = ep.manager_id
WHERE LOWER(u.name) LIKE '%arjun%'
   OR LOWER(u.email) LIKE '%arjun%'
ORDER BY u.name ASC;

-- 1.2 Employee Leave Balances Joined with Leave Types
--     (Matches: leaves_router.py -> get_leave_balances)
SELECT
  lb.user_id,
  lt.id AS leave_type_id,
  lt.code AS leave_type_code,
  lt.name AS leave_type_name,
  lt.default_annual_quota,
  lb.remaining_days,
  lb.month_year
FROM leave_balances lb
INNER JOIN leave_types lt ON lt.id = lb.leave_type_id
WHERE lb.user_id = 5
ORDER BY lt.id ASC;

-- 1.3 Leave Requests with Applicant, Leave Type, and Reviewer Joins
--     (Matches: leaves_router.py -> list_leave_requests; filters by user_id for EMPLOYEE RBAC)
SELECT
  lr.id,
  u.name AS employee_name,
  u.email AS employee_email,
  lt.name AS leave_type,
  lt.code AS leave_code,
  lr.days_requested,
  lr.start_date,
  lr.end_date,
  lr.status,
  lr.ai_drafted_reason,
  lr.hr_reason,
  rev.name AS reviewed_by_name,
  lr.created_at
FROM leave_requests lr
INNER JOIN users u ON u.id = lr.user_id
INNER JOIN leave_types lt ON lt.id = lr.leave_type_id
LEFT JOIN users rev ON rev.id = lr.reviewed_by
WHERE lr.user_id = 5
ORDER BY lr.created_at DESC;

-- 1.4 Overlapping Leave Request Validation Check
--     (Matches: agentic_services.py -> validate_leave_request_tool)
SELECT
  lr.id,
  lr.start_date,
  lr.end_date,
  lr.status
FROM leave_requests lr
WHERE lr.user_id = 5
  AND lr.status <> 'REJECTED'
  AND lr.start_date <= '2026-12-22'
  AND lr.end_date >= '2026-12-20';

-- 1.5 Strict Row-Level Isolated Payroll Query for Employee Role
--     (Matches: payroll_attendance_router.py -> get_payroll)
SELECT
  p.id,
  p.user_id,
  u.name AS employee_name,
  p.base_salary,
  p.allowances,
  p.deductions,
  p.net_pay,
  p.pay_period,
  p.created_at
FROM payroll p
INNER JOIN users u ON u.id = p.user_id
WHERE p.user_id = 5
ORDER BY p.created_at DESC;

-- 1.6 Attendance Log Lookup (Employee Row-Isolated & Leadership View)
--     (Matches: payroll_attendance_router.py -> get_attendance)
SELECT
  a.id,
  u.name AS employee_name,
  a.date,
  a.login_time,
  a.logout_time,
  TIMESTAMPDIFF(MINUTE, a.login_time, a.logout_time) / 60.0 AS worked_hours
FROM attendance a
INNER JOIN users u ON u.id = a.user_id
WHERE a.user_id = 5
ORDER BY a.date DESC
LIMIT 7;

-- 1.7 Support Tickets with Author and Assignee Joins
--     (Matches: tickets_router.py -> list_tickets)
SELECT
  t.id,
  t.category,
  t.severity,
  t.status,
  author.name AS raised_by_name,
  assignee.name AS assigned_to_name,
  t.ai_summary,
  t.resolution_remarks,
  t.created_at
FROM tickets t
INNER JOIN users author ON author.id = t.raised_by
LEFT JOIN users assignee ON assignee.id = t.assigned_to
ORDER BY t.created_at DESC;

-- 1.8 Scheduled Meetings & Double-Booking Conflict Check
--     (Matches: meetings_router.py -> check_calendar_availability & list_meetings)
SELECT
  m.id,
  m.title,
  m.date,
  m.start_time,
  m.end_time,
  m.duration_minutes,
  m.status,
  org.name AS organizer_name,
  att.name AS attendee_name,
  m.teams_join_url
FROM meetings m
INNER JOIN users org ON org.id = m.organizer_id
LEFT JOIN users att ON att.id = m.attendee_id
WHERE m.status = 'scheduled'
  AND (m.organizer_id = 5 OR m.attendee_id = 4)
ORDER BY m.date ASC, m.parsed_datetime ASC;

-- 1.9 Recruitment ATS Candidates Ranked by AI Match Score
--     (Matches: recruitment_router.py -> list_candidates)
SELECT
  c.id,
  jp.title AS job_title,
  jp.department,
  c.full_name,
  c.email,
  c.years_experience,
  c.ai_match_score,
  c.stage,
  c.parsed_skills,
  c.created_at
FROM candidates c
INNER JOIN job_postings jp ON jp.id = c.job_id
ORDER BY c.ai_match_score DESC, c.created_at DESC;

-- 1.10 Performance OKRs & Appraisals with Employee & Reviewer Details
--      (Matches: performance_router.py -> list_performance_reviews)
SELECT
  pr.id,
  emp.name AS employee_name,
  emp.role AS employee_role,
  rev.name AS reviewer_name,
  pr.review_period,
  pr.okr_title,
  pr.okr_progress,
  pr.self_rating,
  pr.manager_rating,
  pr.status,
  pr.updated_at
FROM performance_reviews pr
INNER JOIN users emp ON emp.id = pr.user_id
LEFT JOIN users rev ON rev.id = pr.reviewer_id
ORDER BY pr.updated_at DESC;

-- 1.11 User Notifications Including Company-Wide Announcements (user_id IS NULL)
--      (Matches: notifications_router.py -> list_notifications & get_unread_count)
SELECT
  n.id,
  n.title,
  n.message,
  n.category,
  n.priority,
  n.is_read,
  n.link_tab,
  n.created_at
FROM notifications n
WHERE n.user_id = 5 OR n.user_id IS NULL
ORDER BY n.created_at DESC
LIMIT 50;

SELECT COUNT(*) AS unread_notification_count
FROM notifications
WHERE (user_id = 5 OR user_id IS NULL)
  AND is_read = 0;

-- ============================================================================
-- SECTION 2: ANALYTICS & AGGREGATION QUERIES (Matches analytics_router.py)
-- ============================================================================

-- 2.1 Headcount Breakdown by Domain
SELECT
  COALESCE(ep.domain, 'General') AS domain,
  COUNT(*) AS headcount
FROM employee_profiles ep
GROUP BY COALESCE(ep.domain, 'General')
ORDER BY headcount DESC;

-- 2.2 Leave Request Distribution by Status
SELECT
  lr.status,
  COUNT(*) AS request_count,
  SUM(lr.days_requested) AS total_days
FROM leave_requests lr
GROUP BY lr.status;

-- 2.3 Support Tickets by Category & Open Workload
SELECT
  t.category,
  COUNT(*) AS total_tickets,
  SUM(CASE WHEN t.status IN ('OPEN', 'IN_PROGRESS') THEN 1 ELSE 0 END) AS active_tickets
FROM tickets t
GROUP BY t.category
ORDER BY total_tickets DESC;

-- 2.4 Job Postings with Applicant Counts
--     (Matches: recruitment_router.py -> list_jobs)
SELECT
  jp.id,
  jp.title,
  jp.department,
  jp.status,
  COUNT(c.id) AS candidate_count
FROM job_postings jp
LEFT JOIN candidates c ON c.job_id = jp.id
GROUP BY jp.id, jp.title, jp.department, jp.status
ORDER BY jp.created_at DESC;

-- 2.5 Recruitment Pipeline Funnel by Stage & Average OKR Progress
SELECT
  c.stage,
  COUNT(*) AS candidate_count,
  ROUND(AVG(c.ai_match_score), 1) AS avg_match_score
FROM candidates c
GROUP BY c.stage;

SELECT
  ROUND(AVG(pr.okr_progress), 1) AS avg_okr_progress_pct,
  ROUND(AVG(pr.manager_rating), 2) AS avg_manager_rating
FROM performance_reviews pr;

-- 2.6 Total Payroll Spend Summary (Leadership Analytics)
SELECT
  pay_period,
  COUNT(*) AS employee_count,
  ROUND(SUM(base_salary), 2) AS total_base_salary,
  ROUND(SUM(allowances), 2) AS total_allowances,
  ROUND(SUM(deductions), 2) AS total_deductions,
  ROUND(SUM(net_pay), 2) AS total_net_payroll_spend
FROM payroll
GROUP BY pay_period;

-- ============================================================================
-- SECTION 3: INSERT, UPDATE, AND DELETE OPERATIONS (Transactional Workflows)
-- ============================================================================

-- 3.1 INSERT: Submit a Leave Request and Record an Audit Log Entry
--     (Matches: leaves_router.py -> apply_leave / agentic_auto_apply)
START TRANSACTION;

INSERT INTO `leave_requests` (
  `user_id`, `leave_type_id`, `days_requested`, `start_date`, `end_date`,
  `status`, `ai_drafted_reason`
) VALUES (
  6, 1, 1.0, '2026-12-29', '2026-12-29',
  'PENDING', 'Requesting 1 day of General Leave for year-end travel.'
);

SET @created_leave_id = LAST_INSERT_ID();

INSERT INTO `audit_logs` (`user_id`, `user_email`, `action`, `resource`, `details`, `ip_address`)
VALUES (6, 'sofia.martinez@example.com', 'LEAVE_APPLIED', CONCAT('leaves/', @created_leave_id), 'Submitted 1-day General Leave request', '127.0.0.1');

COMMIT;

-- 3.2 UPDATE: Approve Leave Request, Deduct Leave Balance, & Notify Employee
--     (Matches: leaves_router.py -> review_leave_request)
START TRANSACTION;

UPDATE `leave_requests`
SET
  `status` = 'APPROVED',
  `hr_reason` = 'Approved. Enjoy your time off.',
  `reviewed_by` = 3
WHERE `id` = @created_leave_id
  AND `status` <> 'APPROVED';

UPDATE `leave_balances`
SET `remaining_days` = GREATEST(0.0, `remaining_days` - 1.0)
WHERE `user_id` = 6
  AND `leave_type_id` = 1;

INSERT INTO `notifications` (`user_id`, `title`, `message`, `category`, `priority`, `link_tab`, `created_by`)
VALUES (6, 'Leave Request Approved', 'Approved. Enjoy your time off.', 'leave', 'info', 'leaves', 3);

COMMIT;

-- 3.3 DELETE: Cancel a Leave Request Owned by the Requesting User
--     (Matches: agentic_services.py -> cancel_leave_request_tool)
DELETE FROM `leave_requests`
WHERE `id` = @created_leave_id
  AND `user_id` = 6;

-- Restore sample balance so repeated runs of queries.sql remain idempotent
UPDATE `leave_balances`
SET `remaining_days` = 12.0
WHERE `user_id` = 6
  AND `leave_type_id` = 1;

-- 3.4 INSERT & UPDATE: Attendance Clock-In / Clock-Out Workflow
--     (Matches: payroll_attendance_router.py -> clock_in & clock_out)
INSERT INTO `attendance` (`user_id`, `login_time`, `date`)
VALUES (5, NOW(), CURDATE());

SET @today_att_id = LAST_INSERT_ID();

UPDATE `attendance`
SET `logout_time` = NOW()
WHERE `id` = @today_att_id
  AND `user_id` = 5;

DELETE FROM `attendance`
WHERE `id` = @today_att_id;

-- 3.5 UPDATE: Ticket Status Triage & Assignment
--     (Matches: tickets_router.py -> update_ticket_status)
UPDATE `tickets`
SET
  `status` = 'IN_PROGRESS',
  `assigned_to` = 3,
  `resolution_remarks` = 'Assigned to HR Operations for December stipend schedule confirmation.'
WHERE `id` = 3;

-- 3.6 UPDATE: Candidate Stage Progression in ATS
--     (Matches: recruitment_router.py -> update_candidate_stage)
UPDATE `candidates`
SET
  `stage` = 'interview',
  `notes` = 'Shortlisted after initial screening review.'
WHERE `id` = 2;

-- 3.7 UPDATE: Mark Notifications Read for a User
--     (Matches: notifications_router.py -> mark_all_read)
UPDATE `notifications`
SET `is_read` = 1
WHERE (`user_id` = 5 OR `user_id` IS NULL)
  AND `is_read` = 0;

-- 3.8 INSERT & DELETE: HR Document Lifecycle Check
--     (Matches: documents_router.py -> upload_hr_document & delete_hr_document)
INSERT INTO `hr_documents` (
  `title`, `category`, `filename`, `file_type`, `file_size_bytes`,
  `content_text`, `chunk_count`, `is_indexed`, `uploaded_by`
) VALUES (
  'Temporary Policy Verification Note', 'Policy', 'temp_policy_note.txt', 'TXT', 64,
  'Sample verification policy document text.', 1, 1, 3
);

SET @temp_doc_id = LAST_INSERT_ID();

DELETE FROM `hr_documents`
WHERE `id` = @temp_doc_id;
