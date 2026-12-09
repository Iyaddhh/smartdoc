"""Pengolahan halaman PDF sementara; caller memiliki lifecycle berkas."""
import io
import json

from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, NameObject, NumberObject
from reportlab.pdfgen import canvas

from app.core.validators import validate_pdf_pages


def parse_page_layout(order_json: str, rotations_json: str, count: int) -> tuple[list[int], list[int]]:
    try:
        order, rotations = json.loads(order_json), json.loads(rotations_json)
    except (ValueError, TypeError) as error:
        raise ValueError("Pengaturan halaman tidak valid.") from error
    if (not isinstance(order, list) or not isinstance(rotations, list)
            or len(order) != count or len(rotations) != count
            or any(type(page) is not int for page in order)
            or sorted(order) != list(range(1, count + 1))
            or any(type(angle) is not int or angle not in {0, 90, 180, 270} for angle in rotations)):
        raise ValueError("Urutan harus memuat setiap halaman tepat sekali dan rotasi kelipatan 90°.")
    return order, rotations


def organize_pdf(input_path: str, output_path: str, order_json: str, rotations_json: str) -> bool:
    count = validate_pdf_pages(input_path)
    order, rotations = parse_page_layout(order_json, rotations_json, count)
    writer = PdfWriter(clone_from=PdfReader(input_path))
    pages = [writer.pages[number - 1] for number in order]
    # Flatten the page tree while retaining each cloned page's identity. Links,
    # outlines, annotations and document-level objects keep their references.
    tree = writer.root_object["/Pages"]
    for page, angle in zip(pages, rotations):
        if angle:
            page.rotate(angle)
        page[NameObject("/Parent")] = tree.indirect_reference
    tree[NameObject("/Kids")] = ArrayObject([page.indirect_reference for page in pages])
    tree[NameObject("/Count")] = NumberObject(count)
    writer.write(output_path)
    if validate_pdf_pages(output_path) != count:
        raise ValueError("Jumlah halaman hasil tidak sesuai.")
    return True


NUMBER_POSITIONS = {f"{vertical}-{horizontal}" for vertical in ("top", "bottom") for horizontal in ("left", "center", "right")}


def number_pdf(input_path: str, output_path: str, start: int, position: str) -> bool:
    if type(start) is not int or not 1 <= start <= 999999 or position not in NUMBER_POSITIONS:
        raise ValueError("Pengaturan nomor halaman tidak valid.")
    count = validate_pdf_pages(input_path)
    writer = PdfWriter(clone_from=PdfReader(input_path))
    vertical, horizontal = position.split("-")
    for index, page in enumerate(writer.pages):
        box = page.cropbox
        left, bottom = float(box.left), float(box.bottom)
        width, height = float(box.width), float(box.height)
        rotation = page.rotation % 360
        if rotation not in {0, 90, 180, 270} or width <= 0 or height <= 0:
            raise ValueError("Dimensi atau rotasi halaman tidak didukung.")
        view_width, view_height = (height, width) if rotation % 180 else (width, height)
        margin = min(18, view_width / 10, view_height / 10)
        font_size = min(11, view_height / 10)
        data = io.BytesIO()
        stamp = canvas.Canvas(data, pagesize=(width, height))
        # Map displayed coordinates to the original crop box. Keep the source
        # page rotation/boxes/annotation coordinates unchanged.
        translations = {0: (left, bottom), 90: (left + width, bottom),
                        180: (left + width, bottom + height), 270: (left, bottom + height)}
        stamp.translate(*translations[rotation])
        stamp.rotate(rotation)
        stamp.setFont("Helvetica", font_size)
        stamp.setFillColorRGB(0.15, 0.15, 0.15)
        text = str(start + index)
        if stamp.stringWidth(text, "Helvetica", font_size) > view_width - 2 * margin:
            raise ValueError("Halaman terlalu sempit untuk nomor yang dipilih.")
        y = view_height - margin - font_size if vertical == "top" else margin
        if horizontal == "left":
            stamp.drawString(margin, y, text)
        elif horizontal == "right":
            stamp.drawRightString(view_width - margin, y, text)
        else:
            stamp.drawCentredString(view_width / 2, y, text)
        stamp.save()
        overlay = PdfReader(io.BytesIO(data.getvalue())).pages[0]
        overlay.mediabox = page.mediabox
        overlay.cropbox = page.cropbox
        page.merge_page(overlay)
    writer.write(output_path)
    if validate_pdf_pages(output_path) != count:
        raise ValueError("Jumlah halaman hasil tidak sesuai.")
    return True
