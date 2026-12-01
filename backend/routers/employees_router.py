from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from database import get_db
from logging_config import record_audit_log
import models, schemas, auth

router = APIRouter(prefix="/api/employees", tags=["Employees"])


def _build_user_out(u: models.User, profile: Optional[models.EmployeeProfile], user_map: dict[int, models.User]) -> schemas.UserOut:
    mgr_name = None
    if profile and profile.manager_id and profile.manager_id in user_map:
        mgr_name = user_map[profile.manager_id].name

    return schemas.UserOut(
        id=u.id,
        name=u.name,
        email=u.email,
        role=u.role,
        phone=u.phone,
        address=u.address,
        is_profile_completed=u.is_profile_completed,
        created_at=u.created_at,
        assigned_project=profile.assigned_project if profile else "Unassigned",
        manager_id=profile.manager_id if profile else None,
        manager_name=mgr_name,
        tenure_start_date=profile.tenure_start_date if profile else None,
        previous_experience=profile.previous_experience if profile else None,
        education=profile.education if profile else None,
        domain=profile.domain if profile else None,
        employment_type=profile.employment_type if profile else models.EmploymentTypeEnum.FULL_TIME,
    )


@router.get("/search", response_model=List[schemas.UserOut])
@router.get("", response_model=List[schemas.UserOut])
def list_employees(
    q: Optional[str] = None,
    search: Optional[str] = None,
    domain: Optional[str] = None,
    employment_type: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    all_users = db.query(models.User).all()
    user_map = {u.id: u for u in all_users}

    query = db.query(models.User).options(joinedload(models.User.profile))
    search_term = q or search
    if search_term:
        s = f"%{search_term.strip()}%"
        query = query.filter((models.User.name.ilike(s)) | (models.User.email.ilike(s)))

    users = query.order_by(models.User.name.asc()).all()
    results = []
    for u in users:
        p = u.profile
        if domain and (not p or (p.domain or "").lower() != domain.lower()):
            continue
        if employment_type and (not p or p.employment_type.value != employment_type):
            continue
        results.append(_build_user_out(u, p, user_map))
    return results


@router.put("/me", response_model=schemas.UserOut)
def update_own_profile(
    payload: schemas.EmployeeProfileUpdateSelf,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name:
        current_user.name = payload.name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone
    if payload.address is not None:
        current_user.address = payload.address
    if payload.is_profile_completed is not None:
        current_user.is_profile_completed = payload.is_profile_completed

    profile = db.query(models.EmployeeProfile).filter(models.EmployeeProfile.user_id == current_user.id).first()
    if not profile:
        profile = models.EmployeeProfile(user_id=current_user.id)
        db.add(profile)

    if payload.education is not None:
        profile.education = payload.education
    if payload.previous_experience is not None:
        profile.previous_experience = payload.previous_experience
    if payload.domain is not None:
        profile.domain = payload.domain

    db.commit()
    db.refresh(current_user)
    db.refresh(profile)

    mgr_map = {}
    if profile.manager_id:
        mgr = db.query(models.User).filter(models.User.id == profile.manager_id).first()
        if mgr:
            mgr_map[mgr.id] = mgr
    return _build_user_out(current_user, profile, mgr_map)


@router.put("/{user_id}", response_model=schemas.UserOut)
def update_employee_hr(
    user_id: int,
    payload: schemas.EmployeeProfileUpdateHR,
    current_user: models.User = Depends(auth.require_role([models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.MANAGER, models.RoleEnum.DIRECTOR])),
    db: Session = Depends(get_db),
):
    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if payload.role:
        target_user.role = payload.role

    profile = db.query(models.EmployeeProfile).filter(models.EmployeeProfile.user_id == user_id).first()
    if not profile:
        profile = models.EmployeeProfile(user_id=user_id)
        db.add(profile)

    if payload.assigned_project is not None:
        profile.assigned_project = payload.assigned_project
    if payload.manager_id is not None:
        profile.manager_id = payload.manager_id
    if payload.tenure_start_date is not None:
        profile.tenure_start_date = payload.tenure_start_date
    if payload.previous_experience is not None:
        profile.previous_experience = payload.previous_experience
    if payload.education is not None:
        profile.education = payload.education
    if payload.domain is not None:
        profile.domain = payload.domain
    if payload.employment_type is not None:
        profile.employment_type = payload.employment_type

    db.commit()
    db.refresh(target_user)
    db.refresh(profile)

    record_audit_log(
        db,
        action="EMPLOYEE_UPDATED_BY_HR",
        resource=f"employees/{user_id}",
        user_id=current_user.id,
        user_email=current_user.email,
        details=f"Updated profile/role for {target_user.email}",
    )

    mgr_map = {}
    if profile.manager_id:
        mgr = db.query(models.User).filter(models.User.id == profile.manager_id).first()
        if mgr:
            mgr_map[mgr.id] = mgr
    return _build_user_out(target_user, profile, mgr_map)
