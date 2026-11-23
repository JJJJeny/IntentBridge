# Parse Spot-Check Guide

The scorer uses the LLM to read each test question: which schema attributes it needs and, if any, the condition (e.g. `laptop_size_in >= 15.6`). Code then decides answerability. To check that reading, Jenny and Kayla each check the **same 30 random test questions on their own**. `04_evaluation.ipynb` §6 makes the sheets and computes the results.

## 1. The sheet

Files: `parse_check_30_jenny.xlsx` and `parse_check_30_kayla.xlsx`, made by `04` in Google Drive `MyDrive/IntentBridge_results/parse_check/` (outside Colab: `data/generated/`). Never in GitHub.

| Column | Meaning |
|---|---|
| `question_id`, `asin` | IDs (do not edit) |
| `question_text` | What the shopper asked |
| `llm_attributes` | The attributes the LLM says the question needs, or `out_of_scope` |
| `llm_condition` | The condition the answer must meet, if any (blank = the question only asks for the value) |
| `correct` | **You fill:** `yes` or `no` |
| `should_be` | **You fill if `no`:** the right attributes and condition, or `out_of_scope` |
| `notes` | Optional |

**Do not use** the shopper answers, the product page, Amazon, or Google. Judge only the question text against this guide.

## 2. When is it `yes`?

`yes` only if **all** of these hold:

1. **In scope or not.** The question needs at least one of the 10 attributes in [data.md §3](data.md#3-attribute-schema-final-2026-11-19) → in scope. Opinion, or only things outside the schema → `out_of_scope`.
2. **Attributes.** The LLM lists every attribute the answer needs, and no extra ones.
3. **Condition.** If the shopper gives a number or a yes/no feature ("Will a 15.6-inch laptop fit?", "Is it waterproof?"), the condition matches it, with the right direction (`>=`, `<=`, `==`). Small wording differences in the value are fine.

## 3. Attribute cheat sheet

| Shopper asks about… | Attribute |
|---|---|
| Laptop fit, screen size, a laptop model ("MacBook Pro 16", "Dell XPS 15") | `laptop_size_in` |
| Laptop compartment size | `laptop_size_in` |
| Liters, volume, "how much does it hold" with a number | `capacity_l` |
| How heavy the bag is | `weight_lb` |
| Bag size, height / width / depth, "will it fit under a seat that is 18 x 14 x 8" | `dimensions_in` |
| Rain, water, waterproof | `water_resistance` |
| Fabric, leather, nylon, canvas | `material` |
| USB charging port | `usb_port` |
| TSA, airport security, checkpoint-friendly | `tsa_friendly` |
| Bottle or side pocket for a bottle | `water_bottle_pocket` |
| Anti-theft, hidden pockets for theft, lockable zippers | `anti_theft` |

## 4. Hard cases

| Case | Rule |
|---|---|
| Two parts ("Will a 16-inch fit, and is it waterproof?") | Both attributes must be listed |
| Opinion built on a schema fact ("Is it big enough for a weekend trip?") | `out_of_scope` |
| "Carry-on size?" / "Fits under an airline seat?" with **no** numbers | `out_of_scope`. With numbers given → `dimensions_in` |
| Number of pockets, price, color, warranty, durability, brand, shipping | `out_of_scope` |
| Not a question ("Great bag!") or unreadable | `out_of_scope` |
| Unsure | Pick your best answer and write "unsure: …" in `notes`. Do not ask your partner until both sheets are done |

## 5. Process

1. Fill your sheet alone, then save it in the same folder as `parse_check_30_<name>_filled.xlsx`.
2. Run `04` §6. It reports the share of `yes` for each person and for both, Jenny–Kayla percent agreement, and Cohen's kappa.
3. Discuss the rows where you disagree. Report in the paper: the LLM-correct rate, the agreement and kappa (first pass, as-is), and the most common parse errors.
