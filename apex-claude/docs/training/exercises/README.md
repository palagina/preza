# Training Exercises

## Guided Exercises (In-Depth Walkthroughs)

| Exercise | Track | Level | Duration | Description |
|----------|-------|-------|----------|-------------|
| [React Upgrade with APEX](guided-react-upgrade.md) | Developer | L2-L3 | 4-6 hours | Complete React major version upgrade using all APEX capabilities: discovery-first, Implementation Pack, Contrarian review, TDD, decision records, quality gates |

## Format

Exercise IDs follow: `EX-{TRACK}-{LEVEL}-{SEQ}`

| Track Code | Role |
|-----------|------|
| PM | Project Manager |
| BA | Business Analyst |
| DEV | Developer |
| QE | Quality Engineer |
| DO | DevOps |
| TL | Tech Lead |

## Exercise Index

### Project Manager
| ID | Level | Exercise |
|----|-------|----------|
| EX-PM-L1-01 | L1 | Read starter.config.yml and identify team configuration |
| EX-PM-L1-02 | L1 | List enabled rules from enforcement-registry.yml |
| EX-PM-L2-01 | L2 | Run /health and interpret each metric |
| EX-PM-L2-02 | L2 | Review .governance/memory/decisions/ and summarize |
| EX-PM-L2-03 | L2 | Map hook bypass count to risk level |
| EX-PM-L3-01 | L3 | Create rollout plan for new team |
| EX-PM-L3-02 | L3 | Define 2 custom metrics |

### Business Analyst
| ID | Level | Exercise |
|----|-------|----------|
| EX-BA-L1-01 | L1 | Create Implementation Pack §1-2 using template |
| EX-BA-L1-02 | L1 | Write 5 ACs in GIVEN/WHEN/THEN format |
| EX-BA-L2-01 | L2 | Complete full Implementation Pack §1-4 |
| EX-BA-L2-02 | L2 | Use Concept-Req template for unclear requirement |
| EX-BA-L2-03 | L2 | Score a spec with the quality rubric |
| EX-BA-L3-01 | L3 | Source analysis with 3 conflicting documents |
| EX-BA-L3-02 | L3 | Customize Implementation Pack template |

### Developer
| ID | Level | Exercise |
|----|-------|----------|
| EX-DEV-L1-01 | L1 | Run setup.sh and make a governed commit |
| EX-DEV-L1-02 | L1 | Trigger TIER-0 block with a fake secret |
| EX-DEV-L1-03 | L1 | Trigger TIER-1 warning with bad commit message |
| EX-DEV-L2-01 | L2 | Use /implement for full 4-phase feature |
| EX-DEV-L2-02 | L2 | Spawn Contrarian with /challenge |
| EX-DEV-L2-03 | L2 | Record a decision with /decide |
| EX-DEV-L2-04 | L2 | Practice TDD: test → implement → refactor |
| EX-DEV-L3-01 | L3 | Create custom TIER-2 check script |
| EX-DEV-L3-02 | L3 | Create project-specific persona |
| EX-DEV-L3-03 | L3 | Full governed feature cycle |

### Quality Engineer
| ID | Level | Exercise |
|----|-------|----------|
| EX-QE-L1-01 | L1 | Review enforcement-registry for quality rules |
| EX-QE-L1-02 | L1 | Score a sample spec with rubric |
| EX-QE-L2-01 | L2 | Create test plan for 5-AC feature |
| EX-QE-L2-02 | L2 | Score 3 specs and justify each dimension |
| EX-QE-L2-03 | L2 | Write 3 structured findings |
| EX-QE-L3-01 | L3 | COPPA compliance audit |
| EX-QE-L3-02 | L3 | Create custom TIER-2 quality check |

### DevOps
| ID | Level | Exercise |
|----|-------|----------|
| EX-DO-L1-01 | L1 | Run setup.sh, verify core.hooksPath |
| EX-DO-L1-02 | L1 | Trace pre-commit dispatcher for single rule |
| EX-DO-L2-01 | L2 | Add registry validation to CI pipeline |
| EX-DO-L2-02 | L2 | Set up hook bypass monitoring |
| EX-DO-L3-01 | L3 | Design multi-repo governance strategy |
| EX-DO-L3-02 | L3 | Create TIER-0 webhook notification |

### Tech Lead
| ID | Level | Exercise |
|----|-------|----------|
| EX-TL-L1-01 | L1 | Summarize all 6 personas |
| EX-TL-L1-02 | L1 | Trace feature through all 4 phases |
| EX-TL-L2-01 | L2 | Run Contrarian review with /challenge |
| EX-TL-L2-02 | L2 | Review metrics with /health |
| EX-TL-L2-03 | L2 | Facilitate retrospective with /retro |
| EX-TL-L3-01 | L3 | Create custom governance module |
| EX-TL-L3-02 | L3 | Implement evidence-based rule promotion |
