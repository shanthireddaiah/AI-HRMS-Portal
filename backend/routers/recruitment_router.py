from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
from logging_config import record_audit_log
from ai.document_processor import extract_document_sections
from ai.langgraph_workflows import run_candidate_screening_workflow
import models, schemas, auth, security_utils

router = APIRouter(prefix="/api/recruitment", tags=["Recruitment & ATS"])

HR_ROLES = [models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.MANAGER, models.RoleEnum.DIRECTOR]


@router.get("/jobs", response_model=List[schemas.JobPostingOut])
def list_jobs(
    status_filter: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(models.JobPosting)
    if status_filter:
        query = query.filter(models.JobPosting.status == status_filter)
    jobs = query.order_by(models.JobPosting.created_at.desc()).all()

    cand_counts = {}
    for c in db.query(models.Candidate.job_id).all():
        cand_counts[c[0]] = cand_counts.get(c[0], 0) + 1

    return [
        schemas.JobPostingOut(
            id=j.id,
            title=j.title,
            department=j.department,
            location=j.location,
            employment_type=j.employment_type,
            experience_range=j.experience_range,
            salary_range=j.salary_range,
            description=j.description,
            required_skills=j.required_skills or [],
            status=j.status,
            candidate_count=cand_counts.get(j.id, 0),
            created_at=j.created_at,
        )
        for j in jobs
    ]


@router.post("/jobs", response_model=schemas.JobPostingOut)
def create_job(
    payload: schemas.JobPostingCreate,
    current_user: models.User = Depends(auth.require_role(HR_ROLES)),
    db: Session = Depends(get_db),
):
    job = models.JobPosting(
        title=payload.title.strip(),
        department=payload.department.strip(),
        location=payload.location.strip(),
        employment_type=payload.employment_type.strip(),
        experience_range=payload.experience_range.strip(),
        salary_range=payload.salary_range.strip(),
        description=payload.description.strip(),
        required_skills=payload.required_skills,
        status="open",
        created_by=current_user.id,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    record_audit_log(
        db,
        action="JOB_POSTING_CREATED",
        resource=f"recruitment/jobs/{job.id}",
        user_id=current_user.id,
        user_email=current_user.email,
        details=f"Created requisition '{job.title}' ({job.department})",
    )

    return schemas.JobPostingOut(
        id=job.id,
        title=job.title,
        department=job.department,
        location=job.location,
        employment_type=job.employment_type,
        experience_range=job.experience_range,
        salary_range=job.salary_range,
        description=job.description,
        required_skills=job.required_skills or [],
        status=job.status,
        candidate_count=0,
        created_at=job.created_at,
    )


@router.put("/jobs/{job_id}/status", response_model=schemas.JobPostingOut)
def update_job_status(
    job_id: int,
    payload: schemas.JobPostingStatusUpdate,
    current_user: models.User = Depends(auth.require_role(HR_ROLES)),
    db: Session = Depends(get_db),
):
    job = db.query(models.JobPosting).filter(models.JobPosting.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")
    job.status = payload.status
    db.commit()
    db.refresh(job)
    count = db.query(models.Candidate).filter(models.Candidate.job_id == job.id).count()
    return schemas.JobPostingOut(
        id=job.id,
        title=job.title,
        department=job.department,
        location=job.location,
        employment_type=job.employment_type,
        experience_range=job.experience_range,
        salary_range=job.salary_range,
        description=job.description,
        required_skills=job.required_skills or [],
        status=job.status,
        candidate_count=count,
        created_at=job.created_at,
    )


@router.get("/candidates", response_model=List[schemas.CandidateOut])
def list_candidates(
    job_id: Optional[int] = None,
    stage: Optional[str] = None,
    current_user: models.User = Depends(auth.require_role(HR_ROLES)),
    db: Session = Depends(get_db),
):
    query = db.query(models.Candidate)
    if job_id:
        query = query.filter(models.Candidate.job_id == job_id)
    if stage:
        query = query.filter(models.Candidate.stage == stage)

    cands = query.order_by(models.Candidate.ai_match_score.desc(), models.Candidate.created_at.desc()).all()
    job_ids = {c.job_id for c in cands}
    job_map = {j.id: j.title for j in db.query(models.JobPosting).filter(models.JobPosting.id.in_(job_ids)).all()} if job_ids else {}

    return [
        schemas.CandidateOut(
            id=c.id,
            job_id=c.job_id,
            job_title=job_map.get(c.job_id),
            full_name=c.full_name,
            email=c.email,
            phone=c.phone,
            resume_filename=c.resume_filename,
            parsed_skills=c.parsed_skills or [],
            years_experience=c.years_experience or 0.0,
            ai_match_score=c.ai_match_score or 0.0,
            ai_match_summary=c.ai_match_summary,
            stage=c.stage,
            notes=c.notes,
            created_at=c.created_at,
        )
        for c in cands
    ]


@router.post("/candidates", response_model=schemas.CandidateOut)
def create_candidate(
    payload: schemas.CandidateCreate,
    current_user: models.User = Depends(auth.require_role(HR_ROLES)),
    db: Session = Depends(get_db),
):
    job = db.query(models.JobPosting).filter(models.JobPosting.id == payload.job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")

    screening = run_candidate_screening_workflow(
        job_title=job.title,
        job_description=job.description,
        required_skills=job.required_skills or [],
        candidate_name=payload.full_name,
        resume_text=payload.resume_text or "",
    )

    cand = models.Candidate(
        job_id=job.id,
        full_name=payload.full_name.strip(),
        email=payload.email.strip(),
        phone=payload.phone,
        resume_text=payload.resume_text,
        parsed_skills=screening["parsed_skills"],
        years_experience=screening["years_experience"],
        ai_match_score=screening["ai_match_score"],
        ai_match_summary=screening["ai_match_summary"],
        stage="screening",
        notes=payload.notes,
    )
    db.add(cand)
    db.commit()
    db.refresh(cand)

    return schemas.CandidateOut(
        id=cand.id,
        job_id=cand.job_id,
        job_title=job.title,
        full_name=cand.full_name,
        email=cand.email,
        phone=cand.phone,
        resume_filename=cand.resume_filename,
        parsed_skills=cand.parsed_skills or [],
        years_experience=cand.years_experience,
        ai_match_score=cand.ai_match_score,
        ai_match_summary=cand.ai_match_summary,
        stage=cand.stage,
        notes=cand.notes,
        created_at=cand.created_at,
    )


@router.post("/candidates/upload", response_model=schemas.CandidateOut)
async def upload_candidate_resume(
    job_id: int = Form(...),
    full_name: str = Form(...),
    email: str = Form(...),
    phone: Optional[str] = Form(None),
    notes: Optional[str] = Form(None),
    resume_file: UploadFile = File(...),
    current_user: models.User = Depends(auth.require_role(HR_ROLES)),
    db: Session = Depends(get_db),
):
    job = db.query(models.JobPosting).filter(models.JobPosting.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")

    safe_name, _, content_bytes = await security_utils.validate_upload_file(
        resume_file, allowed_extensions={".pdf", ".docx", ".txt", ".md"}
    )
    resume_text, _ = extract_document_sections(safe_name, content_bytes)

    screening = run_candidate_screening_workflow(
        job_title=job.title,
        job_description=job.description,
        required_skills=job.required_skills or [],
        candidate_name=full_name,
        resume_text=resume_text,
    )

    cand = models.Candidate(
        job_id=job.id,
        full_name=full_name.strip(),
        email=email.strip(),
        phone=phone,
        resume_filename=safe_name,
        resume_text=resume_text[:20000],
        parsed_skills=screening["parsed_skills"],
        years_experience=screening["years_experience"],
        ai_match_score=screening["ai_match_score"],
        ai_match_summary=screening["ai_match_summary"],
        stage="screening",
        notes=notes,
    )
    db.add(cand)
    db.commit()
    db.refresh(cand)

    return schemas.CandidateOut(
        id=cand.id,
        job_id=cand.job_id,
        job_title=job.title,
        full_name=cand.full_name,
        email=cand.email,
        phone=cand.phone,
        resume_filename=cand.resume_filename,
        parsed_skills=cand.parsed_skills or [],
        years_experience=cand.years_experience,
        ai_match_score=cand.ai_match_score,
        ai_match_summary=cand.ai_match_summary,
        stage=cand.stage,
        notes=cand.notes,
        created_at=cand.created_at,
    )


@router.put("/candidates/{candidate_id}/stage", response_model=schemas.CandidateOut)
def update_candidate_stage(
    candidate_id: int,
    payload: schemas.CandidateStageUpdate,
    current_user: models.User = Depends(auth.require_role(HR_ROLES)),
    db: Session = Depends(get_db),
):
    cand = db.query(models.Candidate).filter(models.Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found")

    cand.stage = payload.stage
    if payload.notes is not None:
        cand.notes = payload.notes
    db.commit()
    db.refresh(cand)

    job = db.query(models.JobPosting).filter(models.JobPosting.id == cand.job_id).first()
    return schemas.CandidateOut(
        id=cand.id,
        job_id=cand.job_id,
        job_title=job.title if job else None,
        full_name=cand.full_name,
        email=cand.email,
        phone=cand.phone,
        resume_filename=cand.resume_filename,
        parsed_skills=cand.parsed_skills or [],
        years_experience=cand.years_experience,
        ai_match_score=cand.ai_match_score,
        ai_match_summary=cand.ai_match_summary,
        stage=cand.stage,
        notes=cand.notes,
        created_at=cand.created_at,
    )
