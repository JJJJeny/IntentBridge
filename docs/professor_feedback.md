# Professor Feedback and Our Response

## 1. Proposal feedback (2026-11-07)

Summary: *"Focused catalog-repair product, strong provenance / approval / eval design."* Strengths: controlled gaps, product-level splits, versioned updates.

| Ask | Our response | Where |
|---|---|---|
| Verify Q&A-to-product joins | Switched to Amazon-PQA, where questions and product text are in the same row; no cross-dataset join. Still hand-check 20 questions for relevance | [data.md](data.md) §1–2 |
| Redistribution rights | Official Amazon release, classroom use allowed; raw data not committed, only scripts, IDs, labels | [data.md](data.md) §1 |
| Keep hidden facts inaccessible to tools | Three data layers; hidden truth in a separate folder; trace-scan test | [data.md](data.md) §4, [security.md](security.md) |
| Specify all comparison conditions and merchant simulation | C0–C4 + ablations; rule-based merchant simulator | [evaluation.md](evaluation.md), [architecture.md](architecture.md) §4 |
| Schedule demo by Dec 3 | On the plan | [plan.md](plan.md) |

## 2. Follow-up guidance (reported 2026-11-15)

- **Stick to the original proposal** (IntentBridge).
- Project 2 should go **beyond Project 1** in **security** and **multi-agent** design.
- Cover the course content from Week 7 on:

| Topic | What we add beyond Project 1 |
|---|---|
| Planning, Reflection, Verification | Supervisor writes and revises a plan per gap; Verifier (code + LLM critique) sends failures back with reasons; we measure fail→fixed after retry |
| Multi-Agent Systems | Supervisor + Gap Finder + Researcher + Writer + Verifier + Merchant Gateway, each with its own tools; C4 vs single-agent C3 |
| Human in the loop | Merchant questions and approvals, risk-based escalation, merchant-effort metric (Project 1 only had `ask_human`, never called on test) |
| Agent Security, Safety, Governance | Quarantined reader, tool allowlists, injection scanner, red-team with 30 poisoned pages, audit log, versioned rollback |

## 3. Lessons carried over from Project 1 feedback

- Report **retrieval quality** separately (matching accuracy, evidence found).
- Show the loop actually iterates (steps per gap, retries).
- Use both deterministic graders and LLM-as-judge, and check the judge against our labels.
