import type { Cases } from "./types";

const CCHR_CLEAR = { age: 0, blood: 0, seizure: 0, glasgow_coma_score: 0, fracture: 0, basilar_fracture: 0, vomiting: 0, age_65: 0, amnesia: 0, danger_mechanism: 0 };
const CATCH_CLEAR = { gcs: 0, susopen: 0, hx: 0, irrit: 0, basal: 0, boggy: 0, moi: 0 };
const CHALICE_CLEAR = { wit: 0, hx: 0, abn: 0, vomit: 0, nai: 0, seiz: 0, gcs: 0, sus: 0, sign: 0, pos: 0, pres: 0, road: 0, fall: 0, high: 0 };
const IVT_ELIGIBLE = { age_18: 1, diagnosis: 1, symptom_onset: 1 };

const cases: Cases = {
  "2helps2b-score": {
    source: "2helps2b-score",
    cases: [
      { given: {}, value: 0, verdict: "under 5%" },
      { given: { prior: 1 }, value: 1, verdict: "12%" },
      { given: { birds: 2 }, value: 2, verdict: "27%" },
      // 2 + 1 + 1 + 1 + 1 + 1 = 7
      { given: { birds: 2, lpds: 1, prior: 1, spor: 1, freq: 1, plus: 1 }, value: 7, verdict: "over 95%" },
    ],
  },
  "abc-2-ich-volume": {
    source: "abc2-formula-intracerebral-hemorrhage-volume",
    deviates: "Slice count and thickness kept as the reference fields; length and width ids kept; thickness is converted from mm to cm inside",
    cases: [
      // C = 4 slices × 0.5 cm = 2 cm; 4 × 3 × 2 ÷ 2 = 12
      { given: { hemm_shape: 2, bl_length: 4, bl_width: 3, slices: 4, sl_thick: 5 }, value: 12, verdict: "under 30", rows: [["Divisor", "2 (ABC/2)"]] },
      // 4 × 3 × 2 ÷ 3 = 8
      { given: { hemm_shape: 3, bl_length: 4, bl_width: 3, slices: 4, sl_thick: 5 }, value: 8, rows: [["Divisor", "3 (ABC/3)"]] },
      // C = 5 × 1 cm = 5; 6 × 5 × 5 ÷ 2 = 75
      { given: { hemm_shape: 2, bl_length: 6, bl_width: 5, slices: 5, sl_thick: 10 }, value: 75, verdict: "30 mL or more" },
    ],
  },
  "aspects-score": {
    source: "alberta-stroke-program-early-ct-score-aspects",
    cases: [
      { given: {}, value: 10, verdict: "No early" },
      { given: { I: -1 }, value: 9, verdict: "Limited" },
      { given: { C: -1, L: -1 }, value: 8, verdict: "Limited" },
      { given: { C: -1, IC: -1, L: -1 }, value: 7, verdict: "Extensive" },
      { given: { C: -1, IC: -1, L: -1, I: -1, M1: -1, M2: -1, M3: -1, M4: -1, M5: -1, M6: -1 }, value: 0, verdict: "Extensive" },
    ],
  },
  "ascod-stroke-phenotype": {
    source: "ascod-algorithm-ischemic-stroke",
    deviates: "Five grade questions (one per letter) replace 25 yes/no questions, so the 'incomplete work-up' answer hides nothing and each letter has one grade",
    cases: [
      { given: {}, value: "A9 S9 C9 O9 D9", verdict: "No mechanism" },
      { given: { a: 1, s: 0, c: 2, o: 0, d: 0 }, value: "A1 S0 C2 O0 D0", verdict: "atherothrombosis" },
      { given: { a: 3, s: 1, c: 1, o: 9, d: 0 }, value: "A3 S1 C1 O9 D0", verdict: "small-vessel disease, cardiac pathology" },
    ],
  },
  "astral-score": {
    source: "astral-score-stroke",
    cases: [
      // 70 ÷ 5 = 14; 14 + 10 = 24
      { given: { age: 70, severe: 10 }, value: 24 },
      // 14 + 10 + 2 + 2 + 1 + 3 = 32
      { given: { age: 70, severe: 10, time: 2, defect: 2, glucose: 1, loc: 3 }, value: 32 },
      // 50 ÷ 5 = 10
      { given: { age: 50, severe: 0 }, value: 10 },
    ],
  },
  "canadian-ct-head-rule": {
    source: "canadian-ct-head-injury-trauma-rule",
    deviates: "No answer is preset: each finding must be answered, so an unanswered question is never read as No",
    cases: [
      { given: { age: 1, blood: 0, seizure: 0 }, value: "Not applicable" },
      { given: { age: 0, blood: 1, seizure: 0 }, value: "Not applicable" },
      { given: CCHR_CLEAR, value: "CT not required" },
      { given: { ...CCHR_CLEAR, vomiting: 1 }, value: "CT needed", verdict: "High-risk" },
      { given: { ...CCHR_CLEAR, amnesia: 1 }, value: "CT needed", verdict: "Medium-risk" },
    ],
  },
  "catch-head-injury-rule": {
    source: "catch-canadian-assessment-tomography-childhood-head-injury-rule",
    deviates: "No answer is preset: each finding must be answered",
    cases: [
      { given: CATCH_CLEAR, value: "CT not required" },
      { given: { ...CATCH_CLEAR, hx: 1 }, value: "CT needed", verdict: "High-risk" },
      { given: { ...CATCH_CLEAR, moi: 1 }, value: "CT needed", verdict: "Medium-risk" },
      { given: { ...CATCH_CLEAR, moi: 1, irrit: 1 }, value: "CT needed", verdict: "High-risk" },
    ],
  },
  "chalice-head-injury-rule": {
    source: "chalice-childrens-head-injury-algorithm-prediction-important-clinical-events-rule",
    deviates: "No answer is preset: each criterion must be answered",
    cases: [
      { given: CHALICE_CLEAR, value: "Low risk", rows: [["Criteria met", "0"]] },
      { given: { ...CHALICE_CLEAR, wit: 1 }, value: "CT needed", rows: [["Criteria met", "1"]] },
      { given: { ...CHALICE_CLEAR, fall: 1, high: 1, nai: 1 }, value: "CT needed", rows: [["Criteria met", "3"]] },
    ],
  },
  "chip-head-ct-rule": {
    source: "chip-ct-head-injury-patients-prediction-rule",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { loc: 1 }, value: 1, verdict: "Low risk" },
      // two minor criteria: 1 + 1
      { given: { loc: 1, fall: 1 }, value: 2, verdict: "CT head recommended" },
      // one major criterion
      { given: { age: 2 }, value: 2, verdict: "CT head recommended" },
      { given: { seiz: 3 }, value: 3, verdict: "CT head recommended" },
    ],
  },
  "cp-sss-stroke-scale": {
    source: "cincinnati-prehospital-stroke-severity-scale-cp-sss",
    deviates: "Questions kept; points are worked out inside because the consciousness point needs a wrong answer AND a missed command",
    cases: [
      { given: { gaze: 0, ask: 0, close: 0, instruct: 0 }, value: 0, verdict: "less likely" },
      // question wrong but both commands followed: no consciousness point; gaze 2
      { given: { gaze: 2, ask: 1, close: 0, instruct: 0 }, value: 2, verdict: "or more likely", rows: [["Consciousness point", "0"]] },
      // 0 + 1 + 1
      { given: { gaze: 0, ask: 1, close: 1, instruct: 1 }, value: 2, verdict: "or more likely", rows: [["Consciousness point", "1"]] },
      // 2 + 1 + 1
      { given: { gaze: 2, ask: 2, close: 2, instruct: 1 }, value: 4, verdict: "or more likely" },
    ],
  },
  "cisne-febrile-neutropenia": {
    source: "clinical-index-stable-febrile-neutropenia-cisne",
    cases: [
      { given: {}, value: 0, verdict: "Class I" },
      { given: { copd: 1 }, value: 1, verdict: "Class II" },
      { given: { ecog: 2 }, value: 2, verdict: "Class II" },
      { given: { ecog: 2, copd: 1 }, value: 3, verdict: "Class III" },
      // 2 + 2 + 1
      { given: { ecog: 2, stress: 2, mono: 1 }, value: 5, verdict: "Class III" },
    ],
  },
  "ivt-contraindications-stroke": {
    source: "contraindications-intravenous-thrombolysis-ivt-ischemic-stroke",
    cases: [
      { given: { ...IVT_ELIGIBLE, symptom_onset: 0 }, value: "Not eligible" },
      { given: IVT_ELIGIBLE, value: "None listed" },
      { given: { ...IVT_ELIGIBLE, b: 1 }, value: "Contraindicated", rows: [["Absolute", "CT shows acute intracranial haemorrhage"]] },
      { given: { ...IVT_ELIGIBLE, m: 1 }, value: "Relative risk", rows: [["Relative", "DOAC taken within 48 hours"]] },
      { given: { ...IVT_ELIGIBLE, m: 1, i: 1 }, value: "Contraindicated" },
    ],
  },
};

export default cases;
