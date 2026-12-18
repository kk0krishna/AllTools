import type { Cases } from "./types";

const range = (prefix: string, count: number, value: number) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`${prefix}${i + 1}`, value]));

// Every MoCA item answered with full marks (education point not earned).
const MOCA_FULL = { age: 0, one: 1, two: 1, three: 3, four: 1, five: 1, six: 1, eight: 1, nine: 1, ten: 1, eleven: 3, twelve: 1, thirteen: 1, fourteen: 1, fifteen: 1, sixteen: 1, seventeen: 5, eighteen: 6 };
// Every MoCA item answered with zero marks.
const MOCA_ZERO = { age: 0, one: 0, two: 0, three: 0, four: 0, five: 0, six: 0, eight: 0, nine: 0, ten: 0, eleven: 0, twelve: 0, thirteen: 0, fourteen: 0, fifteen: 0, sixteen: 0, seventeen: 0, eighteen: 0 };

const cases: Cases = {
  "ham-d-depression-scale": {
    source: "hamilton-depression-rating-scale-hamd",
    deviates: "Option wording shortened; agitation keeps the reference's 0 to 2 range, so the maximum is 50.",
    cases: [
      { given: { depressedmood: 4, guilt: 3 }, value: 7, verdict: "Normal" }, // 4 + 3 = 7
      { given: { depressedmood: 4, guilt: 4 }, value: 8, verdict: "Mild" }, // 8
      { given: { depressedmood: 4, guilt: 4, suicide: 4, initialinsomnia: 1 }, value: 13, verdict: "Mild" }, // 4+4+4+1
      { given: { depressedmood: 4, guilt: 4, suicide: 4, initialinsomnia: 1, insomnia: 1 }, value: 14, verdict: "Moderate" }, // 14
      { given: { depressedmood: 4, guilt: 4, suicide: 4, workinterests: 4, initialinsomnia: 2 }, value: 18, verdict: "Moderate" }, // 4*4+2
      { given: { depressedmood: 4, guilt: 4, suicide: 4, workinterests: 4, initialinsomnia: 2, insomnia: 1 }, value: 19, verdict: "Severe" }, // 19
      { given: { depressedmood: 4, guilt: 4, suicide: 4, workinterests: 4, initialinsomnia: 2, insomnia: 2, delayed: 2 }, value: 22, verdict: "Severe" }, // 16+6
      { given: { depressedmood: 4, guilt: 4, suicide: 4, workinterests: 4, initialinsomnia: 2, insomnia: 2, delayed: 2, agitation: 1 }, value: 23, verdict: "Very severe" }, // 23
    ],
  },
  "heads-ed-screen": {
    source: "heads-ed",
    cases: [
      { given: {}, value: 0, verdict: "No needs" },
      { given: { suicidality: 2 }, value: 2, verdict: "Consider referral" }, // suicidality 2 alone triggers referral
      { given: { home: 1, education: 1, peers: 1, drugs: 1, suicidality: 1, emotions: 1, discharge: 1 }, value: 7, verdict: "non-urgent" }, // 7 < 8
      { given: { home: 2, education: 1, peers: 1, drugs: 1, suicidality: 1, emotions: 1, discharge: 1 }, value: 8, verdict: "Consider referral" }, // 2+6 = 8
      { given: { home: 2, education: 2 }, value: 4, verdict: "prompt action" }, // 4, no suicidality 2
    ],
  },
  "iwg-2-alzheimer-criteria": {
    source: "international-working-group-iwg-2-criteria-alzheimers-disease-diagnosis",
    cases: [
      { given: { parta1: 1, parta2: 1, partb2: 1 }, value: "Criteria met" },
      { given: { parta1: 1, parta2: 1 }, value: "Criteria not met", rows: [["Part B, biomarker evidence", "Absent"]] },
      { given: { parta1: 1, partb1: 1 }, value: "Criteria not met", rows: [["Part A, clinical phenotype", "Not met"]] },
      { given: { clinical1: 1 }, value: "Not typical AD" },
      { given: { other3: 1 }, value: "Not typical AD" },
    ],
  },
  "major-depression-index-mdi": {
    source: "major-depression-index-mdi",
    deviates: "Fields kept, but restless/subdued and the two appetite items count only their higher score, as the instructions say.",
    cases: [
      { given: {}, value: 0, verdict: "No depression", rows: [["DSM-IV rule for major depression", "Not met"]] },
      // pairs count once: max(5,5) + max(5,5) = 10
      { given: { restless: 5, subdued: 5, reduced_appetite: 5, increased_appetite: 5 }, value: 10, verdict: "No depression" },
      { given: { sad: 5, lost_interest: 5, lacking_energy: 5, self_confident: 4 }, value: 19, verdict: "No depression" },
      { given: { sad: 5, lost_interest: 5, lacking_energy: 5, self_confident: 5 }, value: 20, verdict: "Mild", rows: [["Diagnostic-level symptoms", "4 of 9"], ["DSM-IV rule for major depression", "Not met"]] }, // guilt group counts once
      { given: { sad: 5, lost_interest: 5, lacking_energy: 5, self_confident: 5, guilt: 4 }, value: 24, verdict: "Mild" }, // 15 + 5 + 4
      { given: { sad: 5, lost_interest: 5, lacking_energy: 5, self_confident: 5, guilt: 5 }, value: 25, verdict: "Moderate" },
      // 5*5 + 4 = 29
      { given: { sad: 5, lost_interest: 5, lacking_energy: 5, self_confident: 5, guilt: 5, life: 4 }, value: 29, verdict: "Moderate" },
      { given: { sad: 5, lost_interest: 5, lacking_energy: 5, self_confident: 5, guilt: 5, life: 5 }, value: 30, verdict: "Severe", rows: [["Diagnostic-level symptoms", "5 of 9"], ["DSM-IV rule for major depression", "Met"]] },
      // 4+4+4 + 3 (max self/guilt) + 3 + 3 + 3 (max restless/subdued) + 3 + 0 = 27; 8 symptoms
      { given: { sad: 4, lost_interest: 4, lacking_energy: 4, self_confident: 3, life: 3, concentration: 3, subdued: 3, sleeping: 3 }, value: 27, verdict: "Moderate", rows: [["Diagnostic-level symptoms", "8 of 9"], ["DSM-IV rule for major depression", "Met"]] },
      // 5 symptoms but neither low mood nor lost interest at level 4: rule fails
      { given: { sad: 3, lost_interest: 3, lacking_energy: 4, guilt: 3, life: 3, concentration: 3, sleeping: 3 }, value: 22, verdict: "Mild", rows: [["Low mood or lost interest at diagnostic level", "No"], ["DSM-IV rule for major depression", "Not met"]] }, // 3+3+4+0+3+3+3+0+3+0 = 22
    ],
  },
  "madrs-depression-scale": {
    source: "montgomery-asberg-depression-rating-scale-madrs",
    deviates: "Option wording shortened; the unlabelled in-between scores are named as between two anchors.",
    cases: [
      { given: {}, value: 0, verdict: "absent" },
      { given: { apparent: 6, reported: 2 }, value: 8, verdict: "absent" },
      { given: { apparent: 6, reported: 3 }, value: 9, verdict: "Mild" },
      { given: { apparent: 6, reported: 6, tension: 5 }, value: 17, verdict: "Mild" },
      { given: { apparent: 6, reported: 6, tension: 5, sleep: 1 }, value: 18, verdict: "Moderate" },
      { given: { apparent: 6, reported: 6, tension: 6, sleep: 6, appetite: 6, concentration: 4 }, value: 34, verdict: "Moderate" }, // 30 + 4
      { given: { apparent: 6, reported: 6, tension: 6, sleep: 6, appetite: 6, concentration: 4, lassi: 1 }, value: 35, verdict: "Severe" },
      { given: { apparent: 6, reported: 6, tension: 6, sleep: 6, appetite: 6, concentration: 6, lassi: 6, feel: 6, pessimistic: 6, suicidal: 6 }, value: 60, verdict: "Severe" },
    ],
  },
  "moca-cognitive-assessment": {
    source: "montreal-cognitive-assessment-moca",
    deviates: "Unscored memory registration item (seven) left out; the education question keeps its id.",
    cases: [
      // 5 + 3 + 6 + 3 + 2 + 5 + 6 = 30
      { given: MOCA_FULL, value: 30, verdict: "normal" },
      // 30 raw + 1 education point is capped at 30
      { given: { ...MOCA_FULL, age: 1 }, value: 30, verdict: "normal" },
      // no delayed recall: 30 - 5 = 25
      { given: { ...MOCA_FULL, seventeen: 0 }, value: 25, verdict: "Below the cut-off" },
      // 25 + 1 education point = 26
      { given: { ...MOCA_FULL, seventeen: 0, age: 1 }, value: 26, verdict: "normal" },
      // recall 5 + orientation 5 = 10
      { given: { ...MOCA_ZERO, seventeen: 5, eighteen: 5 }, value: 10, verdict: "Moderate" },
      // clock 3 + serial 3 + recall 5 + orientation 6 = 17
      { given: { ...MOCA_ZERO, three: 3, eleven: 3, seventeen: 5, eighteen: 6 }, value: 17, verdict: "Moderate" },
      // recall 5 + orientation 4 = 9
      { given: { ...MOCA_ZERO, seventeen: 5, eighteen: 4 }, value: 9, verdict: "Severe" },
      // 17 + 1 = 18 (mild range)
      { given: { ...MOCA_ZERO, three: 3, eleven: 3, seventeen: 5, eighteen: 6, age: 1 }, value: 18, verdict: "mild range" },
    ],
  },
  "nincds-adrda-alzheimer-criteria": {
    source: "nincds-adrda-criteria-alzheimers-disease",
    deviates: "Possible AD needs any one of its three situations (as in McKhann 1984), not all three as the reference says.",
    cases: [
      { given: { tests: 1, deficits: 1, memory: 1, disturbance: 1, onset: 1, absence: 1 }, value: "Probable AD" },
      { given: { histo: 1, tests: 1, deficits: 1, memory: 1, disturbance: 1, onset: 1, absence: 1 }, value: "Definite AD" },
      { given: { tests: 1, deficits: 1, memory: 1, disturbance: 1, onset: 1, syndrome: 1 }, value: "Possible AD" },
      { given: { presence: 1 }, value: "Possible AD" },
      { given: {}, value: "Criteria not met" },
      { given: { histo: 1 }, value: "Criteria not met" },
    ],
  },
  "pss-3-suicide-screener": {
    source: "patient-safety-screener-3-pss-3",
    deviates: "The three screening questions start unanswered so that a skipped question cannot read as No.",
    cases: [
      { given: { depressed: 0, ideation: 0, attempt: 0 }, value: "Negative" },
      { given: { depressed: 1, ideation: 0, attempt: 0 }, value: "Negative", rows: [["Low mood", "Yes"]] },
      { given: { depressed: 0, ideation: 1, attempt: 0 }, value: "Positive" },
      { given: { depressed: 0, ideation: 0, attempt: 1, when: 3 }, value: "Positive", rows: [["Last attempt", "More than 6 months ago"]] },
      { given: { depressed: 0, ideation: 2, attempt: 0 }, value: "Incomplete" },
    ],
  },
  "phq-9-depression-questionnaire": {
    source: "phq9-patient-health-questionnaire9",
    cases: [
      { given: {}, value: 0, verdict: "Minimal" },
      { given: { interest: 2, depressed: 2 }, value: 4, verdict: "Minimal" },
      { given: { interest: 3, depressed: 2 }, value: 5, verdict: "Mild" },
      { given: { interest: 3, depressed: 3, sleep: 3 }, value: 9, verdict: "Mild" },
      { given: { interest: 3, depressed: 3, sleep: 3, tired: 1 }, value: 10, verdict: "Moderate" },
      { given: { interest: 3, depressed: 3, sleep: 3, tired: 3, appetite: 2 }, value: 14, verdict: "Moderate" },
      { given: { interest: 3, depressed: 3, sleep: 3, tired: 3, appetite: 3 }, value: 15, verdict: "Moderately severe" },
      { given: { interest: 3, depressed: 3, sleep: 3, tired: 3, appetite: 3, failure: 3, concentration: 1 }, value: 19, verdict: "Moderately severe" },
      { given: { interest: 3, depressed: 3, sleep: 3, tired: 3, appetite: 3, failure: 3, concentration: 2 }, value: 20, verdict: "Severe" },
      // the tenth item is not scored: 2 only, plus impact 3
      { given: { interest: 1, depressed: 1, problems_difficult: 3 }, value: 2, verdict: "Minimal", rows: [["Effect on daily life", "Extremely difficult"]] },
      { given: { death: 1 }, value: 1, rows: [["Thoughts of death or self-harm", "Reported: ask about suicide risk today"]] },
    ],
  },
  "pc-ptsd-5-screen": {
    source: "primary-care-ptsd-screen-dsm-5-pc-ptsd",
    deviates: "Question 1 starts unanswered so that an unasked question cannot read as No.",
    cases: [
      { given: { q1: 0 }, value: 0, verdict: "Negative" },
      { given: { q1: 1 }, value: 0, verdict: "Negative" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1 }, value: 3, verdict: "Negative" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 }, value: 4, verdict: "Positive" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1, q6: 1 }, value: 5, verdict: "Positive" },
    ],
  },
  "qids-sr-16-depression-inventory": {
    source: "quick-inventory-depressive-symptomatology-qids",
    deviates: "Option wording shortened.",
    cases: [
      { given: {}, value: 0, verdict: "No depression" },
      // sleep takes the highest of 3, 2, 1, 0 = 3
      { given: { onset_insomnia: 3, mid_insomnia: 2, early_insomnia: 1 }, value: 3, verdict: "No depression" },
      { given: { mood: 3, involvement: 2 }, value: 5, verdict: "No depression" },
      { given: { mood: 3, involvement: 3 }, value: 6, verdict: "Mild" },
      { given: { mood: 3, involvement: 3, energy_fatiguability: 3, concentration: 2 }, value: 11, verdict: "Moderate" },
      { given: { mood: 3, involvement: 3, energy_fatiguability: 3, concentration: 3, outlook: 3, suicidal_ideation: 1 }, value: 16, verdict: "Severe" },
      { given: { mood: 3, involvement: 3, energy_fatiguability: 3, concentration: 3, outlook: 3, suicidal_ideation: 3, onset_insomnia: 3 }, value: 21, verdict: "Very severe" },
      // sleep 3 + mood 2 + weight max(2,3,1,0)=3 + concentration 2 + outlook 1 + suicide 1 + interest 2 + fatigue 1 + psychomotor max(1,2)=2 = 17
      { given: { onset_insomnia: 3, mid_insomnia: 2, early_insomnia: 1, mood: 2, appetite_decrease: 2, appetite_increase: 3, weight_decrease: 1, concentration: 2, outlook: 1, suicidal_ideation: 1, involvement: 2, energy_fatiguability: 1, psychomotor_slowing: 1, psychomotor_agitation: 2 }, value: 17, verdict: "Severe" },
      // 9 domains at 3 each = 27
      { given: { onset_insomnia: 3, mood: 3, appetite_decrease: 3, concentration: 3, outlook: 3, suicidal_ideation: 3, involvement: 3, energy_fatiguability: 3, psychomotor_slowing: 3 }, value: 27, verdict: "Very severe" },
    ],
  },
  "rass-sedation-scale": {
    source: "richmond-agitation-sedation-scale-rass",
    deviates: "Option wording expanded with the standard definitions.",
    cases: [
      { given: { patient_description: 0 }, value: 0, verdict: "Alert and calm" },
      { given: { patient_description: 4 }, value: 4, verdict: "Combative" },
      { given: { patient_description: -2 }, value: -2, verdict: "Light sedation" },
      { given: { patient_description: -5 }, value: -5, verdict: "Unarousable" },
    ],
  },
  "ace-score": {
    source: "adverse-childhood-experiences-ace-score",
    deviates: "Each item is a short topic label, with the detail in the hint.",
    cases: [
      { given: {}, value: 0, verdict: "No adverse" },
      { given: { q1: 1, q6: 1 }, value: 2, verdict: "Some adverse" },
      { given: { q1: 1, q2: 1, q3: 1 }, value: 3, verdict: "Some adverse" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1 }, value: 4, verdict: "Four or more" },
      { given: { ...range("q", 10, 1) }, value: 10, verdict: "Four or more" },
    ],
  },
  "beam-value": {
    source: "beam-value",
    cases: [
      { given: { bedtime: 180, am: 120 }, value: 60, verdict: "High", rows: [["Same difference in mmol/L", "3.3 mmol/L"]] }, // 180 - 120 = 60; 60 / 18.016 = 3.33
      { given: { bedtime: 150, am: 100 }, value: 50, verdict: "Medium" }, // exactly 50 is medium
      { given: { bedtime: 140, am: 140 }, value: 0, verdict: "Medium" }, // 0 is medium
      { given: { bedtime: 100, am: 110 }, value: -10, verdict: "Low" },
    ],
  },
  "dds-17-diabetes-distress": {
    source: "diabetes-distress-scale-dds17",
    deviates: "Item wording shortened to topic labels.",
    cases: [
      // all 1: 17 / 17 = 1
      { given: {}, value: 1, verdict: "Little or no" },
      // 16 x 2 + 1 = 33; 33 / 17 = 1.94
      { given: { ...range("q", 16, 2) }, value: 1.94, verdict: "Little or no" },
      // 17 x 2 = 34; 34 / 17 = 2
      { given: { ...range("q", 17, 2) }, value: 2, verdict: "Moderate" },
      // 16 x 3 + 2 = 50; 50 / 17 = 2.94. Interpersonal (3+3+2)/3 = 2.67
      { given: { ...range("q", 16, 3), q17: 2 }, value: 2.94, verdict: "Moderate", rows: [["Interpersonal distress", "2.67"], ["Emotional burden", "3.00"]] },
      // 17 x 3 = 51; 51 / 17 = 3
      { given: { ...range("q", 17, 3) }, value: 3, verdict: "High" },
    ],
  },
  "mood-disorder-questionnaire": {
    source: "mood-disorder-questionnaire-mdq",
    cases: [
      { given: {}, value: "Negative screen", rows: [["Symptoms reported", "0 of 13"]] },
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, s2: 1, s3: 2 }, value: "Positive screen" }, // 7 symptoms, together, moderate
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, s2: 1, s3: 3 }, value: "Positive screen" }, // serious
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, s2: 1, s3: 1 }, value: "Negative screen" }, // minor problem only
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, s2: 1, s3: 3 }, value: "Negative screen" }, // 6 symptoms
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1, j: 1, k: 1, l: 1, m: 1, s2: 0, s3: 3 }, value: "Negative screen", rows: [["Symptoms reported", "13 of 13"], ["Occurred in the same period", "No"]] },
    ],
  },
};

export default cases;
