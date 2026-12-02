# Debrief

Residents automatically get attending feedback on their overnight reads the next time they log in to PACS.

[Live demo](https://debrief.iyk.gg) | RSNA 2026 Vibe Coding Hackathon

![Debrief case view](docs/case-view.webp)

## At a glance

| Judging criterion | Where Debrief stands |
|---|---|
| Relevance to medical imaging | Overnight call is where residents learn to read on their own. When they rarely see what the attending changed in their prelims, it's hard to learn from what they missed. See [The problem](#the-problem). |
| Applicability | Built for residents on overnight call and the attendings who sign their prelims, inside the PACS and reporting workflow they already use. The attending's only added step is checking a drafted note before Sign. See [Design choices](#design-choices). |
| Originality and creativity | Tools today mostly count misses for quality review or show what changed in the text. Debrief is built for teaching: the attending's own edit drafts the note, signing the report sends it, and the resident sees it at their next PACS login at the relevant series and image. Good calls and flagged scans come back too. |
| Execution and integration | Works end to end at [debrief.iyk.gg](https://debrief.iyk.gg): report versions are read live from the SIIM FHIR server, each key image is pulled live over DICOMweb, feedback is drafted live by Claude, and adapters for HL7 v2 and IHE Invoke Image Display are tested. See [How it plugs in](#how-it-plugs-in). |

## The problem

Overnight call is where radiology residents learn to read on their own. They issue dozens of preliminary reports with no attending beside them. The next morning, an attending signs the final reports, sometimes changing a finding, while the resident is post-call or off service. Those edits are the clearest lesson a resident can get on their own reads: what they missed, what they overcalled, and what they got right. Yet they rarely reach the resident. Feedback depends on an attending taking the time to send an email, often without images, or on the resident digging through final reports by hand. Without it, residents can't learn from their misses, and the same miss can happen again on the next call night. In one independent-call program, 1.7% of scored prelims had a major discrepancy (Weinberg et al., _JACR_ 2015), so the reads residents learn the most from are easy to lose among 40 others.

## What it does

- **Morning sign-off (attending):** While the attending signs the final report, Debrief compares it to the prelim, skips simple wording edits and the attestation, and automatically drafts a short note from the clinical edit. The attending reads it, edits if needed, and signs. Signing automatically sends it to the resident to review later. All of it happens inside the reporting and PACS workflow they already use.
- **Next shift (resident):** When the resident badges into PACS at the start of their next shift, overnight feedback is waiting. Selecting a case opens the scan on the relevant series and image, with the attending's annotation, their note, and the report edits alongside.
- **Everything from the shift:** Major discrepancies appear first. When an attending marks a read as a good call, it appears too, so residents also get positive feedback. Scans the resident flagged overnight to review later come back with the final read, every one of the night's 40 reports opens with its images, and past shifts are easy to reach.

## Try it

Open [debrief.iyk.gg](https://debrief.iyk.gg) on desktop or a phone.

- **Guided demo** ([`/story`](https://debrief.iyk.gg/story)): walks through the full workflow: the resident's night shift, the attending reviewing cases in the morning, and the resident getting feedback at their next shift.
- **Walkthrough** ([`/tour`](https://debrief.iyk.gg/tour)): click through it yourself. Flag a scan overnight from PACS, edit and sign the attending's feedback, then open it at the next shift.
- **Resident app** ([`/app`](https://debrief.iyk.gg/app)): jump directly into the PACS feedback queue, scroll through the CT images, inspect report edits, check flagged reports, browse past shifts, and open all 40 reports. On a phone, Add to Home Screen installs it as an app that signs in with Face ID.
- **Live drafting** ([`/attending`](https://debrief.iyk.gg/attending)): edit the final report any way you like, click Draft feedback, and Claude writes the resident's note from your edit in a few seconds.
- **Live FHIR** ([`/integration`](https://debrief.iyk.gg/integration)): the prelim and final versions of three reports, read live from the SIIM hackathon FHIR server, with the edits computed between them and each key image pulled live from the SIIM DICOMweb server.

## How it plugs in

Debrief is built on the standards hospitals already use, so any institution that can provide a report feed and a viewer link can connect it. Details in [`docs/INTEGRATION.md`](docs/INTEGRATION.md).

- **Live today:** a Cloudflare Worker reads each report's preliminary and final versions from the SIIM hackathon FHIR server (FHIR R5 `DiagnosticReport` history), fetches each key image from the SIIM DICOMweb server (WADO-RS rendered frame), and drafts feedback with Claude Sonnet 5.5. Both keys stay on the server, never in the browser. If either service is down, the page shows a saved copy and says so.
- **Report feed in:** HL7 v2 ORU^R01 messages (preliminary vs final status) or FHIR `DiagnosticReport`. Adapters and tests for both are in `app/src/integration/`.
- **PACS link out:** IHE Invoke Image Display opens the hospital's own viewer at the study, and DICOMweb (WADO-RS) fetches the exact key image, live in the demo. If the attending only mentions an image number in the report text (such as "im 28"), the model can pull it out and open the scan there, so no arrow is required.
- **Sign-in:** the hospital's own SSO over OpenID Connect (Okta, Entra ID, Duo, Auth0), with passkeys for Face ID or hardware keys on the resident app. See `app/worker/sso.ts`.
- **AI model:** drafting runs on Claude by default, or on any OpenAI-compatible server, on premises or in an approved cloud (`LLM_BASE_URL`, `LLM_MODEL`). Unedited reports never reach the model.
- **Still simulated:** the reports, patients and shift timing are fictional, and the resident app runs on prepared data so it works offline.

## Design choices

- **Minimal added work for attendings:** Feedback is drafted from the edit they already made. They check it beside Sign, and signing sends it. As a planned option, attendings can hide the panel and let feedback go out fully automated, then reopen it in one click whenever they want to type a note.
- **Only the resident sees it, and nothing is graded:** Each resident sees only their own cases, with no scores or rankings. Good calls appear alongside misses.
- **Next-shift timing:** Feedback waits until the resident is rested and back at the workstation rather than arriving post-call. Interviews with 16 senior internal medicine residents found that urgency and learner readiness shaped when feedback felt timely, and trainees generally preferred to avoid feedback while post-call (Lip, Watling & Ginsburg, _Perspectives on Medical Education_ 2023).
- **Colorblind-safe severity markers:** Visual indicators separate clinical severity without relying on color alone.

## Run locally

Built with React, TypeScript, Vite, and plain CSS, served by a Cloudflare Worker.

```bash
cd app
npm install
npm run dev
```

For the live FHIR and drafting routes, put `SIIM_API_KEY` and `ANTHROPIC_API_KEY` in `app/.dev.vars` (gitignored) and run `npx wrangler dev --port 8793`. Without keys, both pages fall back to saved copies.

Build and deploy:

```bash
npm run build
npx wrangler deploy
```

## Data and credits

- All patients, demographics, and reports are fictional. No PHI is included anywhere.
- Images come from the [SIIM Hackathon Dataset](https://github.com/ImagingInformatics/hackathon-images) (TCIA collections LIDC-IDRI and TCGA-LUAD), windowed and converted to WebP, under CC BY 3.0. Full citations are in `assets/siim/CREDITS.md` (Armato et al., TCIA 2015; Albertina et al., TCIA 2016).
- Live report data comes from the [SIIM hackathon FHIR server](https://hackathon.siim.org/fhir/). Only fictional report text is sent to Claude for drafting.
- For demonstration and education only. Not for clinical use.

## Does the drafting work?

We tested the live drafting on 204 synthetic report pairs (a resident's prelim and the attending's final for the same scan). GPT-6.2 Sol and Gemini 4 Neon wrote the cases and checked each other's labels blind; the test plan was fixed before the first run. Full method, data and scripts are in [`eval/`](eval/).

| Model | Clinical edits caught | Wording-only reports with feedback | Severity (major or minor) agreement | Feedback backed by the final report* | Time per draft | Cost per year** |
|---|---|---|---|---|---|---|
| Claude Sonnet 5.5 (demo) | 122/122 | 0/82 | 100% | 98% | 1.6 s | $111 |
| Claude Opus 5.5 | 122/122 | 1/82 | 99% | 100% | 1.8 s | $223 |
| Claude Haiku 5.5 | 122/122 | 0/82 | 98% | 90% | 1.2 s | $6 |
| GPT-6.2 Sol | 122/122 | 1/82 | 96% | 100% | 7 s | about $111 |
| Gemini 4 Neon | 122/122 | 0/82 | 98% | 100% | 14 s | about $166 |

\*Both GPT-6.2 Sol and Gemini 4 Neon judged the feedback true to the final report. \*\*200,000 reports a year, 10% edited; unedited reports cost nothing. Sol and Neon ran through command-line tools, so their times include start-up. These are synthetic cases; the next step is real de-identified pairs labeled by radiologists.

## How it was built

Solo entry built with Claude Code (Opus 5.5) coordinating GitHub Copilot CLI and Codex workers across Claude Opus 5.5, Claude Fable 5.2, GPT-6.2 Astra, GPT-6.2 Sol, and Gemini 4 Neon (also used for wording).

### Stats for nerds

- Human hours: ~22 hours over 1.5 days
- Human input: ~17,500 words
- Share of code written by AI: 100%
- Built entirely during the hackathon: first commit Mon Nov 30 5:51 PM PT, after the 9 AM kickoff. 95 commits through Wed Dec 2 6:30 AM PT, squashed to one for this public repo
- Codebase: about 9,700 lines of TypeScript and CSS in 80 files, including the Worker and SSO
- Images: 403 de-identified SIIM images, 5.2 MB as WebP
- Compute: more than 4,400 GitHub Copilot credits across 27 logged worker runs on one Mac (round-two builds on the second Mac not counted)
- Models: five models from three labs wrote or reviewed code and copy (Claude Opus 5.5, Claude Fable 5.2, GPT-6.2 Astra, GPT-6.2 Sol, and Gemini 4 Neon)

## Acknowledgements

Thank you to Corinne Winston, MD, for feedback on the prototype and on how to frame the project, and to Seoiyoung Ahn, MD, MS, for talking through how residents receive feedback today. Thanks also to Microsoft and Anthropic for LLM inference credits during the hackathon.

## License

- Code is MIT (see `LICENSE`).
- Images keep their original CC BY 3.0 and MIT licenses (see `assets/siim/CREDITS.md`).
