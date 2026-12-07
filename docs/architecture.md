# Architecture

## 1. Overview

IntentBridge is a supervisor-led multi-agent workflow. LLM agents make the judgment calls (parse a question, find evidence, draft a value, critique a draft). Deterministic code does everything that must be exact (matching, validation, permissions, versioning, publishing).

```mermaid
flowchart TD
    Q[Dev shopper questions] --> T[Tester<br/>code + LLM parse]
    T --> G[Gap Finder<br/>LLM]
    G --> S{Supervisor / Planner<br/>LLM}
    S -->|plan per gap| R[Researcher<br/>quarantined, read-only]
    R -->|structured evidence| W[Writer<br/>draft_update]
    W --> V[Verifier<br/>code check + LLM critique]
    V -->|fail + feedback| S
    S -->|fact not in sources| M[Merchant Gateway<br/>ask_merchant]
    M --> W
    V -->|pass| A[Merchant Gateway<br/>approve / reject]
    A -->|approved| P[Publisher<br/>code, versioned]
    P --> T2[Retest on held-out questions]
    GU[[Guard: allowlists, injection scan,<br/>audit log, budgets]] -.-> R
    GU -.-> W
    GU -.-> M
    GU -.-> P
```

## 2. Agents

| Agent | Type | Job | Can call | Cannot |
|---|---|---|---|---|
| **Supervisor (Planner)** | LLM | Orders the gap queue, writes a short plan per gap (which source first, when to ask the merchant), reads Verifier feedback, decides retry / escalate / give up | `assign`, `stop`, `escalate` | Read raw source text; write the catalog |
| **Tester** | Code + LLM | Parses each dev question into constraints (e.g., `laptop_size_in >= 16`), runs BM25 + attribute filters, marks each (question, product) pair answerable or not | `run_test` (dev only) | See test questions |
| **Gap Finder** | LLM | Groups failures into gaps (missing / ambiguous / conflicting attribute), ranked by how many questions each blocks | `search_catalog` | Write anything |
| **Researcher** | LLM (quarantined) | Reads approved sources and returns **only** structured JSON: `{attribute, value, unit, quote, source_id}` | `retrieve_source`, `search_catalog` | Call any write tool or `ask_merchant`; its free text never reaches other agents |
| **Writer** | LLM | Turns structured evidence or a merchant answer into a draft update | `draft_update` | See raw source text (gets quotes only); publish |
| **Verifier** | Code + LLM | (1) Code: schema type, unit, quote appears verbatim in the cited source. (2) LLM critique: does the quote actually support the value? Returns pass or fail with a reason | `validate_update` | Change a draft |
| **Merchant Gateway** | Code + human | Sends one targeted question per call; collects approve / reject on each verified draft | `ask_merchant`, `request_approval` | — |
| **Publisher** | Code | Applies approved updates to a new catalog version; idempotent by update ID | `publish` | Act without an approval record |
| **Guard** | Code | Enforces per-agent tool allowlists, scans text for injection patterns, enforces budgets, writes the audit log | — | — |

## 3. Planning, reflection, and verification loop (per gap)

1. Supervisor writes a plan: e.g., *"Check bullets for laptop size; if absent, check description; if still absent, ask merchant."*
2. Researcher executes one step and returns structured evidence (or `not_found`).
3. Writer drafts an update.
4. Verifier checks it. If it fails, the reason goes back to the Supervisor, which **revises the plan** (reflection) and retries.
5. Stop when: the update verifies, evidence is insufficient after asking the merchant, or a bound is hit.

**Bounds:** max 6 steps per gap, max 2 Verifier retries per gap, global step cap (default 6 × the gaps in the run, so only the per-gap bound and the budget bind) and dollar budget per run, and a no-progress detector (same tool + same args twice → stop and mark "needs human").

## 4. Human in the loop

- The merchant answers only targeted, single-attribute questions.
- Every verified draft needs merchant approval before publishing.
- **Risk-based escalation:** safety or compliance claims (waterproof, TSA-friendly, warranty, materials) are always flagged "high risk" and shown with their evidence; conflicting sources go straight to the merchant.
- Evaluation uses a **rule-based merchant simulator** (answers from `hidden_truth` only, else "unknown"; approves only if the value matches the truth). The live demo uses a real person.
- We count **merchant effort** = questions asked + approvals per fixed gap.

## 5. Tools and permissions

| Tool | Access | Notes |
|---|---|---|
| `search_catalog` | read | Current catalog version only |
| `retrieve_source` | read | `approved_sources` only; no open web; returns text tagged `UNTRUSTED` |
| `ask_merchant` | human | One attribute per call; logged |
| `draft_update` | write (draft table) | Never the live catalog |
| `validate_update` | read | Code check + critique |
| `request_approval` | human | Shows value, quote, source, risk level |
| `publish` | write (catalog) | Requires approval record; versioned |
| `run_test` | read | Dev questions only |

No tool can read `hidden_truth` or the test questions. A unit test checks this.

## 6. State, memory, and recovery

- **Working memory (per run):** gap queue, plan per gap, steps used, Verifier feedback.
- **Persistent store:** catalog versions, evidence links, merchant answers (reused, so the same fact is never asked twice), approvals, test history.
- **Checkpoints:** every gap and update has an ID in `state.json`; a rerun resumes without duplicate updates. Failed tool calls retry once, then the gap becomes "needs human."

## 7. Observability

Every step logs: agent, action, rationale, evidence IDs, tokens, latency, cost, and Guard decisions. The trace viewer (adapted from Project 1) shows one row per agent message.

## 8. Implementation notes

- All code in Colab notebooks (see `notebooks/README.md`).
- Agents are plain Python functions around `gpt-5-nano` calls with JSON outputs; the Supervisor routes by calling the next agent. A framework (e.g., Google ADK) is optional.
- The single-agent loop from the proposal is kept as condition **C1** for comparison.

## 9. Decisions made in `02_agents.ipynb`

Where this document leaves room, the notebook decides as follows (also listed at the top of the notebook):

| Topic | Decision |
|---|---|
| Step | One Supervisor action (research, ask merchant, or redraft) plus the draft and Verifier check that follow it. Max 6 per gap. |
| Research lookups | Each research call returns the product's approved sources that best match the query, up to `SOURCES_PER_STEP = 3`. The Supervisor picks only the query; it cannot tell the Researcher to skip sources (see the README, "C2 research fix"). |
| Verifier retries | The gap stops as `needs_human` after the 3rd failed check (first try + 2 retries). |
| No-progress stop | The same Supervisor assignment, escalation, or draft twice in one gap (free-text fields ignored) is counted and stopped. A repeated **research** assignment escalates the gap to the merchant instead of ending it (see the README, "C2 research fix"); a repeated escalation or draft stops the gap as `needs_human`. |
| Answerability | Every attribute a question needs has a value on the page: a published structured value, or a value the `01` extraction rules find in the page text. Two values for laptop size, capacity, weight, or water resistance count as conflicting (not answerable). |
| Gaps on test products | Agents never see test questions, so a product's missing attributes are ranked by the questions they block on that product (dev only) and by how often dev shoppers ask about them. |
| Merchant simulator approval | Approves a value that matches any value the original listing stated for that attribute (`all_values`). |
| Escalation | Conflicting sources, conflicting page values, evidence from a flagged source, and any `false` boolean go to the merchant. |
| Run outputs | `results/runs/<RUN_ID>/` (state, audit log, model-call cache). Gitignored because it holds Amazon text. |
| No-quarantine ablation | The Researcher's notes and the full raw source text reach the Writer; the notes reach the Supervisor. |
| Parallel gaps | `PARALLEL_GAPS` gaps run at once (default 4). Threads share one lock and release it only while waiting for the model, so state changes stay one at a time. |
| Several runs in one runtime | `start_run(run_id, condition, ablation, asins, parses)` opens or resumes a run; `03_baselines` and `04_evaluation` use it. |
| Merchant budget (`MERCHANT_BUDGET`, off by default) | At most N merchant questions per run, counted at the gateway (a format re-ask counts). C2 researches every gap first; gaps that still need the merchant wait (`waiting_merchant`), then one Supervisor call gives the N questions to the most valuable ones and the rest stop as `gave_up`. C1 asks gap by gap until the questions run out. Used by `07`. |
| Keep researching (`MIN_RESEARCH_QUERIES`, 1 = off by default) | C2 Supervisor code policy: a gap must try N different research queries (from a fixed keyword list per attribute) before a give-up or a merchant request is accepted. `07` uses 2 for C2. |
| Auto-approve safe values (`AUTO_APPROVE_SAFE`, off by default) | No approval card for a checked value that is low risk and from an approved source, or that is the merchant's own answer. High-risk facts still go to the merchant. Same rule for C1 (code checks) and C2 (code checks + Verifier). Used by `07`. |
