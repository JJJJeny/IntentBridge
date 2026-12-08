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

## Web prototype (demo)

A merchant-facing web app in [`webapp/`](webapp/) that runs the same fact rules and Verifier checks as the notebooks. The merchant pastes or drops a product description (TXT, PDF, DOCX or HTML), and optionally a supplier spec sheet. The app scores how many common shopper questions the page answers, proposes fixes with a quote from the spec sheet, and changes nothing until the merchant clicks **Add**. AI is optional; without a key it runs on rules only.

The screenshots use the made-up sample product in `webapp/samples/`, with AI off.

**1. Paste the product page and the spec sheet**

![Input: product description and supplier spec sheet](docs/images/webapp/1_input.png)

**2. Approve the fixes for the missing questions: the big score updates live (12% → 87%) before anything is published**

![Approve: 6 fixes added, the big number now shows 87% with the old 12% crossed out](docs/images/webapp/3_approve.png)

**3. Result: the new score, what is still missing, and the updated description to copy (new lines marked NEW; sources and the full question list are one click away)**

![After: AI match 87% (before 12%), 2 questions still unanswered, updated description](docs/images/webapp/4_after.png)

**4. What the checks rejected**: a size in centimeters that would have been published as inches, and a "note to AI assistants" line (prompt injection)

![Rejected: dimensions in centimeters, TSA claim from an instruction aimed at AI](docs/images/webapp/5_rejected.png)

Run it locally (Python 3.10+):

```bash
cd webapp
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn app:app --port 8000
```

Then open http://localhost:8000 and click **Use the sample product**. Details: [webapp/README.md](webapp/README.md)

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
│   ├── c2_research_fix.md     # why C2's Researcher read nothing, and the fix (test run v3)
│   ├── webapp_screenshots.md  # web prototype screenshots for the report appendix
│   ├── images/webapp/         # web prototype screenshots
│   ├── professor_feedback.md  # feedback → what we do about it
│   └── plan.md                # week-by-week plan and owners
├── notebooks/                 # all code lives in Colab notebooks
│   └── README.md
├── webapp/                    # merchant-facing web prototype (FastAPI + static page)
├── data/                      # our derived files (raw Amazon data is gitignored)
└── results/                   # run outputs, traces, scores
```
