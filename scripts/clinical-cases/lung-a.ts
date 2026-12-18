import type { Cases } from "./types";

const cases: Cases = {
  "6-minute-walk-distance": {
    source: "6-minute-walk-distance",
    cases: [
      // Man 170 cm, 50 y, 70 kg: 7.57 × 170 = 1286.9; 5.02 × 50 = 251; 1.76 × 70 = 123.2; 1286.9 − 251 − 123.2 − 309 = 603.7. Lower limit 603.7 − 153 = 450.7
      { given: { sex: 0, ht: 170, age: 50, wt: 70 }, value: 604, rows: [["Lower limit of normal", "451 m"]] },
      // Woman 165 cm, 55 y, 65 kg: 2.11 × 165 = 348.15; 2.29 × 65 = 148.85; 5.78 × 55 = 317.9; 348.15 − 148.85 − 317.9 + 667 = 548.4. Lower limit 409.4
      { given: { sex: 1, ht: 165, age: 55, wt: 65 }, value: 548, rows: [["Lower limit of normal", "409 m"]] },
      // 400 ÷ 603.7 = 66.3%, and 400 is under 450.7
      { given: { sex: 0, ht: 170, age: 50, wt: 70, distance_walked: 400 }, verdict: "Below", rows: [["Percent of expected", "66%"]] },
      // 500 ÷ 603.7 = 82.8%, and 500 is over 450.7
      { given: { sex: 0, ht: 170, age: 50, wt: 70, distance_walked: 500 }, verdict: "Within", rows: [["Percent of expected", "83%"]] },
    ],
  },
  airq: {
    source: "asthma-impairment-risk-questionnaire-airq",
    cases: [
      { given: {}, value: 0, verdict: "Well controlled" },
      { given: { q1: 1 }, value: 1, verdict: "Well controlled" },
      { given: { q1: 1, q2: 1 }, value: 2, verdict: "Not well controlled" },
      { given: { q1: 1, q2: 1, q3: 1, q8: 1 }, value: 4, verdict: "Not well controlled" },
      { given: { q1: 1, q2: 1, q3: 1, q8: 1, q10: 1 }, value: 5, verdict: "Very poorly" },
    ],
  },
  "asthma-predictive-index": {
    source: "asthma-predictive-index-api",
    cases: [
      // 3 or more episodes, one major criterion
      { given: { wheezing: 2, asthma: 1, eczema: 0, rhin: 0, cold: 0, eos: 0 }, value: "Strict positive" },
      // fewer than 3 episodes, eczema is major
      { given: { wheezing: 1, asthma: 0, eczema: 1, rhin: 0, cold: 0, eos: 0 }, value: "Loose positive" },
      // one minor criterion alone is not enough
      { given: { wheezing: 2, asthma: 0, eczema: 0, rhin: 1, cold: 0, eos: 0 }, value: "Negative" },
      // two minor criteria are enough
      { given: { wheezing: 1, asthma: 0, eczema: 0, rhin: 0, cold: 1, eos: 1 }, value: "Loose positive" },
    ],
  },
  "bap-65-score": {
    source: "bap-65-score-acute-exacerbation-copd",
    cases: [
      { given: { age: 0 }, value: "Class I" },
      { given: { age: 1 }, value: "Class II" },
      { given: { bun: 1, age: 0 }, value: "Class III", rows: [["In-hospital mortality", "2.2%"]] },
      { given: { bun: 1, ams: 1, age: 1 }, value: "Class IV", rows: [["In-hospital mortality", "6.4%"]] },
      { given: { bun: 1, ams: 1, pulse: 1, age: 0 }, value: "Class V", rows: [["In-hospital mortality", "14.1%"], ["Ventilation within 48 hours", "12.4%"]] },
    ],
  },
  "bode-index": {
    source: "bode-index-copd-survival",
    cases: [
      { given: {}, value: 0, verdict: "Lowest" },
      { given: { fev: 1, walking: 1 }, value: 2, verdict: "Lowest" },
      { given: { fev: 1, walking: 1, dyspnea: 1 }, value: 3, verdict: "Second" },
      // FEV₁ 2 + walk 2 + mMRC grade 2 (1 point) = 5
      { given: { fev: 2, walking: 2, dyspnea: 1 }, value: 5, verdict: "Third" },
      { given: { fev: 3, walking: 3, dyspnea: 3, bmi: 1 }, value: 10, verdict: "Highest" },
    ],
  },
  "copd-assessment-test": {
    source: "copd-assessment-test-cat",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // 4 + 5 = 9 is the top of the low band
      { given: { cough: 4, ph: 5 }, value: 9, verdict: "Low" },
      // 5 + 5 = 10 is already medium (CAT 10 or more is a high symptom burden)
      { given: { cough: 5, ph: 5 }, value: 10, verdict: "Medium" },
      { given: { cough: 5, ph: 5, chest: 1 }, value: 11, verdict: "Medium" },
      { given: { cough: 5, ph: 5, chest: 5, breath: 5, activities: 1 }, value: 21, verdict: "High" },
      { given: { cough: 5, ph: 5, chest: 5, breath: 5, activities: 5, confidence: 5, sleep: 1 }, value: 31, verdict: "Very high" },
    ],
  },
  "decaf-score": {
    source: "decaf-score-acute-exacerbation-copd",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { aci: 1, afib: 1 }, value: 2, verdict: "Intermediate" },
      // eMRCD 5a (1) + consolidation (1) + acidaemia (1) = 3
      { given: { emrcd: 1, cons: 1, aci: 1 }, value: 3, verdict: "High" },
      // eMRCD 5b (2) + four yes answers = 6
      { given: { emrcd: 2, eos: 1, cons: 1, aci: 1, afib: 1 }, value: 6, verdict: "High" },
    ],
  },
  "du-bois-ipf-score": {
    source: "du-bois-score-idiopathic-pulmonary-fibrosis-ipf-mortality",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "under 2%" },
      // 8 + 8 = 16
      { given: { age: 8, fvc: 8 }, value: 16, verdict: "5 to 10%" },
      // 8 + 13 + 10 = 31, the published example with a 20 to 30% risk
      { given: { age: 8, fvc: 13, fvc24: 10 }, value: 31, verdict: "20 to 30%" },
      // 4 + 14 + 18 + 10 = 46, between two published rows
      { given: { age: 4, hosp: 14, fvc: 18, fvc24: 10 }, value: 46, verdict: "about 70%" },
      // 8 + 14 + 18 + 21 = 61
      { given: { age: 8, hosp: 14, fvc: 18, fvc24: 21 }, value: 61, verdict: "above 80%" },
    ],
  },
  "gap-index-ipf": {
    source: "gap-index-idiopathic-pulmonary-fibrosis-ipf-mortality",
    cases: [
      { given: { gender: 0, age: 0, fvc: 0, dlco: 0 }, value: 0, verdict: "stage I" },
      { given: { gender: 1, age: 1, fvc: 1, dlco: 0 }, value: 3, verdict: "stage I" },
      { given: { gender: 1, age: 2, fvc: 1, dlco: 0 }, value: 4, verdict: "stage II" },
      { given: { gender: 1, age: 2, fvc: 1, dlco: 1 }, value: 5, verdict: "stage II" },
      // 1 + 2 + 2 + 3 = 8
      { given: { gender: 1, age: 2, fvc: 2, dlco: 3 }, value: 8, verdict: "stage III" },
    ],
  },
  "gold-copd-classification": {
    source: "global-initiative-obstructive-lung-disease-gold-criteria-copd",
    cases: [
      { given: { sx: 0, ex: 0, fev: 0 }, value: "Group A", rows: [["Airflow limitation", "GOLD 1 (mild)"]] },
      { given: { sx: 0, ex: 1, fev: 2 }, value: "Group A", rows: [["Airflow limitation", "GOLD 3 (severe)"]] },
      { given: { sx: 1, ex: 1, fev: 1 }, value: "Group B", rows: [["Airflow limitation", "GOLD 2 (moderate)"]] },
      { given: { sx: 0, ex: 2, fev: 2 }, value: "Group E" },
      { given: { sx: 1, ex: 3, fev: 3 }, value: "Group E", rows: [["Airflow limitation", "GOLD 4 (very severe)"]] },
    ],
  },
  "stop-bang-score": {
    source: "stop-bang-score-obstructive-sleep-apnea",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { snore: 1, tired: 1 }, value: 2, verdict: "Low" },
      { given: { snore: 1, tired: 1, observed: 1 }, value: 3, verdict: "Intermediate" },
      { given: { snore: 1, tired: 1, observed: 1, pressure: 1, bmi: 1 }, value: 5, verdict: "High" },
    ],
  },
};

export default cases;
