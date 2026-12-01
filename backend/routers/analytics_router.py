import io
from collections import Counter
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from sqlalchemy.orm import Session
from database import get_db
from ai.langgraph_workflows import run_workforce_insights_workflow
from ai.llm_provider import get_ai_engine_status
from ai.rag_engine import get_rag_stats
import models, auth

router = APIRouter(prefix="/api/analytics", tags=["HR Analytics & Reports"])

LEADERSHIP_ROLES = [models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.MANAGER, models.RoleEnum.DIRECTOR]


@router.get("/overview")
def get_analytics_overview(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    is_leader = current_user.role in LEADERSHIP_ROLES

    total_employees = db.query(models.User).count()
    profiles = db.query(models.EmployeeProfile).all()
    domain_counts = Counter((p.domain or "General") for p in profiles)
    headcount_by_domain = [{"name": k, "count": v} for k, v in domain_counts.most_common()]

    # Leaves
    leave_q = db.query(models.LeaveRequest)
    if not is_leader:
        leave_q = leave_q.filter(models.LeaveRequest.user_id == current_user.id)
    leaves = leave_q.all()
    leave_status_counts = Counter(l.status.value for l in leaves)
    leave_by_status = [
        {"name": "Approved", "value": leave_status_counts.get("approved", 0), "color": "#10B981"},
        {"name": "Pending", "value": leave_status_counts.get("pending", 0), "color": "#F59E0B"},
        {"name": "Rejected", "value": leave_status_counts.get("rejected", 0), "color": "#EF4444"},
    ]

    # Tickets
    tkt_q = db.query(models.Ticket)
    if not is_leader:
        tkt_q = tkt_q.filter(models.Ticket.raised_by == current_user.id)
    tickets = tkt_q.all()
    tkt_cat = Counter(t.category for t in tickets)
    tickets_by_category = [{"name": k, "count": v} for k, v in tkt_cat.most_common()]
    open_tickets = sum(1 for t in tickets if t.status in (models.TicketStatusEnum.OPEN, models.TicketStatusEnum.IN_PROGRESS))

    # Attendance trend (last 7 distinct dates)
    att_q = db.query(models.Attendance)
    if not is_leader:
        att_q = att_q.filter(models.Attendance.user_id == current_user.id)
    att_rows = att_q.order_by(models.Attendance.date.asc()).all()
    att_by_date = Counter(a.date.strftime("%b %d") for a in att_rows)
    attendance_trend = [{"date": d, "checkins": cnt} for d, cnt in list(att_by_date.items())[-7:]]

    # Performance OKRs
    perf_q = db.query(models.PerformanceReview)
    if not is_leader:
        perf_q = perf_q.filter(models.PerformanceReview.user_id == current_user.id)
    reviews = perf_q.all()
    avg_okr = round(sum(r.okr_progress for r in reviews) / len(reviews), 1) if reviews else 0.0

    # Recruitment funnel (for leaders)
    open_jobs = db.query(models.JobPosting).filter(models.JobPosting.status == "open").count()
    cands = db.query(models.Candidate).all() if is_leader else []
    stage_counts = Counter(c.stage for c in cands)
    recruitment_funnel = [
        {"stage": st.title(), "count": stage_counts.get(st, 0)}
        for st in ["applied", "screening", "interview", "offer", "hired"]
    ]

    # Payroll summary (strictly isolated for employees)
    pay_q = db.query(models.Payroll)
    if current_user.role == models.RoleEnum.EMPLOYEE:
        pay_q = pay_q.filter(models.Payroll.user_id == current_user.id)
    pay_rows = pay_q.all()
    total_payroll_spend = round(sum(p.net_pay for p in pay_rows), 2)

    attendance_rate = round(min(100.0, (len(att_rows) / max(1, (total_employees if is_leader else 1) * 5)) * 100), 1)

    metrics_snapshot = {
        "total_employees": total_employees,
        "pending_leaves": leave_status_counts.get("pending", 0),
        "open_tickets": open_tickets,
        "avg_okr_progress": avg_okr,
        "open_jobs": open_jobs,
        "total_candidates": len(cands),
        "attendance_rate": attendance_rate,
    }
    ai_insights = run_workforce_insights_workflow(metrics_snapshot)

    return {
        "kpis": {
            **metrics_snapshot,
            "total_payroll_spend": total_payroll_spend,
            "hr_documents_count": db.query(models.HRDocument).count(),
            "rag_chunks_count": get_rag_stats().get("indexed_chunks", 0),
        },
        "charts": {
            "headcount_by_domain": headcount_by_domain,
            "leave_by_status": leave_by_status,
            "tickets_by_category": tickets_by_category,
            "attendance_trend": attendance_trend,
            "recruitment_funnel": recruitment_funnel,
        },
        "ai_insights": ai_insights,
        "ai_engine": get_ai_engine_status(),
    }


@router.get("/audit-logs")
def get_audit_logs(
    current_user: models.User = Depends(auth.require_role([models.RoleEnum.ADMIN, models.RoleEnum.HR, models.RoleEnum.DIRECTOR])),
    db: Session = Depends(get_db),
):
    logs = db.query(models.AuditLog).order_by(models.AuditLog.created_at.desc()).limit(60).all()
    return [
        {
            "id": l.id,
            "user_email": l.user_email,
            "action": l.action,
            "resource": l.resource,
            "details": l.details,
            "ip_address": l.ip_address,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/export-excel")
def export_hr_report_excel(
    current_user: models.User = Depends(auth.require_role(LEADERSHIP_ROLES)),
    db: Session = Depends(get_db),
):
    """Export live Employees, Leave Requests, and Attendance summary as an Excel (.xlsx) workbook."""
    wb = Workbook()
    header_fill = PatternFill(start_color="1D4ED8", end_color="1D4ED8", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)

    # Sheet 1: Employees
    ws1 = wb.active
    ws1.title = "Employees"
    ws1.append(["ID", "Name", "Email", "Role", "Domain", "Assigned Project", "Employment Type"])
    for cell in ws1[1]:
        cell.fill = header_fill
        cell.font = header_font

    users = db.query(models.User).all()
    profiles = {p.user_id: p for p in db.query(models.EmployeeProfile).all()}
    user_map = {u.id: u for u in users}
    for u in users:
        p = profiles.get(u.id)
        ws1.append([
            f"EMP{u.id:03d}",
            u.name,
            u.email,
            u.role.value,
            p.domain if p else "",
            p.assigned_project if p else "",
            p.employment_type.value if p else "full-time",
        ])

    # Sheet 2: Leave Requests
    ws2 = wb.create_sheet("Leave Requests")
    ws2.append(["Request ID", "Employee", "Leave Type", "Days", "Start Date", "End Date", "Status"])
    for cell in ws2[1]:
        cell.fill = header_fill
        cell.font = header_font
    ltypes = {lt.id: lt.name for lt in db.query(models.LeaveType).all()}
    for lr in db.query(models.LeaveRequest).order_by(models.LeaveRequest.created_at.desc()).all():
        u = user_map.get(lr.user_id)
        ws2.append([
            lr.id,
            u.name if u else "Unknown",
            ltypes.get(lr.leave_type_id, "Leave"),
            lr.days_requested,
            str(lr.start_date or ""),
            str(lr.end_date or ""),
            lr.status.value,
        ])

    # Sheet 3: Performance OKRs
    ws3 = wb.create_sheet("Performance OKRs")
    ws3.append(["Employee", "Period", "OKR Title", "Progress %", "Self Rating", "Manager Rating", "Status"])
    for cell in ws3[1]:
        cell.fill = header_fill
        cell.font = header_font
    for pr in db.query(models.PerformanceReview).all():
        u = user_map.get(pr.user_id)
        ws3.append([
            u.name if u else "Employee",
            pr.review_period,
            pr.okr_title,
            pr.okr_progress,
            pr.self_rating or "",
            pr.manager_rating or "",
            pr.status,
        ])

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=AI_HRMS_Portal_Enterprise_Report.xlsx"},
    )
