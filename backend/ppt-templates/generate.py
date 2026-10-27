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
import re
from pathlib import Path
from PIL import Image

from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN, MSO_AUTO_SIZE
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

FALLBACK_LAYOUT  = "title_and_content"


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
    """Move a shape element behind all other content shapes (but after required spTree children)."""
    sp_tree = slide.shapes._spTree
    sp_tree.remove(shape._element)
    # nvGrpSpPr and grpSpPr must remain as the first two children; insert after them
    insert_idx = 2
    sp_tree.insert(insert_idx, shape._element)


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

def _apply_norm_autofit(text_frame):
    """Set TEXT_TO_FIT_SHAPE via direct XML — works with python-pptx 1.x."""
    txBody = text_frame._txBody
    bodyPr = txBody.find(qn('a:bodyPr'))
    if bodyPr is None:
        return
    for tag in ('a:noAutofit', 'a:spAutoFit', 'a:normAutofit'):
        for el in bodyPr.findall(qn(tag)):
            bodyPr.remove(el)
    etree.SubElement(bodyPr, qn('a:normAutofit'))


def _add_markdown_runs(paragraph, text: str):
    """Parse **bold** markers and add styled runs to paragraph."""
    import re
    parts = re.split(r'(\*\*.*?\*\*)', text)
    for part in parts:
        if not part:
            continue
        run = paragraph.add_run()
        if part.startswith('**') and part.endswith('**'):
            run.text = part[2:-2]
            run.font.bold = True
        else:
            run.text = part


def set_placeholder_text(placeholder, text: str,
                         bold=False, italic=False,
                         font_size=None, alignment=None, color=None):
    """Clear a placeholder and fill with a single styled run."""
    tf = placeholder.text_frame
    tf.clear()
    tf.word_wrap = True
    _apply_norm_autofit(tf)
    p = tf.paragraphs[0]
    p.alignment = alignment if alignment is not None else PP_ALIGN.LEFT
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


def _normalize_bullet_items(items: list) -> list:
    """
    Expand items that contain multiple embedded bullet points into separate entries.
    E.g. "• Point one\n• Point two" → ["Point one", "Point two"]
    Also strips leading bullet characters from each resulting line.
    """
    result = []
    for item in items:
        text = str(item)
        # Split on newlines first
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        # If any line looks like a bullet, split further on inline bullet chars (e.g. "• a • b")
        expanded = []
        for line in lines:
            # Split on mid-line bullet markers (but not at the very start)
            parts = re.split(r'(?<=\S)\s*[•]\s*', line)
            expanded.extend(p.strip() for p in parts if p.strip())
        # Strip leading bullet characters from each entry
        result.extend(re.sub(r'^[•\-\*–—]\s*', '', e) for e in expanded if e)
    return result if result else items


def set_placeholder_bullets(placeholder, items: list):
    """Fill a body placeholder with a simple bullet list (no sub-levels)."""
    tf = placeholder.text_frame
    tf.clear()
    tf.word_wrap = True
    _apply_norm_autofit(tf)
    flat_items = _normalize_bullet_items(items)
    for i, item in enumerate(flat_items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.level = 0
        p.alignment = PP_ALIGN.LEFT
        _add_markdown_runs(p, item)
        # Set space_after via XML (compatible with python-pptx 1.x)
        pPr = p._p.find(qn('a:pPr'))
        if pPr is None:
            pPr = etree.Element(qn('a:pPr'))
            p._p.insert(0, pPr)  # pPr must be first child of <a:p>
        for old in pPr.findall(qn('a:spcAft')):
            pPr.remove(old)
        spcAft = etree.SubElement(pPr, qn('a:spcAft'))
        spcPts = etree.SubElement(spcAft, qn('a:spcPts'))
        spcPts.set('val', '600')  # 600 hundredths of a point = 6pt
        # Override templates that suppress bullets or inherit numbering.
        for tag in ('a:buNone', 'a:buAutoNum', 'a:buBlip', 'a:buChar',
                    'a:buFont', 'a:buFontTx'):
            for old in pPr.findall(qn(tag)):
                pPr.remove(old)
        pPr.set('marL', str(Inches(0.25)))
        pPr.set('indent', str(-Inches(0.2)))
        bullet_font = etree.Element(qn('a:buFont'), typeface='Arial')
        bullet_char = etree.Element(qn('a:buChar'), char='\u2022')
        insert_idx = next(
            (idx for idx, child in enumerate(pPr)
             if child.tag in {qn('a:tabLst'), qn('a:defRPr'), qn('a:extLst')}),
            len(pPr),
        )
        pPr.insert(insert_idx, bullet_font)
        pPr.insert(insert_idx + 1, bullet_char)


# ─── Layout renderers ─────────────────────────────────────────────────────────

def render_title_slide(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """TITLE layout — big centred title + optional subtitle/body."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []
    subtitle = content[0] if content else ""

    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    set_placeholder_text(title_ph, title)

    # Templates use different keys: "subtitle", "body", or "content" for subtitle placeholder
    subtitle_key = None
    if "subtitle" in layout_cfg:
        subtitle_key = "subtitle"
    elif "content" in layout_cfg:
        subtitle_key = "content"
    elif "body" in layout_cfg:
        subtitle_key = "body"
    
    if subtitle_key:
        subtitle_ph = slide.placeholders[layout_cfg[subtitle_key]["idx"]]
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


def render_section_header(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """SECTION HEADER layout — large centred title + optional subtitle body."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    # Optional full-slide background image (behind placeholders)
    has_bg_image = slide_data.get("backgroundImage") and slide_data.get("imageData")
    if has_bg_image:
        img_stream = decode_image(slide_data.get("imageData"))
        bg = slide.shapes.add_picture(
            img_stream,
            Inches(0), Inches(0),
            width=Inches(SLIDE_W),
            height=Inches(SLIDE_H),
        )
        send_to_back(slide, bg)

        # Dark semi-transparent overlay behind text for readability
        title_top = layout_cfg.get("title", {}).get("top", 1.87)
        if "body" in layout_cfg:
            body_top = layout_cfg["body"].get("top", 5.02)
            body_h   = layout_cfg["body"].get("height", 1.64)
            overlay_bottom = body_top + body_h
        else:
            title_h = layout_cfg.get("title", {}).get("height", 3.12)
            overlay_bottom = title_top + title_h
        reduced_height = SLIDE_H * 0.4   # 40% of slide height
        center_y = SLIDE_H * 0.65        # anchored in lower portion of slide
        overlay = slide.shapes.add_shape(
            1,  # rectangle
            Inches(0), Inches(center_y - reduced_height / 2),
            Inches(SLIDE_W), Inches(reduced_height),
        )
        overlay.fill.solid()
        overlay.fill.fore_color.rgb = COLOR_OVERLAY
        overlay.line.fill.background()  # no border
        # Set 50% opacity
        sp = overlay._element
        spPr = sp.find(qn("p:spPr"))
        solid_fill = spPr.find(".//" + qn("a:solidFill"))
        if solid_fill is not None:
            srgb = solid_fill.find(qn("a:srgbClr"))
            if srgb is not None:
                alpha_elem = etree.SubElement(srgb, qn("a:alpha"))
                alpha_elem.set("val", str(70 * 1000))  # 70% opacity
        # Place overlay: above the background image, but below all text placeholders.
        # The bg image was sent_to_back at index 2; insert overlay at index 3 (right after it).
        sp_tree = slide.shapes._spTree
        sp_tree.remove(overlay._element)
        sp_tree.insert(3, overlay._element)  # index 2 = bg image, index 3 = overlay, rest = text

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []
    subtitle = content[0] if content else ""

    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    set_placeholder_text(title_ph, title,
                         color=COLOR_WHITE if has_bg_image else None)

    if "body" in layout_cfg:
        body_ph = slide.placeholders[layout_cfg["body"]["idx"]]
        set_placeholder_text(body_ph, subtitle,
                             color=COLOR_WHITE if has_bg_image else None)

    return slide


def render_comparison(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """COMPARISON layout — title + left header/body + right header/body.
    content split at midpoint; first item of each half is the sub-header."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []

    half       = (len(content) + 1) // 2
    left_half  = content[:half]
    right_half = content[half:]

    left_header  = left_half[0] if left_half else ""
    left_items   = left_half[1:] if len(left_half) > 1 else [""]
    right_header = right_half[0] if right_half else ""
    right_items  = right_half[1:] if len(right_half) > 1 else [""]

    set_placeholder_text(slide.placeholders[layout_cfg["title"]["idx"]], title)
    
    # Some templates have separate header/body, others combine them in header placeholders
    if "left_body" in layout_cfg and "right_body" in layout_cfg:
        # Standard layout with separate headers and bodies
        set_placeholder_text(slide.placeholders[layout_cfg["left_header"]["idx"]], left_header)
        set_placeholder_bullets(slide.placeholders[layout_cfg["left_body"]["idx"]], left_items)
        set_placeholder_text(slide.placeholders[layout_cfg["right_header"]["idx"]], right_header)
        set_placeholder_bullets(slide.placeholders[layout_cfg["right_body"]["idx"]], right_items)
    else:
        # Simplified layout - headers hold both title and content
        # Combine header text with bullets
        left_combined = [left_header] + left_items if left_header else left_items
        right_combined = [right_header] + right_items if right_header else right_items
        set_placeholder_bullets(slide.placeholders[layout_cfg["left_header"]["idx"]], left_combined)
        set_placeholder_bullets(slide.placeholders[layout_cfg["right_header"]["idx"]], right_combined)

    return slide


def _reduce_font_if_long(text_frame, char_count: int, threshold: int = 200, label: str = ""):
    """Reduce all run font sizes by 2pt when char_count exceeds threshold, min Pt(8)."""
    if char_count <= threshold:
        return
    for para in text_frame.paragraphs:
        for run in para.runs:
            current = run.font.size
            if current is not None:
                run.font.size = max(current - Pt(2), Pt(8))
            else:
                run.font.size = Pt(14)  # template default (~16pt) minus 2pt
    if label:
        print(f"  Info: {label} {char_count} chars > {threshold} — reduced font size by 2pt", file=sys.stderr)


def render_content_with_caption(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """CONTENT WITH CAPTION layout — title + large content area (right) + caption body (left).
    content[0] = caption text for left body (1-3 sentences)
    content[1] OR content[1:] = right content (single paragraph or bullet list)"""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []

    body_use_image = bool(slide_data.get("bodyUseImage"))
    image_data = slide_data.get("imageData")

    caption     = content[0] if content else ""
    body_items  = content[1:] if len(content) > 1 else []

    title_ph   = slide.placeholders[layout_cfg["title"]["idx"]]
    caption_ph = slide.placeholders[layout_cfg["body"]["idx"]]
    set_placeholder_text(title_ph, title)
    set_placeholder_text(caption_ph, caption)

    # Reduce caption font if it's long
    _reduce_font_if_long(caption_ph.text_frame, len(caption), threshold=150, label="caption")

    # Right side content placeholder — some templates map it as "content", others only have "body"
    # If "content" key is missing, use "body" as fallback (single-pane layout)
    right_key = "content" if "content" in layout_cfg else "body"
    right_ph = slide.placeholders[layout_cfg[right_key]["idx"]]
    fallback_text = caption or title

    # Special fallback: caption text (left) + image in body area (right)
    if body_use_image:
        if image_data:
            # Keep placeholder non-empty to avoid PPT's default prompt text.
            set_placeholder_text(right_ph, "\u00A0")

            img_stream = decode_image(image_data)

            # Fit image into the placeholder box (contain / aspect-fit)
            box_left_in = right_ph.left / 914400
            box_top_in = right_ph.top / 914400
            box_w_in = right_ph.width / 914400
            box_h_in = right_ph.height / 914400

            lo, to, w, h = fit_image_contain(img_stream, box_w_in, box_h_in)
            slide.shapes.add_picture(
                img_stream,
                Inches(box_left_in + lo),
                Inches(box_top_in + to),
                Inches(w),
                Inches(h),
            )

            return slide

        # If we couldn't fetch an image, leave the right side visually blank (but non-empty).
        set_placeholder_text(right_ph, "\u00A0")
        return slide

    if len(body_items) == 1:
        text = str(body_items[0]).strip()
        if text:
            lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
            bullet_like = [ln for ln in lines if re.match(r'^[•\-*]\s+\S', ln)]
            # If the body is encoded as a bullet list inside a single string, render it as bullets.
            if len(bullet_like) >= 2:
                items = [re.sub(r'^[•\-*]\s+', '', ln).strip() for ln in bullet_like]
                items = [it for it in items if it]
                if items:
                    set_placeholder_bullets(right_ph, items)
                else:
                    set_placeholder_text(right_ph, fallback_text)
            else:
                set_placeholder_text(right_ph, text)
        else:
            set_placeholder_text(right_ph, fallback_text)
    elif len(body_items) > 1:
        items = [str(item).strip() for item in body_items if str(item).strip()]
        if items:
            set_placeholder_bullets(right_ph, items)
        else:
            set_placeholder_text(right_ph, fallback_text)
    else:
        # Safety net: never leave the placeholder untouched
        set_placeholder_text(right_ph, fallback_text)

    # Reduce right-side body font if content is long
    right_total = sum(len(str(it)) for it in body_items)
    _reduce_font_if_long(right_ph.text_frame, right_total, threshold=200, label="content_with_caption body")

    return slide


def render_quote(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """
    QUOTE layout — large italic quote in title, attribution in body.
    content[0] = quote text, content[1] = attribution/author
    """
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    content = slide_data.get("content") or []

    quote_text  = content[0] if len(content) > 0 else ""
    attribution = content[1] if len(content) > 1 else ""

    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    body_ph  = slide.placeholders[layout_cfg["body"]["idx"]]

    # Title placeholder: large centered italic quote text
    tf_title = title_ph.text_frame
    tf_title.word_wrap = True
    # Clear existing runs and use first paragraph
    p_quote = tf_title.paragraphs[0]
    p_quote.text = ""  # Clear any existing text
    p_quote.alignment = PP_ALIGN.CENTER
    run = p_quote.add_run()
    run.text = f'\u201c{quote_text}\u201d'   # " ... "
    run.font.italic = True
    run.font.size = FS_QUOTE_TEXT

    # Body placeholder: small centered attribution (always populate to avoid corruption)
    tf_body = body_ph.text_frame
    tf_body.word_wrap = True
    p_attr = tf_body.paragraphs[0]
    p_attr.text = ""  # Clear any existing text
    p_attr.alignment = PP_ALIGN.CENTER
    
    if attribution:
        run_attr = p_attr.add_run()
        attr_text = attribution if (attribution.startswith('\u2014') or attribution.startswith('—')) else f"\u2014 {attribution}"
        run_attr.text = attr_text
        run_attr.font.italic = False
        run_attr.font.size = FS_QUOTE_ATTR
    else:
        # Add empty run to keep placeholder valid
        run_attr = p_attr.add_run()
        run_attr.text = "\u00A0"  # Non-breaking space

    return slide


def render_big_number(prs: Presentation, slide_data: dict, layout_map: dict):
    """
    Big Number layout (layoutIndex 9) — uses the template's dedicated big_number layout.
    content[0] = top title text (e.g. "Owners Report Higher Well-being")
    content[1] = number (e.g. "42" or "95%")
    content[2] = bottom description/context (e.g. "from feline companionship")
    """
    layout_cfg = layout_map["big_number"]
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    content     = slide_data.get("content") or []
    title_text  = content[0] if len(content) > 0 else slide_data.get("title", "")
    number      = content[1] if len(content) > 1 else "?"
    description = content[2] if len(content) > 2 else ""

    # idx 10 = Number placeholder (large, positioned at top) - but we'll put title here for top position
    top_ph = slide.placeholders[layout_cfg["number"]["idx"]]
    set_placeholder_text(top_ph, title_text, bold=True, font_size=Pt(32), alignment=PP_ALIGN.CENTER)

    # idx 0 = Title placeholder (middle position) - we'll put the big number here
    number_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    set_placeholder_text(number_ph, number, bold=True, font_size=FS_BIG_NUMBER, alignment=PP_ALIGN.CENTER)

    # idx 2 = Subtitle/description (positioned at bottom)
    if description:
        subtitle_ph = slide.placeholders[layout_cfg["subtitle"]["idx"]]
        set_placeholder_text(subtitle_ph, description, alignment=PP_ALIGN.CENTER)

    return slide


def render_image_text(prs: Presentation, slide_data: dict, layout_map: dict):
    """
    Picture with Caption layout (layoutIndex 12) — title+body on left, picture placeholder on right.
    Falls back to bullet_points if no imageData present.
    """
    image_data = slide_data.get("imageData")
    if not image_data:
        print(f"  Warning: picture_with_caption slide '{slide_data.get('title', '')}' has no imageData — falling back to title_and_content", file=sys.stderr)
        return render_bullet_slide(prs, slide_data, layout_map["title_and_content"])

    requested_layout = slide_data.get("layout", "picture_with_caption")
    layout_cfg = layout_map.get(requested_layout, layout_map["picture_with_caption"])
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title   = slide_data.get("title", "")
    content = slide_data.get("content") or []

    # Title placeholder (top-left)
    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    set_placeholder_text(title_ph, title)

    # Body placeholder (below title, left side)
    body_ph = slide.placeholders[layout_cfg["body"]["idx"]]
    set_placeholder_bullets(body_ph, content if content else [""])

    # If total body text exceeds 200 chars, reduce font size by 2pt on all runs
    total_chars = sum(len(str(item)) for item in content)
    _reduce_font_if_long(body_ph.text_frame, total_chars, threshold=200, label="picture_with_caption body")

    # Picture placeholder — key is 'image' in most templates; red dark layouts use 'number' (BITMAP type)
    img_key = "image" if "image" in layout_cfg else "number"
    img_ph = slide.placeholders[layout_cfg[img_key]["idx"]]
    img_stream = decode_image(image_data)

    # Get placeholder dimensions
    box_left_in = img_ph.left / 914400
    box_top_in = img_ph.top / 914400
    box_w_in = img_ph.width / 914400
    box_h_in = img_ph.height / 914400

    # Calculate fitted dimensions (maintain aspect ratio, center within placeholder)
    lo, to, w, h = fit_image_contain(img_stream, box_w_in, box_h_in)
    
    # Add image with proper scaling
    slide.shapes.add_picture(
        img_stream,
        Inches(box_left_in + lo),
        Inches(box_top_in + to),
        Inches(w),
        Inches(h),
    )

    return slide


def render_image_full(prs: Presentation, slide_data: dict, layout_map: dict):
    """
    Programmatic on BLANK layout — full-bleed image with dark overlay + centered title.
    Falls back to title_slide if no imageData present.
    """
    image_data = slide_data.get("imageData")
    if not image_data:
        print(f"  Warning: blank slide '{slide_data.get('title', '')}' has no imageData — falling back to title_slide", file=sys.stderr)
        return render_title_slide(prs, slide_data, layout_map["title_slide"])

    # Use "blank" layout if available, otherwise fall back to "title_only" (present in all templates)
    blank_cfg = layout_map.get("blank") or layout_map.get("title_only")
    blank_idx = blank_cfg["layoutIndex"]
    slide = prs.slides.add_slide(prs.slide_layouts[blank_idx])

    # Some templates don't have a truly blank layout. Remove placeholders so the
    # programmatic image slide doesn't show "Click to add text" prompts.
    for shp in list(slide.shapes):
        try:
            if shp.shape_type == MSO_SHAPE_TYPE.PLACEHOLDER:
                slide.shapes._spTree.remove(shp._element)
        except Exception:
            continue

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
        Inches(1.0), Inches(1.94), Inches(SLIDE_W - 2.0), Inches(4.0)
    )
    tf = title_box.text_frame
    tf.word_wrap = True
    _apply_norm_autofit(tf)
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    run = p.add_run()
    run.text = title
    run.font.size = FS_IMG_TITLE
    run.font.bold = True
    run.font.color.rgb = COLOR_WHITE

    return slide


def render_title_only(prs: Presentation, slide_data: dict, layout_cfg: dict):
    """TITLE ONLY layout — just a title, no content placeholder."""
    template_layout = prs.slide_layouts[layout_cfg["layoutIndex"]]
    slide = prs.slides.add_slide(template_layout)

    title = slide_data.get("title", "")
    title_ph = slide.placeholders[layout_cfg["title"]["idx"]]
    set_placeholder_text(title_ph, title)

    return slide


# ─── Dispatcher ───────────────────────────────────────────────────────────────

# Layouts that route to a simple renderer taking (prs, slide_data, layout_cfg)
SIMPLE_RENDERERS = {
    "title_slide":              render_title_slide,
    "title_and_content":        render_bullet_slide,
    "1_title_and_content":      render_bullet_slide,
    "section_header":           render_section_header,
    "two_content":              render_two_column,
    "1_two_content":            render_two_column,
    "comparison":               render_comparison,
    "1_comparison":             render_comparison,
    "title_only":               render_title_only,
    "content_with_caption":     render_content_with_caption,
    "1_content_with_caption":   render_content_with_caption,
    "quote":                    render_quote,
}

# Layouts that need the full layout_map (programmatic multi-layout access)
PROGRAMMATIC_LAYOUTS = {"blank"}

# If a layout is missing from a template's mapping, try these alternatives in order.
# comparison <-> two_content are visually equivalent; 1_ variants fall back to base.
LAYOUT_FALLBACK_CHAIN = {
    "comparison":             ["two_content",   "1_comparison",  "1_two_content"],
    "1_comparison":           ["1_two_content",  "comparison",   "two_content"],
    "two_content":            ["1_two_content",  "comparison",   "1_comparison"],
    "1_two_content":          ["two_content",   "1_comparison",  "comparison"],
    "1_content_with_caption": ["content_with_caption"],
    "1_title_and_content":    ["title_and_content"],
    "1_picture_with_caption_reverse": ["2_picture_with_caption_reverse", "picture_with_caption_reverse"],  # emerald compat
}


def render_slide(prs: Presentation, slide_data: dict, layout_map: dict):
    layout_type = slide_data.get("layout", FALLBACK_LAYOUT)

    if layout_type in PROGRAMMATIC_LAYOUTS:
        if layout_type == "blank":
            return render_image_full(prs, slide_data, layout_map)

    # big_number and picture_with_caption need layout_map for fallback access
    if layout_type == "big_number":
        return render_big_number(prs, slide_data, layout_map)
    if layout_type in ("picture_with_caption", "1_picture_with_caption", "picture_with_caption_reverse", "1_picture_with_caption_reverse"):
        return render_image_text(prs, slide_data, layout_map)

    if layout_type not in SIMPLE_RENDERERS:
        print(f"  Warning: unknown layout '{layout_type}', falling back to bullet_points", file=sys.stderr)
        layout_type = FALLBACK_LAYOUT

    # If layout isn't in this template's mapping, try family fallbacks before going to FALLBACK_LAYOUT
    if layout_type not in layout_map:
        for candidate in LAYOUT_FALLBACK_CHAIN.get(layout_type, []):
            if candidate in layout_map and candidate in SIMPLE_RENDERERS:
                print(f"  Info: '{layout_type}' not in template, using '{candidate}'", file=sys.stderr)
                layout_type = candidate
                break

    renderer = SIMPLE_RENDERERS[layout_type]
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
        layout_type  = slide_data.get("layout", FALLBACK_LAYOUT)
        title        = slide_data.get("title", "")
        content      = slide_data.get("content") or []
        image_search = slide_data.get("imageSearch", "")
        has_image    = bool(slide_data.get("imageData"))

        print(f"  Slide {i+1:2d}: [{layout_type}] {title[:60]}", file=sys.stderr)
        if content:
            for j, item in enumerate(content):
                print(f"    text[{j}]: {str(item)[:80]}", file=sys.stderr)
        if image_search:
            print(f"    image: '{image_search}'" + (" (data loaded)" if has_image else " (no data)"), file=sys.stderr)

        slide_count = len(prs.slides)
        try:
            slide = render_slide(prs, slide_data, layout_map)
            add_notes(slide, slide_data.get("speakerNotes", ""))
        except Exception as e:
            print(f"  ERROR on slide {i+1} (layout={layout_type}): {e}", file=sys.stderr)
            # Discard partial slides before rendering the replacement.
            while len(prs.slides) > slide_count:
                slide_id = prs.slides._sldIdLst[-1]
                prs.part.drop_rel(slide_id.get(qn("r:id")))
                prs.slides._sldIdLst.remove(slide_id)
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

    # Round-trip validation: reload the saved file and inspect each slide
    try:
        from pptx import Presentation as _Prs
        buf.seek(0)
        val_prs = _Prs(buf)
        for idx, slide in enumerate(val_prs.slides):
            for shape in slide.shapes:
                if shape.has_text_frame:
                    _ = shape.text_frame.text  # forces XML parse of text content
        print(f"  Validation OK: {len(val_prs.slides)} slides reloaded cleanly.", file=sys.stderr)
        buf.seek(0)
    except Exception as val_err:
        print(f"  ⚠️  Validation warning after save: {val_err}", file=sys.stderr)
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
