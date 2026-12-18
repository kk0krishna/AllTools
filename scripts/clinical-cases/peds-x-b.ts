import type { Cases } from "./types";

const cases: Cases = {
  "infant-scalp-score": {
    source: "infant-scalp-score",
    cases: [
      { given: { age: 0, size: 1, location: 2 }, value: 3, verdict: "Low risk" },
      { given: { age: 2, size: 2, location: 0 }, value: 4, verdict: "High risk" },
      { given: { age: 3, size: 3, location: 2 }, value: 8, verdict: "High risk" },
    ],
  },
  "maintenance-fluids": {
    source: "maintenance-fluids-calculations",
    cases: [
      // 8 kg: 4 * 8 = 32 mL/h; 32 * 24 = 768 mL/day
      { given: { weight: 8 }, value: 32, rows: [["24-hour total", "768 mL/day"]] },
      // 15 kg: 40 + 2 * 5 = 50 mL/h; 50 * 24 = 1200 mL/day
      { given: { weight: 15 }, value: 50, rows: [["24-hour total", "1200 mL/day"]] },
      // 35 kg: 60 + 1 * 15 = 75 mL/h; 75 * 24 = 1800 mL/day
      { given: { weight: 35 }, value: 75, rows: [["24-hour total", "1800 mL/day"]] },
    ],
  },
  "pecarn-c-spine-rule": {
    source: "pecarn-cervical-spine-injury-prediction-rule",
    cases: [
      { given: { gcs: 0, avpu: 3, airway: 0, neuro_deficit: 0 }, value: "High risk", verdict: "High risk" },
      { given: { gcs: 1, avpu: 1, airway: 0, neuro_deficit: 0 }, value: "Intermediate", verdict: "Not-negligible" },
      { given: { gcs: 2, avpu: 0, airway: 0, neuro_deficit: 0, ams: 0, neck_pain: 1, hd_inj: 0 }, value: "Intermediate", verdict: "Not-negligible" },
      { given: { gcs: 2, avpu: 0, airway: 0, neuro_deficit: 0, ams: 0, neck_pain: 0, hd_inj: 0 }, value: "Low risk", verdict: "Low risk" },
    ],
  },
  "pecarn-iai-rule": {
    source: "pecarn-pediatric-intra-abdominal-injury-iai-algorithm",
    cases: [
      { given: { evidence: 1 }, value: "Not low risk", verdict: "5.4%" },
      { given: { evidence: 0, gcs: 0, abd: 1 }, value: "Not low risk", verdict: "1.4%" },
      { given: { evidence: 0, gcs: 0, abd: 0, thora: 1 }, value: "Not low risk", verdict: "0.7%" },
      { given: { evidence: 0, gcs: 0, abd: 0, thora: 0 }, value: "Very low risk", verdict: "Very low risk" },
    ],
  },
  "pecarn-febrile-infant-rule": {
    source: "pecarn-rule-low-risk-febrile-infants-29-60-days-old",
    cases: [
      { given: { urine: 1 }, value: "Not low risk", verdict: "Not low risk" },
      { given: { urine: 0, anc: 1 }, value: "Not low risk", verdict: "Not low risk" },
      { given: { urine: 0, anc: 0, pct: 0 }, value: "Low risk", verdict: "Low risk" },
    ],
  },
  "pediatric-ins-and-outs": {
    source: "pediatric-ins-outs",
    cases: [
      // 10 kg, 240 mL, 24 h => 24 mL/kg, 1.0 mL/kg/h
      { given: { weight: 10, volume: 240, hours: 24 }, value: 1, rows: [["Volume per weight", "24 mL/kg"]] },
      // 20 kg, 150 mL, 6 h => 7.5 mL/kg, 1.25 mL/kg/h
      { given: { weight: 20, volume: 150, hours: 6 }, value: 1.25, rows: [["Volume per weight", "7.5 mL/kg"]] },
      // 5 kg, 100 mL, 8 h => 20 mL/kg, 2.5 mL/kg/h
      { given: { weight: 5, volume: 100, hours: 8 }, value: 2.5, rows: [["Volume per weight", "20 mL/kg"]] },
    ],
  },
  "pediatric-trauma-big-score": {
    source: "pediatric-trauma-big-score",
    cases: [
      // 2 + 2.5*1.0 + (15 - 15) = 4.5; B = 0.2*4.5 - 5.208 = -4.308; 100/(1+e^4.308) = 1.328% -> 1.3%
      { given: { deficit: 2, inr: 1, gcs: 15 }, value: 4.5, verdict: "Lower", rows: [["Predicted in-hospital mortality", "1.3%"]] },
      // 6 + 2.5*1.6 + (15 - 9) = 16.0; B = 3.2 - 5.208 = -2.008; 100/(1+e^2.008) = 11.837% -> 11.8%
      { given: { deficit: 6, inr: 1.6, gcs: 9 }, value: 16, verdict: "High", rows: [["Predicted in-hospital mortality", "11.8%"]] },
      // 10 + 2.5*3.6 + (15 - 8) = 26.0; B = 5.2 - 5.208 = -0.008; 100/(1+e^0.008) = 49.80% -> 49.8%
      { given: { deficit: 10, inr: 3.6, gcs: 8 }, value: 26, verdict: "High", rows: [["Predicted in-hospital mortality", "49.8%"]] },
    ],
  },
};

export default cases;
