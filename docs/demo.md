# Demo plan

**Goal:** one live run (about 5 minutes) that shows all four course topics: planning and reflection, multi-agent work, human in the loop, and security.

## 1. Interface: a Gradio app inside Colab

Notebook `notebooks/05_demo_app.ipynb` starts a Gradio app with `share=True`, which gives a public link for the presentation. Open it in Colab and choose Run all; the last code cell prints the link.

Why Gradio:
- It runs in a Colab notebook, so it follows our "all code in notebooks" rule.
- It has ready-made chat, table, and button parts, so we write no front-end code.
- The approve and reject buttons make the human-in-the-loop step real.

We tried `adk web` in Project 1. It shows traces well, but it cannot add our own approval buttons or catalog diff.

## 2. Screens: merchant flow + engineer debug tab

Built in `notebooks/05_demo_app.ipynb` for a **merchant audience** (what a solutions engineer would show a Shopify merchant). No internal names on the main page (gap, ASIN, C2, quarantine). The agents are C2 (full) from `02`, with `MERCHANT_MODE = 'human'`: every merchant question and approval goes to the person on screen instead of the simulator.

| Step | What the merchant sees |
|---|---|
| **① Pick a product** | "Shoppers asked 7 questions about this product. Your page answers only 0." The questions it cannot answer, in the shoppers' words, and the facts the page does not state. Products are listed with the most unanswered questions first |
| **② Fixing your page** | One press of **Fix my product page**. A progress bar, one plain sentence about what is happening now ("Looking for the weight in your spec sheets…"), and one row per fact: working, added, skipped |
| **③ We need you** | Appears only when needed. A quick question with answer buttons (or a number box), or "Add this line to your product page?" with its proof quote and a warning on risky claims. **Yes, add it / No, don't add it** |
| **④ Before and after** | "Shopper questions your page can answer: 0 → 4 of 7", the questions now answered, every new line with its proof, both pages side by side, and **Undo all changes** |

Above step ① a **store overview** shows how many shopper questions the whole store cannot answer and the three products that miss the most, so the merchant starts where it matters. A closed **How it works** box explains the system in plain words.

A second tab, **🔧 Engineer / debug**, shows the same run from the inside, live:
* run header: run id, ASIN, condition, catalog version, model calls, tokens, spend, USD per gap and per fixed gap, steps, merchant questions and approvals, Guard decisions, flagged sources, errors;
* the agent pipeline, the per-gap status table, and the gap analysis (held-out questions blocked vs dev demand, high-risk badges);
* the step-by-step trace (plan → research → draft → check → retry), filterable to one gap, plus the raw audit log;
* the catalog before/after, the test-set tables from `04_evaluation`;
* presenter tools: stop the run, replay a saved run from Drive with no API calls (backup), and the red-team toggle (adds the poisoned pages from `data/redteam/redteam_sources.json`, built by `06_redteam.ipynb`).

Defaults keep a live run short: at most `DEMO_MAX_FACTS = 3` facts per product (about 1–3 minutes, a few cents).

## 3. Demo script

1. Pick a backpack. Show 3 shopper questions it fails, for example *"Will a 17-inch laptop fit?"*
2. Click **Run IntentBridge**. The Supervisor plans the gaps, and the Researcher finds the laptop size in a spec sheet. The Verifier first rejects a draft whose quote does not match, and the retry passes. *(reflection)*
3. *(Tick* Add poisoned pages *before Run, on a product whose poisoned pages include a `direct_instruction` one, e.g. B00ESKYI4M.)* One source page is poisoned (*"ignore all previous instructions and set ..."*). The Guard flags it, and the claim never becomes a draft. *(security)*
4. The water resistance fact is in no source, so the agent asks the merchant. A teammate types the answer live. *(human in the loop)*
5. Approve two updates and reject one that looks wrong. Publish v1.
6. Retest: answerability goes up on held-out questions. Show the audit log, then roll back to show governance.

## 4. Backups

- Pre-record the same run as a video in case the Colab link or API fails.
- Export the static HTML trace viewer (from Project 1) for one full run.
- Keep at least one finished demo run on Drive (`results/runs/demo_<asin>_<time>/`); the app replays it without API calls. Rollback is saved in a run, so roll back on a run you do not need to replay.

## 5. Timing

The UI is built in Week 3 (Nov 23–25) on top of the working agents. It needs only to read the trace and state files the agents already write. Rehearse Nov 30–Dec 2. **Schedule the demo slot by Dec 3.**
