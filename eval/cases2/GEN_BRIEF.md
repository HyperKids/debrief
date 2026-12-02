Write NEW synthetic test cases (different patients, phrasings and findings from any you may have written before) for a radiology report-comparison tool. Each case is a resident's overnight PRELIMINARY report and the attending's FINAL version of the same study. Everything is fictional; no real patient data, no names except fictional clinicians.

Output: a JSON Lines file (one JSON object per line, no prose) at the path given below, with exactly N cases. Fields:
{"id": "<prefix>-001", "exam": "CT chest with contrast", "indication": "short clinical question", "prelim": "full report text", "final": "full report text", "label": "major|minor|wording|none", "finding": "the clinical change in under 10 words, empty for wording/none", "key_terms": ["1-3 words that any correct description of the change must contain at least one of, e.g. 'pneumothorax'"], "notes": "why this label"}

Report style: realistic US radiology reports with INDICATION / COMPARISON / TECHNIQUE / FINDINGS (organ-system lines) / IMPRESSION sections, 120-250 words each. Vary exams: CT chest, CTA chest PE protocol, CT abdomen/pelvis, CT head without contrast, XR chest, CT cervical spine, US RUQ, MRI brain. Vary wording and template between cases.

Labels (use these definitions strictly):
- major: the final changes something that could alter the patient's management or follow-up: a missed or overcalled significant finding (e.g. PE, pneumothorax, hemorrhage, fracture, appendicitis, obstruction, pneumonia when asked, suspicious mass), a wrong side for an acute finding, or a measurement crossing a management threshold.
- minor: a real clinical change that would not change acute care: incidental or chronic findings, small benign-appearing findings, follow-up recommendation tweaks, laterality of a chronic finding.
- wording: the text changed but the clinical meaning did not: synonyms, reordering, punctuation, template phrasing, abbreviations expanded, adding the attestation "I have personally reviewed the images and agree with the report as amended.", adding praise like "Nice read."
- none: final is identical to prelim, character for character.
Mix wording edits into some major and minor cases too (several style edits plus one clinical change), like real attending edits. Where a final mentions series/image numbers or actions (called, notified), include them only in the final. Skip anything a radiologist would honestly argue about; every label must be clear-cut.

Distribution for your N: about 30% major, 30% minor, 30% wording, 10% none. Include several overcalls among major/minor, several multi-change cases, and some subtle wording-only edits that look clinical at a glance but are not (e.g. "No acute fracture" -> "No acute osseous abnormality" on a normal study).

Write only the file. Validate that every line parses as JSON, that "none" cases have prelim === final exactly, and that other cases differ.
