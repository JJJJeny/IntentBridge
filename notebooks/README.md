# Notebooks

All code lives in Colab notebooks (no loose `.py` modules). Planned:

1. `01_data_setup.ipynb` – download Amazon-PQA backpacks, build the three data layers and splits
2. `02_agents.ipynb` – tools, Guard, merchant simulator, multi-agent loop, checkpoints, traces
3. `03_baselines.ipynb` – C0 original, C1 one-shot rewrite, C2 single-pass, C3 single-agent loop
4. `04_evaluation.ipynb` – test runs, red-team, recovery, cost, scoring
5. `05_demo_app.ipynb` – Gradio demo app (see `docs/demo.md`)

Open in Colab from this folder. Set the Colab Secret `OPENAI_API_KEY` (Portkey key).
