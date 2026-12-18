import type { Cases } from "./types";

const cases: Cases = {
  "hfa-icos-her2-cardiotoxicity": {
    source: "hfa-icos-baseline-cardio-oncology-risk-assessment-her2-targeted-therapies",
    deviates: "Added concurrent anthracycline-trastuzumab option (value 2, High risk) to input o per Lyon 2020 Table 3",
    cases: [
      // Hypertension alone = 1 medium point -> Low (<2% risk)
      { given: { l: 1 }, value: "Low", verdict: "Low baseline", rows: [["Medium-risk points", "1"]] },
      // LVEF 50-54% (2) + hypertension (1) + diabetes (1) = 4 medium points -> Medium
      { given: { e: 1, l: 1, m: 1 }, value: "Medium", verdict: "Medium baseline", rows: [["Medium-risk points", "4"]] },
      // Arrhythmia (2) + troponin (2) + sequential anthracycline (1) = 5 medium points -> High
      { given: { g: 1, h: 1, o: 1 }, value: "High", verdict: "High baseline", rows: [["Medium-risk points", "5"]] },
      // Concurrent anthracycline and trastuzumab = 1 high-risk factor -> High
      { given: { o: 2 }, value: "High", verdict: "High baseline", rows: [["High-risk factors", "1"]] },
      // Prior trastuzumab cardiotoxicity = 1 very high-risk factor -> Very high
      { given: { p: 1 }, value: "Very high", verdict: "Very high baseline", rows: [["Very high-risk factors", "1"]] },
    ],
  },
  "hfa-icos-cml-tki-cardiotoxicity": {
    source: "hfa-icos-baseline-cardio-oncology-risk-assessment-multi-targeted-kinase-inhibitors-chronic-myeloid-leukaemia-cml",
    cases: [
      // Age 60-64 = 1 medium point -> Low
      { given: { l: 1 }, value: "Low", verdict: "Low baseline", rows: [["Medium-risk points", "1"]] },
      // VTE (2) + diabetes (1) = 3 medium points -> Medium
      { given: { h: 1, q: 1 }, value: "Medium", verdict: "Medium baseline", rows: [["Medium-risk points", "3"]] },
      // Borderline QTc (2) + hypertension (2) + hyperlipidaemia (1) = 5 medium points -> High
      { given: { j: 1, p: 1, r: 1 }, value: "High", verdict: "High baseline", rows: [["Medium-risk points", "5"]] },
      // Current/heavy smoking = 1 high-risk factor -> High
      { given: { u: 1 }, value: "High", verdict: "High baseline", rows: [["High-risk factors", "1"]] },
      // Arterial vascular disease = 1 very high-risk factor -> Very high
      { given: { a: 1 }, value: "Very high", verdict: "Very high baseline", rows: [["Very high-risk factors", "1"]] },
    ],
  },
  "hfa-icos-myeloma-cardiotoxicity": {
    source: "hfa-icos-baseline-cardio-oncology-risk-assessment-multiple-myeloma-therapies",
    deviates: "Fixed age <64 typo to <65 in input m so age 64 is not excluded per Lyon 2020 Table 6",
    cases: [
      // High-dose dexamethasone (>160 mg/month) = 1 medium point -> Low
      { given: { v: 1 }, value: "Low", verdict: "Low baseline", rows: [["Medium-risk points", "1"]] },
      // Baseline LVEF 50-54% = 2 medium points -> Medium
      { given: { g: 1 }, value: "Medium", verdict: "Medium baseline", rows: [["Medium-risk points", "2"]] },
      // Arrhythmia (2) + troponin (2) + age 65-74 (1) = 5 medium points -> High
      { given: { i: 1, k: 1, m: 1 }, value: "High", verdict: "High baseline", rows: [["Medium-risk points", "5"]] },
      // Elevated baseline BNP/NT-proBNP = 1 high-risk factor -> High
      { given: { l: 1 }, value: "High", verdict: "High baseline", rows: [["High-risk factors", "1"]] },
      // Cardiac amyloidosis = 1 very high-risk factor -> Very high
      { given: { d: 1 }, value: "Very high", verdict: "Very high baseline", rows: [["Very high-risk factors", "1"]] },
    ],
  },
  "hfa-icos-vegf-cardiotoxicity": {
    source: "hfa-icos-baseline-cardio-oncology-risk-assessment-vegf-inhibitors",
    cases: [
      // Proteinuria = 1 medium point -> Low
      { given: { q: 1 }, value: "Low", verdict: "Low baseline", rows: [["Medium-risk points", "1"]] },
      // LVEF 50-54% (2) + borderline QTc (2) = 4 medium points -> Medium
      { given: { d: 1, f: 1 }, value: "Medium", verdict: "Medium baseline", rows: [["Medium-risk points", "4"]] },
      // Arrhythmia (2) + troponin (1) + BNP (1) + age 65-74 (1) = 5 medium points -> High
      { given: { h: 1, i: 1, j: 1, k: 1 }, value: "High", verdict: "High baseline", rows: [["Medium-risk points", "5"]] },
      // Hypertension = 1 high-risk factor -> High
      { given: { m: 1 }, value: "High", verdict: "High baseline", rows: [["High-risk factors", "1"]] },
      // Arterial vascular disease = 1 very high-risk factor -> Very high
      { given: { b: 1 }, value: "Very high", verdict: "Very high baseline", rows: [["Very high-risk factors", "1"]] },
    ],
  },
};

export default cases;
