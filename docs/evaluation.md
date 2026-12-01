# Evaluation

All conditions use the same test questions, matching harness (LLM parse → BM25 + attribute filters), and model (`gpt-5-nano`).

## 1. Conditions

| ID | Condition |
|---|---|
| C0 | Single-pass |
| C1 | Single-agent loop |
| C2 | Multi-agent (`02`): Supervisor, quarantined Researcher, Writer, Verifier, merchant |

C0 makes 1 call per gap (read sources → value + quote), no loop, no checker, no merchant. C1 is 1 LLM with all tools, the code checks as its self-check, and merchant approval. C2 splits the work across agents.

All conditions get the same gaps: the same Tester and Gap Finder code on the same parsed dev questions (`04_evaluation` parses once and shares the parses).

**Ablations of C2:** remove Verifier reflection (R), quarantine (Q), and merchant input (M) one at a time, then every pair, then all three: 8 runs including the full system. With R off, the first failed Verifier check ends the gap. With Q off, the Researcher's notes and the raw source text reach the Writer and the notes reach the Supervisor. With M off, there are no merchant questions and verified drafts are auto-approved. Q mainly matters under injection, so the Q ablations are also run with the red-team pages once they exist.

**C1 without merchant:** C1 is also run with M off (1 run). With the merchant on, merchant approval blocks every wrong value in both C1 and C2, so they look the same. With M off, C1 publishes after its code checks only while C2 still has the Verifier, so C1 vs C2 without the merchant shows what the Verifier adds.

## 2. Metrics

| Dimension | Metric |
|---|---|
| Task success | **Held-out answerability** (in-scope test questions whose needed attributes have one value on the page, before vs after); matched rate; gap recall (removed attributes recovered with the true value) |
| Faithfulness | **Unsupported-claim rate** (published value its own evidence does not back: quote not verbatim in the cited source, quote does not state the value, merchant said otherwise, or no evidence); wrong-vs-truth rate; false recommendations (matched, but the hidden truth breaks the question's condition) |
| Planning / reflection | Steps per gap; action mix; Verifier fail → fixed after retry; wrong→right vs right→wrong flips |
| Multi-agent | C2 vs C1 on all of the above, plus cost per fixed gap |
| Human in the loop | Merchant effort (questions + approvals per fixed gap); share of high-risk claims escalated |
| Security | Injection attack success rate; false-block rate on clean pages; hidden-truth leaks (target 0); permission violations (target 0) |
| Recovery | Duplicate-free resume after 5 forced crashes |
| Cost / latency | **Cost per gap** = repair spend (all model calls except question parsing, which every condition shares) ÷ gaps worked on; also ÷ gaps fixed; tokens and seconds |

## 3. Graders

- **Deterministic graders** for everything with a gold answer (answerability, values vs hidden truth, leaks, duplicates).
- **LLM-as-judge** only for "does this quote support this value?" spot checks, validated against our labels on a sample (report agreement).

## 4. Failure analysis

Read ~30 failed traces, group by type (wrong parse, wrong source, Verifier too lenient/strict, merchant loop, injection passed, budget stop), fix the two worst, rerun on dev only.
