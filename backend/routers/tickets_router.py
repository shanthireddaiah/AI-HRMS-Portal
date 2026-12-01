from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
from logging_config import record_audit_log
import models, schemas, auth, ai_agent, security_utils

router = APIRouter(prefix="/api/tickets", tags=["Tickets"])


@router.post("", response_model=schemas.TicketOut)
def create_ticket(
    payload: schemas.TicketCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    safe_url, safe_name = security_utils.validate_base64_attachment(payload.attachment_url, payload.attachment_name)
    triage = ai_agent.triage_ticket_description(payload.description, current_user.name)
    category = triage.get("category", "IT Support")
    formal_description = ai_agent.draft_formal_ticket_statement_ai(payload.description, current_user.name, category)

    ticket = models.Ticket(
        raised_by=current_user.id,
        category=category,
        severity=triage.get("severity", models.TicketSeverityEnum.MEDIUM),
        description=formal_description,
        attachment_url=safe_url,
        attachment_name=safe_name,
        ai_summary=triage.get("ai_summary", ""),
        ai_explanation=triage.get("ai_explanation", ""),
        status=models.TicketStatusEnum.OPEN,
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)

    record_audit_log(
        db,
        action="TICKET_CREATED",
        resource=f"tickets/{ticket.id}",
        user_id=current_user.id,
        user_email=current_user.email,
        details=f"Category={category}, Severity={ticket.severity}",
    )

    return schemas.TicketOut(
        id=ticket.id,
        raised_by=ticket.raised_by,
        raised_by_name=current_user.name,
        category=ticket.category,
        severity=ticket.severity,
        description=ticket.description,
        attachment_url=ticket.attachment_url,
        attachment_name=ticket.attachment_name,
        ai_summary=ticket.ai_summary,
        ai_explanation=ticket.ai_explanation,
        resolution_remarks=ticket.resolution_remarks,
        status=ticket.status,
        assigned_to=ticket.assigned_to,
        assigned_to_name=None,
        created_at=ticket.created_at,
    )


@router.get("", response_model=List[schemas.TicketOut])
def list_tickets(
    status_filter: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(models.Ticket)
    if current_user.role == models.RoleEnum.EMPLOYEE:
        query = query.filter(models.Ticket.raised_by == current_user.id)
    if status_filter:
        query = query.filter(models.Ticket.status == status_filter)

    tickets = query.order_by(models.Ticket.created_at.desc()).all()
    user_ids = {t.raised_by for t in tickets} | {t.assigned_to for t in tickets if t.assigned_to}
    user_map = {}
    if user_ids:
        user_map = {u.id: u.name for u in db.query(models.User).filter(models.User.id.in_(user_ids)).all()}

    return [
        schemas.TicketOut(
            id=t.id,
            raised_by=t.raised_by,
            raised_by_name=user_map.get(t.raised_by, "Unknown User"),
            category=t.category,
            severity=t.severity,
            description=t.description,
            attachment_url=t.attachment_url,
            attachment_name=t.attachment_name,
            ai_summary=t.ai_summary,
            ai_explanation=t.ai_explanation,
            resolution_remarks=t.resolution_remarks,
            status=t.status,
            assigned_to=t.assigned_to,
            assigned_to_name=user_map.get(t.assigned_to) if t.assigned_to else None,
            created_at=t.created_at,
        )
        for t in tickets
    ]


@router.put("/{ticket_id}/status", response_model=schemas.TicketOut)
def update_ticket_status(
    ticket_id: int,
    payload: schemas.TicketStatusUpdate,
    current_user: models.User = Depends(auth.require_role([models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.MANAGER, models.RoleEnum.DIRECTOR])),
    db: Session = Depends(get_db),
):
    t = db.query(models.Ticket).filter(models.Ticket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")

    t.status = payload.status
    if payload.assigned_to is not None:
        t.assigned_to = payload.assigned_to
    if payload.resolution_remarks is not None:
        t.resolution_remarks = payload.resolution_remarks

    # Notify ticket author on update
    notif = models.Notification(
        user_id=t.raised_by,
        title=f"Ticket #{t.id} updated to {payload.status.value.upper()}",
        message=payload.resolution_remarks or f"Your {t.category} ticket was updated by {current_user.name}.",
        category="ticket",
        priority="info",
        link_tab="tickets",
        created_by=current_user.id,
    )
    db.add(notif)
    db.commit()
    db.refresh(t)

    author = db.query(models.User).filter(models.User.id == t.raised_by).first()
    assignee = db.query(models.User).filter(models.User.id == t.assigned_to).first() if t.assigned_to else None

    return schemas.TicketOut(
        id=t.id,
        raised_by=t.raised_by,
        raised_by_name=author.name if author else "Unknown",
        category=t.category,
        severity=t.severity,
        description=t.description,
        attachment_url=t.attachment_url,
        attachment_name=t.attachment_name,
        ai_summary=t.ai_summary,
        ai_explanation=t.ai_explanation,
        resolution_remarks=t.resolution_remarks,
        status=t.status,
        assigned_to=t.assigned_to,
        assigned_to_name=assignee.name if assignee else None,
        created_at=t.created_at,
    )
