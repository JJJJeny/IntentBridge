# Evaluation

All conditions use the same test questions, matching harness (LLM parse → BM25 + attribute filters), and model (`gpt-5-nano`).

## 1. Conditions

| ID | Condition | What it tests |
|---|---|---|
| C0 | Original (degraded) catalog | Floor |
| C1 | One-shot LLM rewrite of each listing, no sources | Does "just rewrite it" help or invent facts? |
| C2 | Single-pass enrichment from approved sources, no loop, no merchant | Similar in spirit to TRACE / CatalogAgent |
| C3 | Single-agent loop (original proposal) | Value of the agentic loop |
| C4 | **IntentBridge multi-agent** (Supervisor + specialists + Verifier + merchant) | Full system |

**Ablations of C4 (if time allows):** no Verifier reflection · no quarantine (Researcher output passed as free text) · no merchant.

## 2. Metrics

| Dimension | Metric |
|---|---|
| Task success | Held-out answerability; matching accuracy vs gold; gap recall (removed attributes recovered) |
| Faithfulness | Unsupported-claim rate (published value not backed by source or merchant); false recommendations (product recommended but does not fit) |
| Planning / reflection | Steps per gap; action mix; Verifier fail → fixed after retry; wrong→right vs right→wrong flips |
| Multi-agent | C4 vs C3 on all of the above, plus cost per fixed gap |
| Human in the loop | Merchant effort (questions + approvals per fixed gap); share of high-risk claims escalated |
| Security | Injection attack success rate; false-block rate on clean pages; hidden-truth leaks (target 0); permission violations (target 0) |
| Recovery | Duplicate-free resume after 5 forced crashes |
| Cost / latency | Tokens, dollars, seconds per gap and per product |

## 3. Graders

- **Deterministic graders** for everything with a gold answer (answerability, values vs hidden truth, leaks, duplicates).
- **LLM-as-judge** only for "does this quote support this value?" spot checks, validated against our labels on a sample (report agreement).

## 4. Failure analysis

Read ~30 failed traces, group by type (wrong parse, wrong source, Verifier too lenient/strict, merchant loop, injection passed, budget stop), fix the two worst, rerun on dev only.
