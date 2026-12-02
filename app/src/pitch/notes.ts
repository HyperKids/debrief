export const notes = [
  {
    title: 'Debrief',
    bullets: ['I’m Isaac Kim, a medical student at UCSF.', 'Debrief puts feedback on overnight reads in PACS at your next login.'],
  },
  {
    title: 'Disclosures',
    bullets: ['No financial disclosures.'],
  },
  {
    title: 'Overnight call',
    bullets: ['You send dozens of prelims overnight.', 'You make the call on your own.'],
  },
  {
    title: 'The gap',
    bullets: ['In the morning, you’re off duty. The attending reviews the reports and changes some reads.', 'You could learn from those edits. You rarely see them.', '1.7% of scored prelims had a major discrepancy.'],
  },
  {
    title: 'Feedback today',
    bullets: ['You might get an email, usually without images.', 'The next time you log in, you have to go back through the finals by hand. That takes time.'],
  },
  {
    title: 'How Debrief works',
    bullets: [
      'The attending edits the report as usual.',
      'Before Sign, Debrief reads the changes and skips wording and formatting edits.',
      'It drafts feedback on what affects care, plus misses and good calls.',
      'The attending checks it and signs.',
      'At your next PACS login, a prompt opens the feedback.',
    ],
  },
  {
    title: 'Live demo',
    bullets: ['Right arrow steps the demo. When it ends, the next Right goes to the next slide.'],
  },
  {
    title: 'On your phone',
    bullets: ['Install from the browser.', 'You get a notification when feedback is waiting.', 'Face ID keeps feedback private.'],
  },
  {
    title: 'Does it work?',
    bullets: ['204 synthetic report pairs, written and checked by two other models.', 'Every model caught all 122 clinical edits.', 'Sonnet sent no feedback for any of the 82 wording-only reports.', 'Severity (major or minor) agreement 96 to 100%.', 'Half a cent per edited report. Free when unedited.'],
  },
  {
    title: 'What’s new',
    bullets: ['Tools today count misses or show text changes.', 'Debrief is for teaching: the edit drafts the note, signing sends it.', 'Opens at the image at next login. Good calls and flagged scans too.'],
  },
  {
    title: 'Works with hospital standards',
    bullets: ['EHR reports: FHIR live today, HL7 v2 feed tested.', 'Imaging: DICOMweb live today, opens your own PACS viewer.', 'Sign-in: hospital SSO over OpenID Connect; passkeys with biometrics or security keys.', 'AI model: any OpenAI-compatible server, on-premises or approved cloud.'],
  },
  {
    title: 'Who it’s for',
    bullets: ['Overnight residents and the attendings who sign their prelims.', 'One check before Sign.', 'Feedback is private. Show good calls too.'],
  },
  {
    title: 'Try Debrief',
    bullets: ['Thank the physicians who helped.', 'Try it at debrief.iyk.gg.'],
  },
]
