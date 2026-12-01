from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
from logging_config import record_audit_log
from ai.document_processor import extract_document_sections
from ai.rag_engine import delete_document_vectors, get_rag_stats, index_document_sections, query_hr_policies
from ai.llm_provider import get_ai_engine_status
import models, schemas, auth, security_utils

router = APIRouter(prefix="/api/documents", tags=["HR Documents & RAG"])

HR_ROLES = [models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.DIRECTOR, models.RoleEnum.MANAGER]


@router.get("/ai-status")
def ai_and_rag_status(current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    engine_info = get_ai_engine_status()
    rag_info = get_rag_stats()
    doc_count = db.query(models.HRDocument).count()
    return {**engine_info, **rag_info, "documents_count": doc_count}


@router.get("", response_model=List[schemas.HRDocumentOut])
def list_documents(
    category: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(models.HRDocument)
    if category:
        query = query.filter(models.HRDocument.category == category)
    docs = query.order_by(models.HRDocument.created_at.desc()).all()

    uploader_ids = {d.uploaded_by for d in docs if d.uploaded_by}
    user_map = {u.id: u.name for u in db.query(models.User).filter(models.User.id.in_(uploader_ids)).all()} if uploader_ids else {}

    return [
        schemas.HRDocumentOut(
            id=d.id,
            title=d.title,
            category=d.category,
            filename=d.filename,
            file_type=d.file_type,
            file_size_bytes=d.file_size_bytes,
            chunk_count=d.chunk_count,
            is_indexed=d.is_indexed,
            uploaded_by_name=user_map.get(d.uploaded_by, "HR Administration"),
            created_at=d.created_at,
        )
        for d in docs
    ]


@router.post("/upload", response_model=schemas.HRDocumentOut)
async def upload_hr_document(
    title: str = Form(...),
    category: str = Form("Policy"),
    file: UploadFile = File(...),
    current_user: models.User = Depends(auth.require_role(HR_ROLES)),
    db: Session = Depends(get_db),
):
    safe_name, file_ext, content_bytes = await security_utils.validate_upload_file(file)
    full_text, sections = extract_document_sections(safe_name, content_bytes)
    if not full_text:
        raise HTTPException(status_code=400, detail="Could not extract readable text from uploaded document.")

    doc = models.HRDocument(
        title=title.strip(),
        category=category.strip() or "Policy",
        filename=safe_name,
        file_type=file_ext.upper(),
        file_size_bytes=len(content_bytes),
        content_text=full_text[:60000],
        chunk_count=0,
        is_indexed=False,
        uploaded_by=current_user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    chunk_count = index_document_sections(
        doc_id=doc.id,
        title=doc.title,
        category=doc.category,
        filename=doc.filename,
        sections=sections,
    )
    doc.chunk_count = chunk_count
    doc.is_indexed = chunk_count > 0

    db.add(
        models.Notification(
            user_id=None,
            title=f"New HR Document Published: {doc.title}",
            message=f"{current_user.name} published '{doc.title}' ({doc.category}). Ask the AI Policy Assistant anytime!",
            category="announcement",
            priority="info",
            link_tab="documents",
            created_by=current_user.id,
        )
    )
    db.commit()
    db.refresh(doc)

    record_audit_log(
        db,
        action="HR_DOCUMENT_INDEXED",
        resource=f"documents/{doc.id}",
        user_id=current_user.id,
        user_email=current_user.email,
        details=f"Uploaded '{doc.title}' ({doc.file_type}, {chunk_count} RAG chunks)",
    )

    return schemas.HRDocumentOut(
        id=doc.id,
        title=doc.title,
        category=doc.category,
        filename=doc.filename,
        file_type=doc.file_type,
        file_size_bytes=doc.file_size_bytes,
        chunk_count=doc.chunk_count,
        is_indexed=doc.is_indexed,
        uploaded_by_name=current_user.name,
        created_at=doc.created_at,
    )


@router.post("/ask")
def ask_policy_rag(
    payload: schemas.PolicyQuestionRequest,
    current_user: models.User = Depends(auth.get_current_user),
):
    result = query_hr_policies(
        question=payload.question.strip(),
        top_k=4,
        category=payload.category or None,
    )
    return result


@router.get("/{doc_id}/content")
def get_document_preview(
    doc_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(models.HRDocument).filter(models.HRDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return {
        "id": doc.id,
        "title": doc.title,
        "category": doc.category,
        "filename": doc.filename,
        "file_type": doc.file_type,
        "chunk_count": doc.chunk_count,
        "content_text": doc.content_text or "",
    }


@router.delete("/{doc_id}")
def delete_hr_document(
    doc_id: int,
    current_user: models.User = Depends(auth.require_role([models.RoleEnum.HR, models.RoleEnum.ADMIN, models.RoleEnum.DIRECTOR])),
    db: Session = Depends(get_db),
):
    doc = db.query(models.HRDocument).filter(models.HRDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    delete_document_vectors(doc.id)
    db.delete(doc)
    db.commit()

    record_audit_log(
        db,
        action="HR_DOCUMENT_DELETED",
        resource=f"documents/{doc_id}",
        user_id=current_user.id,
        user_email=current_user.email,
        details=f"Deleted '{doc.title}'",
    )
    return {"message": f"Document '{doc.title}' and its RAG index removed successfully."}
