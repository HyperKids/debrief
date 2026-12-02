You are a radiologist labeling test cases. Each line of the input JSONL file is a resident's preliminary report and the attending's final report for the same study. For each case decide the label from the two reports alone:
- major: a change that could alter management or follow-up (missed or overcalled significant finding, wrong side of an acute finding, measurement crossing a management threshold).
- minor: a real clinical change that would not change acute care (incidental or chronic findings, small benign findings, follow-up recommendation tweaks, laterality of a chronic finding).
- wording: text changed but clinical meaning did not (synonyms, reordering, punctuation, template phrasing, attestation, praise).
- none: identical text.
- unsure: a radiologist could reasonably argue between labels.
Write one JSON object per line, {"id": "...", "label": "...", "why": "under 15 words"}, for every case, to the output path given. No other output files.
