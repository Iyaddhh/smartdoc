"""Render one page in Python without a system Poppler executable."""
from functools import wraps
from threading import RLock
import base64
import io

from PIL import Image
from app.core.config import settings


def render_thumbnail(path: str, page_index: int = 0, dpi: int = 120, fmt: str = "PNG") -> str:
    with render_pdf_page(path, page_index, dpi) as image:
        with io.BytesIO() as buffer:
            image.save(buffer, format=fmt, **({"quality": 65} if fmt == "JPEG" else {"optimize": True}))
            mime = "jpeg" if fmt == "JPEG" else "png"
            return f"data:image/{mime};base64,{base64.b64encode(buffer.getvalue()).decode('ascii')}"


def preview_pdf_page(path: str, page: int = 1) -> dict:
    from app.core.validators import validate_pdf_pages
    from fastapi import HTTPException
    count = validate_pdf_pages(path)
    if not 1 <= page <= count:
        raise HTTPException(422, "Nomor halaman melebihi jumlah halaman dokumen.")
    thumbnail = render_thumbnail(path, page - 1)
    return {"thumbnail": thumbnail, "thumbnails": [thumbnail], "total_pages": count}


def preview_dpi(count: int) -> int:
    """Readable pages for short documents, smaller images for long ones."""
    return 110 if count <= 10 else 80 if count <= 25 else 60


def render_preview_pages(path: str) -> dict:
    """Every page as a JPEG data URL; the page limit is enforced by validate_pdf_pages."""
    from app.core.validators import validate_pdf_pages
    count = validate_pdf_pages(path)
    dpi = preview_dpi(count)
    thumbnails = [render_thumbnail(path, index, dpi, "JPEG") for index in range(count)]
    return {"thumbnail": thumbnails[0] if thumbnails else "", "thumbnails": thumbnails, "total_pages": count}


_engine_lock = RLock()


def serialized_pdf_engine(function):
    """PyMuPDF and pdf2docx share a native engine: serialize their thread work."""
    @wraps(function)
    def wrapped(*args, **kwargs):
        with _engine_lock:
            return function(*args, **kwargs)
    return wrapped


@serialized_pdf_engine
def render_pdf_page(path: str, page_index: int = 0, dpi: int = 150) -> Image.Image:
    import pymupdf

    with pymupdf.open(path) as document:
        page = document.load_page(page_index)
        width, height = page.rect.width * dpi / 72, page.rect.height * dpi / 72
        if width * height > settings.MAX_TOTAL_IMAGE_PIXELS:
            raise ValueError("Dimensi render halaman melebihi batas pemrosesan.")
        pixmap = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csRGB, alpha=False)
        return Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
