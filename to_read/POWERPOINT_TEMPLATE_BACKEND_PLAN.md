# Backend Plan: Standard PowerPoint Layouts

## Goal

Enable users to select a familiar PowerPoint layout/template from a dropdown, while reducing custom slide design logic per theme and per slide type.

## Current State

- The backend generates structured slide JSON only.
- The frontend creates PPTX files with PptxGenJS and custom layout rendering.
- This approach is costly to maintain because each theme and layout combination requires manual styling logic.

## Decision

Move final PPT generation to a backend template engine that can open real .pptx templates and fill native placeholders.

Recommended implementation:

- Keep Node backend for auth, limits, orchestration.
- Add a small Python service using python-pptx for template-based generation.
- Frontend sends selected template id + structured slides.

## Target Architecture

1. Frontend
- User selects template from dropdown.
- Frontend sends: text content, selected template id, optional images.

2. Node Backend
- Validates request.
- Calls Python PPT service with normalized slide payload.
- Stores metadata and returns generated file or download URL.

3. Python PPT Service
- Opens template .pptx file.
- Maps each slide to template layout placeholder set.
- Injects title, bullets, quotes, numbers, and images.
- Returns generated .pptx bytes.

## Phased Plan

### Phase 0: Discovery and Template Contract (1-2 days)

1. Select 3-5 base templates to support first (for example: Corporate, Modern, Education, Sales).
2. Define layout contract by template:
- title
- title_and_content
- two_content
- section_header
- quote
- closing
3. Define placeholder mapping schema (title placeholder id, body placeholder id, image placeholder id).
4. Freeze v1 payload format between Node and Python services.

Deliverable: Template contract document and placeholder map JSON.

### Phase 1: Python Generator MVP (2-4 days)

1. Create new service folder (example: ppt-service/).
2. Build endpoint:
- POST /generate-from-template
3. Implement:
- template loading by templateId
- slide creation by layout type
- text placeholder insertion
- bullet formatting
- image insertion with aspect-fit crop policy
4. Add validation and clear errors for missing placeholders.

Deliverable: Working API that returns a generated .pptx for one template.

### Phase 2: Node Integration (1-2 days)

1. Add internal client in Node backend to call Python endpoint.
2. Add a new generation mode flag:
- mode: "template" | "legacy"
3. Keep existing flow as fallback.
4. Log service timing and failures.

Deliverable: Node can generate PPT using the template service with graceful fallback.

### Phase 3: Frontend Dropdown and Request Contract (1-2 days)

1. Add template dropdown in UI.
2. Send selected template id to backend.
3. Add user-friendly errors if selected template is unavailable.
4. Keep old theme dropdown behind a feature flag during migration.

Deliverable: User can select template and receive PPT generated from standard layout style.

### Phase 4: Coverage Expansion (3-5 days)

1. Add support for all existing slide semantics:
- bullet lists
- two-column
- big-number
- quote
- image-text
- conclusion/questions
2. Map unsupported slide types to nearest template layout.
3. Add per-template typography and color overrides (optional).

Deliverable: Feature parity for core presentation scenarios.

### Phase 5: Rollout and Decommission (1-2 days)

1. Start with internal/staging traffic only.
2. Enable template mode for 10%, then 50%, then 100% users.
3. Monitor generation success rate and latency.
4. Remove legacy rendering branches after stable adoption.

Deliverable: Template mode fully replaces frontend custom rendering for production users.

## API Contract (v1)

Request to Node API:

```json
{
  "mode": "template",
  "templateId": "corporate_clean_v1",
  "slides": [
    {
      "layout": "title_and_content",
      "title": "Market Overview",
      "content": ["Point A", "Point B"],
      "imageData": null
    }
  ]
}
```

Response:

```json
{
  "success": true,
  "fileName": "Market Overview.pptx",
  "downloadUrl": "..."
}
```

## Risks and Mitigations

1. Template placeholder mismatch
- Mitigation: Validate placeholders at startup and fail fast.

2. New service complexity
- Mitigation: Keep Python service single-purpose and stateless.

3. Latency increase
- Mitigation: Reuse template cache in memory and add timeout/retry policy.

4. Image fit inconsistencies
- Mitigation: Standardize on one fit rule (cover or contain) per placeholder type.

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

1. Approve v1 template list and naming convention.
2. Implement Python MVP endpoint with one template.
3. Add Node feature flag and wire one test route for template mode.
