# Backend Plan: Standard PowerPoint Layouts

## Goal

Enable users to select a familiar PowerPoint layout/template from a dropdown, while reducing custom slide design logic per theme and per slide type.

## Current State

- The backend (Node/Express on Render) generates structured slide JSON via Gemini 2.5 Flash Lite.
- The frontend creates PPTX files with PptxGenJS and custom layout rendering (4 themes, 10 layout types).
- Each theme defines master slides with programmatic decorations (shapes, gradients, ellipses).
- Stock images are fetched from Pexels API on the backend and returned as base64.
- This approach is costly to maintain because each theme and layout combination requires manual styling logic in `themes.ts` and `PowerPointGenerator`.

## Decision

Move final PPT generation to a backend template engine that can open real .pptx templates and fill native placeholders.

Recommended implementation:

- Keep Node backend for auth, limits, orchestration, and Gemini calls.
- Add python-pptx generation as a subprocess first (Phase 1-2), extract to a separate service only if latency requires it (Phase 4+).
- Frontend sends selected template id + text content; backend handles everything else.
- Template `.pptx` files are bundled in the repo under `ppt-templates/`.

## Target Architecture

### Phase 1-3: Subprocess Model (simpler)

1. Frontend
   - User selects template from dropdown (replaces current theme dropdown).
   - Frontend sends: text content, selected template id, optional images.

2. Node Backend
   - Validates request and calls Gemini for slide JSON (unchanged).
   - Fetches Pexels images as base64 (unchanged — this already happens on the backend).
   - Attaches `imageData` base64 to each slide that needs it (unchanged).
   - Passes the complete slide array (with images already embedded per-slide) to the Python script via stdin.
   - Returns generated `.pptx` as a download (binary response or presigned URL).
   - **No changes needed to Pexels/image fetching code** — it stays in `server.js` as-is.

3. Python Script (`ppt-templates/generate.py`)
   - Reads JSON payload from stdin (slides, images as base64, templateId).
   - Opens the matching template `.pptx` file.
   - Maps each slide to template layout placeholder set.
   - Injects title, bullets, quotes, numbers, images, and speaker notes.
   - Writes `.pptx` bytes to stdout.

### Phase 4+: Separate Service (if needed)

- Extract Python script into a standalone Flask/FastAPI microservice.
- Deploy as a second Render service.
- Node calls it via HTTP instead of subprocess.
- Only do this if subprocess latency exceeds ~5 seconds or concurrent generation becomes a bottleneck.

## Phased Plan

### Phase 0: Discovery and Template Contract (2-3 days)

1. Select 3-5 base templates to support first (for example: Corporate, Modern, Education, Sales).
   - **Create templates from scratch in PowerPoint** (View → Slide Master). This is the recommended approach:
     - Full control over placeholder positions, naming, and indices.
     - No licensing or attribution concerns — you own the files.
     - Predictable structure that works cleanly with python-pptx.
     - Your existing 4 theme color palettes (corporate, modern, creative, nordic) can be recreated as `.pptx` masters.
   - Alternative free sources (if you want pre-designed visuals):
     - [SlidesCarnival](https://www.slidescarnival.com/) — CC BY 4.0, free for commercial use with attribution.
     - [Google Slides templates](https://docs.google.com/presentation) — export as `.pptx`, free to use.
   - **Do NOT use** Microsoft's built-in templates from PowerPoint or templates.office.com — they are licensed for personal use by Office license holders, not for redistribution in apps.
   - Template files are small (~100-500KB each without images). Bundle them directly in the repo under `ppt-templates/templates/`. No cloud storage needed until you have 50+ templates.
   - Each template should define 7 layouts matching your slide types:
     1. **Title Slide** → `title_slide` (title + subtitle)
     2. **Title and Content** → `bullet_points`, `bullet_points_half`, `conclusion`, `big_number` (title + body)
     3. **Two Content** → `two_column` (title + left body + right body)
     4. **Section Header** → `questions` (title only, centered)
     5. **Blank** → `image_full` (empty — image and overlay added programmatically)
     6. **Picture with Caption** → `image_text` (title + picture placeholder + body)
     7. **Quote** → `quote` (quote text + attribution)
2. **Run the introspection script** on each template to auto-discover placeholders:
   ```bash
   # Install dependencies
   pip install -r ppt-templates/requirements.txt

   # Inspect a single template → print JSON to stdout
   python ppt-templates/inspect_template.py templates/corporate.pptx

   # Batch inspect all templates → write one JSON per template
   python ppt-templates/inspect_template.py templates/*.pptx -o ppt-templates/mappings/
   ```
   The script (`ppt-templates/inspect_template.py`) outputs every layout's placeholders with idx, name, type, position, and size — no guessing needed.
3. **Generate a visual debug PPTX** to confirm placeholder positions in PowerPoint:
   ```bash
   python ppt-templates/debug_template.py templates/corporate.pptx
   # → creates templates/corporate_DEBUG.pptx
   # Open in PowerPoint to see each placeholder labeled with its idx, type, name, and dimensions
   ```
   The debug script (`ppt-templates/debug_template.py`) creates one slide per layout with every placeholder filled with red metadata text.
4. Define layout contract by template (using data from step 2):
   - title (placeholder 0 = title)
   - title_and_content (placeholder 0 = title, placeholder 1 = body)
   - two_content (placeholder 0 = title, placeholder 1 = left body, placeholder 2 = right body)
   - section_header (placeholder 0 = title, placeholder 1 = subtitle)
   - blank (for image_full — image inserted at known coordinates)
   - quote (placeholder 0 = quote text, placeholder 1 = attribution)
   - closing (placeholder 0 = title)
4. Define placeholder mapping schema JSON per template:
   ```json
   {
     "templateId": "corporate_clean_v1",
     "file": "corporate_clean_v1.pptx",
     "layouts": {
       "title_slide": { "layoutIndex": 0, "title": 0, "subtitle": 1 },
       "bullet_points": { "layoutIndex": 1, "title": 0, "body": 1 },
       "two_column": { "layoutIndex": 5, "title": 0, "left": 1, "right": 2 },
       "image_full": { "layoutIndex": 6, "title": 0, "image": { "left": 0, "top": 0, "width": "100%", "height": "100%" } },
       "quote": { "layoutIndex": 3, "quote": 0, "attribution": 1 },
       "big_number": { "layoutIndex": 1, "title": 0, "body": 1 },
       "conclusion": { "layoutIndex": 1, "title": 0, "body": 1 },
       "questions": { "layoutIndex": 2, "title": 0 }
     }
   }
   ```
5. Freeze v1 payload format between Node and Python.
6. Map current Gemini output layout types to template layout types:
   - `title_slide` → template title layout
   - `bullet_points` / `bullet_points_half` → template title_and_content layout
   - `two_column` → template two_content layout
   - `quote` → template quote layout (or title_and_content with styling)
   - `big_number` → template title_and_content (number as title, label as body)
   - `image_text` → template title_and_content + image positioned programmatically
   - `image_full` → template blank layout + full-bleed image
   - `conclusion` → template title_and_content
   - `questions` → template section_header

Deliverable: Template contract document, placeholder map JSONs, introspection script.

## Template Creation Guide

### Should slide types stay the same?

**Yes — keep the same 9 slide types.** Gemini is already trained (via your system prompt) to output these layout names, and they cover all common presentation needs. The template approach doesn't change *what* layouts exist — it changes *how* they're rendered (from programmatic PptxGenJS code to native PowerPoint template placeholders).

Current slide types and what each template must support:

| Slide Type | Purpose | Content Expected | Template Layout Needed |
|------------|---------|------------------|------------------------|
| `title_slide` | Opening/cover slide | title + optional subtitle (content[0]) | **Title Slide** |
| `bullet_points` | Lists of points (most common) | title + content[] (4-6 strings) | **Title and Content** |
| `bullet_points_half` | Compact list variant | title + content[] (same as bullet_points) | **Title and Content** (same layout) |
| `two_column` | Side-by-side comparison | title + content[] split into two halves | **Two Content** |
| `quote` | Impactful statement | content[0] = quote text, content[1] = author | **Custom: Quote** (or Title and Content styled) |
| `big_number` | Key statistic | content[0] = number, content[1] = label, content[2] = description | **Custom: Big Number** (or Title and Content styled) |
| `image_text` | Image + bullet points | title + image (left) + content[] (right) | **Custom: Picture with Caption** |
| `image_full` | Full-bleed image | title overlay + full-slide image | **Blank** (image inserted programmatically) |
| `conclusion` | Summary | title + content[] (3-4 bullet points) | **Title and Content** (same as bullet_points) |
| `questions` | Q&A closing | title only ("Questions?") | **Section Header** |

### How to ensure content matches the slide

The key challenge: Gemini generates content (title, content[], images) and assigns a `layout` type. The Python generator must map each layout type to the correct template layout and fill the right placeholders. Here's how it stays in sync:

1. **Gemini output format is unchanged** — it still produces `{ layout, title, content[], imageData, speakerNotes }`. No prompt changes needed.

2. **The mapping JSON bridges Gemini → template** — each template's mapping file tells the generator: "for layout `bullet_points`, use template layout index 1, put title in placeholder idx 0, put content in placeholder idx 1."

3. **Content validation in `generate.py`:**
   - If `content[]` has more items than fit, truncate with "..." or split across slides.
   - If `content[]` is empty, fill placeholder with a space (PowerPoint shows blank, not an error).
   - If a layout type isn't in the mapping, fall back to `bullet_points` layout (title + body).

4. **Font sizing** — unlike current PptxGenJS code that does pixel-level font adaptation, python-pptx templates handle this with PowerPoint's **auto-fit text** feature (`MSO_AUTO_SIZE.TEXT_TO_FIT_SHAPE`), which shrinks text automatically when it overflows. This eliminates most of your adaptive font size logic.

### Step-by-step: Creating a template in PowerPoint

#### Prerequisites
- Microsoft PowerPoint **desktop** app (Mac or Windows — the web version doesn't have full Slide Master editing)
- Your theme color hex codes ready (e.g., from `themes.ts`)
- The introspection script installed: `pip install -r ppt-templates/requirements.txt`

---

#### Step 1: Open Slide Master view

1. Open PowerPoint
2. **File → New → Blank Presentation**
3. **View** tab (top menu bar) → click **Slide Master**
4. The left sidebar now shows a hierarchy:
   - **Top slide** (larger thumbnail) = the **Slide Master** (parent — global styles)
   - **Below** = individual **Slide Layouts** (children — what you'll customize)

> You're now in Slide Master editing mode. Everything you do here affects all slides using these layouts.

---

#### Step 2: Set theme colors

1. Click the **top-level Slide Master** (the large thumbnail at the top of the sidebar)
2. In the **Slide Master** tab in the ribbon, click **Colors** → scroll to bottom → **Customize Colors...**
3. A dialog opens with 12 color slots. Set these to match your theme:

   | Color Slot | Map to | Example (Corporate theme) |
   |------------|--------|--------------------------|
   | Text/Background - Dark 1 | `text` color | `#172B4D` |
   | Text/Background - Light 1 | `background` color | `#FFFFFF` |
   | Text/Background - Dark 2 | darker shade of primary | `#0A1929` |
   | Text/Background - Light 2 | light gray for subtle backgrounds | `#DFE1E6` |
   | Accent 1 | `primary` color | `#0052CC` |
   | Accent 2 | `secondary` color | `#00B8D9` |
   | Accent 3 | `accent` color | `#0052CC` |
   | Accent 4-6 | variations or leave defaults | — |
   | Hyperlink | your accent or primary | `#0052CC` |

4. Name it (e.g., "Preza Corporate") → click **Save**

---

#### Step 3: Set theme fonts

1. Still on the top-level Slide Master
2. **Slide Master** tab → **Fonts** → scroll to bottom → **Customize Fonts...**
3. Set:
   - **Heading font**: your theme's heading font (e.g., "Segoe UI" for Corporate, "Helvetica Neue" for Modern)
   - **Body font**: your theme's body font (e.g., "Segoe UI" for Corporate, "Arial" for Modern)
4. Name it (e.g., "Preza Corporate Fonts") → click **Save**

---

#### Step 4: Clean the master slide

1. Still on the **top-level Slide Master** (the big one)
2. Remove any footer placeholders, date placeholders, or slide number placeholders you don't want:
   - Click each one → press **Delete**
3. If you want a subtle decoration (e.g., a thin accent line at the bottom, a logo), add it here — it will appear on ALL layouts

---

#### Step 5: Delete all default layouts

1. In the sidebar, you'll see ~11 default layouts under the master
2. **Select all of them**: click the first layout, hold **Shift**, click the last layout
3. **Right-click → Delete Layout**
4. PowerPoint may prevent deleting one (the one in use) — that's fine, you'll replace it
5. You should have just the master slide (and maybe one layout) remaining

---

#### Step 6: Create Layout 1 — Title Slide

This is for your `title_slide` type (opening/cover slide).

1. **Slide Master** tab → **Insert Layout** (creates a new empty layout)
2. Right-click the new layout in sidebar → **Rename Layout** → type `Title Slide`
3. **Set background**: Right-click the slide area → **Format Background...**
   - Select **Solid fill**
   - Color: your `primary` color (e.g., `#0052CC` for Corporate, `#1A1A2E` for Modern)
4. **Add Title placeholder**:
   - **Slide Master** tab → **Insert Placeholder** → **Text**
   - Draw a rectangle in the center of the slide
   - Position & size (right-click placeholder → **Size and Position**):
     - Left: `1.0"`, Top: `2.0"`, Width: `8.0"`, Height: `2.0"`
   - Select the text inside → set:
     - Font size: **60 pt**
     - Bold: **Yes**
     - Color: **White**
     - Alignment: **Center**
   - Right-click placeholder → **Format Shape** → **Text Box**:
     - Vertical alignment: **Middle**
     - Autofit: **Shrink text on overflow**
5. **Add Subtitle placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `1.0"`, Top: `4.2"`, Width: `8.0"`, Height: `1.0"`
   - Font size: **24 pt**, Color: **White**, Alignment: **Center**
   - Autofit: **Shrink text on overflow**

---

#### Step 7: Create Layout 2 — Title and Content

This is your **workhorse** — used for `bullet_points`, `bullet_points_half`, `conclusion`, and `big_number`.

1. **Insert Layout** → Rename to `Title and Content`
2. **Background**: leave as default (white/light) or set a subtle background color
3. **Add Title placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `0.5"`, Top: `0.3"`, Width: `9.0"`, Height: `1.0"`
   - Font: **32 pt**, **Bold**, Color: your `text` color (e.g., `#172B4D`)
   - Alignment: **Left**
   - Vertical alignment: **Bottom** (puts title near the underline)
4. **Optional — accent underline**:
   - **Insert** tab → **Shapes** → **Line**
   - Draw a short horizontal line below the title
   - Position: Left: `0.5"`, Top: `1.4"`, Width: `3.0"`
   - Color: your `accent` color, Weight: **2 pt**
5. **Add Body/Content placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `0.5"`, Top: `1.7"`, Width: `9.0"`, Height: `5.0"`
   - Font: **18 pt**, Color: your `text` color
   - Alignment: **Left**
   - Right-click → **Format Shape** → **Text Box**:
     - Autofit: **Shrink text on overflow** ← very important!
     - Internal margins: Left `0.1"`, Top `0.1"`
   - Set bullet style if desired (Home tab → Bullets → choose a style)

---

#### Step 8: Create Layout 3 — Two Content

For `two_column` slides (comparisons, pros/cons).

1. **Insert Layout** → Rename to `Two Content`
2. **Add Title placeholder** (same as Layout 2):
   - Position: Left: `0.5"`, Top: `0.3"`, Width: `9.0"`, Height: `1.0"`
   - Font: **32 pt**, Bold, Left aligned
3. **Add Left Content placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `0.5"`, Top: `1.7"`, Width: `4.2"`, Height: `5.0"`
   - Font: **16 pt**, Autofit: **Shrink text on overflow**
4. **Add Right Content placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `5.3"`, Top: `1.7"`, Width: `4.2"`, Height: `5.0"`
   - Font: **16 pt**, Autofit: **Shrink text on overflow**
5. **Optional — vertical divider**:
   - **Insert** → **Shapes** → **Line**
   - Draw vertically between the two columns
   - Position: Left: `5.0"`, Top: `1.7"`, Height: `5.0"`
   - Color: light gray (`#E0E0E0`), Weight: **1 pt**, Dash type: **Dash**

---

#### Step 9: Create Layout 4 — Section Header

For `questions` slide ("Questions?" / "Вопросы?").

1. **Insert Layout** → Rename to `Section Header`
2. **Background**: your `primary` color or keep white
3. **Add Title placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `1.0"`, Top: `2.5"`, Width: `8.0"`, Height: `2.0"`
   - Font: **48 pt**, **Bold**
   - Color: **White** (if dark background) or your `primary` color (if light background)
   - Alignment: **Center**
   - Vertical alignment: **Middle**
4. No body placeholder needed — this layout only shows a title

---

#### Step 10: Create Layout 5 — Blank

For `image_full` slides. The Python generator adds everything programmatically.

1. **Insert Layout** → Rename to `Blank`
2. **Delete ALL placeholders** on this layout (select each → Delete)
3. **Background**: leave white (will be covered by the full-bleed image anyway)
4. This layout should be completely empty — no placeholders, no shapes, nothing

---

#### Step 11: Create Layout 6 — Picture with Caption

For `image_text` slides (image on left, bullet points on right).

1. **Insert Layout** → Rename to `Picture with Caption`
2. **Add Title placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `0.5"`, Top: `0.3"`, Width: `9.0"`, Height: `1.0"`
   - Font: **32 pt**, Bold
3. **Add Picture placeholder**:
   - **Insert Placeholder** → **Picture** (important: choose Picture, not Text!)
   - Position: Left: `0.5"`, Top: `1.7"`, Width: `4.5"`, Height: `4.5"`
   - This creates a placeholder that accepts image data
4. **Add Text/Body placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `5.5"`, Top: `1.7"`, Width: `4.0"`, Height: `4.5"`
   - Font: **16 pt**
   - Autofit: **Shrink text on overflow**
   - Set bullet style

> **Important**: Make sure you use **Insert Placeholder → Picture** (not a Content or Text placeholder) for the image area. This is what python-pptx uses to insert images into the correct spot.

---

#### Step 12: Create Layout 7 — Quote

For `quote` slides (impactful statement with attribution).

1. **Insert Layout** → Rename to `Quote`
2. **Background**: Right-click → Format Background → Solid fill → your `primary` color (dark)
3. **Optional — decorative quote mark**:
   - **Insert** → **Text Box** → type a large `"` character
   - Font: **120 pt**, Color: White with **70% transparency**
   - Position: Left: `0.5"`, Top: `0.5"`
   - This is purely decorative
4. **Add Quote Text placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `1.5"`, Top: `2.0"`, Width: `7.0"`, Height: `3.0"`
   - Font: **36 pt**, **Italic**, Color: **White**
   - Alignment: **Center**
   - Vertical alignment: **Middle**
   - Autofit: **Shrink text on overflow**
5. **Add Attribution placeholder**:
   - **Insert Placeholder** → **Text**
   - Position: Left: `1.5"`, Top: `5.2"`, Width: `7.0"`, Height: `0.6"`
   - Font: **20 pt**, Color: **White** (slightly transparent if possible)
   - Alignment: **Center**

---

#### Step 13: Verify layout order

The order of layouts in the sidebar matters — it determines the `layoutIndex` in your mapping JSON.

1. Look at the sidebar (still in Slide Master view)
2. Your layouts should be in this order from top to bottom:
   ```
   [Master Slide]        ← top (parent, not a layout)
   0 - Title Slide       ← title_slide
   1 - Title and Content ← bullet_points, conclusion, big_number
   2 - Two Content       ← two_column
   3 - Section Header    ← questions
   4 - Blank             ← image_full
   5 - Picture w/ Caption← image_text
   6 - Quote             ← quote
   ```
3. To reorder: **drag layouts up/down** in the sidebar
4. **Write down the final order** — you'll need it for the mapping JSON

---

#### Step 14: Close and save

1. **Slide Master** tab → click **Close Master View**
2. You'll be back in normal view with one blank slide
3. **Delete that blank slide** (right-click → Delete Slide) — the template should have zero slides
4. **File → Save As** → navigate to `ppt-templates/templates/`
5. Save as `corporate_v1.pptx` (or your template name)
6. File format: **PowerPoint Presentation (.pptx)** (not .potx)

> Save as `.pptx`, not `.potx` (template format). python-pptx works with `.pptx` files.

---

#### Step 15: Validate with scripts

```bash
# Go to project root
cd /path/to/Preza

# Inspect — dumps all placeholder indices as JSON
python ppt-templates/inspect_template.py ppt-templates/templates/corporate_v1.pptx

# Debug — generates a visual verification file
python ppt-templates/debug_template.py ppt-templates/templates/corporate_v1.pptx
# → creates corporate_v1_DEBUG.pptx
```

**What to check in the inspect output:**
```
[0] "Title Slide" — 2 placeholder(s)
    idx= 0  type=TITLE          name="Title 1"
    idx= 1  type=SUBTITLE       name="Subtitle 2"

[1] "Title and Content" — 2 placeholder(s)
    idx= 0  type=TITLE          name="Title 1"
    idx= 1  type=BODY           name="Content Placeholder 2"

[2] "Two Content" — 3 placeholder(s)
    idx= 0  type=TITLE          name="Title 1"
    idx= 1  type=BODY           name="Content Placeholder 2"
    idx= 2  type=BODY           name="Content Placeholder 3"

[3] "Section Header" — 1 placeholder(s)
    idx= 0  type=TITLE          name="Title 1"

[4] "Blank" — 0 placeholder(s)

[5] "Picture with Caption" — 3 placeholder(s)
    idx= 0  type=TITLE          name="Title 1"
    idx= 1  type=PICTURE        name="Picture Placeholder 2"
    idx= 2  type=BODY           name="Text Placeholder 3"

[6] "Quote" — 2 placeholder(s)
    idx= 0  type=BODY           name="Text Placeholder 1"
    idx= 1  type=BODY           name="Text Placeholder 2"
```

**Common issues and fixes:**
- **Wrong placeholder type**: If a Picture placeholder shows as BODY, delete it and re-insert using **Insert Placeholder → Picture**
- **Extra placeholders**: Footer, date, or slide number placeholders inherited from master — delete them from the layout
- **Missing placeholder**: Go back to Slide Master view, click the layout, add the missing placeholder
- **Wrong idx numbers**: That's fine — just use the actual idx values in your mapping JSON. The numbers don't need to be sequential

Open the `_DEBUG.pptx` in PowerPoint to **visually confirm** every placeholder shows its red label in the right position.

---

#### Step 16: Create the mapping JSON

Take the idx values from the inspect output and create `ppt-templates/mappings/corporate_v1.json`:

```json
{
  "templateId": "corporate_v1",
  "file": "corporate_v1.pptx",
  "layouts": {
    "title_slide": {
      "layoutIndex": 0,
      "title": 0,
      "subtitle": 1
    },
    "bullet_points": {
      "layoutIndex": 1,
      "title": 0,
      "body": 1
    },
    "bullet_points_half": {
      "layoutIndex": 1,
      "title": 0,
      "body": 1
    },
    "two_column": {
      "layoutIndex": 2,
      "title": 0,
      "left": 1,
      "right": 2
    },
    "questions": {
      "layoutIndex": 3,
      "title": 0
    },
    "image_full": {
      "layoutIndex": 4,
      "programmatic": true
    },
    "image_text": {
      "layoutIndex": 5,
      "title": 0,
      "image": 1,
      "body": 2
    },
    "quote": {
      "layoutIndex": 6,
      "quote": 0,
      "attribution": 1
    },
    "big_number": {
      "layoutIndex": 1,
      "title": 0,
      "body": 1,
      "bigNumberMode": true
    },
    "conclusion": {
      "layoutIndex": 1,
      "title": 0,
      "body": 1
    }
  }
}
```

> **Important**: The `layoutIndex` and placeholder `idx` values above are examples. Replace them with the actual values from your introspection script output.

#### Step 7: Test with a sample payload

```bash
echo '{"templateId":"corporate_v1","slides":[{"layout":"title_slide","title":"Test Presentation","content":["Subtitle here"]},{"layout":"bullet_points","title":"Key Points","content":["First point","Second point","Third point"]}]}' | python ppt-templates/generate.py
```

Open the generated `.pptx` in PowerPoint and verify text appears in the correct placeholders.

### Repeating for additional templates

To create more templates (Modern, Creative, Nordic), repeat Steps 1-7 with different:
- Color schemes (from your existing `themes.ts` palettes)
- Fonts
- Decorative elements (shapes, lines, gradients on the master slide)

The **layout structure stays identical** across all templates — same 7 layouts, same placeholder types, same positions. Only the visual styling changes. This means one mapping JSON structure works for all templates (only the idx values may differ).



1. Create `ppt-templates/` folder structure:
   ```
   ppt-templates/
     templates/
       corporate_clean_v1.pptx
       modern_minimal_v1.pptx
       education_v1.pptx
     mappings/
       corporate_clean_v1.json
       modern_minimal_v1.json
       education_v1.json
     generate.py
     requirements.txt
     inspect_template.py
   ```
2. Implement `generate.py`:
   - Reads JSON payload from stdin: `{ templateId, slides[], images[] }`
   - Loads template and mapping JSON.
   - For each slide:
     - Selects the correct slide layout from the template.
     - Fills title placeholder with `slide.title`.
     - Fills body placeholder with bullet-formatted `slide.content[]`.
     - For image slides: inserts base64 image data into placeholder or at fixed coordinates.
     - Adds `slide.speakerNotes` to the notes slide.
   - Image insertion with aspect-fit (contain) policy, centered in placeholder bounds.
   - Writes `.pptx` bytes to stdout (or to a temp file path passed as argument).
3. Add validation: fail fast with clear error if placeholder index missing from template.
4. Add `requirements.txt`: `python-pptx>=0.6.21, Pillow>=10.0`.

Deliverable: Working Python script that generates a `.pptx` for one template from JSON stdin.

### Phase 2: Node Integration (2-3 days)

1. Add new endpoint or mode to existing `/api/generate`:
   ```
   POST /api/generate  { mode: "template", templateId: "...", text: "...", images: [...] }
   ```
2. After Gemini returns slide JSON and Pexels images are fetched:
   - Build the Python payload: `{ templateId, slides: parsedResponse.slides, images: base64Array }`.
   - Call `child_process.execFile('python3', ['ppt-templates/generate.py'])` with JSON on stdin.
   - Read stdout as a Buffer (the `.pptx` bytes).
   - Return as `application/vnd.openxmlformats-officedocument.presentationml.presentation` with `Content-Disposition: attachment`.
3. Add `mode: "template" | "legacy"` feature flag.
   - `"legacy"`: existing flow (return JSON, frontend generates PPTX).
   - `"template"`: backend generates PPTX, returns binary.
4. Keep existing flow as default fallback if Python fails.
5. Add timeout (30s) and process cleanup for the subprocess.
6. Log subprocess timing, exit code, stderr.
7. Ensure Python 3.9+ is available on Render (add to `render.yaml` or use a Docker build).

Deliverable: Node can generate PPT via Python subprocess with graceful fallback to legacy mode.

### Phase 3: Frontend Dropdown and Download Flow (2-3 days)

1. Replace theme dropdown with template dropdown.
   - Fetch available templates from a new `GET /api/templates` endpoint (returns id, name, thumbnail URL).
   - Show template previews/thumbnails if possible.
2. When `mode: "template"` is selected:
   - POST to `/api/generate` with `mode: "template"` and `templateId`.
   - Receive binary `.pptx` response instead of JSON.
   - Trigger browser download from the Blob.
   - Skip local PptxGenJS generation entirely.
3. Keep old theme dropdown behind a feature flag during migration.
4. Add user-friendly errors if template generation fails (fall back to legacy).

Deliverable: User can select a template and download a backend-generated PPTX.

### Phase 4: Coverage Expansion (3-5 days)

1. Add support for all slide layout semantics:
   - bullet lists (bullet_points, bullet_points_half)
   - two-column with optional image
   - big_number (number styled large, label below)
   - quote (italic, centered, with attribution)
   - image_text (image left/right, text beside)
   - image_full (full-bleed image with title overlay)
   - conclusion/questions
2. Map unsupported slide types to nearest template layout with a warning in logs.
3. Add per-template typography overrides (font size scaling based on content length).
4. If subprocess latency > 5s consistently, extract to a separate FastAPI service.

Deliverable: Feature parity for all 10 current layout types across all templates.

### Phase 5: Rollout and Decommission (1-2 days)

1. Start with internal/staging traffic only.
2. Enable template mode for 10%, then 50%, then 100% users.
3. Monitor generation success rate, latency, and file size.
4. Remove legacy PptxGenJS rendering branches from frontend after stable adoption.
5. Remove old `themes.ts` theme definitions.

Deliverable: Template mode fully replaces frontend custom rendering for production users.

## API Contract (v1)

### Template Generation (new)

Request to Node API:

```json
{
  "mode": "template",
  "templateId": "corporate_clean_v1",
  "text": "User's input text or document content...",
  "images": ["data:image/jpeg;base64,..."],
  "themeId": "corporate"
}
```

Response: Binary `.pptx` file download with headers:
```
Content-Type: application/vnd.openxmlformats-officedocument.presentationml.presentation
Content-Disposition: attachment; filename="Market Overview.pptx"
```

### Legacy Mode (unchanged)

Request:
```json
{
  "mode": "legacy",
  "text": "...",
  "images": [...]
}
```

Response (JSON, frontend generates PPTX):
```json
{
  "success": true,
  "slides": [...],
  "theme": {...},
  "themeId": "modern",
  "remaining": { "hourlyLeft": 9, "monthlyLeft": 19 }
}
```

### Internal Python Payload (Node → Python subprocess)

```json
{
  "templateId": "corporate_clean_v1",
  "slides": [
    {
      "layout": "title_and_content",
      "title": "Market Overview",
      "content": ["Point A", "Point B"],
      "speakerNotes": "Talk about market trends...",
      "imageData": null
    }
  ],
  "images": ["base64-encoded-image-data..."]
}
```

### Template List Endpoint

`GET /api/templates`

Response:
```json
{
  "templates": [
    { "id": "corporate_clean_v1", "name": "Corporate Clean", "thumbnail": "/templates/corporate_clean_v1.png" },
    { "id": "modern_minimal_v1", "name": "Modern Minimal", "thumbnail": "/templates/modern_minimal_v1.png" }
  ]
}
```

## Cost Estimation per Presentation

### Gemini AI Generation Cost

Primary model: **Gemini 2.5 Flash Lite**
- Input: $0.075 per 1M tokens
- Output: $0.30 per 1M tokens

Fallback model: **Gemini 2.5 Flash** (used on 503 errors)
- Input: $0.15 per 1M tokens
- Output: $0.60 per 1M tokens

#### Typical text-only generation (~15 slides):

| Component | Tokens | Cost (Flash Lite) |
|-----------|--------|-------------------|
| System prompt | ~3,500-4,000 | $0.00026-$0.00030 |
| User content | ~500-2,000 | $0.00004-$0.00015 |
| **Total input** | **~4,500-6,000** | **~$0.00034-$0.00045** |
| Output JSON (15 slides) | ~4,000-6,000 | ~$0.0012-$0.0018 |
| **Total per generation** | | **~$0.0015-$0.0023** |

#### With user-uploaded images (multimodal):

- Each image ≈ 258 tokens extra input
- 5 images adds ~1,290 tokens → +$0.0001
- Still under **$0.003 per generation**

#### If fallback model triggers (Gemini 2.5 Flash, 2x pricing):

- ~$0.003-$0.005 per generation

### Other Costs

| Service | Cost | Notes |
|---------|------|-------|
| Pexels stock images | Free | Rate-limited, no per-request cost |
| OpenAI moderation (optional) | ~$0.0001 | Only if OPENAI_API_KEY configured |
| Render hosting (Node) | ~$7/mo | Starter plan |
| Render hosting (Python, if separate) | ~$7/mo | Only needed in Phase 4+ |
| MongoDB Atlas | Free tier or ~$9/mo | M0 free cluster sufficient for low volume |

### Summary

| Scenario | Cost per presentation |
|----------|----------------------|
| Text-only, Flash Lite (typical) | **~$0.002** (0.2 cents) |
| With images, Flash Lite | **~$0.003** (0.3 cents) |
| Fallback to Flash | **~$0.005** (0.5 cents) |
| **At scale: 1,000 presentations/month** | **~$2-5/month** |

> The Gemini API cost is negligible. Infrastructure (Render, MongoDB) dominates monthly costs.

## Risks and Mitigations

1. Template placeholder mismatch
   - Mitigation: Build introspection script (Phase 0) to auto-generate mappings. Validate placeholders at startup and fail fast with clear error messages.

2. Python not available on Render
   - Mitigation: Use a Docker-based Render service with both Node and Python installed, or use Render's native Python runtime for a second service.

3. Subprocess overhead and latency
   - Mitigation: Python cold start is ~200-500ms. Template loading should be fast (<100ms for cached files). Total addition ~1-2s per generation. Monitor and extract to HTTP service only if consistently >5s.

4. Large response size (binary PPTX vs JSON)
   - Mitigation: Typical PPTX with images is 2-10MB. Render supports this. Consider streaming the response or using a temp file + presigned URL for very large presentations.

5. Image fit inconsistencies
   - Mitigation: Standardize on "contain" (aspect-fit, centered) for all image placeholders. Use Pillow to calculate dimensions before insertion.

6. Speaker notes lost in migration
   - Mitigation: Explicitly map `speakerNotes` to python-pptx's `slide.notes_slide.notes_text_frame` for every slide.

7. Concurrency under load
   - Mitigation: Subprocess model handles one generation at a time per request. Node's event loop is not blocked (execFile is async). For high concurrency, extract to a service with a worker pool.

## Testing Plan

1. Contract tests for Node <-> Python payload and errors.
2. Golden-file tests: compare generated PPT against expected structure for each template.
3. E2E tests from frontend template selection to file download.
4. Manual QA checklist for PowerPoint desktop and Google Slides compatibility.

## Success Criteria

1. User can choose template from dropdown and get matching output reliably.
2. At least 95% generation success rate in production.
3. Reduced custom layout code in frontend by at least 60%.
4. New template onboarding time under 2 hours per template.

## Immediate Next 3 Tasks

1. Approve v1 template list and naming convention. Source or create 3 initial `.pptx` template files.
2. Build `inspect_template.py` script and generate placeholder mapping JSONs for each template.
3. Implement `generate.py` MVP — accept JSON stdin, produce `.pptx` stdout for one template with title + bullet slides.
