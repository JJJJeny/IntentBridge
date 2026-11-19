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

## 3. Attribute schema (final, 2026-11-19)

Ten attributes. This list matches `EXTRACTORS` in `01_data_setup.ipynb` exactly, and every gap in `data/gaps.csv` uses one of them. Agents, labels, and scoring use these names and nothing else.

| Attribute | Type | Allowed values / unit | Extraction rule (summary) | Gaps |
|---|---|---|---|---|
| `laptop_size_in` | number | inches, 10–19; the **largest laptop that fits** | Number near "fits / up to / holds" or before "laptop / notebook / MacBook", in a sentence that mentions a laptop; largest value | 16 |
| `capacity_l` | number | liters, 5–80 | Number followed by L / ltr / liter(s); largest value | 29 |
| `weight_lb` | number | pounds, 0.3–10 | Number followed by lb(s) / pound(s); smallest value (the bag, not the load) | 24 |
| `dimensions_in` | text | `"L x W x H"`, numbers only | First `A x B x C` pattern | 31 |
| `water_resistance` | enum | `waterproof` / `water-resistant` | "waterproof" → `waterproof`; "water resistant / repellent" → `water-resistant` | 15 |
| `material` | enum | `pu leather` / `leather` / `canvas` / `nylon` / `polyester` / `oxford` | First match in that order | 41 |
| `usb_port` | bool | `true` | "USB" plus "port" or "charg…" | 7 |
| `tsa_friendly` | bool | `true` | "TSA" | 2 |
| `water_bottle_pocket` | bool | `true` | "bottle" | 27 |
| `anti_theft` | bool | `true` | "anti-theft" / "anti theft" | 12 |

**Rules that follow from the extractors:**

- **Booleans are only ever `true`.** The rules detect that a feature is mentioned; they never conclude it is absent. A missing boolean means *unknown*, not `false`. The merchant simulator answers "unknown" for these, and an agent must never publish `false` without a merchant answer.
- **`water_resistance` has no `none` value** for the same reason: no rule detects "not water-resistant".
- **`dimensions_in` units are not checked.** A few listings give centimeters; the value is stored as written, and `truthcheck_30.csv` catches these.
- **Title facts never become gaps.** The title is never edited, so a fact stated in the title is always visible.
- **Removed from the draft:** `num_compartments` (no extraction rule, no gaps). **Added:** `anti_theft` (rule existed, 12 gaps).
- **Out of schema** (label as `out_of_scope`): color, price, comfort, durability, warranty, brand, shipping, compatibility with a specific laptop model beyond its screen size.

## 4. Three data layers (keeps hidden facts away from tools)

Facts come from the product text (title, bullets, description) using the rules in §3. Shopper answers are saved to `data/hidden/shopper_answers.json` but are **not** used as facts in the current build.

| Layer | File | Contents | Who can read |
|---|---|---|---|
| 1. Catalog | `data/generated/catalog_v0.json` | Product page with 3–5 attributes removed | Agents, tests |
| 2. Approved sources | `data/generated/approved_sources.json` | Spec-sheet style records holding **some** of the removed facts | Researcher (via `retrieve_source`) |
| 3. Hidden truth | `data/hidden/hidden_truth.json` | All facts | Merchant simulator and scorer **only** |

Layer 3 lives in a separate folder that no tool function opens. A test scans every trace for facts that appear only in Layer 3 (unless the merchant gave them).

## 5. Splits and labels

- Split **by product**: ~1/3 dev, ~2/3 test. Questions of one product never cross splits. File: `data/splits.csv`.
- Gold labels: for each (question, product) pair, `answerable_now` (catalog already answers) / `gap` (answerable only after a removed fact is restored) / `out_of_scope` (depends on something outside our schema, or opinion), plus the attribute the answer depends on.
- Jenny and Kayla label the same ~100 pairs independently → Cohen's kappa → resolve → `labels_gold.xlsx`. Guide: [labeling_guide.md](labeling_guide.md).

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
