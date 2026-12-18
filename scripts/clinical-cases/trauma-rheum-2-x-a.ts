import type { Cases } from "./types";

const cases: Cases = {
  "injury-severity-score": {
    source: "injury-severity-score-iss",
    cases: [
      // 4² + 3² + 3² = 16 + 9 + 9 = 34
      { given: { head_neck: 4, chest: 3, extremity: 3 }, value: 34, verdict: "Very severe" },
      // 3² + 2² + 2² = 9 + 4 + 4 = 17 (the fourth region, grade 1, is ignored)
      { given: { head_neck: 3, face: 1, chest: 2, extremity: 2 }, value: 17, verdict: "major trauma" },
      // 2² = 4
      { given: { abdomen: 2 }, value: 4, verdict: "Minor" },
      // 3² + 3² + 0 = 18 would be severe; 3² = 9 alone is moderate
      { given: { chest: 3 }, value: 9, verdict: "Moderate" },
      // any grade 6 sets 75
      { given: { head_neck: 6, chest: 2 }, value: 75, verdict: "unsurvivable" },
    ],
  },
  "ips-e-cll": {
    source: "international-prognostic-score-asymptomatic-early-stage-cll-ips-e",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { q3: 1 }, value: 1, verdict: "Intermediate" },
      { given: { q1: 1, q2: 1 }, value: 2, verdict: "High" },
      { given: { q1: 1, q2: 1, q3: 1 }, value: 3, verdict: "High" },
    ],
  },
  "kocher-criteria": {
    source: "kocher-criteria-septic-arthritis",
    cases: [
      { given: {}, value: 0, verdict: "unlikely" },
      { given: { esr_40: 1 }, value: 1, verdict: "Low probability" },
      { given: { esr_40: 1, temperature: 1 }, value: 2, verdict: "Intermediate" },
      { given: { esr_40: 1, temperature: 1, white_blood_cell_count: 1 }, value: 3, verdict: "High probability" },
      { given: { weight_bearing_inability: 1, esr_40: 1, temperature: 1, white_blood_cell_count: 1 }, value: 4, verdict: "Very high" },
    ],
  },
  "leiden-prediction-rule": {
    source: "leiden-clinical-prediction-rule-undifferentiated-arthritis",
    cases: [
      // 50 × 0.02 = 1.0; +1 +0.5 +0.5 +1 +1 +1 +1.5 +1 +2 = 10.5
      { given: { age: 50, sex: 1, joints: 0.5, symmetric: 0.5, stiffness: 1, tender: 1, swollen: 1, crp: 1.5, rf: 1, ccp: 2 }, value: 10.5, verdict: "High risk" },
      // 40 × 0.02 = 0.8, everything else 0
      { given: { age: 40, sex: 0, joints: 0 }, value: 0.8, verdict: "Low risk" },
      // 1.2 + 1 (female) + 1 (upper limbs) + 0.5 + 0.5 + 0.5 + 0.5 + 0.5 + 1 (RF) = 6.7
      { given: { age: 60, sex: 1, joints: 1, symmetric: 0.5, stiffness: 0.5, tender: 0.5, swollen: 0.5, crp: 0.5, rf: 1 }, value: 6.7, verdict: "Indeterminate" },
      // edge: 1.0 + 0 + 1.5 + 0.5 + 1 + 0.5 + 0.5 + 0 + 1 + 0 = 6.0, low
      { given: { age: 50, sex: 0, joints: 1.5, symmetric: 0.5, stiffness: 1, tender: 0.5, swollen: 0.5, rf: 1 }, value: 6, verdict: "Low risk" },
      // edge: 1.0 + 1 + 1.5 + 0.5 + 1 + 1 + 0.5 (swollen) + 0.5 (CRP) + 1 = 8.0, high
      { given: { age: 50, sex: 1, joints: 1.5, symmetric: 0.5, stiffness: 1, tender: 1, swollen: 0.5, crp: 0.5, rf: 1 }, value: 8, verdict: "High risk" },
    ],
  },
  "lrinec-score": {
    source: "lrinec-score-necrotizing-soft-tissue-infection",
    deviates: "Option values are the published points. Option labels are shortened and the haemoglobin and white cell units are stated in the label.",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // CRP 4 + WBC 1 = 5, upper edge of low
      { given: { crp: 4, white_blood_cell_count: 1 }, value: 5, verdict: "Low risk" },
      // 4 + 2 = 6, lower edge of intermediate
      { given: { crp: 4, sodium: 2 }, value: 6, verdict: "Intermediate" },
      // 4 + 2 + 1 = 7
      { given: { crp: 4, creatinine: 2, glucose: 1 }, value: 7, verdict: "Intermediate" },
      // 4 + 2 + 2 = 8
      { given: { crp: 4, hemoglobin: 2, sodium: 2 }, value: 8, verdict: "High risk" },
    ],
  },
  "mess-score": {
    source: "mangled-extremity-severity-score-mess-score",
    cases: [
      // not over 6 h: 1 + 0 + 0 + 1 = 2
      { given: { ischemia_6_hours: 0, limb_ischemia: 1, age: 0, shock: 0, injury: 1 }, value: 2, verdict: "salvage" },
      // 2 + 1 + 1 + 2 = 6
      { given: { ischemia_6_hours: 0, limb_ischemia: 2, age: 1, shock: 1, injury: 2 }, value: 6, verdict: "salvage" },
      // over 6 h doubles 2 to 4: 4 + 1 + 0 + 2 = 7
      { given: { ischemia_6_hours: 1, limb_ischemia: 2, age: 1, shock: 0, injury: 2 }, value: 7, verdict: "Amputation likely", rows: [["Ischaemia points counted", "4"]] },
      // doubled 3 to 6: 6 + 2 + 2 + 4 = 14
      { given: { ischemia_6_hours: 1, limb_ischemia: 3, age: 2, shock: 2, injury: 4 }, value: 14, verdict: "Amputation likely" },
    ],
  },
  "mekhail-motzer-score": {
    source: "mekhail-extension-motzer-score",
    cases: [
      { given: {}, value: 0, verdict: "Favourable" },
      { given: { ldh: 1 }, value: 1, verdict: "Favourable" },
      { given: { ldh: 1, hgb: 1 }, value: 2, verdict: "Intermediate" },
      { given: { ldh: 1, ca: 1, mets: 1 }, value: 3, verdict: "Poor" },
      { given: { ldh: 1, hgb: 1, ca: 1, time: 1, radiation: 1, mets: 1 }, value: 6, verdict: "Poor" },
    ],
  },
  "mipss70-score": {
    source: "mutation-enhanced-international-prognostic-score-system-mipss70-mipss70+",
    deviates:
      "Haemoglobin units corrected to g/dL (the source says mg/dL). The two-or-more-mutations question appears only after a high-risk mutation is chosen. A very high-risk karyotype is asked only when the unfavourable-karyotype answer is No, as in the source.",
    cases: [
      // MIPSS70: Hb 1 + platelets 2 + blasts 1 + no CALR type 1 1 = 5
      { given: { k: 0, q1: 1, q4: 2, q6: 1, q9: 1 }, value: 5, verdict: "High", rows: [["Model used", "MIPSS70"]] },
      // MIPSS70: HMR 1 + two or more 2 = 3
      { given: { k: 0, q10: 1, q11: 2 }, value: 3, verdict: "Intermediate" },
      // MIPSS70: 0 and 1 are low
      { given: { k: 0, q8: 1 }, value: 1, verdict: "Low" },
      // v2.0: Hb moderate 1 + symptoms 2 + no CALR 2 + HMR 2 + two or more 3 + unfavourable karyotype 3 = 13
      { given: { k: 1, sex: 0, q2: 1, q8: 1, q9: 1, q10: 1, q11: 2, q12: 3 }, value: 13, verdict: "Very high", rows: [["Model used", "MIPSS70+ v2.0"]] },
      // v2.0: Hb severe (male) 2 + blasts 1 + very high-risk karyotype 4 = 7
      { given: { k: 1, sex: 0, q2: 2, q6: 1, q12: 0, q13: 4 }, value: 7, verdict: "High" },
      // v2.0: female Hb moderate 1 + symptoms 2 = 3
      { given: { k: 1, sex: 1, q3: 1, q8: 1 }, value: 3, verdict: "Intermediate" },
      // v2.0: nothing = 0
      { given: { k: 1, sex: 1 }, value: 0, verdict: "Very low" },
      // v2.0: blasts 1 = 1 low; platelet and WBC items are hidden and ignored
      { given: { k: 1, sex: 0, q6: 1 }, value: 1, verdict: "Low" },
    ],
  },
};

export default cases;
