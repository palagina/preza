# APEX — Enterprise-Ready, AI-Powered Engineering Excellence

**Version:** 1.0.0
**Edition:** Claude Code (primary) + VS Code Copilot (compatibility)
**Architecture:** Hub-and-spoke governance with 4-tier enforcement

---

## What Is APEX?

APEX is a unified AI governance framework for software development. It combines **structural governance** (domain rules, compliance, requirements traceability) with **process enforcement** (deterministic hooks, quality gates, adversarial review) — ensuring AI agents don't just know the rules, but actually follow them.

Built from two battle-tested frameworks:
- **Virsaitis v2.0** — Token-efficient hub-and-spoke architecture, 18 domain skills, COPPA compliance, formal requirements engineering
- **DDE Starter Kit** — 5-tier enforcement hierarchy, 13 personas, phase-ordered workflow, 64 sprints of validated process patterns

Unified through a [structured inter-agent debate](../docs/framework-unification-debate.md) resolving 12 architectural decisions with 22 stress-tested amendments.

## Key Features

- **4-tier enforcement** (TIER-0 BLOCK through TIER-3 INFO) with machine-readable registry
- **Automated POSIX sh hooks** — secrets scanning, protected files, commit format, coverage gates
- **6 AI personas** with 1+1 activation model (primary + secondary, scope isolation)
- **Contrarian adversarial review** with partial-briefing protocol preventing anchoring bias
- **Phase-ordered workflow** (Design → Build → Verify → Ship) with challenge gates
- **SemVer-versioned templates** — Implementation Pack, Decision Records, Contrarian Briefing
- **YAML memory system** with JSON Schema validation and domain-only references
- **Role-based training** for PM, BA, Developer, QE, DevOps, and Tech Lead
- **VS Code Copilot compatibility** via shared `.governance/` core

## Quickstart

```sh
cd "apex - claude"
sh scripts/setup.sh
```

Then read [docs/quickstart.md](docs/quickstart.md) for a 5-minute walkthrough.

## Directory Structure

```
apex - claude/
├── .governance/          Shared governance core (platform-independent)
│   ├── modules/          9 governance modules (hub-and-spoke)
│   ├── personas/         6 persona definitions
│   ├── templates/        7 SemVer-versioned templates
│   ├── schemas/          JSON Schema for YAML validation
│   ├── memory/           Cross-session knowledge (YAML entities)
│   ├── roles/            Role-based configuration
│   ├── stack-adapters/   Technology stack configs
│   └── enforcement-registry.yml  ← Single source of truth
├── .claude/              Claude Code platform wrapper
│   ├── agents/           6 persona wrappers
│   ├── commands/         7 slash commands
│   └── settings.json     Agent + governance config
├── .github/              VS Code Copilot compatibility
│   ├── skills/           6 skill wrappers
│   └── copilot-instructions.md
├── scripts/              Enforcement infrastructure
│   ├── hooks/            Git hooks + check scripts
│   ├── setup.sh          One-time setup
│   └── regenerate-hook-rules.sh
├── docs/                 Documentation + training
│   ├── training/         Role-based curriculum (6 tracks)
│   ├── wiki/             Knowledge base
│   └── framework-guide.md
└── mcp-server/           MCP server (Phase 2-3 roadmap)
```

## Documentation

| Document | Purpose |
|----------|---------|
| [SETUP.md](SETUP.md) | Detailed setup instructions |
| [docs/quickstart.md](docs/quickstart.md) | 5-minute getting started |
| [docs/framework-guide.md](docs/framework-guide.md) | Complete architecture guide |
| [docs/training/README.md](docs/training/README.md) | Training curriculum overview |
| [docs/glossary.md](docs/glossary.md) | Term definitions and mappings |
| [scripts/hooks/README.md](scripts/hooks/README.md) | Hook system documentation |

## Framework Lineage

APEX was synthesized from two frameworks through a formal process:
1. **Independent analysis** — Both frameworks analyzed by separate AI agents
2. **Structured debate** — 12 topics debated across 4 rounds with evidence-based arguments
3. **Devil's Advocate** — 22 critique points stress-tested all resolutions
4. **Counter-response** — Final refinements addressing every identified weakness

Full debate record: [`docs/framework-unification-debate.md`](../docs/framework-unification-debate.md)
