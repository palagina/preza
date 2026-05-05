#!/usr/bin/env python3
"""
extract_layouts.py — Extract layout information from PPTX templates.

This script inspects a PowerPoint template file and generates a JSON mapping
file with layout indices, placeholder information, and positioning data.

Usage:
    python extract_layouts.py templates/navy.pptx
    python extract_layouts.py templates/navy.pptx --output mappings/navy.json
"""

import sys
import json
import argparse
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches


def extract_template_mapping(pptx_path: Path, template_id: str = None) -> dict:
    """
    Extract layout and placeholder information from a PPTX template.
    
    Args:
        pptx_path: Path to the .pptx template file
        template_id: Identifier for the template (defaults to filename without extension)
    
    Returns:
        Dictionary containing template mapping information
    """
    if template_id is None:
        template_id = pptx_path.stem
    
    prs = Presentation(str(pptx_path))
    
    # Extract slide dimensions
    slide_width = prs.slide_width / Inches(1)
    slide_height = prs.slide_height / Inches(1)
    
    mapping = {
        "templateId": template_id,
        "file": f"templates/{pptx_path.name}",
        "slideWidth_in": round(slide_width, 2),
        "slideHeight_in": round(slide_height, 2),
        "layouts": {}
    }
    
    # Process each layout
    for idx, layout in enumerate(prs.slide_layouts):
        layout_name = layout.name
        print(f"Processing layout {idx}: {layout_name}", file=sys.stderr)
        
        # Create a layout key (lowercase, underscores)
        layout_key = layout_name.lower().replace(" ", "_").replace("&", "and")
        
        layout_info = {
            "layoutIndex": idx,
            "layoutName": layout_name,
        }
        
        # Extract placeholder information
        print(f"  Placeholders found: {len(layout.placeholders)}", file=sys.stderr)
        for ph in layout.placeholders:
            ph_type = str(ph.placeholder_format.type)
            ph_idx = ph.placeholder_format.idx
            
            # Calculate position in inches
            left = ph.left / Inches(1) if ph.left else 0
            top = ph.top / Inches(1) if ph.top else 0
            width = ph.width / Inches(1) if ph.width else 0
            height = ph.height / Inches(1) if ph.height else 0
            
            ph_info = {
                "idx": ph_idx,
                "type": ph_type,
                "left": round(left, 2),
                "top": round(top, 2),
                "width": round(width, 2),
                "height": round(height, 2)
            }
            
            # Determine placeholder role based on type and position
            ph_name = None
            if "TITLE" in ph_type or "CENTER_TITLE" in ph_type:
                if layout_key.startswith("title_slide") or layout_key == "title_slide":
                    ph_name = "title"
                elif "section" in layout_key:
                    ph_name = "title"
                else:
                    ph_name = "title"
            elif "SUBTITLE" in ph_type:
                ph_name = "subtitle"
            elif "OBJECT" in ph_type or "BODY" in ph_type:
                # Try to determine if this is left/right or body
                if "two_content" in layout_key or "comparison" in layout_key:
                    # Check x position to determine left vs right
                    if left < slide_width / 2:
                        if "comparison" in layout_key and top < 2.5:
                            ph_name = "left_header"
                        elif "comparison" in layout_key:
                            ph_name = "left_body"
                        else:
                            ph_name = "left"
                    else:
                        if "comparison" in layout_key and top < 2.5:
                            ph_name = "right_header"
                        elif "comparison" in layout_key:
                            ph_name = "right_body"
                        else:
                            ph_name = "right"
                elif "content_with_caption" in layout_key:
                    # OBJECT is the main content area, BODY is the caption text area
                    if "OBJECT" in ph_type:
                        ph_name = "content"
                    else:
                        ph_name = "body"
                else:
                    # Default to body
                    if ph_name is None:
                        ph_name = "body"
            elif "PICTURE" in ph_type:
                ph_name = "image"
            elif ph_idx == 10:  # Special case for big_number layouts
                ph_name = "number"
            
            # Add placeholder info if we identified it
            if ph_name:
                # Check if this placeholder name already exists
                if ph_name in layout_info and ph_name != "body":
                    # If duplicate, try to differentiate
                    if "content" not in layout_info:
                        layout_info["content"] = ph_info
                    else:
                        layout_info[f"{ph_name}_{ph_idx}"] = ph_info
                else:
                    layout_info[ph_name] = ph_info
                
                print(f"    [{ph_idx}] {ph_type} -> {ph_name}", file=sys.stderr)
            else:
                print(f"    [{ph_idx}] {ph_type} (unmapped)", file=sys.stderr)
        
        # Special handling for known layouts
        if "big_number" in layout_key:
            # Ensure correct mapping for big_number
            # title (idx 0), number (idx 10), subtitle (idx 2)
            for ph in layout.placeholders:
                ph_idx = ph.placeholder_format.idx
                if ph_idx == 10:
                    layout_info["number"] = {
                        "idx": ph_idx,
                        "type": str(ph.placeholder_format.type),
                        "left": round(ph.left / Inches(1), 2),
                        "top": round(ph.top / Inches(1), 2),
                        "width": round(ph.width / Inches(1), 2),
                        "height": round(ph.height / Inches(1), 2)
                    }
                elif ph_idx == 2 and "subtitle" not in layout_info:
                    layout_info["subtitle"] = {
                        "idx": ph_idx,
                        "type": str(ph.placeholder_format.type),
                        "left": round(ph.left / Inches(1), 2),
                        "top": round(ph.top / Inches(1), 2),
                        "width": round(ph.width / Inches(1), 2),
                        "height": round(ph.height / Inches(1), 2)
                    }
        
        # Add special flags
        if "quote" in layout_key:
            layout_info["styledInCode"] = True
        
        mapping["layouts"][layout_key] = layout_info
    
    return mapping


def main():
    parser = argparse.ArgumentParser(
        description="Extract layout information from a PPTX template."
    )
    parser.add_argument("template", help="Path to the .pptx template file")
    parser.add_argument("--output", "-o", help="Output JSON file path (default: mappings/<name>.json)")
    parser.add_argument("--template-id", help="Template ID (default: filename without extension)")
    args = parser.parse_args()
    
    template_path = Path(args.template)
    
    if not template_path.exists():
        print(f"Error: Template file not found: {template_path}", file=sys.stderr)
        sys.exit(1)
    
    # Extract mapping
    template_id = args.template_id or template_path.stem
    mapping = extract_template_mapping(template_path, template_id)
    
    # Determine output path
    if args.output:
        output_path = Path(args.output)
    else:
        output_path = Path(__file__).parent / "mappings" / f"{template_id}.json"
    
    # Ensure output directory exists
    output_path.parent.mkdir(parents=True, exist_ok=True)
    
    # Write mapping
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(mapping, f, indent=2)
    
    print(f"\nMapping written to: {output_path}", file=sys.stderr)
    print(f"Layouts extracted: {len(mapping['layouts'])}", file=sys.stderr)


if __name__ == "__main__":
    main()
