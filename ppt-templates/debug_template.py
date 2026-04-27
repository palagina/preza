#!/usr/bin/env python3
"""
Template Debug Script
Generates a "debug" .pptx where every placeholder in every layout is filled
with its own metadata (idx, type, name, dimensions) so you can open it in
PowerPoint and visually confirm which placeholder is which.

Usage:
  python debug_template.py <template.pptx>                       # creates template_DEBUG.pptx
  python debug_template.py <template.pptx> -o debug_output.pptx  # custom output path
"""

import argparse
import os
import sys
from pathlib import Path

try:
    from pptx import Presentation
    from pptx.util import Pt, Emu
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN
except ImportError:
    print("Error: python-pptx is required. Install with: pip install python-pptx", file=sys.stderr)
    sys.exit(1)


def emu_to_inches(emu_value):
    if emu_value is None:
        return "?"
    return f"{emu_value / 914400:.1f}"


def fill_placeholder_with_debug_info(placeholder):
    """Fill a placeholder's text frame with its own metadata."""
    idx = placeholder.placeholder_format.idx
    ph_type = str(placeholder.placeholder_format.type)
    name = placeholder.name
    left = emu_to_inches(placeholder.left)
    top = emu_to_inches(placeholder.top)
    width = emu_to_inches(placeholder.width)
    height = emu_to_inches(placeholder.height)

    # Build debug text
    lines = [
        f"idx = {idx}",
        f"type = {ph_type}",
        f'name = "{name}"',
        f"pos = ({left}\", {top}\")",
        f"size = ({width}\" x {height}\")",
    ]

    tf = placeholder.text_frame
    tf.clear()

    for i, line in enumerate(lines):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()

        p.text = line
        p.alignment = PP_ALIGN.LEFT

        for run in p.runs:
            run.font.size = Pt(10)
            run.font.bold = (i == 0)  # Bold the idx line
            run.font.color.rgb = RGBColor(0xCC, 0x00, 0x00)  # Red text for visibility


def generate_debug_pptx(template_path, output_path):
    """Generate a debug PPTX with all layouts, each placeholder labeled."""
    prs = Presentation(template_path)

    # Remove any existing slides (template might have sample slides)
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

        # Fill each placeholder with its debug info
        for placeholder in slide.placeholders:
            try:
                fill_placeholder_with_debug_info(placeholder)
            except Exception as e:
                # Some placeholder types (e.g., picture) don't have text frames
                print(
                    f"    Warning: Could not fill placeholder idx={placeholder.placeholder_format.idx} "
                    f"({placeholder.name}): {e}",
                    file=sys.stderr
                )

    prs.save(output_path)
    print(f"\nDebug PPTX saved to: {output_path}", file=sys.stderr)
    print(f"Open in PowerPoint to visually verify placeholder positions.", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description="Generate a debug PPTX with labeled placeholders")
    parser.add_argument("template", help="Path to .pptx template file")
    parser.add_argument("-o", "--output", help="Output path for debug PPTX (default: <template>_DEBUG.pptx)")
    args = parser.parse_args()

    if not os.path.isfile(args.template):
        print(f"Error: '{args.template}' not found", file=sys.stderr)
        sys.exit(1)

    if args.output:
        output_path = args.output
    else:
        stem = Path(args.template).stem
        parent = Path(args.template).parent
        output_path = str(parent / f"{stem}_DEBUG.pptx")

    generate_debug_pptx(args.template, output_path)


if __name__ == "__main__":
    main()
