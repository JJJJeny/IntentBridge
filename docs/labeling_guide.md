# Labeling Guide

Jenny and Kayla each label the same 100 questions **on their own**, using this guide. Then we compute Cohen's kappa, discuss disagreements, and save the agreed labels as `labels_gold.xlsx`.

## 1. What you are labeling

Files: `data/generated/labels_jenny.xlsx` and `labels_kayla.xlsx`. They are made by `01_data_setup.ipynb` and are not in GitHub.

Each row is one shopper question paired with one product.

| Column | Meaning |
|---|---|
| `question_id`, `asin`, `split` | IDs (do not edit) |
| `question_text` | What the shopper asked |
| `catalog_text` | The product page **after** facts were removed (catalog v0): title, bullets, description |
| `label` | **You fill:** `answerable_now`, `gap`, or `out_of_scope` |
| `attribute` | **You fill:** the schema attribute that decides the label, or leave blank |
| `notes` | Optional: anything unclear, other attributes involved |

You also need `data/gaps.csv`, which lists the attributes removed from each product (`asin`, `attribute`). Use it in step 3 below.

**Do not use** the shopper answers, Amazon, or Google. Judge only from `catalog_text`, `gaps.csv`, and this guide.

## 2. The three labels

| Label | Meaning | Example |
|---|---|---|
| `answerable_now` | The catalog text already gives enough to answer, either yes or no | "Will a 15-inch laptop fit?" when a bullet says "fits up to 15.6-inch laptops" |
| `gap` | The catalog cannot answer it, the answer depends on a schema attribute, **and** `gaps.csv` lists that attribute for this product | "Is it waterproof?" when no text mentions water and `gaps.csv` lists `water_resistance` for this product |
| `out_of_scope` | Nothing in our system could answer it: opinion, something outside the schema, a schema attribute this product's listing never stated, or the question is not about this product | "Is it comfortable on long walks?" / "What color is the zipper?" |

## 3. Decision steps (follow in order)

1. **Is the question about this product?** If it is clearly about a different item, label `out_of_scope` and write "not about product" in `notes`.
2. **Does the catalog text answer it?** If yes, label `answerable_now` and fill `attribute` if one applies (else blank). Simple reasoning counts: "fits up to 17 in" answers "Will a 15-inch fit?" (yes).
3. **Which schema attribute would answer it?** Use the 10 attributes in [data.md §3](data.md#3-attribute-schema-final-2026-11-19).
   - None, or the question is an opinion → `out_of_scope`, leave `attribute` blank.
   - One exists → look up this `asin` in `data/gaps.csv`.
     - The attribute is listed → `gap`, put the attribute in `attribute`.
     - The attribute is not listed → `out_of_scope`, put the attribute in `attribute`, and write "never stated" in `notes`. (The original listing never had this fact, so no source or merchant record holds it.)

## 4. Attribute cheat sheet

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

## 5. Hard cases

| Case | Rule |
|---|---|
| Question has two parts ("Will a 16-inch fit, and is it waterproof?") | Answerable only if **every** part is answerable. Otherwise use the part that blocks it: if any part is a `gap` → `gap`; if not → `out_of_scope`. Put the blocking attribute in `attribute`, the rest in `notes` |
| Opinion built on a schema fact ("Is it big enough for a weekend trip?") | `out_of_scope`. It needs judgment, not a fact |
| "Carry-on size?" / "Fits under an airline seat?" with **no** numbers | `out_of_scope`. It depends on the airline's rule. With numbers given → `dimensions_in` |
| Number of pockets or compartments | `out_of_scope` (not in schema) |
| Price, color, warranty, durability, brand, shipping, returns | `out_of_scope` |
| Catalog states a feature only in the **title** | Counts as catalog text → usually `answerable_now` |
| Catalog text is vague ("fits most laptops") | Not enough to answer a size question → go to step 3 |
| Catalog text contradicts itself | `answerable_now` only if the parts agree on the answer to *this* question; otherwise go to step 3 and note "conflict" |
| Question is not a question ("Great bag!") or is unreadable | `out_of_scope`, note "not a question" |
| You are unsure after these rules | Pick the closest label and write "unsure: …" in `notes`. Do not ask your partner until both sheets are done |

## 6. Process and kappa

1. **Pilot (optional, 15 min):** together, label 10 questions that are **not** in the 100 (pick from `data/generated/questions.csv`). Fix any rule that confused you in this guide **before** starting.
2. **Label alone.** Do not discuss rows until both sheets are complete.
3. **Compute agreement:**
   - Cohen's kappa on `label` (`sklearn.metrics.cohen_kappa_score`). Report the first-pass value as-is.
   - Percent agreement on `attribute` for rows both of you labeled `gap`.
   - Read it as: < 0.40 weak, 0.41–0.60 moderate, 0.61–0.80 substantial, > 0.80 near-perfect (Landis & Koch, 1977). Target ≥ 0.61.
4. **Resolve.** Discuss each disagreement, agree on one label, and record why in `notes`. Save as `labels_gold.xlsx`.
5. **Report** in the paper: first-pass kappa, attribute agreement, the label counts, and the most common disagreement types.

If kappa is below 0.41, the guide is unclear: fix the rule behind the most disagreements, note the change, and relabel only the affected rows. Report both the first and second kappa.
