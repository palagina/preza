#!/usr/bin/env python3
"""
generate.py — Backend PPTX generator using python-pptx templates.

Usage:
    echo '<json>' | python generate.py
    python generate.py --input payload.json --output out.pptx
    python generate.py < payload.json > presentation.pptx

Input (stdin or --input): JSON payload
    {
      "templateId": "presentation_generator_v1",
      "slides": [
          {
              "layout": "bullet_points",
              "title": "...",
              "content": ["point 1", "point 2"],
              "speakerNotes": "...",
              "imageData": "data:image/jpeg;base64,..."   // optional, for image slides
          }
      ]
    }

Output: binary .pptx written to stdout (or --output file)
Errors/warnings: written to stderr only so stdout stays clean binary
"""

import sys
import os
import json
import base64
import io
import argparse
from pathlib import Path
from PIL import Image

from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.dml.color import RGBColor
from pptx.oxml.ns import qn
from lxml import etree

# ─── Constants ────────────────────────────────────────────────────────────────

TEMPLATES_DIR = Path(__file__).parent
MAPPINGS_DIR = TEMPLATES_DIR / "mappings"

SLIDE_W = 13.33   # inches (widescreen 16:9)
SLIDE_H = 7.5     # inches

# Colors for programmatic slides
COLOR_TEXT_DARK  = RGBColor(0x17, 0x2B, 0x4D)   # #172B4D dark navy
COLOR_TEXT_MID   = RGBColor(0x44, 0x55, 0x66)   # medium gray
COLOR_WHITE      = RGBColor(0xFF, 0xFF, 0xFF)
COLOR_OVERLAY    = RGBColor(0x00, 0x00, 0x00)   # black for image_full overlay

# Font sizes
FS_TITLE_PROG    = Pt(32)   # title in programmatic slides
FS_BODY_PROG     = Pt(18)   # body text in programmatic slides
FS_BIG_NUMBER    = Pt(96)   # the giant number in big_number slides
FS_BIG_LABEL     = Pt(28)   # label line below big number
FS_BIG_SUB       = Pt(20)   # description/subtitle line in big_number
FS_QUOTE_TEXT    = Pt(28)   # the quote itself
FS_QUOTE_ATTR    = Pt(18)   # attribution line
FS_IMG_TITLE     = Pt(40)   # title overlay on image_full

FALLBACK_LAYOUT  = "bullet_points"


# ─── Utilities ────────────────────────────────────────────────────────────────

def load_mapping(template_id: str) -> dict:
    path = MAPPINGS_DIR / f"{template_id}.json"
    if not path.exists():
        raise FileNotFoundError(f"Mapping file not found: {path}")
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_template(mapping: dict) -> Presentation:
    filename = mapping["file"]
    path = TEMPLATES_DIR / filename
    if not path.exists():
        raise FileNotFoundError(f"Template file not found: {path}")
    return Presentation(str(path))


def decode_image(image_data: str) -> io.BytesIO:
    """Decode a base64 image (with or without data URI prefix) into a BytesIO stream."""
    if "," in image_data[:100]:          # strip  data:image/jpeg;base64,
        image_data = image_data.split(",", 1)[1]
    return io.BytesIO(base64.b64decode(image_data))


def fit_image_contain(img_stream: io.BytesIO, box_w: float, box_h: float):
    """
    Calculate (left_offset, top_offset, img_w, img_h) in inches to fit the image
    inside a box using 'contain' (aspect-fit, centred) policy.
    """
    img_stream.seek(0)
    with Image.open(img_stream) as img:
        iw, ih = img.size
    img_stream.seek(0)

    img_ratio = iw / ih
    box_ratio = box_w / box_h

    if img_ratio > box_ratio:            # wider than box → constrain by width
        w = box_w
        h = box_w / img_ratio
    else:                                # taller than box → constrain by height
        h = box_h
        w = box_h * img_ratio

    lo = (box_w - w) / 2
    to = (box_h - h) / 2
    return lo, to, w, h


def add_notes(slide, text: str):
    """Attach speaker notes text to a slide."""
    if not text:
        return
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = text


def send_to_back(slide, shape):
    """Move a shape element to behind all other shapes."""
    sp_tree = slide.shapes._spTree
    sp_tree.remove(shape._element)
    sp_tree.insert(2, shape._element)   # position 2 is after spTree boilerplate


def add_transparent_overlay(slide, opacity_pct: int = 50):
    """
    Add a full-slide semi-transparent black rectangle to darken a background image.
    opacity_pct: 0 = fully transparent, 100 = fully opaque.
    """
    from pptx.oxml.ns import qn
    shape = slide.shapes.add_shape(
        1,   # 1 = rectangle (MSO_SHAPE auto-shape integer)
        Inches(0), Inches(0), Inches(SLIDE_W), Inches(SLIDE_H)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = COLOR_OVERLAY
    shape.line.fill.background()        # no border

    # OOXML alpha: value is in 1/1000 of a percent (100000 = fully opaque)
    sp = shape._element
    spPr = sp.find(qn("p:spPr"))
    solid_fill = spPr.find(".//" + qn("a:solidFill"))
    if solid_fill is not None:
        srgb = solid_fill.find(qn("a:srgbClr"))
        if srgb is not None:
            alpha_elem = etree.SubElement(srgb, qn("a:alpha"))
            alpha_elem.set("val", str(opacity_pct * 1000))
    return shape


# ─── Placeholder helpers ──────────────────────────────────────────────────────

def set_placeholder_text(placeholder, text: str,
                         bold=False, italic=False,
                         font_size=None, alignment=None, color=None):
    """Clear a placeholder and fill with a single styled run."""
    tf = placeholder.text_frame
    tf.clear()
    p = tf.paragraphs[0]
    if alignment:
        p.alignment = alignment
    run = p.add_run()
    run.text = text
    if bold:
        run.font.bold = True
    if italic:
        run.font.italic = True
    if font_size:
        run.font.size = font_size
    if color:
        run.font.color.rgb = color


def set_placeholder_bullets(placeholder, items: list):
    """Fill a body placeholder with a simple bullet list (no sub-levels)."""
    tf = placeholder.text_frame
    tf.clear()
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = str(item)
        p.level = 0


# ─── Layout renderers ─────────────────────────────────────────────────────────

def render_title_slide(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """TITLE layout — big centred title + optional subtitle."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []
    subtitle = content[0] if content else ""

    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    set_placeholder_text(title_ph, title)

    subtitle_ph = slide.placeholders[layout_cfg["subtitle"]["idx"]]
    set_placeholder_text(subtitle_ph, subtitle)

    return slide


def render_bullet_slide(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """OBJECT layout — title + bulleted body."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []

    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    body_ph  = slide.placeholders[layout_cfg["body"]["idx"]]

    set_placeholder_text(title_ph, title)
    set_placeholder_bullets(body_ph, content if content else [""])

    return slide


def render_two_column(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """TWO_OBJECTS layout — title + left body + right body (content split in half)."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []

    half        = (len(content) + 1) // 2
    left_items  = content[:half]
    right_items = content[half:]

    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    left_ph  = slide.placeholders[layout_cfg["left"]["idx"]]
    right_ph = slide.placeholders[layout_cfg["right"]["idx"]]

    set_placeholder_text(title_ph, title)
    set_placeholder_bullets(left_ph,  left_items  if left_items  else [""])
    set_placeholder_bullets(right_ph, right_items if right_items else [""])

    return slide


def render_quote(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """
    OBJECT layout — large italic quote in body, attribution in title.
    content[0] = quote text, content[1] = attribution/author (optional)
    """
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []

    quote_text  = content[0] if len(content) > 0 else ""
    attribution = content[1] if len(content) > 1 else ""

    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    body_ph  = slide.placeholders[layout_cfg["body"]["idx"]]

    # Title placeholder: slide title (from Gemini) or attribution
    set_placeholder_text(title_ph, title or attribution)

    # Body: large italic quote + smaller attribution paragraph
    tf = body_ph.text_frame
    tf.clear()
    tf.word_wrap = True

    p_quote = tf.paragraphs[0]
    p_quote.alignment = PP_ALIGN.CENTER
    run = p_quote.add_run()
    run.text = f'\u201c{quote_text}\u201d'   # " ... "
    run.font.italic = True
    run.font.size = FS_QUOTE_TEXT

    if attribution:
        p_attr = tf.add_paragraph()
        p_attr.alignment = PP_ALIGN.CENTER
        run_attr = p_attr.add_run()
        run_attr.text = f"\u2014 {attribution}"   # — Author
        run_attr.font.italic = False
        run_attr.font.size = FS_QUOTE_ATTR

    return slide


def render_big_number(prs: Presentation, slide_data: dict, layout_map: dict):
    """
    Programmatic on BLANK layout — giant centred number with label and description.
    content[0] = number (e.g. "42" or "95%")
    content[1] = short label (e.g. "Active Users")
    content[2] = description/context (optional)
    """
    blank_idx = layout_map["image_full"]["layoutIndex"]   # reuse the BLANK layout
    slide = prs.slides.add_slide(prs.slide_layouts[blank_idx])

    content     = slide_data.get("content") or []
    number      = content[0] if len(content) > 0 else "?"
    label       = content[1] if len(content) > 1 else slide_data.get("title", "")
    description = content[2] if len(content) > 2 else ""

    # Giant number — centred vertically in upper two-thirds
    num_box = slide.shapes.add_textbox(
        Inches(1.0), Inches(1.2), Inches(SLIDE_W - 2.0), Inches(3.2)
    )
    tf = num_box.text_frame
    tf.word_wrap = False
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    run = p.add_run()
    run.text = number
    run.font.size = FS_BIG_NUMBER
    run.font.bold = True
    run.font.color.rgb = COLOR_TEXT_DARK

    # Label below number
    lbl_box = slide.shapes.add_textbox(
        Inches(1.0), Inches(4.5), Inches(SLIDE_W - 2.0), Inches(1.1)
    )
    tf = lbl_box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    run = p.add_run()
    run.text = label
    run.font.size = FS_BIG_LABEL
    run.font.bold = True
    run.font.color.rgb = COLOR_TEXT_DARK

    # Optional description
    if description:
        sub_box = slide.shapes.add_textbox(
            Inches(1.0), Inches(5.7), Inches(SLIDE_W - 2.0), Inches(1.1)
        )
        tf = sub_box.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        run = p.add_run()
        run.text = description
        run.font.size = FS_BIG_SUB
        run.font.color.rgb = COLOR_TEXT_MID

    return slide


def render_image_text(prs: Presentation, slide_data: dict, layout_map: dict):
    """
    Programmatic on BLANK layout — image on left half, title+bullets on right half.
    Falls back to bullet_points if no imageData present.
    """
    image_data = slide_data.get("imageData")
    if not image_data:
        print(f"  Warning: image_text slide '{slide_data.get('title', '')}' has no imageData — falling back to bullet_points", file=sys.stderr)
        return render_bullet_slide(prs, slide_data, layout_map["bullet_points"])

    blank_idx = layout_map["image_full"]["layoutIndex"]
    slide = prs.slides.add_slide(prs.slide_layouts[blank_idx])

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []

    # ── Left: image ──────────────────────────────────────────────────────────
    IMG_LEFT = 0.3
    IMG_TOP  = 0.3
    IMG_W    = 6.2
    IMG_H    = SLIDE_H - 0.6   # 6.9"

    img_stream = decode_image(image_data)
    lo, to, fit_w, fit_h = fit_image_contain(img_stream, IMG_W, IMG_H)
    img_stream.seek(0)
    slide.shapes.add_picture(
        img_stream,
        Inches(IMG_LEFT + lo), Inches(IMG_TOP + to),
        Inches(fit_w), Inches(fit_h)
    )

    # ── Right: title + bullets ────────────────────────────────────────────────
    TXT_LEFT  = IMG_LEFT + IMG_W + 0.4    # ≈ 6.9"
    TXT_WIDTH = SLIDE_W - TXT_LEFT - 0.3  # ≈ 6.13"

    title_box = slide.shapes.add_textbox(
        Inches(TXT_LEFT), Inches(0.4), Inches(TXT_WIDTH), Inches(1.1)
    )
    tf = title_box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    run = p.add_run()
    run.text = title
    run.font.size = FS_TITLE_PROG
    run.font.bold = True
    run.font.color.rgb = COLOR_TEXT_DARK

    body_box = slide.shapes.add_textbox(
        Inches(TXT_LEFT), Inches(1.7), Inches(TXT_WIDTH), Inches(5.5)
    )
    tf = body_box.text_frame
    tf.word_wrap = True
    for i, item in enumerate(content):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        run = p.add_run()
        run.text = f"\u2022 {item}"   # bullet character
        run.font.size = FS_BODY_PROG
        run.font.color.rgb = COLOR_TEXT_DARK

    return slide


def render_image_full(prs: Presentation, slide_data: dict, layout_map: dict):
    """
    Programmatic on BLANK layout — full-bleed image with dark overlay + centered title.
    Falls back to title_slide if no imageData present.
    """
    image_data = slide_data.get("imageData")
    if not image_data:
        print(f"  Warning: image_full slide '{slide_data.get('title', '')}' has no imageData — falling back to title_slide", file=sys.stderr)
        return render_title_slide(prs, slide_data, layout_map["title_slide"])

    blank_idx = layout_map["image_full"]["layoutIndex"]
    slide = prs.slides.add_slide(prs.slide_layouts[blank_idx])

    title = slide_data.get("title", "")

    # ── Full-bleed image (stretch to cover slide) ─────────────────────────────
    img_stream = decode_image(image_data)
    img_pic = slide.shapes.add_picture(
        img_stream,
        Inches(0), Inches(0), Inches(SLIDE_W), Inches(SLIDE_H)
    )
    send_to_back(slide, img_pic)

    # ── Semi-transparent dark overlay ─────────────────────────────────────────
    add_transparent_overlay(slide, opacity_pct=50)

    # ── Centred white title ────────────────────────────────────────────────────
    title_box = slide.shapes.add_textbox(
        Inches(1.0), Inches(2.25), Inches(SLIDE_W - 2.0), Inches(3.0)
    )
    tf = title_box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    run = p.add_run()
    run.text = title
    run.font.size = FS_IMG_TITLE
    run.font.bold = True
    run.font.color.rgb = COLOR_WHITE

    return slide


def render_questions(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """SECTION_HEADER layout — large centred title only."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title = slide_data.get("title") or "Questions?"
    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    set_placeholder_text(title_ph, title, bold=True)

    return slide


# ─── Dispatcher ───────────────────────────────────────────────────────────────

# Layouts that route to a simple renderer taking (prs, slide_data, layout_cfg)
SIMPLE_RENDERERS = {
    "title_slide":        render_title_slide,
    "bullet_points":      render_bullet_slide,
    "bullet_points_half": render_bullet_slide,
    "conclusion":         render_bullet_slide,
    "two_column":         render_two_column,
    "quote":              render_quote,
    "questions":          render_questions,
}

# Layouts that need the full layout_map (programmatic multi-layout access)
PROGRAMMATIC_LAYOUTS = {"big_number", "image_text", "image_full"}


def render_slide(prs: Presentation, slide_data: dict, layout_map: dict):
    layout_type = slide_data.get("layout", FALLBACK_LAYOUT)

    if layout_type in PROGRAMMATIC_LAYOUTS:
        if layout_type == "big_number":
            return render_big_number(prs, slide_data, layout_map)
        if layout_type == "image_text":
            return render_image_text(prs, slide_data, layout_map)
        if layout_type == "image_full":
            return render_image_full(prs, slide_data, layout_map)

    if layout_type not in SIMPLE_RENDERERS:
        print(f"  Warning: unknown layout '{layout_type}', falling back to bullet_points", file=sys.stderr)
        layout_type = FALLBACK_LAYOUT

    renderer   = SIMPLE_RENDERERS[layout_type]
    layout_cfg = layout_map.get(layout_type, layout_map[FALLBACK_LAYOUT])
    return renderer(prs, slide_data, layout_cfg)


# ─── Core generate function ───────────────────────────────────────────────────

def generate(payload: dict) -> io.BytesIO:
    template_id = payload.get("templateId")
    if not template_id:
        raise ValueError("Payload missing 'templateId'")

    slides_data = payload.get("slides") or []
    if not slides_data:
        raise ValueError("Payload has no slides")

    mapping    = load_mapping(template_id)
    prs        = load_template(mapping)
    layout_map = mapping["layouts"]

    # Remove all existing slides from the template (keep only layouts)
    while len(prs.slides) > 0:
        rId = prs.slides._sldIdLst[0].get(qn("r:id"))
        prs.part.drop_rel(rId)
        prs.slides._sldIdLst.remove(prs.slides._sldIdLst[0])

    print(f"Generating {len(slides_data)} slide(s) with template '{template_id}'", file=sys.stderr)

    for i, slide_data in enumerate(slides_data):
        layout_type = slide_data.get("layout", FALLBACK_LAYOUT)
        title       = slide_data.get("title", "")
        print(f"  Slide {i+1:2d}: [{layout_type}] {title[:50]}", file=sys.stderr)

        try:
            slide = render_slide(prs, slide_data, layout_map)
            add_notes(slide, slide_data.get("speakerNotes", ""))
        except Exception as e:
            print(f"  ERROR on slide {i+1} (layout={layout_type}): {e}", file=sys.stderr)
            # Graceful fallback: render as bullet slide
            try:
                fallback_data = {**slide_data, "layout": FALLBACK_LAYOUT}
                slide = render_bullet_slide(prs, fallback_data, layout_map[FALLBACK_LAYOUT])
                add_notes(slide, slide_data.get("speakerNotes", ""))
                print(f"  Fallback succeeded for slide {i+1}", file=sys.stderr)
            except Exception as fallback_err:
                print(f"  Fallback ALSO failed for slide {i+1}: {fallback_err}", file=sys.stderr)
                raise

    buf = io.BytesIO()
    prs.save(buf)
    buf.seek(0)
    print("Done. PPTX written.", file=sys.stderr)
    return buf


# ─── CLI entry point ──────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(
        description="Generate a .pptx from a JSON slide payload using a .pptx template."
    )
    parser.add_argument("--input",  "-i", help="Input JSON file path (default: stdin)")
    parser.add_argument("--output", "-o", help="Output .pptx file path (default: stdout binary)")
    args = parser.parse_args()

    # Read payload
    if args.input:
        with open(args.input, encoding="utf-8") as f:
            payload = json.load(f)
    else:
        payload = json.load(sys.stdin)

    buf = generate(payload)

    # Write output
    if args.output:
        with open(args.output, "wb") as f:
            f.write(buf.read())
        print(f"Saved to: {args.output}", file=sys.stderr)
    else:
        sys.stdout.buffer.write(buf.read())


if __name__ == "__main__":
    main()
