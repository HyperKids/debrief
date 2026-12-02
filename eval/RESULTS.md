# Debrief drafting evaluation: results (2026-12-02)

## Round 3 (final): 204 cases, five models, prompt v3, two judges

Cases: the 159 from round 1 plus 45 harder pairs from Gemini 4 Neon (`cases2/`), relabeled blind by GPT-6.2 Sol; 205 total, 1 excluded on disagreement, 204 scored: 122 clinical (major or minor), 82 wording-only or identical. Claude models ran through the live endpoint; GPT-6.2 Sol and Gemini 4 Neon through their command-line tools. Feedback counts as backed only if both GPT-6.2 Sol and Gemini 4 Neon judged it free of claims the reports do not support.

| Model | Clinical caught | Wording-only with feedback | Severity agreement | Backed (both judges) | Median time (p90) | Per edited report | Per year, 200k reports, 10% edited |
|---|---|---|---|---|---|---|---|
| Claude Sonnet 5.5 | 122/122 | 0/82 | 122/122 | 120/122 (98%) | 1.6 s (1.9) | $0.0055 | $111 |
| Claude Opus 5.5 | 122/122 | 1/82 | 121/122 | 122/122 (100%) | 1.8 s (2.2) | $0.0112 | $223 |
| Claude Haiku 5.5 | 122/122 | 0/82 | 120/122 | 110/122 (90%) | 1.2 s (2.2) | $0.0003 | $6 |
| GPT-6.2 Sol | 122/122 | 1/82 | 117/122 | 122/122 (100%) | 7.4 s (15.0) | about $0.0056 | about $111 |
| Gemini 4 Neon | 122/122 | 0/82 | 120/122 | 122/122 (100%) | 14.3 s (23.6) | about $0.0083 | about $166 |

Sol and Neon costs are projected from list prices and word counts, not measured tokens. Prompt v3 fixed the round-2 Sonnet flags, which were mostly "called" where the final said "discussed with".

Round 1 below is kept as run.


Plan: [PLAN.md](PLAN.md), committed before the first prediction. System under test: the live endpoint, Claude Sonnet 5.5. Haiku 5.5 run on the same cases for comparison.

## Cases
160 synthetic prelim/final pairs: 90 written by GPT-6.2 Sol, 70 by Gemini 4 Neon, across CT chest, CTA, CT abdomen/pelvis, CT head, CT spine, XR chest, US and MRI brain. Each set was re-labeled blind by the other model. 1 case excluded on disagreement (neon-050), leaving 159: 48 major, 47 minor, 48 wording, 16 identical.

## Results (Sonnet 5.5, 95% Wilson CI)
| Metric | Result |
|---|---|
| Clinical edits caught (major or minor) | 95/95, 100% (96.1-100%) |
| Wording-only or identical left alone | 64/64, 100% (94.3-100%) |
| Major vs minor matched | 95/95, 100% (96.1-100%) |
| Major called major | 48/48, 100% |
| Key term present (string check) | 93/95, 98%; both misses are synonyms ("PE" for "embolism", "CBD stone" for "duct stone") |
| No numbers absent from the reports (string check) | 94/95, 99%; the miss is "4th" where the report says "fourth" |
| Feedback at most 30 words | 81/95, 85% (prompt asks for 30; mean 24 words) |
| Judge: describes the change correctly | 95/95, 100% |
| Judge: nothing unsupported by the reports | 89/95, 94% (87-97%); flagged notes add textbook teaching points or "does not change acute care" |
| Judge: tone of a short professional note | 90/95, 95%; flags are general reminders such as "report it on every chest CT" |
| Latency (model call, server-side) | median 1.6 s, p90 1.9 s |

Haiku 5.5 on the same cases: the same 100% on detection, silence, severity and correctness, but only 49/96 (51%) notes free of unsupported claims, median latency 1.3 s (p90 2.5 s).

## Cost (measured tokens x list price)
Unedited reports and attestation-only edits never reach the model (17 of 160 cases here). Per edited report, mean 2,313 input and 73 output tokens.

| Model | Per edited report | 50k reports/yr | 200k reports/yr | 1M reports/yr |
|---|---|---|---|---|
| Claude Sonnet 5.5 ($2/$10 per M) | $0.0054 | $27 | $107 | $536 |
| Claude Haiku 5.5 ($0.10/$0.50 per M) | $0.0003 | $1.50 | $6 | $29 |
| GPT-6.2 Sol ($2/$10 per M, projected from Sonnet's tokens, not run) | about $0.005 | about $27 | about $107 | about $536 |

Yearly figures assume 10% of reports are edited. If every report were edited, multiply by 10.

## Limits
Synthetic cases written to have clear-cut labels; real attending edits are messier and often ambiguous. Labels and the faithfulness judge are model-made, not radiologist-made. Before clinical use this needs real de-identified prelim/final pairs with radiologist labels.
