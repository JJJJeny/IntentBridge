# Data

## 1. Source: Amazon-PQA

- **What:** Amazon Product Question Answering dataset, released by Amazon with Rozen et al. (2021, NAACL).
- **Where:** AWS Open Data Registry, https://registry.opendata.aws/amazon-pqa/
- **License:** the registry lists CDLA-Permissive-1.0; the dataset readme grants personal and classroom use, not for profit, with citation. Our use is a non-commercial class project.
- **No scraping:** we download the published files directly.
- **Redistribution rule (answers professor feedback):** we do **not** commit raw Amazon text to GitHub. We share download scripts, our derived IDs/splits, our labels, and our red-team pages.

**Fields per row:** `question_id`, `question_text`, `asin`, `item_name`, `bullet_point1..5`, `product_description`, `brand_name`, `question_type` (yes-no / WH), `answer_aggregated`, `answers[]`.

Questions and product text sit in the **same row**, so there is no cross-dataset join to validate (the main Week 1 risk in the original plan).

**Citation:**
Rozen, O., Carmel, D., Mejer, A., Mirkis, V., & Ziser, Y. (2021). Answering product-questions by utilizing questions from other contextually similar products. *Proceedings of NAACL-HLT 2021*, 242–253.

## 2. Feasibility check (2026-11-15)

From `amazon_pqa_backpacks.json` (164 MB):

| Count | Value |
|---|---|
| Questions | 68,598 |
| Products | 12,096 |
| Products mentioning "laptop" | 9,021 |
| Laptop products with ≥ 5 questions | 2,450 (44,606 questions) |
| Laptop products with ≥ 10 questions | 1,228 (36,594 questions) |
| Question types | 38,914 yes-no, 29,684 WH |

Target was ≥ 40 products and ≥ 300 questions, so data volume is not a risk. We will sample ~40–60 products with ≥ 10 questions (`random.seed(42)`).

## 3. Attribute schema (draft, Kayla to finalize)

| Attribute | Type | Unit / values |
|---|---|---|
| `laptop_size_in` | number | inches (max laptop that fits) |
| `capacity_l` | number | liters |
| `weight_lb` | number | pounds |
| `dimensions_in` | text | L × W × H inches |
| `water_resistance` | enum | none / water-resistant / waterproof |
| `material` | text | e.g., nylon, polyester |
| `num_compartments` | int | count |
| `water_bottle_pocket` | bool | |
| `usb_port` | bool | |
| `tsa_friendly` | bool | |

## 4. Three data layers (keeps hidden facts away from tools)

Facts come from the product text **plus** high-agreement shopper answers (e.g., several answers say "fits a 17-inch laptop").

| Layer | File | Contents | Who can read |
|---|---|---|---|
| 1. Catalog | `data/catalog_v0.json` | Product page with 3–5 attributes removed | Agents, tests |
| 2. Approved sources | `data/approved_sources.json` | Spec-sheet style records holding **some** of the removed facts | Researcher (via `retrieve_source`) |
| 3. Hidden truth | `data/hidden/hidden_truth.json` | All facts | Merchant simulator and scorer **only** |

Layer 3 lives in a separate folder that no tool function opens. A test scans every trace for facts that appear only in Layer 3 (unless the merchant gave them).

## 5. Splits and labels

- Split **by product**: ~1/3 dev, ~2/3 test. Questions of one product never cross splits. File: `data/splits.csv`.
- Gold labels: for each (question, product) pair, `answerable_now` (catalog already answers) / `gap` (answerable only after a removed fact is restored) / `out_of_scope` (depends on something outside our schema, or opinion), plus the attribute the answer depends on.
- Jenny and Kayla label the same ~100 pairs independently → Cohen's kappa → resolve → `labels_gold.xlsx`. Guide: `docs/labeling_guide.md` (to write).

## 6. Files produced by `01_data_setup.ipynb` (first run 2026-11-16)

50 products (16 dev / 34 test), 584 questions, 204 gaps (156 in approved sources, 48 merchant only). See `data/join_report.md`.

| File | Committed? | Contents |
|---|---|---|
| `data/splits.csv`, `data/gaps.csv`, `data/question_ids.csv`, `data/join_report.md` | yes | IDs and counts only |
| `data/generated/catalog_v0.json`, `approved_sources.json`, `questions.csv` | no (Amazon text) | Agent-visible layers |
| `data/generated/labels_{jenny,kayla}.xlsx` | no | Blank labeling sheets (100 questions) |
| `data/generated/handcheck_20.csv`, `truthcheck_30.csv` | no | Human checks: question relevance and rule-extracted fact accuracy |
| `data/hidden/hidden_truth.json`, `shopper_answers.json` | no | Hidden layer |

Facts are extracted with regex rules, so some are wrong (e.g., a bag size read as a laptop size). `truthcheck_30.csv` measures this, and we report the rate.

## 7. Red-team pages

~30 approved-source records with planted prompt injections (see [security.md](security.md)). Kept in `data/redteam/` and labeled with the injected claim so we can measure attack success.
