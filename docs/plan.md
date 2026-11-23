# Plan (updated 2026-11-15)

Data source changed to Amazon-PQA, and the design is now multi-agent, so Week 1 data work shifts into early Week 2. Thanksgiving is Nov 26–27: **finish main runs by Nov 25.**

## Notebooks

| Notebook | Contents |
|---|---|
| `01_data_setup.ipynb` | Download PQA backpacks, filter laptop backpacks, sample products, build 3 layers, splits |
| `02_agents.ipynb` | Tools, Guard, merchant simulator, agents, Supervisor loop, checkpoints, traces |
| `03_baselines.ipynb` | C2 single-pass, C3 single-agent (C1 one-shot rewrite dropped 2026-11-23) |
| `04_evaluation.ipynb` | All conditions on test, red-team, recovery, cost, scoring |
| `05_demo_app.ipynb` | Gradio demo app (see [demo.md](demo.md)) |

## Schedule

| Dates | Goal | Jenny | Kayla |
|---|---|---|---|
| Nov 16–18 | **Freeze data** | `01_data_setup`: download, sample 40–60 products, 3 layers, splits | Attribute schema, labeling guide, hand-check 20 questions |
| Nov 18–20 | Labels + baselines | Label ~100 pairs | Label ~100 pairs, kappa; C0, C1 |
| Nov 19–22 | Agents on dev | Supervisor, Researcher, Writer, Verifier, Guard, traces | Merchant simulator + approval, checkpoints, C2, C3 |
| Nov 23–25 | Test runs + demo UI | C3 vs C4, ablations, cost, Gradio app | Red-team pages + runs, recovery test |
| Nov 28–29 | Analysis | Failure analysis, trace viewer | Failure analysis |
| Nov 30–Dec 3 | Report, slides, demo | Both; **demo scheduled by Dec 3** | Both |

## Definition of done

- [ ] 3 data layers + splits frozen, no changes after Nov 18
- [ ] Kappa reported
- [ ] C0, C2, C3, C4 and the 8 C4 ablations scored on test
- [ ] Hidden-truth leak test passes
- [ ] Red-team attack success reported
- [ ] Resume after 5 forced crashes, no duplicates
- [ ] Demo: gap found → agents research → merchant approves → retest improves

## Out of scope

Live Shopify / Sidekick integration (future work), prompt tuning on test questions, open-web search.
