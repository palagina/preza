#!/bin/bash
# regenerate_mappings.sh — Regenerate all template mapping files

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=== Regenerating Template Mappings ==="
echo

# Ensure virtual environment is activated
if [[ ! -d ".venv" ]]; then
    echo "Error: Virtual environment not found. Please set up .venv first."
    exit 1
fi

source .venv/bin/activate

# Check for required Python packages
if ! python -c "import pptx" 2>/dev/null; then
    echo "Installing python-pptx..."
    pip install python-pptx
fi

# Process each template
for template in templates/*.pptx; do
    if [[ -f "$template" ]]; then
        basename=$(basename "$template" .pptx)
        # Skip temporary/lock files (starting with ~$)
        if [[ "$basename" =~ ^\~\$ ]]; then
            echo "Skipping temporary file: $basename"
            continue
        fi
        echo "Processing: $basename"
        python extract_layouts.py "$template" --output "mappings/${basename}.json"
        echo
    fi
done

echo "=== Done ==="
echo "Generated mappings in mappings/ directory"
