import type { Cases } from "./types";

const cases: Cases = {
  "reynolds-risk-score": {
    source: "reynolds-risk-score-cardiovascular-risk-women",
    cases: [
      // B = 0.0799×58 + 3.137 ln140 + 0.18 ln2 + 1.382 ln210 − 1.172 ln50 = 21.9...; risk = 1 − 0.98634^exp(B − 22.325) = 2.8%
      { given: { age: 58, sbp: 140, hscrp: 2, chol: 210, chol_hdl: 50 }, value: 2.8, verdict: "Low" },
      // smoker adds 0.818: 7.5%
      { given: { age: 60, sbp: 135, hscrp: 3, chol: 220, chol_hdl: 50, smoker: 1 }, value: 7.5, verdict: "Intermediate" },
      // diabetes with HbA1c 7 adds 0.134 × 7 = 0.938: 13.3%
      { given: { age: 62, sbp: 145, dm: 1, hgba1c: 7, hscrp: 2.5, chol: 220, chol_hdl: 45 }, value: 13.3, verdict: "High" },
      // diabetes, smoker and parental MI: 55.0%
      { given: { age: 63, sbp: 150, dm: 1, hgba1c: 7, smoker: 1, hscrp: 4, chol: 230, chol_hdl: 40, famhx: 1 }, value: 55, verdict: "Very high" },
    ],
  },
  "score2-risk": {
    source: "systematic-coronary-risk-evaluation-score2",
    deviates: "Cholesterol is typed in mg/dL or mmol/L and converted inside, so the cases use mg/dL (6 mmol/L = 232.02)",
    cases: [
      // Male 50, SBP 120, TC 6.0, HDL 1.3, moderate region: x = 0.3742×(10/5)... hand result 3.5%
      { given: { sex: 0, age: 50, sbp: 120, tc: 232.02, hdl: 50.271, region: 2 }, value: 3.5, verdict: "Low to moderate" },
      // Female 45 smoker, SBP 140, TC 5.5, HDL 1.2, high region: 5.5% (age under 50: 2.5 to 7.5 is high)
      { given: { sex: 1, age: 45, smoke: 1, sbp: 140, tc: 212.685, hdl: 46.404, region: 3 }, value: 5.5, verdict: "High 10-year" },
      // Male 65 smoker, SBP 160, TC 6.5, HDL 1.0, very high region: 37.6%
      { given: { sex: 0, age: 65, smoke: 1, sbp: 160, tc: 251.355, hdl: 38.67, region: 4 }, value: 37.6, verdict: "Very high" },
      // Female 55, SBP 130, TC 5.0, HDL 1.5, low region: 2.3%
      { given: { sex: 1, age: 55, sbp: 130, tc: 193.35, hdl: 58.005, region: 1 }, value: 2.3, verdict: "Low to moderate" },
    ],
  },
  "score2-op-risk": {
    source: "score2-older-persons-score2-op",
    deviates: "Cholesterol is typed in mg/dL or mmol/L and converted inside, so the cases use mg/dL (6 mmol/L = 232.02)",
    cases: [
      // Male 75, SBP 150, TC 6.0, HDL 1.4, no diabetes or smoking, moderate region: all centred terms 0, x = 0
      // uncalibrated 1 − 0.7576^exp(−0.0929) = 24.96%; calibrated with scales 0.01 and 1.25 = 19.1%
      { given: { sex: 0, age: 75, sbp: 150, tc: 232.02, hdl: 54.138, region: 2 }, value: 19.1, verdict: "Very high" },
      // Female 80, diabetes, smoker, SBP 170, TC 5.5, HDL 1.2, high region: 68.2%
      { given: { sex: 1, age: 80, diabetes: 1, smoking: 1, sbp: 170, tc: 212.685, hdl: 46.404, region: 3 }, value: 68.2, verdict: "Very high" },
      // Male 70, SBP 130, TC 5.0, HDL 1.6, low region: 7.0% (below 7.5)
      { given: { sex: 0, age: 70, sbp: 130, tc: 193.35, hdl: 61.872, region: 1 }, value: 7, verdict: "Low to moderate" },
      // Female 85, diabetes, SBP 160, TC 6.0, HDL 1.1, very high region: 70.4%
      { given: { sex: 1, age: 85, diabetes: 1, sbp: 160, tc: 232.02, hdl: 42.537, region: 4 }, value: 70.4, verdict: "Very high" },
    ],
  },
  "subtle-anterior-stemi-4-variable": {
    source: "subtle-anterior-stemi-calculator-4-variable",
    cases: [
      // 0.052×400 − 0.151×20 − 0.268×10 + 1.062×3 = 20.8 − 3.02 − 2.68 + 3.186 = 18.286
      { given: { bazett: 400, qrs: 20, rwave: 10, st: 3 }, value: 18.3, verdict: "Likely anterior STEMI" },
      // 19.76 − 3.775 − 3.216 + 1.593 = 14.362
      { given: { bazett: 380, qrs: 25, rwave: 12, st: 1.5 }, value: 14.4, verdict: "benign early" },
      // 20.8 − 3.02 − 2.68 + 3.0798 = 18.1798, rounds to the cut-off
      { given: { bazett: 400, qrs: 20, rwave: 10, st: 2.9 }, value: 18.2, verdict: "Likely anterior STEMI" },
      // 21.84 − 1.208 − 1.34 + 2.655 = 21.947
      { given: { bazett: 420, qrs: 8, rwave: 5, st: 2.5 }, value: 21.9, verdict: "Likely anterior STEMI" },
    ],
  },
  "h2fpef-score": {
    source: "h2fpef-score-for-heart-failure-with-preserved-ejection-fraction",
    cases: [
      // y = −9.1917 + 2.706 + 3.921 + 0.859 + 2.08 + 1.6997 = 2.074; 1/(1+e^−2.074) = 88.8%
      { given: { age: 60, bmi: 30, eratio: 10, sp: 40, af: 1 }, value: 88.8 },
      // y = −9.1917 + 2.255 + 3.2675 + 0.5154 + 1.3 = −1.8538; 13.5%
      { given: { age: 50, bmi: 25, eratio: 6, sp: 25 }, value: 13.5 },
      // y = −9.1917 + 3.157 + 4.5745 + 1.2885 + 2.6 + 1.6997 = 4.128; 98.4%
      { given: { age: 70, bmi: 35, eratio: 15, sp: 50, af: 1 }, value: 98.4 },
    ],
  },
  "steinhart-ahf-model": {
    source: "steinhart-model-acute-heart-failure-ahf-undifferentiated-dyspnea",
    deviates: "Pre-test probability is entered as a percentage and divided by 100, because the formula needs a fraction between 0 and 1",
    cases: [
      // y = 8 + 0.77 − 2.95 − 2.3×3.4771 + 0.82×0.5×3.4771 = −0.7511; 1/(1+e^y) = 67.96%
      { given: { age: 70, pre: 50, bnp: 3000 }, value: 68 },
      // y = 8 + 0.55 − 0.59 − 4.6 + 0.164 = 3.524; 2.86%
      { given: { age: 50, pre: 10, bnp: 100 }, value: 2.9 },
      // y = 8 + 0.88 − 4.72 − 9.2 + 0.82×0.8×4 = −2.4... = −2.416; 91.8%
      { given: { age: 80, pre: 80, bnp: 10000 }, value: 91.8 },
    ],
  },
  "papi-index": {
    source: "pulmonary-artery-pulsatility-index-papi",
    cases: [
      // (40 − 20) / 10 = 2.0
      { given: { a: 40, b: 20, c: 10 }, value: 2, verdict: "1.0 to 2.0" },
      // (30 − 10) / 5 = 4.0
      { given: { a: 30, b: 10, c: 5 }, value: 4, verdict: "Above 2.0" },
      // (20 − 12) / 10 = 0.8
      { given: { a: 20, b: 12, c: 10 }, value: 0.8, verdict: "Below 1.0" },
      // (35 − 15) / 20 = 1.0
      { given: { a: 35, b: 15, c: 20 }, value: 1, verdict: "1.0 to 2.0" },
      { given: { a: 20, b: 25, c: 5 }, verdict: "Not possible" },
    ],
  },
  "orbi-risk-score": {
    source: "observatoire-regional-breton-sur-infarctus-orbi-risk-score",
    deviates: "Option labels reworded; ids a to k and points as in the reference",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // age 2 + delay 2 + heart rate 3 = 7
      { given: { a: 2, e: 2, g: 3 }, value: 7, verdict: "Low risk" },
      // + glucose 3 = 10
      { given: { a: 2, e: 2, g: 3, i: 3 }, value: 10, verdict: "Low to intermediate" },
      // + anterior 1 = 11
      { given: { a: 2, e: 2, g: 3, i: 3, d: 1 }, value: 11, verdict: "Intermediate to high" },
      // + stroke 2 = 13
      { given: { a: 2, e: 2, g: 3, i: 3, d: 1, b: 2 }, value: 13, verdict: "High risk of cardiogenic" },
    ],
  },
  "acc-aha-heart-failure-staging": {
    source: "acc-aha-heart-failure-staging",
    deviates: "Answers carry no start value so none reads as No by default; the rule is the reference staging logic",
    cases: [
      { given: { ahx: 0, ctox: 0, cm: 0, bhx1: 0, bhx2: 0 }, value: "No stage" },
      { given: { ahx: 1, ctox: 0, cm: 0, bhx1: 0, bhx2: 0, bhx3: 0 }, value: "Stage A" },
      // No risk factor but structural disease (for example a reduced ejection fraction) is stage B by itself, no symptoms
      { given: { ahx: 0, ctox: 0, cm: 0, bhx1: 1, bhx2: 0, chx: 0 }, value: "Stage B" },
      { given: { ctox: 1, ahx: 0, cm: 0, bhx1: 1, bhx2: 0, bhx3: 0, chx: 0 }, value: "Stage B" },
      { given: { ahx: 1, ctox: 0, cm: 0, bhx1: 0, bhx2: 0, bhx3: 1, chx: 1, dhx: 0 }, value: "Stage C" },
      { given: { ahx: 1, ctox: 0, cm: 0, bhx1: 1, bhx2: 0, bhx3: 0, chx: 1, dhx: 1 }, value: "Stage D" },
    ],
  },
};

export default cases;
