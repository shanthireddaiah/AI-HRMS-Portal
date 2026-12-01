import base64
import hashlib
import os
import re
import secrets
from pathlib import Path
from typing import Optional, Tuple
from fastapi import HTTPException, UploadFile

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

ALLOWED_DOCUMENT_EXTENSIONS = {".pdf", ".docx", ".xlsx", ".txt", ".md"}
ALLOWED_ATTACHMENT_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".docx", ".xlsx", ".txt"}


def sanitize_filename(filename: str) -> str:
    """Strip path traversal components and unsafe characters from uploaded filenames."""
    base = Path(filename or "upload.bin").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned[:180] or "upload.bin"


def _matches_magic_bytes(ext: str, content: bytes) -> bool:
    """Verify binary signatures for common enterprise file types."""
    if not content:
        return False
    if ext == ".pdf":
        return content.startswith(b"%PDF")
    if ext in {".docx", ".xlsx"}:
        # OOXML files are ZIP containers
        return content.startswith(b"PK\x03\x04") or content.startswith(b"PK\x05\x06")
    if ext == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in {".jpg", ".jpeg"}:
        return content.startswith(b"\xff\xd8\xff")
    if ext == ".webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if ext in {".txt", ".md"}:
        # Reject obvious binary/executable signatures
        return b"\x00" not in content[:2048]
    return False


async def validate_upload_file(
    file: UploadFile,
    allowed_extensions: Optional[set[str]] = None,
    max_bytes: int = MAX_UPLOAD_BYTES,
) -> Tuple[str, str, bytes]:
    """Read and validate an uploaded multipart file (extension, size, magic bytes)."""
    allowed = allowed_extensions or ALLOWED_DOCUMENT_EXTENSIONS
    safe_name = sanitize_filename(file.filename or "")
    ext = Path(safe_name).suffix.lower()
    if ext not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(allowed))}",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
        )

    if not _matches_magic_bytes(ext, content):
        raise HTTPException(
            status_code=400,
            detail=f"File signature does not match extension '{ext}'. Upload rejected for security.",
        )

    return safe_name, ext.lstrip("."), content


def validate_base64_attachment(attachment_url: Optional[str], attachment_name: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
    """Validate optional base64 data-URL attachments sent by Ticket/Chat endpoints."""
    if not attachment_url:
        return None, None

    safe_name = sanitize_filename(attachment_name or "attachment")
    ext = Path(safe_name).suffix.lower()
    if ext and ext not in ALLOWED_ATTACHMENT_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported attachment extension '{ext}'.",
        )

    if attachment_url.startswith("data:"):
        try:
            header, b64_data = attachment_url.split(",", 1)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid base64 data URL format.")
        # Rough decoded byte size check
        approx_bytes = (len(b64_data) * 3) // 4
        if approx_bytes > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=400, detail="Attachment exceeds 10 MB limit.")
        try:
            decoded = base64.b64decode(b64_data[:256] + "==", validate=False)
        except Exception:
            raise HTTPException(status_code=400, detail="Malformed base64 attachment payload.")
        if ext and not _matches_magic_bytes(ext, decoded):
            # Allow slightly padded short header checks for text
            if ext not in {".txt", ".md"}:
                raise HTTPException(status_code=400, detail="Attachment content does not match declared file type.")
    elif not (attachment_url.startswith("https://") or attachment_url.startswith("http://")):
        raise HTTPException(status_code=400, detail="Invalid attachment reference.")

    return attachment_url, safe_name


def generate_reset_otp() -> Tuple[str, str]:
    """Generate a 6-digit verification code and its SHA-256 hash."""
    otp = f"{secrets.randbelow(900000) + 100000}"
    token_hash = hashlib.sha256(otp.encode("utf-8")).hexdigest()
    return otp, token_hash


def hash_token(token: str) -> str:
    return hashlib.sha256(token.strip().encode("utf-8")).hexdigest()
