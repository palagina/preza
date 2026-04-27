#!/usr/bin/env python3
"""
Generate a debug PPTX with visual overlays showing placeholder positions.
Preserves original template design elements (backgrounds, colors, etc.)
"""
import sys
import os
import argparse
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.shapes import MSO_SHAPE
from pptx.dml.color import RGBColor

PLACEHOLDER_TYPES = {
    0: "TITLE",
    1: "BODY",
    2: "CENTER_TITLE",
    3: "SUBTITLE",
    4: "DATE_TIME",
    5: "SLIDE_NUMBER",
    6: "FOOTER",
    7: "HEADER",
    8: "OBJECT",
    9: "CHART",
    10: "TABLE",
    11: "CLIP_ART",
    12: "ORG_CHART",
    13: "MEDIA",
    14: "PICTURE",
}


def generate_debug_pptx(template_path, output_path):
    """Generate a debug PPTX with placeholder overlays."""
    prs = Presentation(template_path)

    # Remove any existing slides
    while len(prs.slides) > 0:
        rId = prs.slides._sldIdLst[0].rId
        prs.part.drop_rel(rId)
        prs.slides._sldIdLst.remove(prs.slides._sldIdLst[0])

    layout_count = len(prs.slide_layouts)
    print(f"Template: {os.path.basename(template_path)}", file=sys.stderr)
    print(f"Found {layout_count} layouts", file=sys.stderr)

    for i, layout in enumerate(prs.slide_layouts):
        slide = prs.slides.add_slide(layout)
        ph_count = len(list(layout.placeholders))

        print(f"  [{i}] \"{layout.name}\" — {ph_count} placeholders", file=sys.stderr)

        # Add layout label at top-left corner
        try:
            layout_label = slide.shapes.add_textbox(
                left=Inches(0.1), top=Inches(0.1),
                width=Inches(3), height=Inches(0.4)
            )
            tf = layout_label.text_frame
            tf.text = f"Layout {i}: {layout.name}"
            tf.word_wrap = False
            for p in tf.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(14)
                    run.font.bold = True
                    run.font.color.rgb = RGBColor(0xFF, 0x00, 0x00)
        except:
            pass

        # Add border and label for each placeholder
        for ph in slide.placeholders:
            ph_type = PLACEHOLDER_TYPES.get(ph.placeholder_format.type, "UNKNOWN")
            idx = ph.placeholder_format.idx
            
            # Skip footer/date/slide number for cleaner visuals
            if ph_type in ["FOOTER", "DATE_TIME", "SLIDE_NUMBER"]:
                continue

            try:
                # Draw red border around placeholder
                border = slide.shapes.add_shape(
                    MSO_SHAPE.RECTANGLE,
                    left=ph.left, top=ph.top,
                    width=ph.width, height=ph.height
                )
                border.fill.background()  # Transparent fill
                border.line.color.rgb = RGBColor(0xFF, 0x00, 0x00)
                border.line.width = Pt(3)

                # Add label above or inside placeholder
                label_text = f"idx={idx} • {ph_type} • {ph.width/Inches(1):.1f}×{ph.height/Inches(1):.1f} in"
                
                # Position label above if space allows, otherwise inside top-left
                label_top = ph.top - Inches(0.3) if ph.top > Inches(0.4) else ph.top + Inches(0.1)
                
                label_box = slide.shapes.add_textbox(
                    left=ph.left,
                    top=label_top,
                    width=ph.width,
                    height=Inches(0.25)
                )
                tf = label_box.text_frame
                tf.text = label_text
                tf.word_wrap = False
                for p in tf.paragraphs:
                    for run in p.runs:
                        run.font.size = Pt(10)
                        run.font.bold = True
                        run.font.color.rgb = RGBColor(0xFF, 0x00, 0x00)
            except Exception as e:
                print(f"    Warning: Could not overlay idx={idx}: {e}", file=sys.stderr)

    prs.save(output_path)
    print(f"\nDebug PPTX saved to: {output_path}", file=sys.stderr)
    print(f"Open in PowerPoint to visually verify placeholder positions.", file=sys.stderr)
    print(f"Red borders show placeholder boundaries, labels show metadata.", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(
        description="Generate a debug PPTX with visual placeholder overlays"
    )
    parser.add_argument("template", help="Path to .pptx template file")
    parser.add_argument("-o", "--output", help="Output path (default: adds _DEBUG_V2 suffix)")

    args = parser.parse_args()

    template_path = args.template
    if not os.path.exists(template_path):
        print(f"Error: Template not found: {template_path}", file=sys.stderr)
        sys.exit(1)

    if args.output:
        output_path = args.output
    else:
        base, ext = os.path.splitext(template_path)
        output_path = f"{base}_DEBUG_V2{ext}"

    generate_debug_pptx(template_path, output_path)


if __name__ == "__main__":
    main()
