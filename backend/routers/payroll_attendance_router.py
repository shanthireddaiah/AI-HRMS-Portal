from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, date
from database import get_db
from logging_config import record_audit_log
import models, schemas, auth

router = APIRouter(prefix="/api", tags=["Payroll & Attendance"])


@router.get("/payroll", response_model=List[schemas.PayrollOut])
def get_payroll(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    existing_p = db.query(models.Payroll).filter(models.Payroll.user_id == current_user.id).first()
    if not existing_p:
        base = 95000.0 if current_user.role == models.RoleEnum.EMPLOYEE else 145000.0
        new_p = models.Payroll(
            user_id=current_user.id,
            base_salary=base,
            allowances=12500.0,
            deductions=8200.0,
            net_pay=base + 12500.0 - 8200.0,
            pay_period=datetime.utcnow().strftime("%B %Y"),
        )
        db.add(new_p)
        db.commit()

    query = db.query(models.Payroll)
    if current_user.role == models.RoleEnum.EMPLOYEE:
        query = query.filter(models.Payroll.user_id == current_user.id)

    records = query.order_by(models.Payroll.created_at.desc()).all()
    user_ids = {r.user_id for r in records}
    user_map = {u.id: u.name for u in db.query(models.User).filter(models.User.id.in_(user_ids)).all()} if user_ids else {}

    return [
        schemas.PayrollOut(
            id=r.id,
            user_id=r.user_id,
            user_name=user_map.get(r.user_id, "Employee"),
            base_salary=r.base_salary,
            allowances=r.allowances,
            deductions=r.deductions,
            net_pay=r.net_pay,
            pay_period=r.pay_period,
            created_at=r.created_at,
        )
        for r in records
    ]


@router.post("/payroll", response_model=schemas.PayrollOut)
def create_payroll_record(
    payload: schemas.PayrollCreateRequest,
    current_user: models.User = Depends(auth.require_role([models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.DIRECTOR])),
    db: Session = Depends(get_db),
):
    target = db.query(models.User).filter(models.User.id == payload.user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Target employee not found")

    net_pay = round(payload.base_salary + payload.allowances - payload.deductions, 2)
    rec = models.Payroll(
        user_id=payload.user_id,
        base_salary=payload.base_salary,
        allowances=payload.allowances,
        deductions=payload.deductions,
        net_pay=net_pay,
        pay_period=payload.pay_period.strip(),
    )
    db.add(rec)
    db.add(
        models.Notification(
            user_id=target.id,
            title=f"Payslip Generated: {rec.pay_period}",
            message=f"Your net take-home pay for {rec.pay_period} (₹{net_pay:,.2f}) is now available in Payroll.",
            category="system",
            priority="info",
            link_tab="payroll",
            created_by=current_user.id,
        )
    )
    db.commit()
    db.refresh(rec)

    record_audit_log(
        db,
        action="PAYROLL_CREATED",
        resource=f"payroll/{rec.id}",
        user_id=current_user.id,
        user_email=current_user.email,
        details=f"Issued payroll for {target.email} ({rec.pay_period})",
    )

    return schemas.PayrollOut(
        id=rec.id,
        user_id=rec.user_id,
        user_name=target.name,
        base_salary=rec.base_salary,
        allowances=rec.allowances,
        deductions=rec.deductions,
        net_pay=rec.net_pay,
        pay_period=rec.pay_period,
        created_at=rec.created_at,
    )


@router.get("/attendance", response_model=List[schemas.AttendanceOut])
def get_attendance(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(models.Attendance)
    if current_user.role == models.RoleEnum.EMPLOYEE:
        query = query.filter(models.Attendance.user_id == current_user.id)

    records = query.order_by(models.Attendance.date.desc()).all()
    user_ids = {r.user_id for r in records}
    user_map = {u.id: u.name for u in db.query(models.User).filter(models.User.id.in_(user_ids)).all()} if user_ids else {}

    return [
        schemas.AttendanceOut(
            id=r.id,
            user_id=r.user_id,
            user_name=user_map.get(r.user_id, "Employee"),
            login_time=r.login_time,
            logout_time=r.logout_time,
            date=r.date,
        )
        for r in records
    ]


@router.post("/attendance/clock-in")
def clock_in(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    att = db.query(models.Attendance).filter(
        models.Attendance.user_id == current_user.id,
        models.Attendance.date == today,
    ).first()
    now = datetime.utcnow()
    if not att:
        att = models.Attendance(user_id=current_user.id, login_time=now, date=today)
        db.add(att)
        db.commit()
    elif not att.login_time:
        att.login_time = now
        db.commit()
    return {"message": "Clock in logged successfully", "login_time": (att.login_time or now).isoformat()}


@router.post("/attendance/clock-out")
def clock_out(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    att = db.query(models.Attendance).filter(
        models.Attendance.user_id == current_user.id,
        models.Attendance.date == today,
    ).first()

    now = datetime.utcnow()
    if not att:
        att = models.Attendance(
            user_id=current_user.id,
            login_time=now,
            logout_time=now,
            date=today,
        )
        db.add(att)
    else:
        att.logout_time = now

    db.commit()
    return {"message": "Clock out logged successfully", "logout_time": now.isoformat()}
