import type { Cases } from "./types";

const cases: Cases = {
  "neck-disability-index": {
    source: "neck-disability-index-ndi",
    deviates: "Item and option wording is shortened. Values 0 to 5 and the option order are as in the source.",
    cases: [
      { given: {}, value: 0, verdict: "No disability" },
      // 2 + 3 + 0 ... = 5 in total, lower edge of mild
      { given: { q1: 2, q3: 3 }, value: 5, verdict: "Mild", rows: [["Percentage", "10%"]] },
      // 5 × 3 = 15, lower edge of moderate
      { given: { q1: 3, q2: 3, q3: 3, q4: 3, q5: 3 }, value: 15, verdict: "Moderate" },
      // 5 × 5 + 0 = 25, lower edge of severe
      { given: { q1: 5, q2: 5, q3: 5, q4: 5, q5: 5 }, value: 25, verdict: "Severe" },
      // 10 × 4 = 40, complete; 35 is the lower edge
      { given: { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4, q6: 4, q7: 4, q8: 4, q9: 4, q10: 4 }, value: 40, verdict: "Complete", rows: [["Percentage", "80%"]] },
      // 4 + 4 + 4 + 4 + 4 + 4 + 4 + 4 + 3 = 35
      { given: { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4, q6: 4, q7: 4, q8: 4, q9: 3 }, value: 35, verdict: "Complete" },
      // 4 = no disability upper edge
      { given: { q1: 1, q2: 1, q3: 1, q4: 1 }, value: 4, verdict: "No disability" },
    ],
  },
  "nexus-c-spine-criteria": {
    source: "nexus-criteria-c-spine-imaging",
    deviates: "Questions start unanswered so that a skipped item is not read as absent.",
    cases: [
      { given: { focal_neurologic_deficit: 0, midline_spinal_tenderness: 0, altered_consciousness: 0, intoxication: 0, injury: 0 }, value: "No imaging" },
      { given: { focal_neurologic_deficit: 0, midline_spinal_tenderness: 1, altered_consciousness: 0, intoxication: 0, injury: 0 }, value: "Image" },
      { given: { focal_neurologic_deficit: 0, midline_spinal_tenderness: 0, altered_consciousness: 0, intoxication: 0, injury: 1 }, value: "Image" },
    ],
  },
  "ottawa-ankle-rules": {
    source: "ottawa-ankle-rule",
    deviates: "Tenderness and weight-bearing questions start unanswered in this rule rather than on No.",
    cases: [
      { given: { location: 0, tender_a: 0, tender_b: 0, weightbear: 0 }, value: "No imaging" },
      { given: { location: 0, tender_a: 1, tender_b: 0, weightbear: 0 }, value: "Image", verdict: "Ankle" },
      { given: { location: 0, tender_a: 0, tender_b: 0, weightbear: 1 }, value: "Image" },
      { given: { location: 1, tender_c: 0, tender_d: 0, weightbear: 0 }, value: "No imaging" },
      { given: { location: 1, tender_c: 0, tender_d: 1, weightbear: 0 }, value: "Image", verdict: "Foot" },
    ],
  },
  "ottawa-knee-rules": {
    source: "ottawa-knee-rule",
    deviates: "Questions start unanswered so that a skipped item is not read as absent.",
    cases: [
      { given: { age_55: 0, patella_tenderness: 0, fibular_tenderness: 0, knee_flex_unable: 0, bear_weight_unable: 0 }, value: "No imaging" },
      { given: { age_55: 1, patella_tenderness: 0, fibular_tenderness: 0, knee_flex_unable: 0, bear_weight_unable: 0 }, value: "Image" },
      { given: { age_55: 0, patella_tenderness: 0, fibular_tenderness: 0, knee_flex_unable: 1, bear_weight_unable: 0 }, value: "Image" },
    ],
  },
  "peg-pain-scale": {
    source: "pain-enjoyment-life-general-activity-peg-scale",
    cases: [
      // (7 + 8 + 6) ÷ 3 = 7
      { given: { avgpain: 7, eol: 8, ga: 6 }, value: 7 },
      // (3 + 4 + 4) ÷ 3 = 3.667 -> 3.7
      { given: { avgpain: 3, eol: 4, ga: 4 }, value: 3.7 },
      { given: { avgpain: 0, eol: 0, ga: 0 }, value: 0 },
      // (10 + 10 + 9) ÷ 3 = 9.667 -> 9.7
      { given: { avgpain: 10, eol: 10, ga: 9 }, value: 9.7 },
    ],
  },
  "parkland-formula": {
    source: "parkland-formula-burns",
    cases: [
      // 4 × 70 × 30 = 8400; half 4200; 4200 ÷ 8 = 525; 4200 ÷ 16 = 262.5
      { given: { weight: 70, percentage_body_burned: 30 }, value: 8400, rows: [["First 8 hours", "4200 mL (525 mL/h)"], ["Next 16 hours", "4200 mL (263 mL/h)"]] },
      // 4 × 50 × 20 = 4000; half 2000; 250 and 125 mL/h
      { given: { weight: 50, percentage_body_burned: 20 }, value: 4000, rows: [["First 8 hours", "2000 mL (250 mL/h)"], ["Next 16 hours", "2000 mL (125 mL/h)"]] },
      // 4 × 100 × 10 = 4000
      { given: { weight: 100, percentage_body_burned: 10 }, value: 4000 },
    ],
  },
  "pmp-score": {
    source: "preoperative-mortality-predictor-pmp-score",
    deviates: "Half-point totals fall in the lower band, since the source table lists whole numbers only.",
    cases: [
      // age under 65 = 0 points, nothing else
      { given: { age: 0 }, value: 0, verdict: "Very low" },
      // obesity alone = -1
      { given: { age: 0, obesity: -1 }, value: -1, verdict: "Very low" },
      // 6 + 4 + 0 = 10
      { given: { age: 0, inpatient: 6, sepsis: 4 }, value: 10, verdict: "Low risk" },
      // 6 + 4 + 5 + 0.5 = 15.5, lower band
      { given: { age: 0.5, inpatient: 6, sepsis: 4, cardiac: 5 }, value: 15.5, verdict: "Moderate" },
      // 6 + 4 + 5 + 1 = 16
      { given: { age: 1, inpatient: 6, sepsis: 4, cardiac: 5 }, value: 16, verdict: "High risk" },
      // 6 + 4 + 3 + 5 + 3 = 21
      { given: { age: 0, inpatient: 6, sepsis: 4, pfs: 3, cardiac: 5, pulmonary: 3 }, value: 21, verdict: "Very high" },
      // 6+4+3+1+2+5+3+1+1+1+1+1+1 = 30
      { given: { age: 2, inpatient: 6, sepsis: 4, pfs: 3, cancer: 1, cardiac: 5, pulmonary: 3, renal: 1, liver: 1, steroids: 1, loss: 1, bleeding: 1, dnr: 1 }, value: 30, verdict: "Extreme" },
    ],
  },
  "revised-trauma-score": {
    source: "revised-trauma-score",
    cases: [
      // codes 4,4,4: 3.7472 + 2.9304 + 1.1632 = 7.8408, shown as 7.84
      { given: { glasgow_coma_scale: 15, systolic_bp: 120, respiratory_rate: 16 }, value: 7.84, rows: [["Coded GCS, SBP, RR", "4, 4, 4"], ["Triage sum (unweighted)", "12"]] },
      // codes 2,3,3: 1.8736 + 2.1978 + 0.8724 = 4.9438
      { given: { glasgow_coma_scale: 8, systolic_bp: 80, respiratory_rate: 32 }, value: 4.94 },
      // codes 1,2,2: 0.9368 + 1.4652 + 0.5816 = 2.9836
      { given: { glasgow_coma_scale: 5, systolic_bp: 60, respiratory_rate: 8 }, value: 2.98 },
      // codes 0,0,0
      { given: { glasgow_coma_scale: 3, systolic_bp: 0, respiratory_rate: 0 }, value: 0 },
      // GCS 12 -> 3: 2.8104; SBP 89 -> 3: 2.1978; RR 29 -> 4: 1.1632; sum 6.1714
      { given: { glasgow_coma_scale: 12, systolic_bp: 89, respiratory_rate: 29 }, value: 6.17, rows: [["Coded GCS, SBP, RR", "3, 3, 4"]] },
    ],
  },
};

export default cases;
