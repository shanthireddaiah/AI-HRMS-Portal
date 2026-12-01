from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session
from typing import List
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/api/notifications", tags=["Notifications & Announcements"])


@router.get("", response_model=List[schemas.NotificationOut])
def list_notifications(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(models.Notification)
        .filter(or_(models.Notification.user_id == current_user.id, models.Notification.user_id.is_(None)))
        .order_by(models.Notification.created_at.desc())
        .limit(50)
        .all()
    )
    return items


@router.get("/unread-count")
def get_unread_count(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    count = (
        db.query(models.Notification)
        .filter(
            or_(models.Notification.user_id == current_user.id, models.Notification.user_id.is_(None)),
            models.Notification.is_read == False,
        )
        .count()
    )
    return {"unread_count": count}


@router.post("", response_model=schemas.NotificationOut)
def create_announcement_or_notification(
    payload: schemas.NotificationCreate,
    current_user: models.User = Depends(auth.require_role([models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.MANAGER, models.RoleEnum.DIRECTOR])),
    db: Session = Depends(get_db),
):
    notif = models.Notification(
        user_id=payload.user_id,
        title=payload.title.strip(),
        message=payload.message.strip(),
        category=payload.category.strip() or "announcement",
        priority=payload.priority,
        link_tab=payload.link_tab,
        created_by=current_user.id,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


@router.put("/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    notif = db.query(models.Notification).filter(models.Notification.id == notif_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    if notif.user_id is not None and notif.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    notif.is_read = True
    db.commit()
    return {"status": "ok"}


@router.put("/read-all")
def mark_all_read(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    db.query(models.Notification).filter(
        or_(models.Notification.user_id == current_user.id, models.Notification.user_id.is_(None)),
        models.Notification.is_read == False,
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()
    return {"status": "ok"}
