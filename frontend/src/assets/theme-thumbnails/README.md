# Theme thumbnails

These thumbnails are used in the template/layout dropdown in the sidepanel UI.

## Recommended spec

- Aspect ratio: **16:9**
- Suggested source size: **320×180** (2× for a ~160×90 UI render)
- Formats: **PNG** (recommended for screenshots), **SVG** (good for simple vector previews) or **WebP**

## Structure

Store one folder per theme/template id:

- `theme-thumbnails/<templateId>/1.png`
- `theme-thumbnails/<templateId>/2.png`
- `theme-thumbnails/<templateId>/3.png`

When adding a new theme, create `1` / `2` / `3` thumbnails (same extension for all three) and import them in `TemplateSelector.tsx`.
