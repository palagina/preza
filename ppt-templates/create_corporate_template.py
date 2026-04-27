#!/usr/bin/env python3
"""
Generate a professional Corporate template .pptx with all 7 required layouts.
Run once to create the template file.

Usage: python create_corporate_template.py
"""

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn
import copy

# ── Corporate Theme Colors ──
PRIMARY = RGBColor(0x0F, 0x2B, 0x46)      # Deep navy
SECONDARY = RGBColor(0x1A, 0x56, 0x8E)    # Mid blue
ACCENT = RGBColor(0x00, 0x96, 0xD6)       # Bright blue
TEXT_DARK = RGBColor(0x1E, 0x29, 0x3B)     # Near-black
TEXT_LIGHT = RGBColor(0xFF, 0xFF, 0xFF)    # White
SUBTLE = RGBColor(0x64, 0x74, 0x8B)        # Slate gray
BG_LIGHT = RGBColor(0xF8, 0xFA, 0xFC)     # Off-white
DIVIDER = RGBColor(0xE2, 0xE8, 0xF0)      # Light gray
ACCENT_BAR = RGBColor(0x00, 0x96, 0xD6)   # Same as accent

HEADING_FONT = "Segoe UI Semibold"
BODY_FONT = "Segoe UI"
SLIDE_W = Inches(10)
SLIDE_H = Inches(7.5)


def set_placeholder_text_props(placeholder, font_size, font_color, bold=False,
                                italic=False, align=PP_ALIGN.LEFT,
                                valign=MSO_ANCHOR.TOP, font_name=None):
    """Configure default text properties for a placeholder."""
    tf = placeholder.text_frame
    tf.word_wrap = True

    # Set vertical alignment via XML
    txBody = tf._txBody
    bodyPr = txBody.find(qn('a:bodyPr'))
    valign_map = {
        MSO_ANCHOR.TOP: 't',
        MSO_ANCHOR.MIDDLE: 'ctr',
        MSO_ANCHOR.BOTTOM: 'b',
    }
    bodyPr.set('anchor', valign_map.get(valign, 't'))

    # Auto-fit: shrink text on overflow
    # Remove existing autofit elements
    for child_tag in ['a:noAutofit', 'a:normAutofit', 'a:spAutoFit']:
        for el in bodyPr.findall(qn(child_tag)):
            bodyPr.remove(el)
    from lxml import etree
    normAutofit = etree.SubElement(bodyPr, qn('a:normAutofit'))
    normAutofit.set('fontScale', '100000')
    normAutofit.set('lnSpcReduction', '20000')

    p = tf.paragraphs[0]
    p.alignment = align
    r = p.runs[0] if p.runs else p.add_run()
    r.font.size = font_size
    r.font.color.rgb = font_color
    r.font.bold = bold
    r.font.italic = italic
    r.font.name = font_name or BODY_FONT


def add_shape(slide_layout, shape_type, left, top, width, height, fill_color,
              transparency=0):
    """Add a shape to a slide layout."""
    shape = slide_layout.shapes.add_shape(shape_type, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.fill.background()  # No border

    if transparency > 0:
        # Set transparency via XML
        solidFill = shape.fill._fill
        srgbClr = solidFill.find(qn('a:srgbClr'))
        if srgbClr is not None:
            alpha = int((1 - transparency) * 100000)
            alpha_elem = srgbClr.find(qn('a:alpha'))
            if alpha_elem is None:
                from lxml import etree
                alpha_elem = etree.SubElement(srgbClr, qn('a:alpha'))
            alpha_elem.set('val', str(alpha))

    return shape


def add_line(slide_layout, left, top, width, color, weight=Pt(1.5)):
    """Add a horizontal line."""
    line = slide_layout.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, left, top, width, Emu(0)
    )
    line.fill.background()
    line.line.color.rgb = color
    line.line.width = weight
    return line


def add_placeholder(slide_layout, ph_idx, left, top, width, height, ph_type='body'):
    """
    Add a placeholder to a slide layout by manipulating the XML directly.
    ph_type: 'title', 'body', 'subtitle', 'picture'
    """
    from lxml import etree

    # Placeholder type mapping
    type_map = {
        'title': ('title', '15'),   # Title
        'body': ('body', '12'),     # Body/Content
        'subtitle': ('subTitle', '12'),  # Subtitle
        'picture': ('body', '12'),  # Picture placeholder (handled differently)
    }

    orient, sz_type = type_map.get(ph_type, ('body', '12'))

    spTree = slide_layout._element.find(qn('p:cSld')).find(qn('p:spTree'))

    # Build the shape XML for a placeholder
    nsmap = {
        'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
        'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
        'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    }

    sp = etree.SubElement(spTree, qn('p:sp'))

    # Non-visual properties
    nvSpPr = etree.SubElement(sp, qn('p:nvSpPr'))
    cNvPr = etree.SubElement(nvSpPr, qn('p:cNvPr'))
    cNvPr.set('id', str(ph_idx + 100))
    cNvPr.set('name', f'Placeholder {ph_idx}')

    cNvSpPr = etree.SubElement(nvSpPr, qn('p:cNvSpPr'))
    spLocks = etree.SubElement(cNvSpPr, qn('a:spLocks'))
    spLocks.set('noGrp', '1')

    nvPr = etree.SubElement(nvSpPr, qn('p:nvPr'))
    ph = etree.SubElement(nvPr, qn('p:ph'))
    ph.set('idx', str(ph_idx))
    if ph_type == 'title':
        ph.set('type', 'title')
    elif ph_type == 'subtitle':
        ph.set('type', 'subTitle')
    elif ph_type == 'picture':
        ph.set('type', 'pic')
    # body has no type attribute (default)

    # Shape properties (position and size)
    spPr = etree.SubElement(sp, qn('p:spPr'))
    xfrm = etree.SubElement(spPr, qn('a:xfrm'))
    off = etree.SubElement(xfrm, qn('a:off'))
    off.set('x', str(int(left)))
    off.set('y', str(int(top)))
    ext = etree.SubElement(xfrm, qn('a:ext'))
    ext.set('cx', str(int(width)))
    ext.set('cy', str(int(height)))

    prstGeom = etree.SubElement(spPr, qn('a:prstGeom'))
    prstGeom.set('prst', 'rect')

    # Text body
    txBody = etree.SubElement(sp, qn('p:txBody'))
    bodyPr = etree.SubElement(txBody, qn('a:bodyPr'))
    bodyPr.set('wrap', 'square')
    bodyPr.set('lIns', str(int(Inches(0.1))))
    bodyPr.set('tIns', str(int(Inches(0.05))))
    bodyPr.set('rIns', str(int(Inches(0.1))))
    bodyPr.set('bIns', str(int(Inches(0.05))))

    if ph_type == 'picture':
        # For picture placeholders, don't add autofit
        bodyPr.set('anchor', 'ctr')
    else:
        # Shrink text on overflow
        normAutofit = etree.SubElement(bodyPr, qn('a:normAutofit'))

    lstStyle = etree.SubElement(txBody, qn('a:lstStyle'))

    # Default paragraph
    p_elem = etree.SubElement(txBody, qn('a:p'))

    return sp


def set_slide_bg(slide_layout, color):
    """Set solid background color for a slide layout."""
    from lxml import etree
    cSld = slide_layout._element.find(qn('p:cSld'))

    # Remove existing bg
    for bg in cSld.findall(qn('p:bg')):
        cSld.remove(bg)

    bg = etree.SubElement(cSld, qn('p:bg'))
    cSld.insert(0, bg)  # bg must be first child
    bgPr = etree.SubElement(bg, qn('p:bgPr'))
    solidFill = etree.SubElement(bgPr, qn('a:solidFill'))
    srgbClr = etree.SubElement(solidFill, qn('a:srgbClr'))
    srgbClr.set('val', f'{color.red:02X}{color.green:02X}{color.blue:02X}')
    etree.SubElement(bgPr, qn('a:effectLst'))


def create_template():
    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H

    # Access the slide master
    slide_master = prs.slide_masters[0]

    # Remove all default layouts
    sldLayoutIdLst = slide_master._element.find(qn('p:sldLayoutIdLst'))
    for sldLayoutId in list(sldLayoutIdLst):
        rId = sldLayoutId.get(qn('r:id'))
        sldLayoutIdLst.remove(sldLayoutId)
        try:
            slide_master.part.drop_rel(rId)
        except Exception:
            pass

    # ═══════════════════════════════════════════════════════
    # LAYOUT 0: Title Slide
    # ═══════════════════════════════════════════════════════
    layout0 = create_layout(prs, slide_master, 'Title Slide')
    set_slide_bg(layout0, PRIMARY)

    # Thin accent line at top
    add_shape(layout0, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(0), SLIDE_W, Inches(0.06), ACCENT)

    # Left decorative vertical bar
    add_shape(layout0, MSO_SHAPE.RECTANGLE,
              Inches(0.8), Inches(1.5), Inches(0.05), Inches(4.5),
              ACCENT, transparency=0.5)

    # Title placeholder
    add_placeholder(layout0, 0,
                    Inches(1.2), Inches(2.0), Inches(7.5), Inches(1.8),
                    ph_type='title')

    # Subtitle placeholder
    add_placeholder(layout0, 1,
                    Inches(1.2), Inches(4.0), Inches(7.5), Inches(1.0),
                    ph_type='subtitle')

    # Bottom accent bar
    add_shape(layout0, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(7.2), SLIDE_W, Inches(0.3), SECONDARY)

    # ═══════════════════════════════════════════════════════
    # LAYOUT 1: Title and Content
    # ═══════════════════════════════════════════════════════
    layout1 = create_layout(prs, slide_master, 'Title and Content')

    # Top accent strip
    add_shape(layout1, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(0), SLIDE_W, Inches(0.04), ACCENT)

    # Left accent bar next to title
    add_shape(layout1, MSO_SHAPE.RECTANGLE,
              Inches(0.5), Inches(0.4), Inches(0.06), Inches(0.7), ACCENT)

    # Title placeholder
    add_placeholder(layout1, 0,
                    Inches(0.8), Inches(0.3), Inches(8.7), Inches(0.9),
                    ph_type='title')

    # Subtle underline
    add_shape(layout1, MSO_SHAPE.RECTANGLE,
              Inches(0.8), Inches(1.25), Inches(2.5), Inches(0.02), DIVIDER)

    # Body placeholder
    add_placeholder(layout1, 1,
                    Inches(0.8), Inches(1.5), Inches(8.4), Inches(5.3),
                    ph_type='body')

    # ═══════════════════════════════════════════════════════
    # LAYOUT 2: Two Content
    # ═══════════════════════════════════════════════════════
    layout2 = create_layout(prs, slide_master, 'Two Content')

    # Top accent strip
    add_shape(layout2, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(0), SLIDE_W, Inches(0.04), ACCENT)

    # Left accent bar
    add_shape(layout2, MSO_SHAPE.RECTANGLE,
              Inches(0.5), Inches(0.4), Inches(0.06), Inches(0.7), ACCENT)

    # Title
    add_placeholder(layout2, 0,
                    Inches(0.8), Inches(0.3), Inches(8.7), Inches(0.9),
                    ph_type='title')

    # Underline
    add_shape(layout2, MSO_SHAPE.RECTANGLE,
              Inches(0.8), Inches(1.25), Inches(2.5), Inches(0.02), DIVIDER)

    # Left content
    add_placeholder(layout2, 1,
                    Inches(0.5), Inches(1.5), Inches(4.2), Inches(5.3),
                    ph_type='body')

    # Vertical divider
    add_shape(layout2, MSO_SHAPE.RECTANGLE,
              Inches(4.95), Inches(1.7), Inches(0.01), Inches(4.8), DIVIDER)

    # Right content
    add_placeholder(layout2, 2,
                    Inches(5.3), Inches(1.5), Inches(4.2), Inches(5.3),
                    ph_type='body')

    # ═══════════════════════════════════════════════════════
    # LAYOUT 3: Section Header (Questions)
    # ═══════════════════════════════════════════════════════
    layout3 = create_layout(prs, slide_master, 'Section Header')
    set_slide_bg(layout3, PRIMARY)

    # Top accent strip
    add_shape(layout3, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(0), SLIDE_W, Inches(0.06), ACCENT)

    # Decorative circle (subtle)
    circle = add_shape(layout3, MSO_SHAPE.OVAL,
                       Inches(7.0), Inches(1.0), Inches(3.5), Inches(3.5),
                       SECONDARY, transparency=0.85)

    # Title centered
    add_placeholder(layout3, 0,
                    Inches(1.0), Inches(2.5), Inches(8.0), Inches(2.5),
                    ph_type='title')

    # Bottom bar
    add_shape(layout3, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(7.2), SLIDE_W, Inches(0.3), SECONDARY)

    # ═══════════════════════════════════════════════════════
    # LAYOUT 4: Blank (for image_full)
    # ═══════════════════════════════════════════════════════
    layout4 = create_layout(prs, slide_master, 'Blank')
    # Intentionally empty — image, overlay, and title added in code

    # ═══════════════════════════════════════════════════════
    # LAYOUT 5: Picture with Caption (image_text)
    # ═══════════════════════════════════════════════════════
    layout5 = create_layout(prs, slide_master, 'Picture with Caption')

    # Top accent strip
    add_shape(layout5, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(0), SLIDE_W, Inches(0.04), ACCENT)

    # Left accent bar
    add_shape(layout5, MSO_SHAPE.RECTANGLE,
              Inches(0.5), Inches(0.4), Inches(0.06), Inches(0.7), ACCENT)

    # Title
    add_placeholder(layout5, 0,
                    Inches(0.8), Inches(0.3), Inches(8.7), Inches(0.9),
                    ph_type='title')

    # Underline
    add_shape(layout5, MSO_SHAPE.RECTANGLE,
              Inches(0.8), Inches(1.25), Inches(2.5), Inches(0.02), DIVIDER)

    # Picture placeholder
    add_placeholder(layout5, 1,
                    Inches(0.5), Inches(1.5), Inches(4.5), Inches(5.3),
                    ph_type='picture')

    # Text/body placeholder (right side)
    add_placeholder(layout5, 2,
                    Inches(5.3), Inches(1.5), Inches(4.2), Inches(5.3),
                    ph_type='body')

    # ═══════════════════════════════════════════════════════
    # LAYOUT 6: Quote
    # ═══════════════════════════════════════════════════════
    layout6 = create_layout(prs, slide_master, 'Quote')
    set_slide_bg(layout6, PRIMARY)

    # Top accent strip
    add_shape(layout6, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(0), SLIDE_W, Inches(0.06), ACCENT)

    # Large decorative quotation mark
    quote_mark = layout6.shapes.add_textbox(
        Inches(0.8), Inches(0.8), Inches(2.0), Inches(2.0)
    )
    tf = quote_mark.text_frame
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = "\u201C"  # Left double quotation mark
    r.font.size = Pt(150)
    r.font.color.rgb = TEXT_LIGHT
    # Set transparency on the text
    from lxml import etree
    solidFill = r._r.find(qn('a:rPr')).find(qn('a:solidFill'))
    if solidFill is not None:
        srgbClr = solidFill.find(qn('a:srgbClr'))
        if srgbClr is not None:
            alpha = etree.SubElement(srgbClr, qn('a:alpha'))
            alpha.set('val', '25000')  # 25% opacity

    # Quote text placeholder
    add_placeholder(layout6, 0,
                    Inches(1.5), Inches(2.2), Inches(7.0), Inches(3.0),
                    ph_type='body')

    # Attribution placeholder
    add_placeholder(layout6, 1,
                    Inches(1.5), Inches(5.5), Inches(7.0), Inches(0.8),
                    ph_type='body')

    # Bottom bar
    add_shape(layout6, MSO_SHAPE.RECTANGLE,
              Inches(0), Inches(7.2), SLIDE_W, Inches(0.3), SECONDARY)

    # ═══════════════════════════════════════════════════════
    # Save
    # ═══════════════════════════════════════════════════════
    import os
    output_dir = os.path.join(os.path.dirname(__file__), 'templates')
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, 'corporate_v1.pptx')
    prs.save(output_path)
    print(f"✅ Template saved to: {output_path}")
    return output_path


def create_layout(prs, slide_master, name):
    """Create a new slide layout attached to the slide master."""
    from lxml import etree
    from pptx.opc.constants import RELATIONSHIP_TYPE as RT
    from pptx.parts.slidelayout import SlideLayoutPart
    import copy

    # Create a minimal sldLayout XML
    sldLayout_xml = (
        '<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
        ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
        ' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
        f' type="blank" preserve="1">'
        f'<p:cSld name="{name}">'
        '<p:spTree>'
        '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>'
        '<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
        '</p:spTree></p:cSld>'
        '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'
        '</p:sldLayout>'
    )

    sldLayout_element = etree.fromstring(sldLayout_xml)

    # Create the part
    partname = f'/ppt/slideLayouts/slideLayout{len(prs.slide_layouts) + 1}.xml'
    from pptx.opc.package import Part
    from pptx.opc.packuri import PackURI

    content_type = 'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml'

    layout_part = SlideLayoutPart(
        PackURI(partname),
        content_type,
        sldLayout_element,
        prs.part.package,
    )

    # Relate layout to slide master
    rId = slide_master.part.relate_to(layout_part, RT.SLIDE_LAYOUT)

    # Relate layout back to slide master
    layout_part.relate_to(slide_master.part, RT.SLIDE_MASTER)

    # Add to master's layout ID list
    sldLayoutIdLst = slide_master._element.find(qn('p:sldLayoutIdLst'))
    if sldLayoutIdLst is None:
        sldLayoutIdLst = etree.SubElement(slide_master._element, qn('p:sldLayoutIdLst'))

    sldLayoutId = etree.SubElement(sldLayoutIdLst, qn('p:sldLayoutId'))
    # Generate a unique id
    existing_ids = [int(el.get('id', 0)) for el in sldLayoutIdLst.findall(qn('p:sldLayoutId'))]
    new_id = max(existing_ids, default=2147483648) + 1
    sldLayoutId.set('id', str(new_id))
    sldLayoutId.set(qn('r:id'), rId)

    return layout_part


if __name__ == '__main__':
    output = create_template()

    # Run inspection
    print("\nInspecting generated template...\n")
    from inspect_template import inspect_template, print_summary
    data = inspect_template(output)
    print_summary(data)
