# Developer Track

## L1: Starter (1-2 hours)

### How Hooks Affect Your Workflow

After `sh scripts/setup.sh`, every commit runs through APEX's hook dispatcher:

```mermaid
flowchart TD
    COMMIT["git commit -m 'feat(auth): add login'"] --> DISPATCH["pre-commit dispatcher<br/>reads hook-rules.txt"]
    DISPATCH --> T0["T0-SECRET<br/>Secret scan"]
    DISPATCH --> T0P["T0-PROTECTED<br/>Protected files"]
    DISPATCH --> T2R["T2-REGISTRY<br/>Config sync"]

    T0 -->|PASS| CHECK1["✓"]
    T0 -->|FAIL| BLOCK["COMMIT BLOCKED<br/>Fix and retry"]
    T0P -->|PASS| CHECK2["✓"]
    T0P -->|FAIL| BLOCK
    T2R -->|PASS| CHECK3["✓"]
    T2R -->|FAIL| SUGGEST["Suggestion shown<br/>Commit proceeds"]

    CHECK1 & CHECK2 & CHECK3 --> SUCCESS["Commit succeeds"]

    style BLOCK fill:#c0392b,color:#fff
    style SUCCESS fill:#27ae60,color:#fff
    style SUGGEST fill:#f1c40f,color:#000
```

If a TIER-0 check fails, the commit is **blocked**. Fix the issue and retry.

### The TIER System for Developers
- **TIER-0 (BLOCK):** Secrets in code, protected file modification. Fix immediately.
- **TIER-1 (WARN):** Bad commit message format, low coverage. Review the warning.
- **TIER-2 (SUGGEST):** CHANGELOG not updated, registry out of sync. Consider the suggestion.
- **TIER-3 (INFO):** Decision record reminder. Note for later.

### Commit Message Format
```
<type>(<scope>): <description>
```
Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `style`, `perf`

### Personas
On Claude Code, you can activate different AI personas via agents:
- **Developer** (your primary) — TDD, implementation, commits
- **Architect** — Design decisions, system structure
- **Contrarian** — Challenge your design (via `/challenge`)
- **QE** — Quality gates, test planning

### Escape Hatch
In emergencies: `touch .governance/.hook-bypass` then commit. Remove after.

### Checkpoint Exercises
- EX-DEV-L1-01: Run `scripts/setup.sh` and make a commit. Observe the hook output.
- EX-DEV-L1-02: Try committing a file with `password = "secret123"`. Observe the TIER-0 block.
- EX-DEV-L1-03: Try a commit message without the conventional format. Observe the TIER-1 warning.

---

## L2: Practitioner (3-4 hours)

### Discovery-First Workflow
Before implementing anything, follow the 10-step process (from `core-policies.md`):
1. Read the requirement
2. Search for existing implementations
3. Read related code
4. Identify existing patterns
5. Check for reusable utilities
6. Understand test patterns
7. Map dependencies
8. Propose approach
9. Get confirmation
10. Implement

### TDD with AI Agents

```mermaid
graph LR
    RED["RED<br/>Write failing test"] --> GREEN["GREEN<br/>Minimum code to pass"]
    GREEN --> REFACTOR["REFACTOR<br/>Improve quality"]
    REFACTOR -->|"Run tests"| RED

    style RED fill:#c0392b,color:#fff
    style GREEN fill:#27ae60,color:#fff
    style REFACTOR fill:#3498db,color:#fff
```

The Developer persona enforces Red-Green-Refactor:
1. **Red:** Write a failing test describing desired behavior
2. **Green:** Write minimum code to pass
3. **Refactor:** Improve quality, run tests after each change

The AI agent should NOT skip the Red phase. If it jumps to implementation, remind it: "Write the test first."

### Persona Switching (1+1 Model)

```mermaid
sequenceDiagram
    participant You
    participant Dev as Developer (primary)
    participant Con as Contrarian (secondary)

    You->>Dev: /implement feature
    Dev->>Dev: Design phase — propose approach
    Dev->>You: "Significant decision — spawning Contrarian"
    Dev->>Con: /challenge (partial briefing)
    Con->>Con: Generate 3 alternatives
    Dev->>Con: Full briefing (proposed solution)
    Con->>Dev: Findings (classified)
    Note over Con: Context garbage-collected
    Dev->>Dev: Acknowledge findings, continue Build
    Dev->>You: Implementation complete
```

You can have 1 primary persona + 1 secondary:
- Working on code? Primary: Developer
- Need design review? Spawn Contrarian: `/challenge`
- Need test planning? Spawn QE as secondary

When the secondary completes, its context is garbage-collected. Only its findings persist.

### Recording Decisions
For significant technical choices, use `/decide`:
```
/decide Use StateFlow for reactive state management
```
This creates a YAML file in `.governance/memory/decisions/` that future sessions can reference.

### Checkpoint Exercises
- EX-DEV-L2-01: Use `/implement` to start a feature. Follow all 4 phases.
- EX-DEV-L2-02: Use `/challenge` to spawn a Contrarian. Observe the partial-briefing protocol.
- EX-DEV-L2-03: Use `/decide` to record a decision. Verify the YAML file is created.
- EX-DEV-L2-04: Practice TDD: write a test first, then implement, then refactor.

---

## L3: Advanced (2-3 hours)

### Writing Custom Check Scripts
Add a new governance rule:

1. Write the check script in `scripts/hooks/checks/`:
```sh
#!/bin/sh
# T2-CUSTOM — Your Custom Check (TIER-2: SUGGEST)
PROJECT_ROOT="${1:-.}"
# Your logic here
exit 0  # 0 = pass, non-zero = fail
```

2. Add to `enforcement-registry.yml`:
```yaml
- id: T2-CUSTOM
  name: Your Custom Check
  tier: 2
  hook: pre-commit
  check: checks/your-check.sh
  description: What it does
  enabled: true
```

3. Regenerate: `./scripts/regenerate-hook-rules.sh`

### Creating Custom Personas
Add a new persona for project-specific roles:
1. Create `.governance/personas/your-persona.md` (follow existing pattern)
2. Create `.claude/agents/your-persona.md` (thin wrapper)
3. Add to `.claude/settings.json`

### Stack Adapters
Customize governance for your technology:
- Edit `.governance/stack-adapters/your-stack.yml`
- Reference from `starter.config.yml`
- Stack-specific skills (e.g., Virsaitis Android skills) override generic rules

### Checkpoint Exercises
- EX-DEV-L3-01: Create a custom TIER-2 check script that validates TODO comments have ticket IDs
- EX-DEV-L3-02: Create a project-specific persona for your domain (e.g., "Data Engineer")
- EX-DEV-L3-03: Run a full governed feature cycle: Design → Build → Verify → Ship
