# IntentBridge

**An evidence-grounded, multi-agent workflow that finds the shopper questions a product catalog cannot answer, fixes the gaps with verified evidence or merchant answers, and retests on held-out questions.**

INF 385T Project 2 · Category: Product · Kayla Tran, Jenny Yang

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

## C2 research fix (branch `claude/c2-research-fix`)

The first full test run showed C2 (multi-agent) scoring about the same as C1 (single-agent loop). The audit logs show why: a bug made C2's Researcher read nothing on many of its research calls. This branch fixes it.

### What changed

| Where | Change |
|---|---|
| `02_agents` — Supervisor | Removed the skip list (`exclude_source_ids`) from the Supervisor's output schema, its instructions, the decision check, the audit log, and the Researcher call. The Supervisor now picks only the search query. |
| `02_agents` — Supervisor view | The Supervisor sees how many approved sources the product has (`approved_sources`), not their IDs. Old cached decisions that still carry a skip list have it removed before use. |
| `02_agents` — config | `SOURCES_PER_STEP` stays **3** (each research call returns up to 3 of the product's sources, best match for the query first). It is shared by all conditions, so keeping it means C0 and C1 are unchanged and keep their results. A new query is how C2 gets other sources. |
| `02_agents` — merchant | `ask_merchant` checks a number or L x W x H answer with the Verifier's own format rule (`normalize_value`). If it would fail (e.g. one number for dimensions), the merchant is asked **once more** with the format (`merchant_format_hint`), instead of drafting a value the Verifier must reject. The simulator always answers in the right format, so this never fires in 04/06; it matters for a human merchant (05). |
| `04_evaluation`, `06_redteam` | New `RUN_VERSION = 'v3'`, added to the **C2** run IDs and the table file names (e.g. `test_v3_C2_full`, `test_v3_conditions.csv`), so C2 reruns start fresh. C0 and C1 keep their earlier IDs, so they resume from the finished runs (no new API calls). `RUN_VERSION = ''` gives the old IDs, to rescore the old runs. |
| `02_agents` (run on its own) | Default dev run IDs end in `_v3` (e.g. `dev_C2_full_v3`) for the same reason. |
| Docs | New "Research lookups" row in the design-decision tables (top of `02`, `docs/architecture.md` §9). |

Not changed: C0, C1, the Guard, the Verifier, the merchant simulator, scoring, and `retrieve_source`'s `exclude` option (C1 still uses it; there, code fills the list with the sources C1 has already read, which is correct).

### Why

**1. The skip list hid the sources C2 needed.** The Supervisor was allowed to say "skip these source IDs" on a research call. It was meant to list sources already read, but on a gap's first lookup the model often listed sources it had *not* read yet, usually all of the product's sources. The Researcher then got nothing back.

In the first test run (34 products):
- 76 of 173 C2 research calls returned **no sources**. In 68 of them (65 gaps), the skip list held sources the Researcher had never read: each was the gap's first lookup.
- Both C1 and C2 fixed 97 gaps, but C2 needed the merchant for 76 of them and C1 for 45. The merchant simulator answers almost everything, so it covered for the failed research, and C2's final score looked like C1's.
- Fixes from approved sources: C1 52, C2 21, C2 without the merchant 33.

Removing the skip list fixes this at the source. Nothing is lost: retrieval is ranked by the query, so a new query is how the Supervisor gets different sources, and the no-progress check already stops a gap that repeats the same research call.

**2. Why 3 sources per lookup stays.** Without the skip list, a product with more than 3 sheets could have its answer sheet at rank 4 or lower for one query (the Supervisor then needs a different query). 5 per lookup would remove that, but `SOURCES_PER_STEP` is shared by every condition, so changing it would mean rerunning C0 and C1 as well and would mix two changes in one comparison. We keep 3 so the C2 change is isolated; 5 is a possible follow-up. From the data:
- 47 of the 50 products have sheets; 17 of them have more than 3 (9 have 4, 7 have 5, and dev product `B06XXLB86Z` has 7). The most on a test product is 5. With the red-team pages added, the most is 9 (7 on test).
- Replaying the Supervisor's real queries from the test run: with 3 per lookup, 1 of 62 queries misses the sheet with the answer (2 of 62 with the red-team pages), and in 1 of 74 red-team cases the agent sees **only** the poisoned page. With 5 per lookup, every query sees the answer sheet.

So with 3 per lookup the cost of this choice is small (1 query in 62). Each sheet is short (one listing bullet or sentence).

### Checked before pushing

Offline, with a scripted stand-in for the model (no API calls), on the real `01` data files:
- every model output matches the strict JSON schemas, and no Supervisor decision or audit event mentions a skip list;
- every research call returned `min(5, sources the product has)` sources, and none returned zero (110 calls in the full run; checked with 5, before the change back to 3);
- the built-in static and safety checks and `post_run_checks()` pass for full C2, C2 without the merchant, and C2 with the red-team pages;
- C1's `exclude` path still works.

These check the code paths, not the scores; the scores come from the reruns below.

### What to rerun

Only C2 changed, so only the C2 runs are new:
1. `04_evaluation` with `RUN_VERSION = 'v3'` and `EVAL_PRODUCTS = None`. C2 full, C2 without the merchant, and the C2 ablations run fresh; C0, C1 and C1 without the merchant resume from their finished runs (if those runs are on Drive; otherwise they rerun with the same code).
2. `06_redteam` (uses `RUN_VERSION = 'v3'` unless the runtime already set it): the same, only the C2 runs are new.
3. In the report, compare the new C2 with the old one using: merchant questions per fixed gap, the share of fixes from sources, the no-merchant table, and the red-team table.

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
