import type { Cases } from "./types";

const cases: Cases = {
  "ausdrisk-diabetes-risk": {
    source: "australian-type-2-diabetes-risk-ausdrisk-assessment-tool",
    deviates: "Obesity measured by waist only (BMI option dropped, as the authors advise); fruit and vegetable question added; waist cut-offs and score bands follow the official tool, so edge values differ from the reference text; ethnicity points are applied in the calculation",
    cases: [
      { given: { age: 0, sex: 0, ethnicity: 0, waistcirc: 70 }, value: 0, verdict: "1 in 100" },
      // 2 (age 35 to 44) + 3 (parent) = 5, top of the lowest band
      { given: { age: 2, sex: 0, ethnicity: 0, famhx: 3, waistcirc: 70 }, value: 5, verdict: "1 in 100" },
      // 6 (age 55 to 64), waist 80 under the 88 cut-off = 0, total 6
      { given: { age: 6, sex: 0, ethnicity: 0, waistcirc: 80 }, value: 6, verdict: "1 in 50" },
      // 6 + 3 (male) + waist 100 under 102 = 0, total 9
      { given: { age: 6, sex: 3, ethnicity: 0, waistcirc: 100 }, value: 9, verdict: "1 in 30" },
      // Asian woman, waist exactly 90 is the middle band: 4 + 2 + 4 = 10
      { given: { age: 4, sex: 0, ethnicity: 2, waistcirc: 90 }, value: 10, verdict: "1 in 30" },
      // waist 91 is over 90: 4 + 2 + 7 = 13
      { given: { age: 4, sex: 0, ethnicity: 2, waistcirc: 91 }, value: 13, verdict: "1 in 14" },
      // man, other background, waist 105: 6 + 3 + 3 (parent) + 4 = 16
      { given: { age: 6, sex: 3, ethnicity: 0, famhx: 3, waistcirc: 105 }, value: 16, verdict: "1 in 7" },
      // 8 + 3 + 2 + 3 + 6 + 2 + 2 + 1 + 2 + 7 (Asian man, waist 101 over 100) = 36
      { given: { age: 8, sex: 3, ethnicity: 2, famhx: 3, highbg: 6, htn: 2, smoker: 2, diet: 1, inactive: 2, waistcirc: 101 }, value: 36, verdict: "1 in 3" },
    ],
  },
  "cambridge-diabetes-risk-score": {
    source: "cambridge-diabetes-risk-score",
    deviates: "Option values are the full-precision coefficients from the published model, not the rounded values on the reference page",
    cases: [
      // -6.322 + 0.063 x 40 = -3.802; 1 / (1 + e^3.802) = 0.0218
      { given: { gender: 0, age: 40 }, value: 2.2, verdict: "Below every" },
      // -6.322 + 3.15 + 0.699 + 0.728 = -1.745; 1 / (1 + e^1.745) = 0.1487
      { given: { gender: 0, age: 50, bmi: 0.699, hx: 0.728 }, value: 14.9, verdict: "0.11" },
      // -6.322 + 3.465 + 1.222 + 0.699 = -0.936; 1 / (1 + e^0.936) = 0.2817
      { given: { gender: 0, age: 55, anti: 1.222, bmi: 0.699 }, value: 28.2, verdict: "0.23" },
      // -6.322 - 0.879 + 1.222 + 3.78 + 2.518 + 0.855 = 1.174; 1 / (1 + e^-1.174) = 0.7639
      { given: { gender: -0.879, anti: 1.222, age: 60, bmi: 2.518, smoker: 0.855 }, value: 76.4, verdict: "0.29" },
    ],
  },
  "caroc-fracture-risk": {
    source: "canadian-association-radiologists-osteoporosis-canada-caroc-system",
    deviates: "One numeric femoral neck T-score replaces the 16 sex and age specific choice questions; the same thresholds are applied, and a T-score exactly on a cut-off is moderate",
    cases: [
      { given: { age: 65, sex: 0, tscore: -1.5 }, value: "Low" },
      // woman 65: exactly -1.9 is not above the low cut-off
      { given: { age: 65, sex: 0, tscore: -1.9 }, value: "Moderate" },
      { given: { age: 65, sex: 0, tscore: -3.5 }, value: "Moderate" },
      { given: { age: 65, sex: 0, tscore: -3.6 }, value: "High" },
      // low base risk raised one zone by a fragility fracture
      { given: { age: 65, sex: 0, tscore: -1.5, cli1: 1 }, value: "Moderate", rows: [["Clinical factors present", "1"]] },
      // both factors: low -> moderate -> high
      { given: { age: 65, sex: 0, tscore: -1.5, cli1: 1, cli2: 1 }, value: "High", rows: [["Clinical factors present", "2"]] },
      // man 70: low above -2.3, high below -3.7
      { given: { age: 70, sex: 1, tscore: -2.2 }, value: "Low" },
      { given: { age: 70, sex: 1, tscore: -3.7 }, value: "Moderate" },
      { given: { age: 70, sex: 1, tscore: -3.8 }, value: "High" },
    ],
  },
  "canrisk-diabetes-questionnaire": {
    source: "canadian-diabetes-risk-assessment-questionnaire-canrisk",
    deviates: "Risk bands (under 21, 21 to 32, 33 or more) added from the published CANRISK cut-offs; the reference page gives none",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // 7 (age 45 to 54) + 6 (male) + 4 (waist 94 to 102) = 17
      { given: { q1: 7, q2: 6, q4: 4 }, value: 17, verdict: "Low" },
      // 13 + 4 + 1 + 2 = 20
      { given: { q1: 13, q3: 4, q6: 1, q7: 2 }, value: 20, verdict: "Low" },
      // 20 + 1 (large baby) = 21
      { given: { q1: 13, q3: 4, q6: 1, q7: 2, q10: 1 }, value: 21, verdict: "Moderate" },
      // 13 + 6 + 9 + 4 = 32
      { given: { q1: 13, q2: 6, q3: 9, q4: 4 }, value: 32, verdict: "Moderate" },
      { given: { q1: 13, q2: 6, q3: 9, q4: 4, q6: 1 }, value: 33, verdict: "High" },
    ],
  },
  "dka-mortality-prediction-model": {
    source: "diabetic-ketoacidosis-mortality-prediction-model-dka-mpm-score",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // 6 + 4 + 4 = 14
      { given: { scd: 6, ph: 4, regular: 4 }, value: 14, verdict: "Low" },
      // 4 + 4 + 4 + 3 = 15
      { given: { ph: 4, regular: 4, serum: 4, fever: 3 }, value: 15, verdict: "High risk" },
      // 6 + 4 + 4 + 4 = 18
      { given: { scd: 6, ph: 4, regular: 4, serum: 4 }, value: 18, verdict: "High risk" },
      // 4 + 4 + 4 + 4 + 3 = 19
      { given: { ph: 4, regular: 4, serum: 4, dep: 4, fever: 3 }, value: 19, verdict: "Very high" },
      { given: { scd: 6, ph: 4, regular: 4, serum: 4, dep: 4, fever: 3 }, value: 25, verdict: "Very high" },
    ],
  },
  "idf-dar-ramadan-fasting-risk": {
    source: "international-diabetes-federation-diabetes-ramadan-alliance-idf-dar-fasting-risk-assessment",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { q1: 1, q2: 1, q3: 1 }, value: 3, verdict: "Low" },
      // 3 + 0.5 (gliclazide) = 3.5
      { given: { q1: 1, q2: 1, q3: 1, q5: 0.5 }, value: 3.5, verdict: "Moderate" },
      // 5.5 + 0.5 = 6
      { given: { q3: 5.5, q5: 0.5 }, value: 6, verdict: "Moderate" },
      { given: { q3: 6.5 }, value: 6.5, verdict: "High" },
    ],
  },
  "nrs-2002-nutrition-screening": {
    source: "nutrition-risk-screening-2002-nrs-2002",
    deviates: "Bands follow the original paper: 3 or more is at nutritional risk. The reference page lists 0 to 3 low, 4 at risk, 5 to 7 high",
    cases: [
      { given: {}, value: "Not at risk" },
      // 1 + 1 + 0
      { given: { weight: 1, status: 1, severity: 1, age: 0 }, value: 2, verdict: "Not at nutritional risk" },
      // 2 + 1 + 0
      { given: { bmi: 1, status: 2, severity: 1, age: 0 }, value: 3, verdict: "At nutritional risk" },
      // 3 + 3 + 1
      { given: { icu: 1, status: 3, severity: 3, age: 1 }, value: 7, verdict: "At nutritional risk" },
    ],
  },
  "nutritional-risk-index": {
    source: "nutritional-risk-index-nri",
    cases: [
      // 1.519 x 40 g/L = 60.76; + 41.7 x 1 = 102.46
      { given: { alb: 4, weight1: 70, weight2: 70 }, value: 102.5, verdict: "Not malnourished" },
      // 1.519 x 38 = 57.722; + 41.7 = 99.422
      { given: { alb: 3.8, weight1: 70, weight2: 70 }, value: 99.4, verdict: "Mild" },
      // 1.519 x 36 = 54.684; + 41.7 x 0.9 = 37.53; = 92.214
      { given: { alb: 3.6, weight1: 63, weight2: 70 }, value: 92.2, verdict: "Moderate" },
      // 1.519 x 30 = 45.57; + 41.7 x 0.8 = 33.36; = 78.93
      { given: { alb: 3, weight1: 56, weight2: 70 }, value: 78.9, verdict: "Severe" },
      // weight gain: ratio taken as 1; 1.519 x 44 = 66.836 + 41.7 = 108.536
      { given: { alb: 4.4, weight1: 75, weight2: 70 }, value: 108.5, verdict: "Not malnourished", rows: [["Present to usual weight", "100%"]] },
    ],
  },
  "osiris-osteoporosis-index": {
    source: "osteoporosis-index-risk-osiris",
    deviates: "Age and weight are typed as numbers and reduced by the published rule (last digit dropped) instead of being typed in blocks",
    cases: [
      // age: -2 x 55 = -110 -> -11; weight: 2 x 70 = 140 -> 14; 3
      { given: { age: 55, wt: 70 }, value: 3, verdict: "Low" },
      // -124 -> -12; 130 -> 13; 1
      { given: { age: 62, wt: 65 }, value: 1, verdict: "Intermediate" },
      // -12 + 14 = 2
      { given: { age: 62, wt: 70 }, value: 2, verdict: "Low" },
      // -14 + 110 -> 11 = -3
      { given: { age: 70, wt: 55 }, value: -3, verdict: "Intermediate" },
      // -14 + 108 -> 10 = -4
      { given: { age: 70, wt: 54 }, value: -4, verdict: "High" },
      // -12 + 12 + 2 (hrt) - 2 (fracture) = 0
      { given: { age: 60, wt: 60, hrt: 2, frac: -2 }, value: 0, verdict: "Intermediate" },
    ],
  },
  "orai-osteoporosis-risk": {
    source: "osteoporosis-risk-assessment-instrument-orai",
    cases: [
      { given: { q1: 0 }, value: 0, verdict: "may not" },
      // 5 + 3 + 0 (on estrogen) = 8
      { given: { q1: 5, q2: 3, q3: 0 }, value: 8, verdict: "may not" },
      // 9 + 0 + 0 = 9
      { given: { q1: 9 }, value: 9, verdict: "should be considered" },
      // 5 + 3 + 2 = 10
      { given: { q1: 5, q2: 3, q3: 2 }, value: 10, verdict: "should be considered" },
    ],
  },
  "ost-osteoporosis-self-assessment": {
    source: "osteoporosis-self-assessment-tool-ost",
    cases: [
      // woman: (60 - 50) x 0.2 = 2, above 1
      { given: { sex: 1, age: 50, wt: 60 }, value: 2, verdict: "Low" },
      // (55 - 55) x 0.2 = 0
      { given: { sex: 1, age: 55, wt: 55 }, value: 0, verdict: "Intermediate" },
      // (50 - 65) x 0.2 = -3, edge of intermediate
      { given: { sex: 1, age: 65, wt: 50 }, value: -3, verdict: "Intermediate" },
      // (40 - 70) x 0.2 = -6
      { given: { sex: 1, age: 70, wt: 40 }, value: -6, verdict: "High" },
      // (50 - 69) x 0.2 = -3.8, decimals dropped: -3
      { given: { sex: 1, age: 69, wt: 50 }, value: -3, verdict: "Intermediate" },
      // man: (80 - 60) x 0.2 = 4, above 3
      { given: { sex: 0, age: 60, wt: 80 }, value: 4, verdict: "Low" },
      // (75 - 60) x 0.2 = 3, edge of intermediate
      { given: { sex: 0, age: 60, wt: 75 }, value: 3, verdict: "Intermediate" },
      // (60 - 65) x 0.2 = -1
      { given: { sex: 0, age: 65, wt: 60 }, value: -1, verdict: "Intermediate" },
      // (50 - 65) x 0.2 = -3
      { given: { sex: 0, age: 65, wt: 50 }, value: -3, verdict: "High" },
    ],
  },
  "relative-fat-mass": {
    source: "relative-fat-mass-rfm",
    cases: [
      // 64 - 20 x (175 / 90) = 64 - 38.889 = 25.11, man, obesity at 22.8 or more
      { given: { height: 175, waist: 90, sex: 0 }, value: 25.1, verdict: "In the obesity" },
      // 64 - 20 x (180 / 85) = 64 - 42.353 = 21.65
      { given: { height: 180, waist: 85, sex: 0 }, value: 21.6, verdict: "Below the" },
      // woman: 64 - 20 x (165 / 80) + 12 = 64 - 41.25 + 12 = 34.75
      { given: { height: 165, waist: 80, sex: 1 }, value: 34.8, verdict: "In the obesity" },
      // 64 - 20 x (170 / 80) + 12 = 64 - 42.5 + 12 = 33.5, under 33.9
      { given: { height: 170, waist: 80, sex: 1 }, value: 33.5, verdict: "Below the" },
    ],
  },
};

export default cases;
