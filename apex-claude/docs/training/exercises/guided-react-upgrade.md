# Guided Exercise: Performing a React Upgrade with APEX

> **Track:** Developer L2-L3
> **Duration:** 4-6 hours (depending on upgrade scope)
> **Prerequisites:** Developer Track L1 complete, APEX setup.sh run, project uses React
> **Exercise ID:** EX-DEV-L2-05

---

## Why This Exercise Matters

A React major version upgrade (e.g., React 18 → 19) is one of the most complex tasks a development team faces. It touches every component, may break APIs, requires regression testing across the entire application, and involves decisions that affect the project for years. It is also exactly the kind of work where APEX governance prevents the most common failures:

- Jumping to code changes before understanding the impact (discovery-first prevents this)
- Making 15 architectural decisions in one session without recording them (decision protocol prevents this)
- Skipping tests because "it's just a version bump" (coverage gates prevent this)
- Missing breaking changes because nobody challenged the migration plan (Contrarian prevents this)

This exercise walks through a complete React upgrade governed by APEX, using every major framework capability.

---

## Phase Map

```mermaid
graph LR
    D["DESIGN<br/><i>Impact analysis<br/>Migration plan<br/>Contrarian review</i>"] --> B["BUILD<br/><i>Incremental migration<br/>TDD per component<br/>Decision records</i>"]
    B --> V["VERIFY<br/><i>Regression testing<br/>Coverage validation<br/>Quality rubric</i>"]
    V --> S["SHIP<br/><i>Documentation<br/>CHANGELOG<br/>Handover</i>"]

    style D fill:#3498db,color:#fff
    style B fill:#8e44ad,color:#fff
    style V fill:#c0392b,color:#fff
    style S fill:#27ae60,color:#fff
```

---

## Step 0: Setup — Load APEX Governance

Before writing a single line of code, establish the governance context.

### 0.1 Activate the Developer Persona

On Claude Code, the Developer persona loads automatically from `.claude/agents/developer.md`. Verify it is active by checking which modules are loaded:

```
Always loaded:
  .governance/modules/core-policies.md
  .governance/modules/development-workflow.md

Load for this task:
  .governance/modules/phase-workflow.md      (this is a multi-phase feature)
  .governance/modules/testing-quality.md     (heavy testing required)
  .governance/modules/integration-patterns.md (cross-component impact)
```

### 0.2 Create the Implementation Pack

Create a new Implementation Pack from the template:

```
cp .governance/templates/implementation-pack.v1.0.0.md \
   docs/packs/PACK-react-upgrade.md
```

Fill the header:
```yaml
Story/Feature: React 18 → 19 Major Version Upgrade
Pack ID: PACK-YYYYMMDD-react-upgrade
Phase: design
Phase Model: 4
```

### 0.3 Check Memory for Prior Decisions

Read `.governance/memory/decisions/` for any past decisions that constrain this upgrade:

```
ls .governance/memory/decisions/
```

Look for decisions about: state management approach, component library choices, build tooling, testing strategy. These may be affected by the upgrade.

---

## Step 1: DESIGN Phase — Impact Analysis

**Primary persona:** Developer (you)
**Secondary persona:** Architect (for significant design decisions)

### 1.1 Discovery-First: Research Before Planning

Follow the 10-step discovery workflow from `core-policies.md`. Do NOT start changing `package.json` yet.

```mermaid
flowchart TD
    R1["1. Read the React 19<br/>migration guide"] --> R2["2. Search codebase for<br/>deprecated API usage"]
    R2 --> R3["3. Read component files<br/>using affected patterns"]
    R3 --> R4["4. Identify patterns<br/>in existing components"]
    R4 --> R5["5. Check for shared<br/>utilities using old APIs"]
    R5 --> R6["6. Understand test patterns<br/>(what breaks when?)"]
    R6 --> R7["7. Map dependencies<br/>(which libs need React 19?)"]
    R7 --> R8["8. Propose migration<br/>approach"]
    R8 --> R9["9. Get confirmation<br/>(Contrarian review)"]
    R9 --> R10["10. Begin implementation"]

    style R1 fill:#3498db,color:#fff
    style R9 fill:#c0392b,color:#fff
    style R10 fill:#27ae60,color:#fff
```

#### 1.1.1 Read the Official Migration Guide

Read the React team's official upgrade guide. Document every breaking change that applies to your codebase. Use the Anti-Fabrication Protocol: actually read the guide, don't summarize from memory.

Record findings in the Implementation Pack §1 (Overview):

```markdown
## Section 1: Overview

### Scope
- Upgrade React from 18.2.0 to 19.x
- Upgrade React DOM from 18.2.0 to 19.x
- Upgrade dependent libraries (React Router, testing libraries, etc.)
- Migrate deprecated patterns

### Breaking Changes Affecting This Project
1. [Change 1] — [which files/components affected]
2. [Change 2] — [which files/components affected]
...

### Out of Scope
- New React 19 features not required for existing functionality
- Performance optimizations (separate future work)
```

#### 1.1.2 Automated Codebase Scan

Run targeted searches for patterns that React 19 deprecates or changes. Example searches:

```bash
# Find deprecated lifecycle methods
grep -rn "componentWillMount\|componentWillReceiveProps\|componentWillUpdate" src/

# Find legacy context API usage
grep -rn "contextTypes\|childContextTypes\|getChildContext" src/

# Find string refs
grep -rn 'ref="' src/ --include="*.tsx" --include="*.jsx"

# Find defaultProps on function components (deprecated in React 19)
grep -rn "\.defaultProps" src/ --include="*.tsx" --include="*.jsx"

# Find ReactDOM.render (removed in React 18+, verify createRoot)
grep -rn "ReactDOM\.render" src/

# Find legacy testing patterns
grep -rn "ReactTestUtils\|act(" tests/
```

Record the count and locations in §1.

#### 1.1.3 Dependency Compatibility Audit

Check every dependency that has React as a peer dependency:

```bash
# List all packages with react peer dependency
npm ls react --all 2>/dev/null | head -50

# Check outdated packages
npm outdated
```

Create a compatibility table in §3 (Technical Design):

```markdown
| Package | Current | React 19 Compatible? | Action |
|---------|---------|---------------------|--------|
| react-router-dom | 6.x | Yes (v6.20+) | Upgrade to latest 6.x |
| @testing-library/react | 14.x | Needs 15.x | Major upgrade |
| styled-components | 5.x | Yes | No change |
| framer-motion | 10.x | Needs 11.x | Major upgrade |
```

### 1.2 Fill Implementation Pack §2 — Acceptance Criteria

Write acceptance criteria for the upgrade. These are your Definition of Done:

```markdown
## Section 2: Requirements & Acceptance Criteria

**AC-1: Core upgrade**
**GIVEN** the project uses React 18.2.0
**WHEN** the upgrade is complete
**THEN** all source files import from React 19.x and React DOM 19.x

**AC-2: Zero regression**
**GIVEN** the existing test suite passes on React 18
**WHEN** the upgrade is complete
**THEN** the same test suite passes on React 19 with identical behavior

**AC-3: Deprecated patterns removed**
**GIVEN** the codebase contains N deprecated patterns (from scan in §1)
**WHEN** the upgrade is complete
**THEN** zero deprecated patterns remain (verified by the same grep commands)

**AC-4: Dependency compatibility**
**GIVEN** M dependencies have React as a peer dependency
**WHEN** the upgrade is complete
**THEN** all M dependencies are at React 19-compatible versions

**AC-5: Build clean**
**GIVEN** the project builds without warnings on React 18
**WHEN** the upgrade is complete
**THEN** the project builds without TypeScript errors or new warnings on React 19

**AC-6: Coverage maintained**
**GIVEN** test coverage is X% on React 18
**WHEN** the upgrade is complete
**THEN** test coverage is >= X% on React 19
```

### 1.3 Fill Implementation Pack §3 — Technical Design

Document the migration strategy. This is where you make architectural decisions.

```markdown
## Section 3: Technical Design

### Migration Strategy: Incremental (not Big Bang)

Rationale: A single commit upgrading everything at once creates an
unreviewable diff and makes rollback impossible if any component breaks.

### Migration Order
1. Upgrade React + React DOM (core)
2. Upgrade testing libraries
3. Run tests — fix failures (these reveal direct breaking changes)
4. Migrate deprecated patterns one-by-one (each in its own commit)
5. Upgrade dependent libraries (React Router, etc.)
6. Final regression pass
```

### 1.4 Record the Migration Strategy Decision

This is a significant decision. Use `/decide`:

```
/decide Use incremental migration strategy for React 18→19 upgrade
```

This creates a YAML file in `.governance/memory/decisions/`:

```yaml
id: DEC-20260413-react-migration-strategy
type: decision
title: "Incremental migration strategy for React 18 to 19"
status: accepted
date: 2026-04-13
context: |
  React 19 introduces breaking changes affecting N components.
  Need to choose between big-bang (one commit) and incremental
  (one change type per commit) migration.
decision: |
  Use incremental migration. Each deprecated pattern is migrated
  in its own commit with tests. This enables: targeted rollback,
  reviewable diffs, and bisect-friendly history.
alternatives:
  - name: "Big-bang upgrade"
    reason_rejected: "Unreviewable diff, impossible to bisect, all-or-nothing rollback"
  - name: "Automated codemod only"
    reason_rejected: "Codemods miss context-dependent patterns, still need manual review"
tags: [react, migration, architecture]
```

### 1.5 Contrarian Review — Challenge the Migration Plan

**This is mandatory before moving to Build.** Use `/challenge`:

```
/challenge React 19 migration plan — incremental strategy
```

Fill the Contrarian Briefing (§3.5 in the Implementation Pack):

```markdown
## Section 3.5: Contrarian Briefing

### Part A (Contrarian reads first)

**Problem Statement:** Upgrade React 18→19 across a production application
with N components, M dependencies, and X% test coverage.

**Hard Constraints:**
- Zero downtime — the app must remain deployable throughout migration
- Test coverage must not decrease
- All existing features must continue working identically

**Focus Areas:**
- Is incremental migration actually safer than big-bang for this codebase size?
- Are we missing any breaking changes?
- Is the migration order correct (React first, then deps)?

### Part B (Contrarian reads after generating alternatives)

**Proposed Solution:** Incremental migration — one pattern per commit

**Rejected Alternatives:**
| Alternative | Why Rejected |
|-------------|-------------|
| Big-bang | Unreviewable, no bisect, all-or-nothing rollback |
| Codemod only | Misses context-dependent patterns |

**Known Accepted Risks:**
- Some components may need temporary dual-compatibility code
- Migration may span 2-3 sprints for large codebases
```

The Contrarian will:
1. Generate up to 3 alternatives BEFORE seeing your proposed solution
2. Compare their alternatives with your rejected alternatives
3. Challenge assumptions (is incremental actually safer? what about merge conflicts across a long migration?)
4. Produce classified findings

**Act on the findings.** If the Contrarian identifies a genuine risk (e.g., "incremental migration across 3 sprints means every feature branch must be migration-aware"), update your plan.

---

## Step 2: BUILD Phase — Incremental Migration

**Primary persona:** Developer
**Secondary persona:** QE (for test planning on complex components)

### 2.1 Create the Feature Branch

```bash
git checkout -b feature/react-19-upgrade dev
```

### 2.2 Migration Wave 1: Core Upgrade

```mermaid
flowchart TD
    subgraph "Wave 1: Core"
        U1["Update package.json<br/>react + react-dom"] --> T1["Run existing tests"]
        T1 -->|FAIL| F1["Fix direct<br/>breaking changes"]
        T1 -->|PASS| U2["Update test libraries<br/>@testing-library/react"]
        F1 --> T1
        U2 --> T2["Run tests again"]
        T2 -->|FAIL| F2["Fix test API<br/>changes"]
        T2 -->|PASS| C1["Commit:<br/>feat(deps): upgrade to React 19"]
        F2 --> T2
    end

    style C1 fill:#27ae60,color:#fff
```

#### Step-by-step:

**2.2.1 Update core packages**

```bash
npm install react@19 react-dom@19
npm install --save-dev @types/react@19 @types/react-dom@19
```

**2.2.2 Run existing tests (Red phase of TDD)**

```bash
npm test
```

Capture the output. Record failures in §5 (Implementation Log):

```markdown
## Section 5: Implementation Log

### Wave 1: Core Upgrade
- Updated react 18.2.0 → 19.0.0
- Updated react-dom 18.2.0 → 19.0.0
- Test results: 47/52 passing, 5 failures
- Failures:
  1. ComponentA.test.tsx — act() API change
  2. ComponentB.test.tsx — ref callback timing
  ...
```

**2.2.3 Fix each failure with TDD**

For each failing test, apply Red-Green-Refactor:

```mermaid
graph LR
    RED["RED<br/>Test fails on React 19"] --> GREEN["GREEN<br/>Fix component/test<br/>to pass on React 19"]
    GREEN --> REFACTOR["REFACTOR<br/>Clean up compatibility code"]
    REFACTOR -->|"Run all tests"| CHECK{"All pass?"}
    CHECK -->|No| RED
    CHECK -->|Yes| COMMIT["Commit fix"]

    style RED fill:#c0392b,color:#fff
    style GREEN fill:#27ae60,color:#fff
    style COMMIT fill:#27ae60,color:#fff
```

Each fix is a separate commit:

```bash
git add src/components/ComponentA.tsx tests/ComponentA.test.tsx
git commit -m "fix(ComponentA): update act() usage for React 19 API"
```

**2.2.4 Update test libraries**

```bash
npm install --save-dev @testing-library/react@latest
```

Run tests again. Fix any test API changes. Commit.

### 2.3 Migration Wave 2: Deprecated Patterns

For each deprecated pattern identified in §1:

```mermaid
flowchart TD
    SCAN["Grep for pattern<br/>(from Step 1.1.2)"] --> LIST["List all files<br/>using this pattern"]
    LIST --> FOREACH["For each file:"]
    FOREACH --> TEST["Write/update test<br/>for new pattern (RED)"]
    TEST --> MIGRATE["Migrate the code (GREEN)"]
    MIGRATE --> REFACTOR["Clean up (REFACTOR)"]
    REFACTOR --> VERIFY["Run tests"]
    VERIFY -->|PASS| COMMIT["Commit:<br/>refactor(scope): migrate pattern"]
    VERIFY -->|FAIL| MIGRATE

    style TEST fill:#c0392b,color:#fff
    style MIGRATE fill:#27ae60,color:#fff
    style COMMIT fill:#27ae60,color:#fff
```

#### Example: Migrating defaultProps on Function Components

React 19 deprecates `defaultProps` on function components. Migration:

**Before (React 18):**
```tsx
function Button({ label, variant }) { ... }
Button.defaultProps = { variant: 'primary' };
```

**After (React 19):**
```tsx
function Button({ label, variant = 'primary' }) { ... }
```

**TDD process:**

1. **RED:** Verify the test still passes (it should — this is a refactor, not a behavior change)
2. **GREEN:** Replace `defaultProps` with ES6 default parameters
3. **REFACTOR:** Remove the `defaultProps` assignment
4. **Verify:** Run the component's tests + any integration tests that use it
5. **Commit:** `refactor(Button): replace defaultProps with ES6 defaults (React 19)`

Repeat for every instance found by `grep -rn "\.defaultProps" src/`.

#### Example: Migrating String Refs to Callback Refs

**Before:**
```tsx
<input ref="myInput" />
// this.refs.myInput
```

**After:**
```tsx
const myInputRef = useRef<HTMLInputElement>(null);
<input ref={myInputRef} />
// myInputRef.current
```

This is a behavioral change — write a test first that verifies the ref works:

1. **RED:** Write test: `expect(screen.getByRole('textbox')).toHaveFocus()` (fails because ref is broken during migration)
2. **GREEN:** Migrate to `useRef`, update all usages
3. **REFACTOR:** Clean up any leftover `this.refs` patterns
4. **Commit:** `refactor(Form): migrate string refs to useRef (React 19)`

### 2.4 Migration Wave 3: Dependent Libraries

Upgrade each dependent library that needs a React 19-compatible version. For each:

1. Read the library's changelog/migration guide (discovery-first)
2. Upgrade the package
3. Run tests
4. Fix any breaking changes
5. Commit with conventional message

```bash
# Example
npm install react-router-dom@latest
npm test
# Fix failures...
git commit -m "feat(deps): upgrade react-router-dom to v7 for React 19"
```

### 2.5 Decision Records During Build

Every time you face a non-obvious choice during migration, record it:

```
/decide Keep styled-components v5 despite React 19 — runtime CSS-in-JS still works
/decide Migrate from Enzyme to Testing Library — Enzyme has no React 19 support
/decide Use React Compiler opt-in instead of manual useMemo/useCallback removal
```

These decisions are discoverable by future developers who ask "why did we do it this way?"

---

## Step 3: VERIFY Phase — Regression and Quality

**Primary persona:** QE
**Secondary persona:** Developer (for fixing findings)

### 3.1 Full Regression Test

```bash
# Run the complete test suite
npm test -- --coverage

# Run E2E tests if they exist
npm run test:e2e

# Run type checking
npx tsc --noEmit

# Run linting
npm run lint
```

### 3.2 Verify Acceptance Criteria

Go back to §2 and check each AC:

```markdown
## Section 6: Test Results

| AC | Result | Evidence |
|----|--------|----------|
| AC-1: Core upgrade | PASS | package.json shows react@19.0.0 |
| AC-2: Zero regression | PASS | 52/52 tests passing (was 52/52 on React 18) |
| AC-3: Deprecated patterns | PASS | All 6 grep commands return 0 results |
| AC-4: Dependency compatibility | PASS | npm ls react --all shows no peer dep warnings |
| AC-5: Build clean | PASS | tsc --noEmit exits 0, 0 new warnings |
| AC-6: Coverage maintained | PASS | Coverage 84% (was 83% on React 18) |
```

### 3.3 Score Against Spec Quality Rubric

Use the rubric from `.governance/templates/spec-quality-rubric.v1.0.0.md` to score the Implementation Pack:

```
D1 Completeness:  4 — All ACs defined, edge cases covered
D2 Clarity:       4 — Each AC is unambiguous with specific assertions
D3 Testability:   4 — Every AC maps to automated verification
D4 Feasibility:   4 — Completed successfully
D5 Consistency:   3 — One minor inconsistency in dependency table format

Total: 19/20 — Grade: A
```

### 3.4 Coverage Gate

The pre-commit hook checks coverage. Verify it passes:

```bash
# This runs automatically on commit, but verify manually:
cat coverage/coverage-summary.json | jq '.total.lines.pct'
# Should be >= 70% (TIER-1 threshold)
```

---

## Step 4: SHIP Phase — Documentation and Handover

**Primary persona:** Developer

### 4.1 Update CHANGELOG.md

```markdown
## [Unreleased]

### Changed
- Upgraded React from 18.2.0 to 19.0.0
- Upgraded React DOM from 18.2.0 to 19.0.0
- Upgraded @testing-library/react from 14.x to 15.x
- Upgraded react-router-dom from 6.x to 7.x
- Migrated all defaultProps to ES6 default parameters
- Migrated all string refs to useRef
- Migrated legacy context API to modern Context
```

### 4.2 Fill Implementation Pack §7 — Handover

```markdown
## Section 7: Handover

### What Was Done
Complete migration from React 18 to React 19 across N components.
Incremental strategy: 1 pattern per commit, 15 total commits.

### How to Verify
1. Run `npm test` — all 52 tests should pass
2. Run `npm run build` — zero errors or new warnings
3. Run `grep -rn "defaultProps\|contextTypes\|string ref" src/` — zero results

### Migration Decisions (recorded in .governance/memory/decisions/)
- DEC-YYYYMMDD-react-migration-strategy (incremental approach)
- DEC-YYYYMMDD-styled-components-keep (runtime CSS-in-JS still supported)
- DEC-YYYYMMDD-enzyme-to-testing-library (no Enzyme React 19 support)

### Known Limitations
- React Compiler is opt-in only; manual useMemo/useCallback still present
- Some third-party components may log deprecation warnings until they release React 19 builds

### Lessons Learned
- Incremental migration with one commit per pattern made code review manageable
- Running full test suite after each wave caught cascading failures early
- Dependency compatibility table (§3) saved time by identifying blockers upfront
```

### 4.3 Sign-Off

```markdown
## Section 8: Sign-off

- [x] **Developer:** Code complete, all tests pass, docs updated
- [x] **QE:** Quality gates passed, coverage maintained, no regressions
- [ ] **BA:** N/A (technical upgrade, no new features)
```

### 4.4 Final Commit and PR

```bash
git add -A
git commit -m "docs: complete React 19 migration Implementation Pack"
```

Create the PR:

```bash
gh pr create --title "feat: upgrade React 18 → 19" \
  --body "## Summary
  - Incremental migration across 15 commits
  - Zero regressions (52/52 tests passing)
  - All deprecated patterns removed
  - Coverage maintained at 84%
  
  Implementation Pack: docs/packs/PACK-react-upgrade.md
  Decisions: .governance/memory/decisions/DEC-*-react-*"
```

---

## APEX Capabilities Used in This Exercise

```mermaid
graph TD
    subgraph "DESIGN Phase"
        D1["Discovery-First<br/>(10-step research)"]
        D2["Implementation Pack<br/>(§1-3 filled)"]
        D3["Decision Record<br/>(/decide)"]
        D4["Contrarian Review<br/>(/challenge)"]
    end

    subgraph "BUILD Phase"
        B1["TDD<br/>(Red-Green-Refactor)"]
        B2["Conventional Commits<br/>(hook-enforced)"]
        B3["Secret Scan<br/>(TIER-0 hook)"]
        B4["Decision Records<br/>(per migration choice)"]
    end

    subgraph "VERIFY Phase"
        V1["Coverage Gate<br/>(TIER-1 hook)"]
        V2["AC Verification<br/>(§2 vs §6)"]
        V3["Spec Quality Rubric<br/>(19/20 = A)"]
    end

    subgraph "SHIP Phase"
        S1["CHANGELOG<br/>(TIER-2 hook)"]
        S2["Handover Pack<br/>(§7)"]
        S3["Sign-off<br/>(§8)"]
    end

    D1 --> D2 --> D3 --> D4 --> B1
    B1 --> B2 --> B3 --> B4 --> V1
    V1 --> V2 --> V3 --> S1 --> S2 --> S3
```

| APEX Capability | How It Was Used | Value Added |
|----------------|-----------------|-------------|
| **Phase workflow** | Enforced Design → Build → Verify → Ship order | Prevented jumping to code before impact analysis |
| **Discovery-first** | 10-step research before any package.json changes | Found all 6 deprecated patterns BEFORE migration |
| **Implementation Pack** | Living document tracking the entire migration | Single source of truth for what changed, why, and how |
| **Decision records** | 3 migration decisions recorded as YAML | Future developers know WHY choices were made |
| **Contrarian review** | Challenged the incremental strategy | Identified merge conflict risk across long migration |
| **TDD** | Red-Green-Refactor for each pattern migration | Every change verified by tests before committing |
| **Conventional commits** | Hook-enforced message format | Clean, bisect-friendly git history |
| **Coverage gate** | Verified coverage didn't decrease | Caught untested migration paths |
| **Spec quality rubric** | Scored the Implementation Pack | Ensured migration documentation was complete |
| **CHANGELOG** | Updated before merge | Stakeholders know exactly what changed |
| **Handover** | §7 with verification steps | Anyone can verify the migration independently |

---

## Common Mistakes This Exercise Prevents

| Mistake | How Developers Usually Fail | How APEX Prevents It |
|---------|---------------------------|---------------------|
| "Just bump the version and see what breaks" | No impact analysis, surprised by cascading failures | Discovery-first requires research before implementation |
| "I'll fix the tests later" | Tests disabled or deleted, coverage drops silently | Coverage gate (TIER-1) blocks commits below threshold |
| One massive commit with 200 files changed | Impossible to review, bisect, or rollback | Incremental strategy enforced by Contrarian review |
| "I know React 19 is compatible with our deps" | Third-party library breaks at runtime | Dependency audit in §3, Anti-Fabrication Protocol requires verification |
| No record of why decisions were made | Next developer re-evaluates the same choices | Decision records persist in `.governance/memory/decisions/` |
| "The migration is done" with no proof | No way to verify the claim | AC verification table in §6, Handover in §7 with specific verification commands |

---

## Adapting This Exercise for Other Upgrades

This same APEX-governed process works for any major dependency upgrade:

| Upgrade Type | Key Differences |
|-------------|----------------|
| **Next.js major version** | Add routing changes to impact scan, check middleware compatibility |
| **TypeScript major version** | Focus on stricter type checks, scan for deprecated compiler options |
| **Node.js major version** | Check native module compatibility, CI/CD pipeline updates |
| **State management migration** (Redux → Zustand) | Heavier Contrarian review (architectural change), more decision records |
| **Build tool migration** (Webpack → Vite) | Focus on config migration, plugin compatibility, dev server behavior |
| **Test framework migration** (Jest → Vitest) | Wave structure per test file group, verify identical assertions |

The APEX pattern is always: **Design** (research + plan + challenge) → **Build** (incremental TDD) → **Verify** (regression + rubric) → **Ship** (docs + handover).
