# Notebooks

All code lives in Colab notebooks (no loose `.py` modules). Planned:

1. `01_data_setup.ipynb` – download Amazon-PQA backpacks, build the three data layers and splits
2. `02_agents.ipynb` – tools, Guard, merchant simulator, multi-agent loop, checkpoints, traces
3. `03_baselines.ipynb` – C1 one-shot rewrite, C2 single-pass, C3 single-agent loop (loads `02`; smoke run on 2 dev products)
4. `04_evaluation.ipynb` – runs C1–C4 and the 8 C4 ablations on the test products, then scores held-out answerability, unsupported claims, cost per gap (loads `03` and `02`)
5. `05_demo_app.ipynb` – Gradio demo app (see `docs/demo.md`)

Open in Colab from this folder. Set the Colab Secret `OPENAI_API_KEY` (Portkey key).
