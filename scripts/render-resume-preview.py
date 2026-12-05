"""Render page one of the resume PDF as the image the resume previews show.

The previews are a picture of the PDF rather than an embedded viewer, because
an iframe pointing at a PDF shows nothing on Android Chrome and in headless
browsers. A picture has to be redrawn whenever the PDF changes, or it shows an
old resume next to a download button for the new one, which is what happened
when this was a hand-made screenshot. The Pages workflow runs this before every
build, so the deployed image always matches the deployed PDF.

It also records which PDF it drew, in scripts/resume-preview.sha256, and
next.config.ts checks that record, so a build that would pair a new PDF with an
old picture fails in CI and warns everywhere else. The record's second line is
the PDF's /CreationDate, which the site shows as the resume's Updated date.
PyMuPDF finds it even inside a compressed object stream, where a search of the
file's bytes cannot.

    pip install pymupdf pillow
    python scripts/render-resume-preview.py
"""

import hashlib
from pathlib import Path

import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public/resume/resume.pdf"
OUTPUT = ROOT / "public/studio/resume-page.webp"
RECORD = ROOT / "scripts/resume-preview.sha256"
# The <Image> width and height in the previews are 900x1165, US Letter at 900
# pixels wide. Change them together.
WIDTH = 900

with pymupdf.open(SOURCE) as pdf:
    created = pdf.metadata["creationDate"]
    page = pdf[0]
    # Rendered at twice the target and scaled down, so the small type stays
    # legible rather than coming out as a grey smear.
    zoom = 2 * WIDTH / page.rect.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)

image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
height = round(image.height * WIDTH / image.width)
image.resize((WIDTH, height), Image.LANCZOS).save(OUTPUT, "WEBP", quality=88)
RECORD.write_text(hashlib.sha256(SOURCE.read_bytes()).hexdigest() + "\n" + created + "\n")
print(f"{OUTPUT.relative_to(ROOT)}: {WIDTH}x{height} from {SOURCE.relative_to(ROOT)}")
