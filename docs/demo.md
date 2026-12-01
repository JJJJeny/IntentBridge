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

The **🛍 Merchant** tab looks like a page in a store admin, with little text:

| Step | What the merchant sees |
|---|---|
| **Before** | Pick a product (the list starts with the products that miss the most). The product page as it is today, and one yellow line: "Shoppers asked 7 questions. This page answers 0. Missing: …". The questions themselves are one click away |
| **Fix my product page** | One button. An animated panel ("Analyzing your product page…") with four plain steps and one chip per missing detail: working, added, or skipped |
| **IntentBridge needs you** | Appears only when needed, as a message from the assistant: a quick question (answer buttons or a number box), or "Add this to your product page?" with its proof quote and a warning on risky claims. **Yes, add it / No, don't add it** |
| **After** | "Your page now answers 4 of 7 shopper questions" (before: 0 of 7), the page before and after side by side with new details marked **NEW**, where each new detail came from (one click), and **Undo all changes** |

The **🔧 Engineer / debug** tab shows the same run from the inside, live, in four sub-tabs:
* **Step by step** (opens first): the agent pipeline, the per-gap status, and the trace (plan → research → draft → check → retry), filterable to one gap;
* **Run details**: run id, ASIN, model calls, tokens, spend, USD per gap and per fixed gap, merchant questions and approvals, Guard decisions, flagged sources, errors; the gap analysis (held-out questions blocked vs dev demand); the catalog before/after; the raw audit log;
* **Scores (04)**: the test-set tables from `04_evaluation`;
* **Presenter tools**: stop the run, replay a saved run from Drive with no API calls (backup), the red-team switch (adds the poisoned pages from `data/redteam/redteam_sources.json`, built by `06_redteam.ipynb`), and a short "How it works".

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
