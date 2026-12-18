import type { Cases } from "./types";

const cases: Cases = {
  "modified-asthma-predictive-index": {
    source: "modified-asthma-predictive-index-mapi",
    cases: [
      { given: {}, value: "Negative", verdict: "not applicable" },
      { given: { wheezing: 1, asthma: 1 }, value: "Positive" },
      { given: { wheezing: 1, cold: 1 }, value: "Negative" },
      { given: { wheezing: 1, cold: 1, eos: 1 }, value: "Positive" },
      { given: { wheezing: 0, asthma: 1, eczema: 1 }, value: "Negative" },
    ],
  },
  "ottawa-copd-risk-scale": {
    source: "ottawa-copd-risk-scale",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { cabg: 1 }, value: 1, verdict: "Medium" },
      // 2 + 2 = 4 (past intubation, heart rate)
      { given: { intu: 2, hr: 2 }, value: 4, verdict: "High" },
      // 3 + 2 = 5 (haemoglobin, failed walk)
      { given: { hemo: 3, walk: 2 }, value: 5, verdict: "Very high" },
      // 1 + 1 + 2 + 2 + 2 + 2 + 1 + 3 + 1 + 1 = 16
      { given: { cabg: 1, peri: 1, intu: 2, hr: 2, walk: 2, ekg: 2, xray: 1, hemo: 3, urea: 1, co2: 1 }, value: 16, verdict: "Very high" },
    ],
  },
  "pediatric-asthma-score": {
    source: "pediatric-asthma-score-pas",
    cases: [
      // age 3, rate 30 is 34 or less: 1 point; the four findings at 1 point each: 5
      { given: { rr: 30, age: 3 }, value: 5, verdict: "Mild", rows: [["Respiratory rate points", "1"]] },
      // age 3, rate 40 is 40 or more: 3 points; + 4 = 7
      { given: { rr: 40, age: 3 }, value: 7, verdict: "Mild" },
      // age 5, rate 36 is 36 or more: 3 points; oxygen 2; + 1 + 1 + 1 = 8
      { given: { rr: 36, age: 5, or: 2 }, value: 8, verdict: "Moderate" },
      // age 7, rate 28 is in 27 to 30: 2 points; oxygen 2, breath sounds 2, retractions 2, speech 1: 9
      { given: { rr: 28, age: 7, or: 2, a: 2, wb: 2 }, value: 9, verdict: "Moderate" },
      // age 4, rate 35 is in 31 to 35: 2 points; 3 + 3 + 2 + 2 = 12
      { given: { rr: 35, age: 4, or: 3, a: 3, wb: 2, d: 2 }, value: 12, verdict: "Severe" },
      // age 15, rate 28 is 28 or more: 3 points; 3 + 3 + 3 + 3 = 15
      { given: { rr: 28, age: 15, or: 3, a: 3, wb: 3, d: 3 }, value: 15, verdict: "Severe" },
    ],
  },
  "pram-asthma-score": {
    source: "pediatric-respiratory-assessment-measure-pram-asthma-exacerbation-severity",
    cases: [
      { given: {}, value: 0, verdict: "Mild" },
      { given: { sup: 2, scal: 2 }, value: 4, verdict: "Moderate" },
      { given: { sup: 2, scal: 2, air: 3 }, value: 7, verdict: "Moderate" },
      // 1 + 2 + 2 + 3 = 8
      { given: { o2: 1, sup: 2, scal: 2, air: 3 }, value: 8, verdict: "Severe" },
      // 2 + 2 + 2 + 2 + 2 = 10
      { given: { o2: 2, sup: 2, scal: 2, air: 2, wheezing: 2 }, value: 10, verdict: "Severe" },
    ],
  },
  "piama-risk-score": {
    source: "prevention-incidence-asthma-mite-allergy-piama-risk-score",
    cases: [
      { given: { sex: 0, wheezing: 4 }, value: 4, verdict: "Low" },
      // 2 + 4 + 1 = 7
      { given: { sex: 2, wheezing: 4, birth: 1 }, value: 7, verdict: "Low" },
      // 0 + 7 + 1 = 8
      { given: { sex: 0, wheezing: 7, birth: 1 }, value: 8, verdict: "Intermediate" },
      // 2 + 7 + 4 + 2 = 15
      { given: { sex: 2, wheezing: 7, asthma: 4, colds: 2 }, value: 15, verdict: "Intermediate" },
      // 15 + 1 = 16
      { given: { sex: 2, wheezing: 7, asthma: 4, colds: 2, edu: 1 }, value: 16, verdict: "Higher" },
      // 2 + 7 + 4 + 6 = 19
      { given: { sex: 2, wheezing: 7, asthma: 4, eczema: 6 }, value: 19, verdict: "Higher" },
    ],
  },
  "rads-smoke-inhalation-ct": {
    source: "rads-radiologists-score-smoke-inhalation-injury",
    cases: [
      { given: {}, value: 0, verdict: "At or below" },
      // four quadrants at 2 = 8
      { given: { left_q1: 2, left_q2: 2, right_q1: 2, right_q2: 2 }, value: 8, verdict: "At or below" },
      // 3 + 3 + 3 = 9
      { given: { left_q1: 3, left_q2: 3, right_q3: 3 }, value: 9, verdict: "Above" },
      { given: { left_q1: 3, left_q2: 3, left_q3: 3, left_q4: 3, right_q1: 3, right_q2: 3, right_q3: 3, right_q4: 3 }, value: 24, verdict: "Above" },
    ],
  },
  "respiratory-score-asthma-liu": {
    source: "respiratory-score-asthma-liu-et-al",
    cases: [
      // under 2 months, rate 70 or more: 3; no other findings
      { given: { age: 0, resp1: 3 }, value: 3, verdict: "Low" },
      // 2 to 3 years, rate 35 to 39: 2; retractions 2; breathlessness 1; wheeze 2 = 7
      { given: { age: 3, resp4: 2, ret: 2, dys2: 1, wheezing: 2 }, value: 7, verdict: "Moderate" },
      // 6 to 12 years, rate 26 or less: 1; 1 + 1 + 1 = 4
      { given: { age: 6, resp6: 1, ret: 1, dys3: 1, wheezing: 1 }, value: 4, verdict: "Low" },
      // 5 years, rate 31 to 35: 2; 2 + 2 + 3 = 9
      { given: { age: 5, resp5: 2, ret: 2, dys3: 2, wheezing: 3 }, value: 9, verdict: "High" },
      // over 12, rate 28 or more: 3; 3 + 3 + 3 = 12
      { given: { age: 7, resp7: 3, ret: 3, dys3: 3, wheezing: 3 }, value: 12, verdict: "High" },
    ],
  },
  "pediatric-asthma-risk-score": {
    source: "pediatric-asthma-risk-score-pars",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { a: 2, b: 2 }, value: 4, verdict: "Low" },
      { given: { a: 2, c: 3 }, value: 5, verdict: "Moderate" },
      // 3 + 3 + 2 = 8
      { given: { c: 3, d: 3, a: 2 }, value: 8, verdict: "Moderate" },
      // 3 + 2 + 2 + 2 = 9
      { given: { c: 3, a: 2, b: 2, e: 2 }, value: 9, verdict: "High" },
    ],
  },
  "risk-score-asthma-exacerbation": {
    source: "risk-score-asthma-exacerbation-rse",
    cases: [
      { given: { acq: 0, fev: 0, reliever: 0 }, value: 0, verdict: "5%" },
      { given: { acq: 0, fev: 0, reliever: 11 }, value: 11, verdict: "5 to 7%" },
      { given: { acq: 0, fev: 20, reliever: 0 }, value: 20, verdict: "5 to 7%" },
      // 14 + 7 = 21
      { given: { bmi: 14, acq: 7, fev: 0, reliever: 0 }, value: 21, verdict: "7 to 10%" },
      // 14 + 7 + 13 + 11 = 45
      { given: { bmi: 14, acq: 7, fev: 13, reliever: 11 }, value: 45, verdict: "12 to 15%" },
      // 14 + 13 + 20 + 26 + 27 = 100
      { given: { bmi: 14, acq: 13, fev: 20, reliever: 26, gina: 27 }, value: 100, verdict: "37 to 45%" },
    ],
  },
};

export default cases;
