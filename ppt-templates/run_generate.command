#!/bin/bash
# Double-click this file in Finder to generate the presentation outside VS Code.
# Output: output.pptx in the same directory.

cd "$(dirname "$0")"

VENV="/tmp/pptx-env"
PAYLOAD="test_payload.json"
OUTPUT="output.pptx"

# Activate virtual environment
if [ -f "$VENV/bin/activate" ]; then
    source "$VENV/bin/activate"
else
    echo "ERROR: Virtual environment not found at $VENV"
    echo "Run: python3 -m venv /tmp/pptx-env && source /tmp/pptx-env/bin/activate && pip install -r requirements.txt"
    read -p "Press Enter to close..."
    exit 1
fi

echo "Generating presentation from $PAYLOAD..."
python generate.py --input "$PAYLOAD" --output "$OUTPUT"

if [ $? -eq 0 ]; then
    echo ""
    echo "Done! Output saved to: $(pwd)/$OUTPUT"
    open "$OUTPUT" 2>/dev/null || echo "(Could not auto-open — open $OUTPUT manually)"
else
    echo ""
    echo "ERROR: Generation failed. Check the output above."
fi

read -p "Press Enter to close..."
