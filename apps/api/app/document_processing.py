"""Turns an uploaded publication file into what routers/publications.py's
`/publications/attachments` endpoint needs: a canonical PDF, plus metadata
suggestions and a cover image extracted from it.

DOCX/DOC -> PDF goes through a local LibreOffice install (`soffice
--headless`) — free, no cloud conversion API, same "local tooling over paid
APIs" choice this project already made for the RAG chatbot (local Ollama).

PDF inspection uses PyMuPDF (`fitz`): one pure-pip dependency for page count,
document metadata, page-1 text spans (title heuristic), and rendering page 1
to PNG (cover image) — no Poppler or other system binary needed for that half.
"""

import re
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

import pymupdf as fitz  # PyMuPDF — `import fitz` still works but is deprecated upstream

from .config import settings

COVER_RENDER_SCALE = 2  # ~144 DPI at fitz's default 72 DPI base — sharp enough for a thumbnail


class DocumentProcessingError(Exception):
    pass


@dataclass
class ExtractedInfo:
    page_count: int
    suggested_title: str | None
    suggested_authors: list[str]
    cover_png: bytes


def convert_docx_to_pdf(data: bytes, filename: str) -> bytes:
    suffix = Path(filename).suffix or ".docx"
    with tempfile.TemporaryDirectory() as tmpdir:
        src = Path(tmpdir) / f"input{suffix}"
        src.write_bytes(data)
        try:
            result = subprocess.run(
                [settings.libreoffice_path, "--headless", "--convert-to", "pdf", "--outdir", tmpdir, str(src)],
                capture_output=True,
                timeout=120,
            )
        except FileNotFoundError:
            raise DocumentProcessingError(
                "DOCX conversion requires LibreOffice installed locally "
                "(set LIBREOFFICE_PATH if `soffice` isn't on PATH), or upload a PDF directly."
            )
        except subprocess.TimeoutExpired:
            raise DocumentProcessingError("Document conversion timed out.")

        out = src.with_suffix(".pdf")
        if result.returncode != 0 or not out.exists():
            stderr = result.stderr.decode(errors="ignore") if result.stderr else ""
            raise DocumentProcessingError(f"DOCX to PDF conversion failed: {stderr or 'unknown error'}")
        return out.read_bytes()


_FILENAME_LIKE = re.compile(r"\.(docx?|pdf)$", re.IGNORECASE)


def _guess_title(doc: fitz.Document) -> str | None:
    meta_title = (doc.metadata or {}).get("title", "") or ""
    meta_title = meta_title.strip()
    if meta_title and not _FILENAME_LIKE.search(meta_title):
        return meta_title

    if doc.page_count == 0:
        return None
    page = doc[0]
    best_span = None
    best_size = 0.0
    for block in page.get_text("dict").get("blocks", []):
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                text = span.get("text", "").strip()
                if len(text) < 4:
                    continue
                if span.get("size", 0) > best_size:
                    best_size = span["size"]
                    best_span = text
    return best_span


_AUTHOR_SPLIT = re.compile(r"\s*(?:,|;|\band\b|\n)\s*", re.IGNORECASE)


def _guess_authors(doc: fitz.Document) -> list[str]:
    meta_author = (doc.metadata or {}).get("author", "") or ""
    meta_author = meta_author.strip()
    if not meta_author:
        return []
    parts = [p.strip() for p in _AUTHOR_SPLIT.split(meta_author) if p.strip()]
    return parts


def extract_pdf_info(data: bytes) -> ExtractedInfo:
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as exc:
        raise DocumentProcessingError(f"Could not read PDF: {exc}")

    try:
        page_count = doc.page_count
        suggested_title = _guess_title(doc)
        suggested_authors = _guess_authors(doc)

        if page_count > 0:
            pixmap = doc[0].get_pixmap(matrix=fitz.Matrix(COVER_RENDER_SCALE, COVER_RENDER_SCALE))
            cover_png = pixmap.tobytes("png")
        else:
            cover_png = b""

        return ExtractedInfo(
            page_count=page_count,
            suggested_title=suggested_title,
            suggested_authors=suggested_authors,
            cover_png=cover_png,
        )
    finally:
        doc.close()
