# Appendix: Web prototype screenshots

Draft appendix for the report. Each figure has a caption you can paste as is.

**Setup.** The web prototype in `webapp/` (FastAPI backend, static page). Input is the made-up sample product and supplier spec sheet in `webapp/samples/`. AI is off, so every result comes from the fixed rules and Verifier checks shared with notebooks `01` and `02`, and the run is deterministic. Screenshots taken on 2026-12-07 from `main`.

## What the prototype shows

| Course topic | Where it shows up |
|---|---|
| Grounding | Every proposed fact carries the exact line it came from (Figure A2, and under the description in A4) |
| Human in the loop | Nothing changes until the merchant clicks **Add**; the score updates live as fixes are approved (Figure A3) |
| Verification | A size in centimeters is not accepted as inches (Figure A5) |
| Security | A "note to AI assistants" line in the spec sheet is flagged as an instruction and ignored (Figure A5) |

## Figures

**Figure A1. Input.** The merchant pastes or drops the product description (TXT, PDF, DOCX or HTML) and, optionally, a supplier spec sheet. The sample spec sheet contains a size in centimeters and an injected instruction on purpose.

![Figure A1](images/webapp/1_input.png)

**Figure A2. Diagnosis and proposed fixes.** The page answers 2 of 10 common shopper questions (AI match 12%, weighted by how often 37,035 Amazon-PQA laptop-backpack questions mention each fact). Six missing facts are found in the spec sheet, each shown with its source quote; two need an answer from the merchant. Risky claims carry a warning.

![Figure A2](images/webapp/2_gaps.png)

**Figure A3. Merchant approval.** Each time the merchant clicks **Add**, the big AI match number counts up to the score the page will have with the fixes chosen so far (here 12% → 87% after six fixes, with the old 12% crossed out). Nothing is published until the merchant clicks **Update my page**, and each fix can be undone.

![Figure A3](images/webapp/3_approve.png)

**Figure A4. Result.** The page shows the three things the merchant needs: the new score (87%, before 12%), what is still missing and how much it is worth (dimensions and TSA-friendly, up to 13% more, with a way back to the gaps), and the updated description to copy, with new lines marked NEW. The spec-sheet quote behind each new line and the full ten-question table are collapsed below it.

![Figure A4](images/webapp/4_after.png)

**Figure A5. Rejected by the checks.** The spec sheet's 48 x 32 x 18 cm size is rejected rather than published as inches (unit check), and the TSA claim is ignored because it comes from a line addressed to AI assistants (injection scan).

![Figure A5](images/webapp/5_rejected.png)
