import logging
import sys
from typing import Optional
from sqlalchemy.orm import Session
from config import settings


def configure_logging() -> logging.Logger:
    """Configure structured enterprise logging for FastAPI, AI agents, and security events."""
    level = getattr(logging, (settings.LOG_LEVEL or "INFO").upper(), logging.INFO)
    logging.basicConfig(
        level=level,
        format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        stream=sys.stdout,
        force=True,
    )
    # Reduce noisy third-party loggers
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("chromadb").setLevel(logging.WARNING)
    return logging.getLogger("innowell.hrms")


logger = configure_logging()


def record_audit_log(
    db: Session,
    action: str,
    resource: str,
    user_id: Optional[int] = None,
    user_email: Optional[str] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> None:
    """Persist security and operational audit trails without interrupting business flows."""
    try:
        import models

        entry = models.AuditLog(
            user_id=user_id,
            user_email=user_email,
            action=action[:100],
            resource=resource[:120],
            details=(details or "")[:1000],
            ip_address=(ip_address or "")[:64] if ip_address else None,
        )
        db.add(entry)
        db.commit()
    except Exception as exc:
        logger.warning("Audit log write skipped: %s", exc)
        try:
            db.rollback()
        except Exception:
            pass
