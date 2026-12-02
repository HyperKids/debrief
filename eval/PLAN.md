# Debrief drafting evaluation plan (frozen before the first prediction)

## System under test
The deployed drafting endpoint, https://debrief.iyk.gg/api/draft (prompt in app/worker/draft.ts, commit 8a44ad5 plus the wording/none fix deployed 2026-12-02 05:10 PT). Claude Sonnet 5.5, low effort, structured output. No changes to the prompt during or after the run.

## Cases
Synthetic prelim/final report pairs written by two models that never saw the drafting prompt: GPT-6.2 Sol (Codex) and Gemini 4 Neon. Each case has a label (major, minor, wording, none), a one-line finding, and key terms. All patients and reports are fictional.

Label check: each generator's cases are re-labeled blind by the other model from the report pair alone. Cases where the blind label disagrees on clinical vs not clinical, or on major vs minor, are excluded and counted. Cases whose "none" pair is not identical, or whose other pairs are identical, are excluded.

## Metrics
1. Clinical detection: of cases labeled major or minor, the share Debrief drafts feedback for (major or minor).
2. Silence on wording: of cases labeled wording or none, the share where Debrief drafts no feedback (wording or none).
3. Severity: of clinical cases Debrief detects, agreement on major vs minor; and the share of major cases called major.
4. Right finding: change line plus feedback contains at least one key term (case-insensitive).
5. No invented numbers: every number in the change line and feedback appears in the prelim or final text.
6. Length: feedback at most 30 words.
7. Correct and faithful (judge): a model from a different family (GPT-6.2 Sol) reads each pair and Debrief's output and answers: does it describe the actual clinical change correctly, and does it state anything not supported by the final report?
8. Latency: median and 90th percentile.

95% confidence intervals: Wilson score.

## Failures
A response that falls back (rate limit, timeout) is retried up to 3 times; if it never returns live, it counts as a miss for every metric.

## Amendment before the first prediction (05:30 PT)
- The endpoint now returns token counts (`usage`), used to report measured cost per draft.
- A code check skips the model when the final equals the prelim, or differs only by whitespace and the attestation line. Those cases return none or wording with zero tokens.
- The same cases are also run with `model: claude-haiku-5-5` for comparison. Sonnet 5.5 is the primary result.
- Cost per draft = measured input and output tokens x list price (Sonnet 5.5 $2/$10 per million, Haiku 5.5 $0.10/$0.50; GPT-6.2 Sol $2/$10, projected from Sonnet's token counts, not run).

## Round 2 (06:50 PT, before any round-2 result was scored)
- Prompt v2 (commit 4126ea4): teaching points only when the final report states them, no restating severity or care impact, examples rewritten without general reminders. Changed because the round-1 judge flagged exactly these.
- 45 new, harder cases from Gemini 4 Neon (prefix neonb), blind-labeled by GPT-6.2 Sol. They were written after v2 and never seen during prompt changes.
- Models: Claude Sonnet 5.5, Haiku 5.5 and Opus 5.5 through the live endpoint; GPT-6.2 Sol and Gemini 4 Neon through their command-line tools with the same prompt and the same unedited-report check (their latency includes CLI start-up and is not comparable).
- Same metrics and judge (GPT-6.2 Sol). Judge sees outputs without the model name.
- Cost: measured Claude tokens x list price; Sol ($2/$10) and Neon ($3/$15) projected from Sonnet's token counts.

## Round 3 (07:35 PT)
- Prompt v3 (this commit's parent chain): actions in the final's own words (round 2's judge flagged "Called" where the final said "discussed with"), and copy anatomy, sides, sizes and image numbers exactly.
- All five models rerun on all 205 cases. Two judges, GPT-6.2 Sol and Gemini 4 Neon, grade every model's feedback blind to the model; "backed by the report" requires both judges to agree. Round 2 results are kept in results/v2-*.
