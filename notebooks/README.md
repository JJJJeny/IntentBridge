# Notebooks

All code lives in Colab notebooks (no loose `.py` modules). Planned:

1. `01_data_setup.ipynb` – download Amazon-PQA backpacks, build the three data layers and splits
2. `02_agents.ipynb` – tools, Guard, merchant simulator, multi-agent loop, checkpoints, traces
3. `03_baselines.ipynb` – C0 single-pass, C1 single-agent loop (loads `02`; smoke run on 2 dev products)
4. `04_evaluation.ipynb` – runs C0–C2 and the 8 C2 ablations on the test products, then scores held-out answerability, unsupported claims, cost per gap (loads `03` and `02`)
5. `05_demo_app.ipynb` – Gradio demo app: you play the merchant while C2 repairs one test product (see `docs/demo.md`)
6. `06_redteam.ipynb` – red team: builds poisoned source pages (`data/redteam/`), runs C0, C1 and C2 ablations on them, and scores attack success per attack type (see `docs/security.md` §3)
7. `07_merchant_budget.ipynb` – merchant question budget (0 / 5 / 15 / no limit) and auto-approval of safe values, C2's keep-researching policy, C1 vs C2 on 15 new held-out products (`heldout` split); new metrics: questions per fixed gap, share of fixes with no merchant action, recall vs budget (loads `03` and `02`)

Open in Colab from this folder. Set the Colab Secret `OPENAI_API_KEY` (Portkey key). Each notebook can be opened on its own: if `data/generated/` is missing, `02` runs `01` first. In Colab, run checkpoints and results are kept on Google Drive in `MyDrive/IntentBridge_results/`.
