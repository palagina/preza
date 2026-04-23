---
name: ai-structured-output-gemini
description: Enforce schema-driven Gemini prompts and deterministic JSON parsing for slide generation.
level: molecule
composedFrom:
- backend-express-api-contracts
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# AI Structured Output Gemini

## Scope

Producing deterministic structured outputs from Gemini for downstream slide generation pipelines.

Covers:
- Prompt schema constraints
- JSON-only responses
- Parse and validation behavior
- Retry and fallback policy

## Preconditions

- API contract for generated payload is defined
- Server-side Gemini integration exists
- Validator for output schema exists

## Signals

- Model returns markdown instead of JSON
- Slide parsing fails at runtime
- Fields are missing or malformed
- Output shape drifts between model versions

## Rules

1. Define output schema before writing the prompt.
2. Instruct model to return JSON only, never markdown.
3. Reject responses containing code fences or prose wrappers.
4. Validate model output against schema before use.
5. Retry with stricter instructions after validation failure.
6. Cap retry attempts and return typed fallback errors.
7. Track parse-failure rates per model version.
8. Keep prompt templates versioned and immutable per release.
9. Never execute model output as code.
10. Log sanitized invalid payload samples for debugging.

## Patterns

```ts
const modelText = await runGemini(prompt);
const parsed = JSON.parse(modelText);
const result = slideSchema.safeParse(parsed);
if (!result.success) throw new Error("E_MODEL_SCHEMA_MISMATCH");
```

## Anti-Patterns

- ❌ Free-form prompt outputs -> ✅ Explicit schema-constrained outputs
- ❌ Best-effort parsing -> ✅ Strict validation before downstream usage
- ❌ Unlimited retries -> ✅ Bounded retries with typed failures
