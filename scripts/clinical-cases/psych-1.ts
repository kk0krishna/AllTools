import type { Cases } from "./types";

const AMT10_IDS = ["age", "time", "year", "homeaddress", "jobs", "date", "ww1", "president", "count", "recall"];
/** Answers the first `correct` AMT-10 items right and the rest wrong. */
const amt10 = (correct: number): Record<string, number> => Object.fromEntries(AMT10_IDS.map((id, i) => [id, i < correct ? 1 : 0]));

const BIPOLAR_I = {
  manicsymptom1: 1, manicsymptom2: 1, manicsymptom3: 1, manicsymptom4: 1,
  manic1: 1, manic2: 1, manic3: 1, not_psychotic: 1,
};
const BIPOLAR_II = {
  hypomanicsymptom1: 1, hypomanicsymptom2: 1, hypomanicsymptom3: 1, hypomanicsymptom4: 1,
  hypomanic1: 1, hypomanic2: 1, hypomanic3: 1, hypomanic4: 1, hypomanic5: 1,
  mood: 1, loss: 1, weight: 1, insomnia: 1, fatigue: 1, two: 1, three: 1, not_psychotic: 1,
};

const cases: Cases = {
  "4at-delirium-screen": {
    source: "4-test-delirium-assessment",
    cases: [
      { given: {}, value: 0, verdict: "unlikely" },
      { given: { alert: 4 }, value: 4, verdict: "Possible delirium" },
      { given: { amt: 1, atte: 2 }, value: 3, verdict: "Possible cognitive impairment" },
      { given: { amt: 2, atte: 1, acute: 4 }, value: 7, verdict: "Possible delirium" },
    ],
  },
  "abbey-pain-scale": {
    source: "abbey-pain-scale-dementia-patients",
    cases: [
      { given: {}, value: 0, verdict: "No pain" },
      { given: { vocal: 1, face: 1, body: 1 }, value: 3, verdict: "Mild" },
      { given: { vocal: 2, face: 2, body: 2, behav: 1 }, value: 7, verdict: "Mild" },
      { given: { vocal: 2, face: 2, body: 2, behav: 1, physio: 1 }, value: 8, verdict: "Moderate" },
      { given: { vocal: 3, face: 3, body: 3, behav: 3, physio: 1 }, value: 13, verdict: "Moderate" },
      { given: { vocal: 3, face: 3, body: 3, behav: 3, physio: 2 }, value: 14, verdict: "Severe" },
    ],
  },
  "amt-4": {
    source: "abbreviated-mental-test-4-amt-4",
    cases: [
      { given: { age: 1, birth: 1, place: 1, year: 1 }, value: 4, verdict: "Normal" },
      { given: { age: 0, birth: 1, place: 1, year: 1 }, value: 3, verdict: "Abnormal" },
      { given: { age: 0, birth: 0, place: 0, year: 0 }, value: 0, verdict: "Abnormal" },
    ],
  },
  "amt-10": {
    source: "abbreviated-mental-test-amt-10",
    deviates: "Items have no starting answer, so an unanswered question cannot silently score 0. Two item labels are reworded to match the published versions.",
    cases: [
      { given: amt10(10), value: 10, verdict: "No impairment" },
      { given: amt10(7), value: 7, verdict: "No impairment" },
      { given: amt10(6), value: 6, verdict: "Moderate" },
      { given: amt10(4), value: 4, verdict: "Moderate" },
      { given: amt10(3), value: 3, verdict: "Severe" },
    ],
  },
  "awol-delirium-score": {
    source: "awol-score-delirium",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Low" },
      { given: { age: 1 }, value: 1, verdict: "Low" },
      { given: { age: 1, world: 1 }, value: 2, verdict: "Intermediate" },
      { given: { age: 1, world: 1, orient: 1 }, value: 3, verdict: "High delirium risk" },
      { given: { age: 1, world: 1, orient: 1, nursing: 1 }, value: 4, verdict: "Very high" },
    ],
  },
  "berlin-ards-criteria": {
    source: "berlin-criteria-acute-respiratory-distress-syndrome",
    cases: [
      { given: { req1: 1, req2: 1, req3: 1, risk1: 1, severity: 1 }, value: "Mild ARDS", rows: [["Hospital mortality in the Berlin cohort", "27%"]] },
      { given: { req1: 1, req2: 1, req3: 1, risk1: 1, severity: 2 }, value: "Moderate ARDS", rows: [["Hospital mortality in the Berlin cohort", "32%"]] },
      { given: { req1: 1, req2: 1, req3: 1, risk1: 1, severity: 3 }, value: "Severe ARDS", rows: [["Hospital mortality in the Berlin cohort", "45%"]] },
      { given: { req1: 1, req2: 1, req3: 0, risk1: 1, severity: 3 }, value: "Not met" },
      { given: { req1: 1, req2: 1, req3: 1, risk1: 0, severity: 2 }, value: "Not met" },
      { given: { req1: 1, req2: 1, req3: 1, risk1: 1, severity: 0 }, value: "Not met" },
    ],
  },
  "cdr-dementia-rating": {
    source: "clinical-dementia-rating-cdr-scale",
    cases: [
      { given: { m: 0, o: 0, jps: 0, ca: 0, hh: 0, pc: 0 }, value: 0, verdict: "No dementia", rows: [["Sum of boxes (CDR-SB)", "0 of 18"]] },
      // Memory 0.5, none of the others at 1 or more: CDR 0.5. Boxes 0.5.
      { given: { m: 0.5, o: 0, jps: 0, ca: 0, hh: 0, pc: 0 }, value: 0.5, verdict: "Questionable", rows: [["Sum of boxes (CDR-SB)", "0.5 of 18"]] },
      // Memory 0 with two others at 0.5: CDR 0.5. Boxes 1.
      { given: { m: 0, o: 0.5, jps: 0.5, ca: 0, hh: 0, pc: 0 }, value: 0.5, verdict: "Questionable", rows: [["Sum of boxes (CDR-SB)", "1 of 18"]] },
      // Memory 0.5 with three others at 1: CDR 1. Boxes 0.5 + 3 = 3.5.
      { given: { m: 0.5, o: 1, jps: 1, ca: 1, hh: 0, pc: 0 }, value: 1, verdict: "Mild dementia", rows: [["Sum of boxes (CDR-SB)", "3.5 of 18"]] },
      // Memory 1: two secondary equal (1), three below at 0. Majority below is 0, cannot be 0, so 0.5. Boxes 3.
      { given: { m: 1, o: 1, jps: 1, ca: 0, hh: 0, pc: 0 }, value: 0.5, verdict: "Questionable", rows: [["Sum of boxes (CDR-SB)", "3 of 18"], ["Stage by sum of boxes", "Questionable to very mild"]] },
      // Memory 2, three secondary equal to it: CDR 2. Boxes 2+2+2+2+1+1 = 10.
      { given: { m: 2, o: 2, jps: 2, ca: 2, hh: 1, pc: 1 }, value: 2, verdict: "Moderate dementia", rows: [["Sum of boxes (CDR-SB)", "10 of 18"], ["Stage by sum of boxes", "Moderate"]] },
      // Memory 3 with one equal, two at 2, two at 1: tie, score nearest memory (2). Boxes 3+3+2+2+1+1 = 12.
      { given: { m: 3, o: 3, jps: 2, ca: 2, hh: 1, pc: 1 }, value: 2, verdict: "Moderate dementia", rows: [["Sum of boxes (CDR-SB)", "12 of 18"]] },
      // Memory 1, three secondary above (2) and two below (0): 3 to 2 split gives memory. Boxes 1+6 = 7.
      { given: { m: 1, o: 2, jps: 2, ca: 2, hh: 0, pc: 0 }, value: 1, verdict: "Mild dementia", rows: [["Sum of boxes (CDR-SB)", "7 of 18"], ["Stage by sum of boxes", "Mild"]] },
      { given: { m: 3, o: 3, jps: 3, ca: 3, hh: 3, pc: 3 }, value: 3, verdict: "Severe dementia", rows: [["Sum of boxes (CDR-SB)", "18 of 18"]] },
    ],
  },
  "c-ssrs-screener": {
    source: "columbia-suicide-severity-rating-scale-c-ssrs",
    deviates: "Follow-up questions are shown only when they apply, as the screener directs, instead of defaulting to No.",
    cases: [
      { given: { a: 0, b: 0, f: 0 }, value: "No risk identified" },
      { given: { a: 1, b: 0, f: 0 }, value: "Low risk" },
      { given: { a: 1, b: 1, c: 0, d: 0, e: 0, f: 0 }, value: "Low risk" },
      { given: { a: 1, b: 1, c: 1, d: 0, e: 0, f: 0 }, value: "Moderate risk" },
      { given: { a: 1, b: 0, f: 1, g: 0 }, value: "Moderate risk" },
      { given: { a: 1, b: 0, f: 1, g: 1 }, value: "High risk" },
      { given: { a: 1, b: 1, c: 1, d: 1, e: 0, f: 0 }, value: "High risk" },
      { given: { a: 1, b: 1, c: 0, d: 0, e: 1, f: 0 }, value: "High risk" },
    ],
  },
  "cam-icu": {
    source: "confusion-assessment-method-icu-cam-icu",
    deviates: "No question starts on No, because an unassessed feature must not read as absent.",
    cases: [
      { given: { rass_3: 0 }, value: "Not assessable" },
      { given: { rass_3: 1, baseline_status: 0, mental_status: 0 }, value: "Negative" },
      { given: { rass_3: 1, baseline_status: 1, mental_status: 0, attention_test: 0 }, value: "Negative" },
      { given: { rass_3: 1, baseline_status: 0, mental_status: 1, attention_test: 1, rass_score: 0, error_questions: 0 }, value: "Negative" },
      { given: { rass_3: 1, baseline_status: 1, mental_status: 1, attention_test: 1, rass_score: 1, error_questions: 0 }, value: "Positive" },
      { given: { rass_3: 1, baseline_status: 0, mental_status: 1, attention_test: 1, rass_score: 0, error_questions: 1 }, value: "Positive" },
    ],
  },
  "capd-pediatric-delirium": {
    source: "cornell-assessment-pediatric-delirium-capd",
    deviates: "Item ids keep the reference names. Labels are shortened and the age descriptions are paraphrased.",
    cases: [
      { given: { age: 1 }, value: 0, verdict: "negative" },
      // Restless 4 + inconsolable 4 = 8: still negative.
      { given: { age: 5, restless5: 4, incon5: 4 }, value: 8, verdict: "negative" },
      // 4 + 4 + slow to respond 1 = 9: positive.
      { given: { age: 5, restless5: 4, incon5: 4, time5: 1 }, value: 9, verdict: "positive" },
      // Eye contact never 4 + purposeful never 4 + aware sometimes... aware 1 (often) = 9.
      { given: { age: 7, eye7: 4, purpose7: 4, aware7: 1 }, value: 9, verdict: "positive" },
    ],
  },
  "dsm5-bipolar-disorder": {
    source: "dsm-5-criteria-bipolar-disorder",
    deviates: "Added a question for irritable-only mood (shown when exactly 3 symptoms are present) and one for exclusion of a psychotic disorder, which the reference only states in its notes.",
    cases: [
      // 4 manic symptoms and all manic criteria: bipolar I.
      { given: BIPOLAR_I, value: "Bipolar I", rows: [["Manic episode", "Yes"], ["Hypomanic episode", "No"]] },
      // Exactly 3 symptoms, mood only irritable: 4 are needed, so no manic episode.
      { given: { manicsymptom1: 1, manicsymptom2: 1, manicsymptom3: 1, manic_irritable_only: 1, manic1: 1, manic2: 1, manic3: 1, not_psychotic: 1 }, value: "Not met", rows: [["Manic episode", "No"]] },
      // Exactly 3 symptoms with elevated mood: enough.
      { given: { manicsymptom1: 1, manicsymptom2: 1, manicsymptom3: 1, manic_irritable_only: 0, manic1: 1, manic2: 1, manic3: 1, not_psychotic: 1 }, value: "Bipolar I" },
      // Hypomania (4 symptoms) plus a depressive episode (5 symptoms): bipolar II.
      { given: BIPOLAR_II, value: "Bipolar II", rows: [["Manic episode", "No"], ["Hypomanic episode", "Yes"], ["Major depressive episode", "Yes"]] },
      // Add a manic episode: bipolar I takes precedence.
      { given: { ...BIPOLAR_II, ...BIPOLAR_I }, value: "Bipolar I" },
      // Psychotic disorder not excluded.
      { given: { ...BIPOLAR_I, not_psychotic: 0 }, value: "Not met", verdict: "psychotic" },
      // Only 4 depressive symptoms.
      { given: { ...BIPOLAR_II, fatigue: 0 }, value: "Not met", rows: [["Major depressive episode", "No"]] },
    ],
  },
  "dsm5-major-depressive-disorder": {
    source: "dsm-5-criteria-major-depressive-disorder",
    cases: [
      { given: { mood: 1, loss: 1, weight: 1, insomnia: 1, fatigue: 1, two: 1, three: 1, four: 1, five: 1 }, value: "Met", rows: [["Symptoms present", "5 of 9"]] },
      { given: { mood: 1, loss: 1, weight: 1, insomnia: 1, two: 1, three: 1, four: 1, five: 1 }, value: "Not met", rows: [["Symptoms present", "4 of 9"]] },
      // Five symptoms but neither low mood nor loss of interest.
      { given: { weight: 1, insomnia: 1, psycho: 1, fatigue: 1, guilt: 1, two: 1, three: 1, four: 1, five: 1 }, value: "Not met", rows: [["Mood or interest symptom present", "No"]] },
      // Prior manic or hypomanic episode.
      { given: { mood: 1, loss: 1, weight: 1, insomnia: 1, fatigue: 1, two: 1, three: 1, four: 1, five: 0 }, value: "Not met" },
    ],
  },
  "dsm5-ptsd": {
    source: "dsm-5-criteria-posttraumatic-stress-disorder",
    cases: [
      { given: { exp1: 1, int1: 1, av1: 1, mo1: 1, mo2: 1, alt1: 1, alt2: 1, req1: 1, req2: 1, req3: 1 }, value: "Met" },
      // Only one negative mood and thinking symptom.
      { given: { exp1: 1, int1: 1, av1: 1, mo1: 1, alt1: 1, alt2: 1, req1: 1, req2: 1, req3: 1 }, value: "Not met", rows: [["Mood and thinking (2 needed)", "1"]] },
      // Lasts under a month.
      { given: { exp1: 1, int1: 1, av1: 1, mo1: 1, mo2: 1, alt1: 1, alt2: 1, req1: 0, req2: 1, req3: 1 }, value: "Not met" },
      { given: { int1: 1, av1: 1, mo1: 1, mo2: 1, alt1: 1, alt2: 1, req1: 1, req2: 1, req3: 1 }, value: "Not met", rows: [["Exposure (1 needed)", "No"]] },
    ],
  },
  "dsm5-binge-eating-disorder": {
    source: "dsmv-diagnostic-criteria-for-binge-eating-disorder",
    cases: [
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, h: 1, i: 1, j: 1, episodes: 2 }, value: "Met", rows: [["Associated features", "3 of 5 (3 needed)"], ["Severity", "Moderate"]] },
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, h: 1, i: 1, j: 1, episodes: 4 }, value: "Met", rows: [["Associated features", "3 of 5 (3 needed)"], ["Severity", "Extreme"]] },
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, h: 1, i: 1, j: 1 }, value: "Met" },
      { given: { a: 1, b: 1, c: 1, d: 1, h: 1, i: 1, j: 1 }, value: "Not met", rows: [["Associated features", "2 of 5 (3 needed)"]] },
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, h: 1, i: 1, j: 0 }, value: "Not met" },
    ],
  },
  "epds-postnatal-depression": {
    source: "edinburgh-postnatal-depression-scale-epds",
    cases: [
      { given: {}, value: 0, verdict: "Negative" },
      { given: { q1: 3, q2: 3, q3: 3 }, value: 9, verdict: "Negative" },
      { given: { q1: 3, q2: 3, q3: 3, q4: 1 }, value: 10, verdict: "possible depression" },
      { given: { q1: 3, q2: 3, q3: 3, q4: 3 }, value: 12, verdict: "possible depression" },
      { given: { q1: 3, q2: 3, q3: 3, q4: 3, q5: 1 }, value: 13, verdict: "depression likely" },
      { given: { q10: 1 }, value: 1, verdict: "Negative", rows: [["Self-harm item", "Scored 1 of 3"]] },
    ],
  },
  "gad-7": {
    source: "gad7-general-anxiety-disorder7",
    cases: [
      { given: {}, value: 0, verdict: "Minimal" },
      { given: { nervous: 3, restless: 1 }, value: 4, verdict: "Minimal" },
      { given: { nervous: 3, restless: 1, afraid: 1 }, value: 5, verdict: "Mild" },
      { given: { nervous: 3, control_worrying: 3, worrying: 3 }, value: 9, verdict: "Mild" },
      { given: { nervous: 3, control_worrying: 3, worrying: 3, afraid: 1 }, value: 10, verdict: "Moderate" },
      { given: { nervous: 3, control_worrying: 3, worrying: 3, trouble_relaxing: 3, restless: 2 }, value: 14, verdict: "Moderate" },
      { given: { nervous: 3, control_worrying: 3, worrying: 3, trouble_relaxing: 3, restless: 3 }, value: 15, verdict: "Severe" },
      { given: { nervous: 3, control_worrying: 3, worrying: 3, trouble_relaxing: 3, restless: 3, irritable: 3, afraid: 3 }, value: 21, verdict: "Severe" },
      { given: { nervous: 1, problems_difficult: 2 }, value: 1, verdict: "Minimal", rows: [["Functional difficulty (0 to 3, not scored)", "2"]] },
    ],
  },
  "gds-15": {
    source: "geriatric-depression-scale-gds-15",
    cases: [
      { given: {}, value: 0, verdict: "No clinically significant" },
      { given: { q2: 1, q3: 1, q4: 1, q6: 1 }, value: 4, verdict: "No clinically significant" },
      { given: { q2: 1, q3: 1, q4: 1, q6: 1, q8: 1 }, value: 5, verdict: "possible depression" },
      // Items 1, 5, 7, 11 and 13 score on No (value 1 in the options).
      { given: { q1: 1, q5: 1, q7: 1, q11: 1, q13: 1 }, value: 5, verdict: "possible depression" },
      { given: { q2: 1, q3: 1, q4: 1, q6: 1, q8: 1, q9: 1, q10: 1, q12: 1, q14: 1 }, value: 9, verdict: "possible depression" },
      { given: { q2: 1, q3: 1, q4: 1, q6: 1, q8: 1, q9: 1, q10: 1, q12: 1, q14: 1, q15: 1 }, value: 10, verdict: "moderate to severe" },
    ],
  },
  "hamilton-anxiety-scale": {
    source: "hamilton-anxiety-scale",
    cases: [
      { given: {}, value: 0, verdict: "Mild anxiety severity" },
      // 4 + 4 + 4 + 4 + 1 = 17
      { given: { mood: 4, tension: 4, fears: 4, insomnia: 4, intellectual: 1 }, value: 17, verdict: "Mild anxiety severity" },
      { given: { mood: 4, tension: 4, fears: 4, insomnia: 4, intellectual: 2 }, value: 18, verdict: "Mild to moderate" },
      // six items at 4 = 24
      { given: { mood: 4, tension: 4, fears: 4, insomnia: 4, intellectual: 4, depressed_mood: 4 }, value: 24, verdict: "Mild to moderate" },
      { given: { mood: 4, tension: 4, fears: 4, insomnia: 4, intellectual: 4, depressed_mood: 4, somatic_muscular: 1 }, value: 25, verdict: "Moderate to severe" },
      // seven items at 4 = 28, plus 2 = 30
      { given: { mood: 4, tension: 4, fears: 4, insomnia: 4, intellectual: 4, depressed_mood: 4, somatic_muscular: 4, somatic_sensory: 2 }, value: 30, verdict: "Moderate to severe" },
      { given: { mood: 4, tension: 4, fears: 4, insomnia: 4, intellectual: 4, depressed_mood: 4, somatic_muscular: 4, somatic_sensory: 3 }, value: 31, verdict: "Severe anxiety" },
    ],
  },
};

export default cases;
