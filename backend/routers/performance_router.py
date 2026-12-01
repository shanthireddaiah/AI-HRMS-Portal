from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
from ai.langgraph_workflows import summarize_performance_feedback
import models, schemas, auth

router = APIRouter(prefix="/api/performance", tags=["Performance Management"])

LEADERSHIP_ROLES = [models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.MANAGER, models.RoleEnum.DIRECTOR]


def _serialize_reviews(reviews: List[models.PerformanceReview], db: Session) -> List[schemas.PerformanceReviewOut]:
    user_ids = {r.user_id for r in reviews} | {r.reviewer_id for r in reviews if r.reviewer_id}
    user_map = {u.id: u for u in db.query(models.User).filter(models.User.id.in_(user_ids)).all()} if user_ids else {}

    out = []
    for r in reviews:
        emp = user_map.get(r.user_id)
        rev = user_map.get(r.reviewer_id) if r.reviewer_id else None
        out.append(
            schemas.PerformanceReviewOut(
                id=r.id,
                user_id=r.user_id,
                employee_name=emp.name if emp else "Employee",
                employee_role=emp.role.value if emp else None,
                reviewer_id=r.reviewer_id,
                reviewer_name=rev.name if rev else None,
                review_period=r.review_period,
                okr_title=r.okr_title,
                okr_progress=r.okr_progress,
                self_rating=r.self_rating,
                manager_rating=r.manager_rating,
                employee_self_review=r.employee_self_review,
                manager_feedback=r.manager_feedback,
                ai_feedback_summary=r.ai_feedback_summary,
                status=r.status,
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
        )
    return out


@router.get("/reviews", response_model=List[schemas.PerformanceReviewOut])
def list_performance_reviews(
    period: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(models.PerformanceReview)
    if current_user.role == models.RoleEnum.EMPLOYEE:
        query = query.filter(models.PerformanceReview.user_id == current_user.id)
    if period:
        query = query.filter(models.PerformanceReview.review_period == period)

    reviews = query.order_by(models.PerformanceReview.updated_at.desc()).all()
    return _serialize_reviews(reviews, db)


@router.post("/reviews", response_model=schemas.PerformanceReviewOut)
def create_performance_review(
    payload: schemas.PerformanceReviewCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    target_user_id = current_user.id
    if payload.user_id and payload.user_id != current_user.id:
        if current_user.role not in LEADERSHIP_ROLES:
            raise HTTPException(status_code=403, detail="Only HR/Manager/Admin can assign OKRs to other employees.")
        target_user_id = payload.user_id

    target = db.query(models.User).filter(models.User.id == target_user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Target employee not found")

    profile = db.query(models.EmployeeProfile).filter(models.EmployeeProfile.user_id == target_user_id).first()
    reviewer_id = profile.manager_id if (profile and profile.manager_id) else None

    review = models.PerformanceReview(
        user_id=target_user_id,
        reviewer_id=reviewer_id,
        review_period=payload.review_period.strip(),
        okr_title=payload.okr_title.strip(),
        okr_progress=payload.okr_progress,
        self_rating=payload.self_rating,
        employee_self_review=payload.employee_self_review,
        status="submitted" if payload.employee_self_review else "draft",
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return _serialize_reviews([review], db)[0]


@router.put("/reviews/{review_id}", response_model=schemas.PerformanceReviewOut)
def update_performance_review(
    review_id: int,
    payload: schemas.PerformanceReviewUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    review = db.query(models.PerformanceReview).filter(models.PerformanceReview.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Performance review not found")

    is_leader = current_user.role in LEADERSHIP_ROLES
    if not is_leader and review.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only update your own OKRs and self-reviews.")

    if payload.okr_progress is not None:
        review.okr_progress = payload.okr_progress
    if payload.self_rating is not None:
        review.self_rating = payload.self_rating
    if payload.employee_self_review is not None:
        review.employee_self_review = payload.employee_self_review

    if is_leader:
        if payload.manager_rating is not None:
            review.manager_rating = payload.manager_rating
            review.reviewer_id = current_user.id
        if payload.manager_feedback is not None:
            review.manager_feedback = payload.manager_feedback
            review.reviewer_id = current_user.id
        if payload.status is not None:
            review.status = payload.status
    elif payload.status in ("draft", "submitted"):
        review.status = payload.status

    # Generate AI Appraisal Summary when manager feedback or self review is updated
    if payload.manager_feedback is not None or payload.status == "reviewed":
        emp = db.query(models.User).filter(models.User.id == review.user_id).first()
        review.ai_feedback_summary = summarize_performance_feedback(
            employee_name=emp.name if emp else "Employee",
            okr_title=review.okr_title,
            okr_progress=review.okr_progress,
            self_review=review.employee_self_review or "",
            manager_feedback=review.manager_feedback or "",
        )
        if review.status != "reviewed" and payload.manager_feedback:
            review.status = "reviewed"
        db.add(
            models.Notification(
                user_id=review.user_id,
                title=f"Performance Review Updated ({review.review_period})",
                message=f"Your review for '{review.okr_title}' has been updated by {current_user.name}.",
                category="performance",
                priority="info",
                link_tab="performance",
                created_by=current_user.id,
            )
        )

    db.commit()
    db.refresh(review)
    return _serialize_reviews([review], db)[0]
