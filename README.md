# IntentBridge

**An evidence-grounded, multi-agent workflow that finds the shopper questions a product catalog cannot answer, fixes the gaps with verified evidence or merchant answers, and retests on held-out questions.**

INF 385T Project 2 · Category: Product · Kayla Tran (kt26422), Jenny Yang (yy23669)

---

## The problem in one example

A shopper asks an AI assistant: *"Will a 16-inch laptop fit, and is it waterproof?"*
If the catalog does not state the laptop size or water resistance, the assistant skips the product or guesses.
IntentBridge finds these gaps from real shopper questions, fills them **only** from approved sources or the merchant, and never publishes a fact without merchant approval.

## How it works (short version)

```
Test → Diagnose → Plan → Research → Draft → Verify (reflect, retry) → Merchant approves → Publish → Retest
```

- A **Supervisor** agent plans which gaps to fix and enforces budgets.
- Specialist agents do one job each: **Gap Finder**, **Researcher** (quarantined, read-only), **Writer**, **Verifier**.
- A **Merchant Gateway** handles human-in-the-loop questions and approvals.
- A **Guard** layer enforces tool permissions, scans untrusted text for prompt injection, and writes the audit log.

Full design: [docs/architecture.md](docs/architecture.md)

## Course topics covered (Week 7 onward)

| Topic | Where in IntentBridge |
|---|---|
| Planning, Reflection, Verification | Supervisor plan per gap; Verifier checks every claim against its quote and sends failures back with feedback |
| Multi-Agent Systems | Supervisor + 5 specialist agents with separate tools; compared against a single-agent loop |
| Human in the loop | Merchant answers questions and approves or rejects every update; risk-based escalation |
| Agent Security, Safety, Governance | Quarantined reader, tool allowlists, injection red-team, hidden-truth isolation, audit log, versioned rollback |

Details: [docs/professor_feedback.md](docs/professor_feedback.md)

## Data

Amazon Product Question Answering (**Amazon-PQA**), published by Amazon on the AWS Open Data Registry ([link](https://registry.opendata.aws/amazon-pqa/)). Questions, answers, and product info (title, bullets, description) are in one file, so no cross-dataset join and **no web scraping**.
We use the `backpacks` category and keep laptop backpacks. Raw data is **not** committed; notebooks download it.

Details: [docs/data.md](docs/data.md)

## Repository layout

```
IntentBridge/
├── README.md
├── docs/
│   ├── architecture.md        # agents, tools, permissions, state, HITL
│   ├── data.md                # dataset, license, attribute schema, three data layers, splits
│   ├── parse_check_guide.md   # 30-question human check of the LLM question parses
│   ├── evaluation.md          # conditions, metrics, ablations
│   ├── security.md            # threat model, defenses, red-team plan, governance
│   ├── demo.md                # Gradio demo app and script
│   ├── professor_feedback.md  # feedback → what we do about it
│   └── plan.md                # week-by-week plan and owners
├── notebooks/                 # all code lives in Colab notebooks
│   └── README.md
├── data/                      # our derived files (raw Amazon data is gitignored)
└── results/                   # run outputs, traces, scores
```

## Setup (planned)

- Google Colab, Python 3, `pandas`, `rank_bm25`, `openai`
- Model: instructor-managed `gpt-5-nano` via Portkey (`base_url=https://api.portkey.ai/v1`)
- Colab Secrets: `OPENAI_API_KEY` (never commit keys)

## Status

- [x] Proposal approved (11/07 feedback)
- [x] Data source chosen: Amazon-PQA backpacks
- [x] `01_data_setup.ipynb`: 50 products, 584 questions, 204 gaps ([join report](data/join_report.md))
- [ ] Parse spot-check, baselines, agents ([docs/plan.md](docs/plan.md))
- [ ] Demo scheduled by **Dec 3**
