import type { Cases } from "./types";

const cases: Cases = {
  "aims65-score": {
    source: "aims65-score-upper-gi-bleeding-mortality",
    cases: [
      { given: {}, value: 0, verdict: "Lowest" },
      { given: { alb: 1, age: 1 }, value: 2, verdict: "Moderate" },
      { given: { alb: 1, inr: 1, ams: 1, sbp: 1, age: 1 }, value: 5, verdict: "Highest" },
    ],
  },
  "atria-bleeding-score": {
    source: "atria-bleeding-risk-score",
    cases: [
      // 3 + 0 = 3, top of the low band
      { given: { anemia: 3 }, value: 3, verdict: "Low" },
      // 3 + 1 = 4
      { given: { anemia: 3, hypertension: 1 }, value: 4, verdict: "Intermediate" },
      // 3 + 3 + 2 + 1 + 1 = 10
      { given: { anemia: 3, severe_renal_disease: 3, age_75: 2, prior_hemorrhage_diagnosis: 1, hypertension: 1 }, value: 10, verdict: "High" },
    ],
  },
  "chads2-score": {
    source: "chads2-score-atrial-fibrillation-stroke-risk",
    cases: [
      { given: {}, value: 0, verdict: "Lowest" },
      // 1 + 2 = 3
      { given: { hypertension: 1, stroke: 2 }, value: 3, verdict: "High" },
      // 1 + 1 + 1 + 1 + 2 = 6
      { given: { heart_failure: 1, hypertension: 1, age_75: 1, diabetes: 1, stroke: 2 }, value: 6, verdict: "Very high" },
    ],
  },
  "cha2ds2-va-score": {
    source: "cha2ds2-va-score-atrial-fibrillation-stroke-risk",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "not recommended" },
      // age 65-74 = 1
      { given: { age: 1 }, value: 1, verdict: "considered" },
      // 2 (age) + 1 + 1 + 2 + 1 + 1 = 8
      { given: { age: 2, heart_failure: 1, hypertension: 1, stroke: 2, vascular_disease: 1, diabetes: 1 }, value: 8, verdict: "recommended" },
    ],
  },
  "cha2ds2-vasc-score": {
    source: "cha2ds2-vasc-score-atrial-fibrillation-stroke-risk",
    cases: [
      // male, nothing: 0
      { given: { age: 0, sex: 0 }, value: 0, verdict: "not advised", rows: [["Ischaemic stroke", "0.2% a year"]] },
      // female alone: 1, sex does not count
      { given: { age: 0, sex: 1 }, value: 1, verdict: "not advised" },
      // male with hypertension: 1
      { given: { age: 0, sex: 0, hypertension: 1 }, value: 1, verdict: "consider" },
      // female, age 65-74 (1) + sex (1) = 2, one non-sex factor
      { given: { age: 1, sex: 1 }, value: 2, verdict: "consider" },
      // 2 + 1 + 1 + 1 + 2 + 1 + 1 = 9
      { given: { age: 2, sex: 1, heart_failure: 1, hypertension: 1, stroke: 2, vascular_disease: 1, diabetes: 1 }, value: 9, verdict: "recommended", rows: [["Stroke, TIA or embolism", "17.4% a year"]] },
    ],
  },
  "doac-bleeding-score": {
    source: "direct-acting-oral-anticoagulants-doac-score",
    cases: [
      { given: { q1: 0 }, value: 0, verdict: "Very low" },
      // 4 (age 75-79) = 4
      { given: { q1: 4 }, value: 4, verdict: "Low bleeding" },
      // 2 + 1 + 1 + 2 = 6
      { given: { q1: 2, q2: 1, q6: 1, q7: 2 }, value: 6, verdict: "Moderate" },
      // 5 + 2 + 1 + 1 + 1 + 1 + 3 + 1 + 3 + 2 = 20, capped at 10
      { given: { q1: 5, q2: 2, q3: 1, q4: 1, q5: 1, q6: 1, q7: 3, q8: 1, q9: 3, q10: 2 }, value: 10, verdict: "Very high" },
    ],
  },
  "geneva-vte-prophylaxis-score": {
    source: "geneva-risk-score-venous-thromboembolism-vte-prophylaxis",
    cases: [
      // 2 + 0 = 2
      { given: { cardiac: 2 }, value: 2, verdict: "Low risk" },
      // 2 + 1 = 3
      { given: { cardiac: 2, age: 1 }, value: 3, verdict: "High risk" },
      // 2 (infection) + 1 (immobile) + 1 (age) + 1 (obese) = 5
      { given: { id: 2, immob: 1, age: 1, obese: 1 }, value: 5, verdict: "prophylaxis is indicated" },
    ],
  },
  "revised-geneva-score": {
    source: "geneva-score-revised-pulmonary-embolism",
    cases: [
      { given: { heart_rate: 0 }, value: 0, verdict: "Low" },
      // 3 (previous clot) = 3, top of low
      { given: { dvt_pe: 3, heart_rate: 0 }, value: 3, verdict: "Low" },
      // 3 + 3 = 6
      { given: { dvt_pe: 3, heart_rate: 3 }, value: 6, verdict: "Intermediate" },
      // 1 + 3 + 2 + 2 + 3 + 2 + 5 + 4 = 22
      { given: { age_65: 1, dvt_pe: 3, surgery_limb_fracture: 2, malignant_condition: 2, limb_pain: 3, hemoptysis: 2, heart_rate: 5, pain_on_limb_palpatation: 4 }, value: 22, verdict: "High" },
    ],
  },
  "hemorr2hages-score": {
    source: "hemorr2hages-score-major-bleeding-risk",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // earlier bleeding 2 + anaemia 1 = 3
      { given: { rebleeding: 2, anemia: 1 }, value: 3, verdict: "Intermediate" },
      // 2 + 1 + 1 = 4
      { given: { rebleeding: 2, age_75: 1, stroke_history: 1 }, value: 4, verdict: "High" },
    ],
  },
  "impede-vte-score": {
    source: "impede-vte",
    deviates: "Fixed the 'Np' typo in the fracture option. Race has no default and must be answered, as in the reference.",
    cases: [
      // 0 + (race No) = 0
      { given: { race: 0 }, value: 0, verdict: "Low" },
      // 4 (IMiD) + 2 (low dex) + 1 (BMI) = 7, top of intermediate
      { given: { immuno: 4, dex: 2, bmi: 1, race: 0 }, value: 7, verdict: "Intermediate" },
      // 4 + 4 + 3 + 5 = 16, then -3 (Asian) and -4 (warfarin) = 9
      { given: { immuno: 4, dex: 4, dox: 3, hx: 5, race: -3, warfarin: -4 }, value: 9, verdict: "High" },
    ],
  },
};

export default cases;
