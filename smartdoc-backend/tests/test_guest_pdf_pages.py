"""Kontrak keutuhan halaman dan lifecycle tool PDF Guest baru."""
import io
import json

import pytest
import pytest_asyncio
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient
from pypdf import PdfReader, PdfWriter
from pypdf.annotations import Link
from pypdf.generic import ArrayObject, DictionaryObject, NameObject, NumberObject, RectangleObject
from reportlab.pdfgen import canvas

from app.main import app
from app.core.config import settings
from app.db.base import get_db
from app.services.guest_pdf_pages import organize_pdf, number_pdf, parse_page_layout


def source_pdf():
    data = io.BytesIO()
    pdf = canvas.Canvas(data, pagesize=(320, 440))
    for label in ("SOURCE-A", "SOURCE-B", "SOURCE-C"):
        pdf.setPageSize((440, 320) if label == "SOURCE-B" else (320, 440))
        pdf.drawString(80, 200, label)
        pdf.showPage()
    pdf.save()
    writer = PdfWriter(clone_from=PdfReader(io.BytesIO(data.getvalue())))
    writer.add_metadata({"/Title": "Synthetic source"})
    writer.add_outline_item("Chapter C", 2)
    writer.add_annotation(0, Link(rect=(30, 30, 80, 60), target_page_index=2))
    writer.add_attachment("note.txt", b"Synthetic attachment")
    writer.pages[1].rotate(90)
    writer.pages[2].cropbox = RectangleObject([20, 30, 300, 420])
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


@pytest.mark.parametrize("order,rotations", [([3, 1, 2], [90, 180, 270]), ([1, 2, 3], [0, 0, 0]), ([2, 3, 1], [90, 90, 90])])
def test_organizer_preserves_pages_references_and_document_objects(tmp_path, order, rotations):
    source, output = tmp_path / "source.pdf", tmp_path / "output.pdf"
    source.write_bytes(source_pdf())
    assert organize_pdf(str(source), str(output), json.dumps(order), json.dumps(rotations))
    result = PdfReader(output)
    assert len(result.pages) == 3
    expected_rotations = [0, 90, 0]
    for page, original, angle in zip(result.pages, order, rotations):
        assert f"SOURCE-{'ABC'[original - 1]}" in page.extract_text()
        assert page.rotation % 360 == (expected_rotations[original - 1] + angle) % 360
    assert result.metadata.title == "Synthetic source"
    assert result.attachments["note.txt"][0] == b"Synthetic attachment"
    assert result.get_destination_page_number(result.outline[0]) == order.index(3)
    link = result.pages[order.index(1)]["/Annots"][0].get_object()
    assert link["/Dest"][0] == result.pages[order.index(3)].indirect_reference
    assert len(PdfReader(source).pages) == 3


@pytest.mark.parametrize("order,rotations", [
    ("[1,1,2]", "[0,0,0]"), ("[1,2]", "[0,0]"), ("[1,2,4]", "[0,0,0]"),
    ("[true,2,3]", "[0,0,0]"), ("[1.0,2,3]", "[0,0,0]"), ("[1,2,3]", "[0,45,0]"),
    ("[1,2,3]", "[false,0,0]"), ("[1,2,3]", "[0]"), ("{}", "[]"), ("not-json", "[]"),
])
def test_invalid_page_layout_rejected(order, rotations):
    with pytest.raises(ValueError):
        parse_page_layout(order, rotations, 3)


@pytest.mark.parametrize("feature", ["organizer", "page_numbers"])
def test_nested_page_tree_preserves_inherited_rotation_and_resources(tmp_path, feature):
    source, output = tmp_path / "nested.pdf", tmp_path / "output.pdf"
    writer = PdfWriter(clone_from=PdfReader(io.BytesIO(source_pdf())))
    root = writer.root_object["/Pages"]
    branch = DictionaryObject({NameObject("/Type"): NameObject("/Pages"), NameObject("/Parent"): root.indirect_reference,
                               NameObject("/Count"): NumberObject(3), NameObject("/Kids"): root["/Kids"],
                               NameObject("/Rotate"): NumberObject(90), NameObject("/Resources"): writer.pages[0]["/Resources"]})
    reference = writer._add_object(branch)
    for page in writer.pages:
        page[NameObject("/Parent")] = reference
        for key in ("/Resources", "/Rotate"):
            if key in page:
                del page[key]
    root[NameObject("/Kids")] = ArrayObject([reference])
    writer.write(source)
    if feature == "organizer":
        organize_pdf(str(source), str(output), "[3,1,2]", "[0,0,0]")
        labels = "CAB"
    else:
        number_pdf(str(source), str(output), 1, "bottom-center")
        labels = "ABC"
    result = PdfReader(output)
    assert len(result.pages) == 3
    for page, label in zip(result.pages, labels):
        assert f"SOURCE-{label}" in page.extract_text()
        assert page.rotation % 360 == 90


@pytest.mark.parametrize("position", ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"])
@pytest.mark.parametrize("rotation", [0, 90, 180, 270])
def test_number_positions_follow_displayed_crop_and_rotation(tmp_path, position, rotation):
    import pymupdf as fitz
    source, output = tmp_path / "source.pdf", tmp_path / "output.pdf"
    original = PdfWriter(clone_from=PdfReader(io.BytesIO(source_pdf())))
    for page in original.pages:
        page.rotation = rotation
    original.write(source)
    assert number_pdf(str(source), str(output), 7, position)
    result = PdfReader(output)
    assert len(result.pages) == 3
    assert result.metadata.title == "Synthetic source"
    assert result.attachments["note.txt"][0] == b"Synthetic attachment"
    assert result.get_destination_page_number(result.outline[0]) == 2
    vertical, horizontal = position.split("-")
    with fitz.open(output) as rendered:
        for index, page in enumerate(rendered):
            assert f"SOURCE-{'ABC'[index]}" in result.pages[index].extract_text()
            assert result.pages[index].rotation % 360 == rotation
            assert result.pages[index].cropbox == original.pages[index].cropbox
            words = [word for word in page.get_text("words") if word[4] == str(7 + index)]
            assert len(words) == 1
            bounds = fitz.Rect(words[0][:4]) * page.rotation_matrix
            assert bounds.x0 >= 0 and bounds.x1 <= page.rect.width
            assert bounds.y0 >= 0 and bounds.y1 <= page.rect.height
            center = (bounds.x0 + bounds.x1) / 2
            if horizontal == "left":
                assert center < page.rect.width / 3
            elif horizontal == "right":
                assert center > page.rect.width * 2 / 3
            else:
                assert abs(center - page.rect.width / 2) < 1
            assert (bounds.y0 < page.rect.height / 2) == (vertical == "top")


@pytest_asyncio.fixture
async def client(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))
    async def forbidden_db():
        raise AssertionError("Guest PDF tools must not access database/history")
    app.dependency_overrides[get_db] = forbidden_db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, tmp_path
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
@pytest.mark.parametrize("feature,data", [
    ("organizer", {"page_order": "[3,1,2]", "page_rotations": "[90,0,180]"}),
    ("page_numbers", {"number_start": "42", "number_position": "top-right"}),
])
async def test_new_tools_return_pdf_without_persistence(client, feature, data):
    http, root = client
    response = await http.post(f"/api/guest/{feature}", data=data, files={"files": ("source.pdf", source_pdf(), "application/pdf")})
    assert response.status_code == 200, response.text[:200]
    assert response.headers["cache-control"] == "no-store"
    result = PdfReader(io.BytesIO(response.content))
    assert len(result.pages) == 3
    assert list((root / "temp" / "guest").iterdir()) == []
    assert not (root / "documents").exists()


@pytest.mark.asyncio
@pytest.mark.parametrize("feature,data", [
    ("organizer", {"page_order": "[1,1,3]", "page_rotations": "[0,0,0]"}),
    ("organizer", {"page_order": "[1,2,3]", "page_rotations": "[0,90]"}),
    ("organizer", {"page_order": "x" * 10001}),
    ("page_numbers", {"number_start": "0"}), ("page_numbers", {"number_start": "1000000"}),
    ("page_numbers", {"number_start": "1.5"}), ("page_numbers", {"number_position": "middle"}),
])
async def test_invalid_options_do_not_leave_files(client, feature, data):
    http, root = client
    response = await http.post(f"/api/guest/{feature}", data=data, files={"files": ("source.pdf", source_pdf(), "application/pdf")})
    assert response.status_code == 422
    assert not list(root.rglob("input-*"))
    assert not list(root.rglob("hasil.pdf"))


@pytest.mark.asyncio
@pytest.mark.parametrize("feature", ["organizer", "page_numbers"])
async def test_pdf_only_one_file_and_engine_failure_cleanup(client, feature, monkeypatch):
    http, root = client
    pdf = ("source.pdf", source_pdf(), "application/pdf")
    options = {"page_order": "[1,2,3]", "page_rotations": "[0,0,0]"}
    response = await http.post(f"/api/guest/{feature}", data=options, files=[("files", pdf), ("files", pdf)])
    assert response.status_code == 400
    response = await http.post(f"/api/guest/{feature}", data=options, files={"files": ("source.docx", b"invalid", "application/octet-stream")})
    assert response.status_code == 400
    import app.api.guest as guest
    async def broken_engine(*args, **kwargs):
        (next((root / "temp" / "guest").iterdir()) / "partial.pdf").write_bytes(b"partial")
        raise RuntimeError("Synthetic failure with sensitive path")
    monkeypatch.setattr(guest, "run_engine", broken_engine)
    response = await http.post(f"/api/guest/{feature}", data=options, files={"files": pdf})
    assert response.status_code == 422
    assert "sensitive" not in response.text
    assert list((root / "temp" / "guest").iterdir()) == []


@pytest.mark.asyncio
@pytest.mark.parametrize("feature", ["organizer", "page_numbers"])
@pytest.mark.parametrize("invalid", ["corrupt", "encrypted", "too-many-pages"])
async def test_invalid_pdf_input_never_remains(client, feature, invalid, monkeypatch):
    http, root = client
    content = source_pdf()
    if invalid == "corrupt":
        content = b"%PDF-1.7\nnot-a-document"
    elif invalid == "encrypted":
        writer = PdfWriter(clone_from=PdfReader(io.BytesIO(content)))
        writer.encrypt("synthetic-secret")
        buffer = io.BytesIO()
        writer.write(buffer)
        content = buffer.getvalue()
    else:
        monkeypatch.setattr(settings, "MAX_PDF_PAGES", 2)
    response = await http.post(f"/api/guest/{feature}", data={"page_order": "[1,2,3]", "page_rotations": "[0,0,0]"},
                               files={"files": ("source.pdf", content, "application/pdf")})
    assert 400 <= response.status_code < 500
    assert not list(root.rglob("input-*"))
    assert not list(root.rglob("hasil.pdf"))
