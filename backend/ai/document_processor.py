import io
from pathlib import Path
from typing import Dict, List, Tuple
from logging_config import logger


def extract_document_sections(filename: str, content_bytes: bytes) -> Tuple[str, List[Dict[str, str]]]:
    """
    Extract structured text sections with page/sheet references from PDF, DOCX, XLSX, or TXT/MD.
    Uses PyMuPDF (fitz), python-docx, and openpyxl.
    Returns (full_text, sections_list).
    """
    ext = Path(filename).suffix.lower()
    sections: List[Dict[str, str]] = []

    if ext == ".pdf":
        import pymupdf

        doc = pymupdf.open(stream=content_bytes, filetype="pdf")
        try:
            for page_idx in range(len(doc)):
                page_text = (doc[page_idx].get_text("text") or "").strip()
                if page_text:
                    sections.append({"location": f"Page {page_idx + 1}", "text": page_text})
        finally:
            doc.close()

    elif ext == ".docx":
        from docx import Document

        doc = Document(io.BytesIO(content_bytes))
        buffer: List[str] = []
        section_num = 1
        for para in doc.paragraphs:
            txt = para.text.strip()
            if txt:
                buffer.append(txt)
                if len("\n".join(buffer)) > 1200:
                    sections.append({"location": f"Section {section_num}", "text": "\n".join(buffer)})
                    buffer = []
                    section_num += 1
        for table in doc.tables:
            rows = []
            for row in table.rows:
                row_vals = [c.text.strip() for c in row.cells if c.text.strip()]
                if row_vals:
                    rows.append(" | ".join(row_vals))
            if rows:
                buffer.append("\n".join(rows))
        if buffer:
            sections.append({"location": f"Section {section_num}", "text": "\n".join(buffer)})

    elif ext == ".xlsx":
        from openpyxl import load_workbook

        wb = load_workbook(io.BytesIO(content_bytes), data_only=True, read_only=True)
        try:
            for sheet_name in wb.sheetnames:
                ws = wb[sheet_name]
                rows_txt: List[str] = []
                for row in ws.iter_rows(values_only=True):
                    vals = [str(v).strip() for v in row if v is not None and str(v).strip()]
                    if vals:
                        rows_txt.append(" | ".join(vals))
                if rows_txt:
                    sections.append({"location": f"Sheet: {sheet_name}", "text": "\n".join(rows_txt)})
        finally:
            wb.close()

    else:
        try:
            text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = content_bytes.decode("latin-1", errors="ignore")
        text = text.strip()
        if text:
            sections.append({"location": "Document Body", "text": text})

    full_text = "\n\n".join(f"[{s['location']}]\n{s['text']}" for s in sections)
    logger.info("Extracted %d section(s) (%d chars) from '%s'", len(sections), len(full_text), filename)
    return full_text, sections
