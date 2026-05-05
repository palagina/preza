---
name: pptx-generation-engine
description: Enforce deterministic slide model validation and stable PowerPoint generation behavior.
level: molecule
composedFrom:
- file-ingestion-pipeline
- ai-structured-output-gemini
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# PPTX Generation Engine

## Scope

Transforming validated slide models into predictable PPTX output across themes and languages.

Covers:
- Slide schema conformance
- Layout safety constraints
- Text overflow handling
- Asset placement consistency

## Preconditions

- Validated slide JSON exists
- Theme registry is loaded
- PptxGenJS integration is available

## Signals

- Exported slides have clipped text
- Generated decks vary nondeterministically
- Images break layout constraints
- Theme switching creates rendering regressions

## Rules

1. Validate slide model before calling PptxGenJS.
2. Enforce max character and bullet limits per layout.
3. Apply deterministic fallback layout for unknown types.
4. Clamp font sizes within tested readability bounds.
5. Preserve image aspect ratio in all placements.
6. Guarantee title and body safe zones.
7. Normalize units and coordinates in one utility module.
8. Include slide-level metadata for diagnostics.
9. Fail fast on invalid asset references.
10. Snapshot-test representative slide outputs per theme.

## Patterns

```ts
for (const slide of deck.slides) {
  const validated = validateSlide(slide);
  const layout = resolveLayoutOrFallback(validated.type);
  renderSlide(pptx, layout, validated, theme);
}
```

## Anti-Patterns

- ❌ Rendering unvalidated slide input -> ✅ Schema validation before render
- ❌ Theme-specific ad-hoc coordinates -> ✅ Shared layout token system
- ❌ Ignoring overflow -> ✅ Explicit truncation or continuation strategy
