---
name: file-ingestion-pipeline
description: Standardize secure document and image ingestion with bounded resource usage and deterministic extraction outputs.
level: molecule
composedFrom:
- backend-express-api-contracts
version: 1.0.0
status: stable
lastUpdated: 2026-04-19
---

# File Ingestion Pipeline

## Scope

Ingesting PDF, DOCX, image, and text inputs safely for downstream AI processing.

Covers:
- File type verification
- Size and time limits
- Parser error handling
- Normalized extraction output

## Preconditions

- Upload endpoint exists
- Supported formats are defined
- Parser dependencies are pinned

## Signals

- Parser crashes on malformed files
- Upload latency spikes
- Memory usage grows during conversion
- Unsupported files pass initial checks

## Rules

1. Verify MIME type and magic bytes before parsing.
2. Enforce per-file size and total payload limits.
3. Apply parser-specific timeout and memory guardrails.
4. Normalize extracted output into a single internal schema.
5. Return typed errors for unsupported or corrupted files.
6. Remove temporary artifacts immediately after processing.
7. Never execute embedded scripts or macros.
8. Record extraction metrics by file type.
9. Reject password-protected documents unless explicitly supported.
10. Add fixture tests for valid and malicious samples.

## Patterns

```js
if (!isSupportedFileType(file)) return sendApiError(res, requestId, "E_FILE_TYPE", "Unsupported file type", 415);
if (file.size > MAX_UPLOAD_BYTES) return sendApiError(res, requestId, "E_FILE_SIZE", "File too large", 413);
const extracted = await extractContentWithLimits(file);
```

## Anti-Patterns

- ❌ Extension-only file checks -> ✅ MIME plus signature validation
- ❌ Unbounded parsing runtime -> ✅ Time and memory constraints
- ❌ Raw parser output downstream -> ✅ Normalized extraction schema
