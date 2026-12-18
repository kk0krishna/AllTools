import type { Cases } from "./types";

const cases: Cases = {
  "levothyroxine-weight-dose": {
    source: "weight-based-levothyroxine-dose-calculator-hypothyroidism-adults",
    cases: [
      // 1.6 * 50 = 80; IV = 80 * 0.7 = 56
      { given: { weight: 50 }, value: 80, rows: [["Approximate IV dose (~70%)", "56 µg/day"]] },
      // 1.6 * 70 = 112; IV = 112 * 0.7 = 78.4 -> 78
      { given: { weight: 70 }, value: 112, rows: [["Approximate IV dose (~70%)", "78 µg/day"]] },
      // 1.6 * 85 = 136; IV = 136 * 0.7 = 95.2 -> 95
      { given: { weight: 85 }, value: 136, rows: [["Approximate IV dose (~70%)", "95 µg/day"]] },
    ],
  },
  "sofa-2-score": {
    source: "sequential-organ-failure-assessment-sofa-2-score",
    deviates: "Added <= to dopamine 2-point cutoff in hint and removed mm Hg from SpO2:FiO2 thresholds",
    cases: [
      { given: {}, value: 0, verdict: "No acute organ dysfunction" },
      { given: { a: 2, b: 3, c: 2, d: 1, e: 2, f: 1 }, value: 11, verdict: "Organ dysfunction" },
      { given: { a: 4, b: 4, c: 4, d: 4, e: 4, f: 4 }, value: 24, verdict: "Organ dysfunction" },
    ],
  },
  "cpes-score": {
    source: "composite-pulmonary-embolism-shock-cpes-score",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { a: 1, f: 1 }, value: 2, verdict: "Low risk" },
      { given: { a: 1, b: 1, c: 1 }, value: 3, verdict: "High risk" },
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 }, value: 6, verdict: "High risk" },
    ],
  },
  "diastolic-shock-index": {
    source: "diastolic-shock-index-dsi",
    cases: [
      // 80 / 70 = 1.1428 -> 1.14
      { given: { hr: 80, dbp: 70 }, value: 1.14, verdict: "Below the 2.0" },
      // 110 / 55 = 2.0
      { given: { hr: 110, dbp: 55 }, value: 2, verdict: "Markedly elevated" },
      // 130 / 45 = 2.8888 -> 2.89
      { given: { hr: 130, dbp: 45 }, value: 2.89, verdict: "Markedly elevated" },
    ],
  },
  "heaven-criteria": {
    source: "heaven-criteria",
    cases: [
      { given: {}, value: 0, verdict: "No HEAVEN" },
      { given: { a: 1, d: 1 }, value: 2, verdict: "One or two" },
      { given: { a: 1, c: 1, d: 1 }, value: 3, verdict: "Multiple" },
      { given: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 }, value: 6, verdict: "Multiple" },
    ],
  },
  "vexus-score": {
    source: "venous-excess-ultrasound-vexus-score",
    deviates: "Fixed reference interpretation table where Grade 1 was blank and Grade 2 was mislabeled Mild",
    cases: [
      { given: { a: 1 }, value: "Grade 0", verdict: "No apparent" },
      { given: { a: 2, hep: 2, por: 2, ren: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { a: 2, hep: 3, por: 2, ren: 1 }, value: "Grade 2", verdict: "Moderate" },
      { given: { a: 2, hep: 3, por: 3, ren: 2 }, value: "Grade 3", verdict: "Severe" },
    ],
  },
};

export default cases;
