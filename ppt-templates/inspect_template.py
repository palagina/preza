#!/usr/bin/env python3
"""
Template Introspection Script
Reads a .pptx template and dumps all slide layouts with their placeholders
(idx, name, type, position, size) to JSON.

Usage:
  python inspect_template.py <template.pptx>                    # print JSON to stdout
  python inspect_template.py <template.pptx> -o mapping.json    # write to file
  python inspect_template.py templates/*.pptx -o mappings/      # batch: one JSON per template
"""

import argparse
import json
import os
import sys
from pathlib import Path

try:
    from pptx import Presentation
    from pptx.util import Inches, Emu
    from pptx.enum.shapes import MSO_SHAPE_TYPE
except ImportError:
    print("Error: python-pptx is required. Install with: pip install python-pptx", file=sys.stderr)
    sys.exit(1)


def emu_to_inches(emu_value):
    """Convert EMU (English Metric Units) to inches, rounded to 2 decimals."""
    if emu_value is None:
        return None
    return round(emu_value / 914400, 2)


def inspect_placeholder(placeholder):
    """Extract all useful metadata from a single placeholder."""
    return {
        "idx": placeholder.placeholder_format.idx,
        "name": placeholder.name,
        "type": str(placeholder.placeholder_format.type),
        "left_in": emu_to_inches(placeholder.left),
        "top_in": emu_to_inches(placeholder.top),
        "width_in": emu_to_inches(placeholder.width),
        "height_in": emu_to_inches(placeholder.height),
    }


def inspect_template(pptx_path):
    """Inspect a .pptx template and return a structured dict of all layouts and placeholders."""
    prs = Presentation(pptx_path)

    slide_width_in = emu_to_inches(prs.slide_width)
    slide_height_in = emu_to_inches(prs.slide_height)

    layouts = []
    for i, layout in enumerate(prs.slide_layouts):
        placeholders = []
        for ph in layout.placeholders:
            placeholders.append(inspect_placeholder(ph))

        # Sort by idx for consistent output
        placeholders.sort(key=lambda p: p["idx"])

        layouts.append({
            "layoutIndex": i,
            "layoutName": layout.name,
            "placeholders": placeholders,
        })

    return {
        "file": os.path.basename(pptx_path),
        "slideWidth_in": slide_width_in,
        "slideHeight_in": slide_height_in,
        "layoutCount": len(layouts),
        "layouts": layouts,
    }


def print_summary(data):
    """Print a human-readable summary to stderr."""
    print(f"\n{'='*60}", file=sys.stderr)
    print(f"Template: {data['file']}", file=sys.stderr)
    print(f"Slide size: {data['slideWidth_in']}\" x {data['slideHeight_in']}\"", file=sys.stderr)
    print(f"Layouts: {data['layoutCount']}", file=sys.stderr)
    print(f"{'='*60}", file=sys.stderr)

    for layout in data["layouts"]:
        ph_count = len(layout["placeholders"])
        print(f"\n  [{layout['layoutIndex']}] \"{layout['layoutName']}\" — {ph_count} placeholder(s)", file=sys.stderr)
        for ph in layout["placeholders"]:
            print(
                f"      idx={ph['idx']:>2}  type={ph['type']:<30}  "
                f"name=\"{ph['name']}\"  "
                f"pos=({ph['left_in']}\", {ph['top_in']}\")  "
                f"size=({ph['width_in']}\" x {ph['height_in']}\")",
                file=sys.stderr
            )

    print(f"\n{'='*60}\n", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description="Inspect PowerPoint template placeholders")
    parser.add_argument("templates", nargs="+", help="Path(s) to .pptx template file(s)")
    parser.add_argument("-o", "--output", help="Output path: a .json file or a directory (for batch mode)")
    parser.add_argument("-q", "--quiet", action="store_true", help="Suppress human-readable summary")
    args = parser.parse_args()

    results = []
    for template_path in args.templates:
        if not os.path.isfile(template_path):
            print(f"Warning: skipping '{template_path}' (not found)", file=sys.stderr)
            continue

        data = inspect_template(template_path)
        results.append(data)

        if not args.quiet:
            print_summary(data)

    if not results:
        print("Error: no valid template files found", file=sys.stderr)
        sys.exit(1)

    # Output handling
    if args.output:
        output_path = Path(args.output)

        if len(results) == 1 and not output_path.is_dir():
            # Single file output
            output_path.parent.mkdir(parents=True, exist_ok=True)
            with open(output_path, "w") as f:
                json.dump(results[0], f, indent=2)
            print(f"Written to {output_path}", file=sys.stderr)

        else:
            # Batch: one JSON per template in the output directory
            output_path.mkdir(parents=True, exist_ok=True)
            for data in results:
                stem = Path(data["file"]).stem
                out_file = output_path / f"{stem}.json"
                with open(out_file, "w") as f:
                    json.dump(data, f, indent=2)
                print(f"Written to {out_file}", file=sys.stderr)
    else:
        # Print to stdout
        output = results[0] if len(results) == 1 else results
        print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
