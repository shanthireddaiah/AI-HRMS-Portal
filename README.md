# AI HRMS Portal

A full-stack enterprise **AI Human Resource Management System (AI HRMS Portal)** built with **React, Bootstrap 5, Recharts, Python, FastAPI, LangChain, LangGraph, RAG (ChromaDB), OpenAI/Gemini LLMs, and MySQL**, featuring **Role-Based Access Control (RBAC)**, **Strict Row-Level Isolation**, and a Light/Dark SaaS Workspace UI.

---

## 🌟 Key Features

1. **Role-Based Access Control (RBAC)**
   - **System Admin (`Shanthi@innowell.com`)**: Full enterprise administration, system governance, and operational approvals.
   - **HR Specialist (`Janani@innowell.com`)**: Global people operations, leave management, and support ticket resolution.
   - **Director (`Leninkumar@innowell.com`)**: Executive authority, department oversight, and high-level approvals.
   - **Manager (`Kannan@innowell.com`)**: Team leadership, project sprint direction, and leave approvals.
   - **Employees (`ravi@innowell.com`, `teja@innowell.com`, `priya@innowell.com`, `suchi@innowell.com`)**: Company directory access, personal profile, live leave quotas, 1-click AI leave applications, support tickets, and meeting scheduler.

2. **Ultra-Fast Agentic AI Workflows (Powered by Google Gemini 3.7 Flash)**
   - **AI HRMS Portal Assistant (Embedded Chatbot)**: High-speed conversational AI assistant powered by LangGraph & Policy RAG with instant date calculation, holiday interception, and fallback engine.
   - **Smart Holiday & Weekend Detection**: Real-time detection of **all Sundays**, **2nd and 4th Saturdays**, and **Official Gazetted Holidays** with cheerful emoji suggestions (`🎉 Woohoo! [Date] is already a holiday! 🏖️`).
   - **Agentic Leave Management**: Evaluates eligibility against annual and monthly quotas (1 leave/month) and auto-drafts formal leave application reasons for HR review.
   - **HR Review Copilot**: Generates polite, policy-aligned approval or rejection remarks.
   - **Agentic Meeting Scheduler**: Parses natural-language scheduling requests and integrates with team calendars.
   - **Intelligent Support Tickets**: 1-click support ticket intake with automated categorization and severity diagnosis.

3. **Strict Row-Level Security**
   - Payroll and attendance backend endpoints enforce row isolation (`user_id == req.user.id`) for Employee-role requests at the database query layer.

4. **Modern Light-Blue SaaS UI**
   - Clean light theme with CSS custom properties (`--color-primary: #3B82F6`, `--color-primary-tint: #EFF6FF`).
   - Card View and List View toggle for data tables.
   - Live quota badges and instant status indicators.

---

## 📅 Official Leave Policies & Quotas

| Leave Type | Code | Annual Quota | Accrual Rule |
|---|---|---|---|
| **General Leave** | `GL` | **12 days / year** | 1 leave credited per month |
| **Sick Leave** | `SL` | **12 days / year** | 1 leave credited per month |
| **Maternity Leave** | `ML` | **90 days** | Applicable per standard maternity policy |
| **Leave Without Pay** | `LWP` | **0 days** | Subject to manager approval |

---

## 🏖️ Official Holiday Calendar (2026)

- **Weekly Offs:** Every **Sunday**
- **Company Offs:** **2nd Saturday** and **4th Saturday** of every month
- **Gazetted & Festival Holidays:**
  1. **Ganesh Chaturthi:** Monday, 14 September 2026
  2. **Gandhi Jayanti:** Friday, 2 October 2026
  3. **Ayudha Pooja / Durga Pooja:** Monday, 19 October 2026
  4. **Dussehra (Vijayadashami):** Tuesday, 20 October 2026
  5. **Kannada Rajyotsava:** Sunday, 1 November 2026
  6. **Diwali (Deepavali):** Sunday, 8 November 2026
  7. **Guru Nanak Jayanti:** Tuesday, 24 November 2026
  8. **Christmas Day:** Friday, 25 December 2026

---

## 🛠️ Technology Stack

- **Frontend:** React.js (Vite), Vanilla CSS (CSS Custom Properties Tokens), Lucide Icons
- **Backend:** Python (FastAPI), SQLAlchemy, PyMySQL, PyJWT, Bcrypt
- **Database:** MySQL 8.0 (`innowell_hrms` database, `utf8mb4` / `InnoDB`)
- **AI Integration:** Google Gemini 3.7 Flash API (`GEMINI_API_KEY` configured in `.env`)

---

## 🗄️ MySQL Database Architecture & SQL Implementation

The application uses **MySQL 8.0** as its sole relational database engine (configured in `backend/config.py`, `backend/database.py`, and `backend/models.py` via SQLAlchemy + PyMySQL, with strict rejection of SQLite/PostgreSQL URLs and optional SSL/TLS support for Cloud MySQL).

### SQL Scripts (`database/`)

| File | Purpose |
|---|---|
| [`database/schema.sql`](database/schema.sql) | Creates the `innowell_hrms` database and all **18 InnoDB tables** with `PRIMARY KEY`, `UNIQUE`, `FOREIGN KEY` (`ON DELETE CASCADE` / `SET NULL`), `INDEX`, and `CHECK` constraints matching `backend/models.py` and `backend/main.py`. |
| [`database/sample_data.sql`](database/sample_data.sql) | Inserts **fictional sample HRMS records** across all core tables for local testing and assessment (uses placeholder bcrypt hashes and `@example.com` addresses; no real credentials or private data). |
| [`database/queries.sql`](database/queries.sql) | Demonstrates the core **SELECT, JOIN, AGGREGATION, INSERT, UPDATE, and DELETE** operations corresponding to the FastAPI routers (`employees`, `leaves`, `payroll`, `attendance`, `tickets`, `meetings`, `recruitment`, `performance`, `notifications`, `analytics`). |

### Database Structure & Key Relationships (18 Tables)

- **Identity, RBAC & Org Hierarchy:**
  - `users` (`id`, `email` UNIQUE, `role` ENUM, `is_profile_completed`)
  - `employee_profiles` (`user_id` 1:1 FK → `users.id` `ON DELETE CASCADE`, `manager_id` self-referencing FK → `users.id`)
  - `password_reset_tokens` (`user_id` FK → `users.id` `ON DELETE CASCADE`)
  - `microsoft_tokens` (`user_id` 1:1 FK → `users.id` `ON DELETE CASCADE`)
  - `audit_logs` (`user_id` FK → `users.id` `ON DELETE SET NULL`)
- **Leave & Holiday Management:**
  - `leave_types` (`code` UNIQUE: `GL`, `SL`, `ML`, `LWP`)
  - `leave_balances` (`user_id` FK → `users.id`, `leave_type_id` FK → `leave_types.id`)
  - `leave_requests` (`user_id` FK → `users.id`, `leave_type_id` FK → `leave_types.id`, `reviewed_by` FK → `users.id`)
  - `holidays` (indexed by `date`)
- **Payroll, Attendance, Meetings & Support:**
  - `payroll` (`user_id` FK → `users.id` `ON DELETE CASCADE`) — enforces row-level isolation (`WHERE user_id = ?`) for Employee-role requests
  - `attendance` (`user_id` FK → `users.id` `ON DELETE CASCADE`, indexed by `date`)
  - `meetings` (`organizer_id` FK → `users.id`, `attendee_id` FK → `users.id`, `participants_json` JSON)
  - `tickets` (`raised_by` FK → `users.id`, `assigned_to` FK → `users.id`, `attachment_url` `LONGTEXT`)
- **Enterprise ATS, Performance, RAG & Notifications:**
  - `job_postings` (`created_by` FK → `users.id`, `required_skills` JSON) → `candidates` (`job_id` FK → `job_postings.id` `ON DELETE CASCADE`, `resume_text` `LONGTEXT`, `parsed_skills` JSON)
  - `performance_reviews` (`user_id` FK → `users.id`, `reviewer_id` FK → `users.id`)
  - `hr_documents` (`uploaded_by` FK → `users.id`, `content_text` `LONGTEXT`) — source of truth for ChromaDB RAG re-hydration
  - `notifications` (`user_id` nullable FK → `users.id`; `NULL` represents company-wide announcements, `created_by` FK → `users.id`)

### MySQL Setup Instructions (SQL Scripts)

Ensure **MySQL 8.0+** is running, then execute the SQL scripts in order from the repository root:

```bash
# 1. Create the database, tables, constraints, and indexes
mysql -u <your_mysql_user> -p < database/schema.sql

# 2. Load fictional sample HRMS records
mysql -u <your_mysql_user> -p < database/sample_data.sql

# 3. Verify core SELECT, JOIN, analytics, and transactional CRUD queries
mysql -u <your_mysql_user> -p < database/queries.sql
```

> **Automatic App-Level Sync:** When starting the FastAPI server (`uvicorn main:app`), `backend/database.py` verifies MySQL connectivity (`SELECT 1`), `backend/main.py` runs `Base.metadata.create_all(bind=engine)` and `ensure_schema_updated()`, and `backend/seed.py` seeds baseline data idempotently if tables are empty.

### Important SQL Operations Highlighted in `database/queries.sql`

- **Multi-Table & Self-Joins:** Joining `users`, `employee_profiles`, and manager `users` for the directory; joining `leave_requests`, `leave_types`, and reviewer `users`; joining `candidates` with `job_postings`.
- **RBAC Row-Level Isolation:** Filtering `payroll`, `attendance`, `leave_requests`, and `tickets` by `user_id` / `raised_by` for standard `EMPLOYEE` sessions.
- **Transactional Leave Approval:** Using `START TRANSACTION` / `COMMIT` to atomically update `leave_requests.status`, deduct `leave_balances.remaining_days` (`GREATEST(0.0, remaining_days - days)`), and insert a `notifications` record.
- **Workforce Analytics Aggregations:** `GROUP BY`, `COUNT`, `SUM`, and `AVG` queries across domain headcount, leave distribution, ticket workload, recruitment funnel stages, OKR progress, and payroll spend.

---

## 🚀 Quick Start Guide

### 1. Configure Environment Variables
Create a `.env` file in the root directory:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.7-flash
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=root
DB_NAME=innowell_hrms
JWT_SECRET=innowell_hrms_super_secret_jwt_key_2026_agentic_ai
ADMIN_EMAIL=Shanthi@innowell.com
ADMIN_PASSWORD=Shanthi@123
HR_EMAIL=Leninkumar@innowell.com
HR_PASSWORD=Lenin@123
PORT=8000
FRONTEND_URL=http://localhost:5173
```

### 2. Run Backend & Seed Database
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt

# Run Database Migration & Seed Script
python seed.py

# Start FastAPI Backend Server
uvicorn main:app --reload --port 8000
```

### 3. Run Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 🔑 Authorized Approvers & Demo Accounts

### Designated Approvers:
| Role | Name | Email ID | Default Password | Authority |
|---|---|---|---|---|
| **System Admin** | Shanthireddaiah Nimmakayala | `Shanthi@innowell.com` | `Shanthi@123` | Full Admin & Operations Approver |
| **HR Specialist** | Janani | `Janani@innowell.com` | `Janani@123` | HR & People Operations |
| **Director** | Leninkumar | `Leninkumar@innowell.com` | `Lenin@123` | Director & Executive Approver |
| **Manager** | Kannan | `Kannan@innowell.com` | `Kannan@123` | Manager & Team Approvals |

### Employees:
| Role | Name | Email ID | Default Password |
|---|---|---|---|
| **Employee** | Ravi Kumar | `ravi@innowell.com` | `Employee123!` |
| **Employee** | Teja Reddy | `teja@innowell.com` | `Employee123!` |
| **Employee** | Priya Sharma | `priya@innowell.com` | `Employee123!` |
| **Employee** | Suchitra Suchi | `suchi@innowell.com` | `Employee123!` |

