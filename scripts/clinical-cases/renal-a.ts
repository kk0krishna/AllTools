import type { Cases } from "./types";

const cases: Cases = {
  "ain-risk-calculator": {
    source: "acute-interstitial-nephritis-ain-risk-calculator",
    cases: [
      // BUN/Cr 20. 0.8367518 ln2 = 0.58001; -0.9181938 ln20 = -2.75067; -0.0501203 x 10 = -0.50120; +0.9360127 +0.770398 +0 = -0.96646 -> 27.6%
      { given: { cr: 2, bun: 40, urgrav: 1.01, urprot: 0, prev: 0.23 }, value: 27.6 },
      // ratio 15; 0.8367518 ln4 = 1.16001; -0.9181938 ln15 = -2.48650; -0.50120; no dipstick term; +0.770398 = -1.05729 -> 25.8%
      { given: { cr: 4, bun: 60, urgrav: 1.01, urprot: 1, prev: 0.23 }, value: 25.8 },
      // ratio 10; 0.33929 - 2.11416 - 1.00241 + 0.93601 + 0.77040 + ln(0.4/0.23)=0.55338 -> 0.4825 -> 37.3%
      { given: { cr: 1.5, bun: 15, urgrav: 1.02, urprot: 0, prev: 0.4 }, value: 37.3 },
    ],
  },
  "thakar-score": {
    source: "acute-renal-failure-cardiac-surgery-thakar-score",
    deviates: "Creatinine bands read 1.2 to below 2.1 and 2.1 or more, as in the original paper, so no value falls in a gap. Surgery type labels reworded.",
    cases: [
      { given: { gender: 0 }, value: 0, verdict: "Low" },
      // female 1 + heart failure 1
      { given: { gender: 1, chf: 1 }, value: 2, verdict: "Low" },
      // female 1 + heart failure 1 + COPD 1
      { given: { gender: 1, chf: 1, copd: 1 }, value: 3, verdict: "Moderate" },
      // female 1 + balloon pump 2 + emergency 2 + valve only 1 + creatinine band 2 = 8
      { given: { gender: 1, iabp: 2, surgery: 2, type: 1, cr: 2 }, value: 8, verdict: "High" },
      // the same plus heart failure 1 = 9
      { given: { gender: 1, iabp: 2, surgery: 2, type: 1, cr: 2, chf: 1 }, value: 9, verdict: "Very high" },
      // 1 + 1 + 1 + 2 + 1 + 1 + 1 + 2 + 2 + 5 = 17
      { given: { gender: 1, chf: 1, left: 1, iabp: 2, copd: 1, insulin: 1, cardiac: 1, surgery: 2, type: 2, cr: 5 }, value: 17, verdict: "Very high" },
    ],
  },
  "akin-classification": {
    source: "akin-classification-acute-kidney-injury-aki",
    cases: [
      { given: {}, value: "No AKI" },
      { given: { entry1: 1, creat: 1, oliguria: 0 }, value: "Stage 1" },
      // creatinine normal but urine output low for over 12 hours: stage 2
      { given: { entry3: 1, creat: 0, oliguria: 2 }, value: "Stage 2" },
      // the higher of the two findings: 2 and 3
      { given: { entry2: 1, creat: 2, oliguria: 3 }, value: "Stage 3" },
      { given: { entry2: 1, creat: 0, oliguria: 0 }, value: "No stage" },
    ],
  },
  "serum-anion-gap": {
    source: "anion-gap",
    cases: [
      // 140 - (100 + 15) = 25; delta gap 13; ratio 13 / 9 = 1.44
      { given: { sodium: 140, chloride: 100, bicarbonate: 15 }, value: 25, verdict: "Raised", rows: [["Delta ratio", "1.44: Pure high-gap acidosis"]] },
      // 140 - (112 + 16) = 12; delta 0; ratio 0
      { given: { sodium: 140, chloride: 112, bicarbonate: 16 }, value: 12, verdict: "not raised", rows: [["Delta ratio", "0: Pure normal-gap acidosis"]] },
      // gap 140 - 105 - 20 = 15; delta 3; ratio 3 / 4 = 0.75
      { given: { sodium: 140, chloride: 105, bicarbonate: 20 }, value: 15, rows: [["Delta ratio", "0.75: Mixed high-gap and normal-gap acidosis"]] },
      // gap 21; corrected 21 + 2.5 x (4 - 2) = 26; delta 14; ratio 14 / 9 = 1.56
      { given: { sodium: 140, chloride: 104, bicarbonate: 15, albumin: 2 }, value: 26, rows: [["Delta ratio", "1.56: Pure high-gap acidosis"]] },
      // gap 14; bicarbonate 26 leaves no ratio
      { given: { sodium: 140, chloride: 100, bicarbonate: 26 }, value: 14, rows: [["Delta ratio", "Not applicable: bicarbonate is 24 or higher"]] },
    ],
  },
  "bicarbonate-deficit": {
    source: "bicarbonate-deficit",
    cases: [
      // 0.4 x 70 x (24 - 10) = 392
      { given: { weight: 70, bicarbonate: 10 }, value: 392 },
      // 0.4 x 50 x 6 = 120
      { given: { weight: 50, bicarbonate: 18 }, value: 120 },
      { given: { weight: 80, bicarbonate: 24 }, value: 0, verdict: "No deficit" },
    ],
  },
  "bun-creatinine-ratio": {
    source: "bun-creatinine-ratio",
    cases: [
      { given: { bun: 12, cr: 1 }, value: 12, verdict: "Within" },
      { given: { bun: 30, cr: 1 }, value: 30, verdict: "Above 20" },
      { given: { bun: 8, cr: 1 }, value: 8, verdict: "Below" },
      // edges 10 and 20 sit inside the usual range
      { given: { bun: 20, cr: 1 }, value: 20, verdict: "Within" },
      { given: { bun: 10, cr: 1 }, value: 10, verdict: "Within" },
    ],
  },
  "corrected-calcium": {
    source: "calcium-correction-hypoalbuminemia",
    cases: [
      // 0.8 x (4 - 2.5) + 8 = 9.2
      { given: { calcium: 8, albumin: 2.5, normal_albumin: 4 }, value: 9.2, verdict: "Within" },
      { given: { calcium: 7, albumin: 4, normal_albumin: 4 }, value: 7, verdict: "Below" },
      // 0.8 x (4 - 4.5) + 10.8 = 10.4
      { given: { calcium: 10.8, albumin: 4.5, normal_albumin: 4 }, value: 10.4, verdict: "Within" },
      // 0.8 x (4 - 3.5) + 11 = 11.4
      { given: { calcium: 11, albumin: 3.5, normal_albumin: 4 }, value: 11.4, verdict: "Above" },
    ],
  },
  "ckid-u25-egfr": {
    source: "chronic-kidney-disease-children-ckid-u25-egfr-calculator",
    cases: [
      // boy 10: k = 39 x 1.008^-2 = 38.38; 38.38 x 1.40 / 0.8 = 67.2
      { given: { eq: 0, sex: 0, age: 10, ht: 140, cr: 0.8 }, value: 67, verdict: "G2" },
      // girl 8: k = 36.1 x 1.008^-4 = 34.96; 34.96 x 1.2 / 0.6 = 69.9
      { given: { eq: 0, sex: 1, age: 8, ht: 120, cr: 0.6 }, value: 70 },
      // girl 15: k = 79.9 x 0.974^3 = 73.83; / 1.0
      { given: { eq: 1, sex: 1, age: 15, cys: 1 }, value: 74 },
      // boy 16: k = 87.2 x 0.96 = 83.71; / 1.2 = 69.8
      { given: { eq: 1, sex: 0, age: 16, cys: 1.2 }, value: 70 },
      // man 20: creatinine 50.8 x 1.75 / 1.0 = 88.9; cystatin 77.1 / 0.9 = 85.67; mean 87.3
      { given: { eq: 2, sex: 0, age: 20, ht: 175, cr: 1, cys: 0.9 }, value: 87 },
    ],
  },
  "cp-aki-risk": {
    source: "cisplatin-associated-acute-kidney-iInjury-cp-aki-risk-calculator",
    deviates: "Field ids shortened as in the reference. Sum of the spline terms done outside the code, term by term, from the published coefficients.",
    cases: [
      // x = -3.5054 (age 60, cisplatin 100 mg, creatinine 0.8, albumin 4.0, magnesium 2.0, Hb 13, WBC 7, platelets 250, hypertension) -> 2.9%
      { given: { age: 60, htn: 1, db: 0, cis: 100, scr: 0.8, alb: 4, mg: 2, hgb: 13, wbc: 7, plt: 250 }, value: 2.9 },
      // x = -3.9139 -> 2.0%
      { given: { age: 45, htn: 0, db: 0, cis: 80, scr: 0.7, alb: 3.5, mg: 1.8, hgb: 11, wbc: 9, plt: 300 }, value: 2 },
      // x = -4.3220 -> 1.3%
      { given: { age: 70, htn: 1, db: 1, cis: 120, scr: 1.1, alb: 3.2, mg: 1.6, hgb: 10, wbc: 12, plt: 400 }, value: 1.3 },
    ],
  },
  "ckd-epi-egfr": {
    source: "ckd-epi-equations-glomerular-filtration-rate-gfr",
    deviates: "Race stays optional, shown only for the 2009 and 2012 equations. Sex order Female then Male as in the reference.",
    cases: [
      // man 60, Cr 1.0: 142 x (1.0/0.9)^-1.2 x 0.9938^60 = 86.2
      { given: { calc: 3, gender: 1, age: 60, scr: 1 }, value: 86, verdict: "G2" },
      // woman 30, Cr 0.6: 142 x (0.6/0.7)^-0.241 x 0.9938^30 x 1.012 = 123.8
      { given: { calc: 3, gender: 0, age: 30, scr: 0.6 }, value: 124, verdict: "G1" },
      // man 70, Cr 4.0: 142 x (4/0.9)^-1.2 x 0.9938^70 = 15.3
      { given: { calc: 3, gender: 1, age: 70, scr: 4 }, value: 15, verdict: "G4" },
      // woman 60, Cr 1.0, cystatin 1.2: 135 x (1/0.7)^-0.544 x (1.2/0.8)^-0.778 x 0.9961^60 x 0.963 = 61.8
      { given: { calc: 4, gender: 0, age: 60, scr: 1, scys: 1.2 }, value: 62 },
      // man 30, Cr 0.7, cystatin 0.7: 135 x (0.7/0.9)^-0.144 x (0.7/0.8)^-0.323 x 0.9961^30 = 130.0
      { given: { calc: 4, gender: 1, age: 30, scr: 0.7, scys: 0.7 }, value: 130 },
      // woman 60, Cr 1.0: 144 x (1/0.7)^-1.209 x 0.993^60 = 61.4
      { given: { calc: 0, gender: 0, age: 60, scr: 1 }, value: 61 },
      // the same woman, Black: x 1.159 = 71.1
      { given: { calc: 0, gender: 0, age: 60, scr: 1, race: 1 }, value: 71 },
      // man 60, cystatin 1.2: 133 x (1.2/0.8)^-1.328 x 0.996^60 = 61.0
      { given: { calc: 1, gender: 1, age: 60, scys: 1.2 }, value: 61 },
      // man 60, Cr 1.0, cystatin 1.2: 135 x (1/0.9)^-0.601 x (1.2/0.8)^-0.711 x 0.995^60 = 70.3; Black x 1.08 = 75.9
      { given: { calc: 2, gender: 1, age: 60, scr: 1, scys: 1.2 }, value: 70 },
      { given: { calc: 2, gender: 1, age: 60, scr: 1, scys: 1.2, race: 1 }, value: 76 },
    ],
  },
  "cockcroft-gault": {
    source: "creatinine-clearance-cockcroft-gault-equation",
    cases: [
      // (140 - 60) x 80 / (72 x 1.0) = 88.9
      { given: { sex: 0, age: 60, weight: 80, creatinine: 1 }, value: 89, verdict: "actual" },
      // BMI 26.1 uses adjusted weight: ideal 50 + 2.3 x (68.9 - 60) = 70.46; adjusted 70.46 + 0.4 x 9.54 = 74.28; 80 x 74.28 / 72 = 82.5
      { given: { sex: 0, age: 60, weight: 80, creatinine: 1, height: 175 }, value: 83, verdict: "adjusted" },
      // woman 70, 50 kg, 165 cm: BMI 18.4 uses actual weight: 70 x 50 x 0.85 / (72 x 1.2) = 34.4
      { given: { sex: 1, age: 70, weight: 50, creatinine: 1.2, height: 165 }, value: 34, verdict: "actual" },
      // man 50, 65 kg, 170 cm: BMI 22.5 uses ideal weight 50 + 2.3 x (66.93 - 60) = 65.94; 90 x 65.94 / (72 x 0.9) = 91.6
      { given: { sex: 0, age: 50, weight: 65, creatinine: 0.9, height: 170 }, value: 92, verdict: "ideal" },
      // man 50, 48 kg, 170 cm: BMI 16.6 uses actual: 90 x 48 / 64.8 = 66.7
      { given: { sex: 0, age: 50, weight: 48, creatinine: 0.9, height: 170 }, value: 67, verdict: "actual" },
    ],
  },
  fena: {
    source: "fractional-excretion-sodium-fena",
    cases: [
      // 100 x 2 x 10 / (140 x 100) = 0.143
      { given: { sodium: 140, creatinine: 2, urine_sodium: 10, urine_creatinine: 100 }, value: 0.14, verdict: "prerenal" },
      // 100 x 1.5 x 60 / (138 x 50) = 1.304
      { given: { sodium: 138, creatinine: 1.5, urine_sodium: 60, urine_creatinine: 50 }, value: 1.3, verdict: "indeterminate" },
      // 100 x 1.5 x 80 / (138 x 30) = 2.899
      { given: { sodium: 138, creatinine: 1.5, urine_sodium: 80, urine_creatinine: 30 }, value: 2.9, verdict: "intrinsic" },
    ],
  },
  feurea: {
    source: "fractional-excretion-urea-feurea",
    cases: [
      // 100 x 2 x 500 / (40 x 100) = 25
      { given: { bun: 40, creatinine: 2, urine_urea: 500, urine_creatinine: 100 }, value: 25, verdict: "prerenal" },
      // 100 x 2 x 900 / (40 x 100) = 45
      { given: { bun: 40, creatinine: 2, urine_urea: 900, urine_creatinine: 100 }, value: 45, verdict: "indeterminate" },
      // 100 x 1.5 x 600 / (30 x 60) = 50, still in between
      { given: { bun: 30, creatinine: 1.5, urine_urea: 600, urine_creatinine: 60 }, value: 50, verdict: "indeterminate" },
      // 100 x 1.5 x 900 / (30 x 60) = 75
      { given: { bun: 30, creatinine: 1.5, urine_urea: 900, urine_creatinine: 60 }, value: 75, verdict: "intrinsic" },
    ],
  },
  "free-water-deficit": {
    source: "free-water-deficit-hypernatremia",
    cases: [
      // adult man: 0.6 x 70 x (160 / 140 - 1) = 6.0
      { given: { sex: 0, age: 1, weight: 70, sodium: 160, sodium_desired: 140 }, value: 6 },
      // elderly woman: 0.45 x 60 x (150 / 140 - 1) = 1.93
      { given: { sex: 1, age: 2, weight: 60, sodium: 150, sodium_desired: 140 }, value: 1.9 },
      // adult woman: 0.5 x 55 x (155 / 135 - 1) = 4.07
      { given: { sex: 1, age: 1, weight: 55, sodium: 155, sodium_desired: 135 }, value: 4.1 },
      // child: 0.6 x 20 x (155 / 140 - 1) = 1.29
      { given: { sex: 0, age: 0, weight: 20, sodium: 155, sodium_desired: 140 }, value: 1.3 },
      { given: { sex: 0, age: 1, weight: 70, sodium: 138, sodium_desired: 140 }, value: 0, verdict: "No free water deficit" },
    ],
  },
  "friedewald-ldl": {
    source: "friedewald-equation-low-density-lipoprotein-cholesterol-ldl-c",
    cases: [
      // 149 - 40 - 50/5 = 99
      { given: { total_cholesterol: 149, hdl_cholesterol: 40, triglycerides: 50 }, value: 99, verdict: "Optimal" },
      // 150 - 40 - 10 = 100
      { given: { total_cholesterol: 150, hdl_cholesterol: 40, triglycerides: 50 }, value: 100, verdict: "Near optimal" },
      // 210 - 40 - 200/5 = 130
      { given: { total_cholesterol: 210, hdl_cholesterol: 40, triglycerides: 200 }, value: 130, verdict: "Borderline" },
      // 240 - 40 - 40 = 160
      { given: { total_cholesterol: 240, hdl_cholesterol: 40, triglycerides: 200 }, value: 160, verdict: "High" },
      // 270 - 40 - 40 = 190
      { given: { total_cholesterol: 270, hdl_cholesterol: 40, triglycerides: 200 }, value: 190, verdict: "Very high" },
      { given: { total_cholesterol: 250, hdl_cholesterol: 40, triglycerides: 450 }, value: "Not reliable" },
      { given: { total_cholesterol: 40, hdl_cholesterol: 50, triglycerides: 100 }, value: "Check values" },
    ],
  },
  "igan-prediction-tool": {
    source: "international-iga-nephropathy-prediction-tool",
    deviates: "Weight, protein and risk time use plain number fields. Sum worked from the coefficient table, term by term.",
    cases: [
      // without ethnicity, t = 60: x = 1.9734, S0 = 0.94176, risk = 1 - 0.94176^e^1.9734 = 35.1%
      { given: { age: 45, egfr: 50, map: 105, protein: 2, m: 1, e: 0, s: 1, t: 1, rasb: 1, immuno: 0, months: 60 }, value: 35.1 },
      // White, same patient: x = 2.0020, S0 = 0.95494, risk = 28.9%
      { given: { age: 45, egfr: 50, map: 105, protein: 2, m: 1, e: 0, s: 1, t: 1, rasb: 1, immuno: 0, months: 60, race: 1 }, value: 28.9 },
      // Chinese, 60 months: x = 0.4958 (ethnicity term +0.818), risk = 7.3%
      { given: { age: 30, egfr: 80, map: 95, protein: 1, m: 0, e: 1, s: 0, t: 0, rasb: 0, immuno: 1, months: 60, race: 2 }, value: 7.3 },
      // Chinese, 24 months: x = -0.7182 (ethnicity term -0.396), risk = 0.6%
      { given: { age: 30, egfr: 80, map: 95, protein: 1, m: 0, e: 1, s: 0, t: 0, rasb: 0, immuno: 1, months: 24, race: 2 }, value: 0.6 },
    ],
  },
  "kidney-failure-risk-equation": {
    source: "kidney-failure-risk-calculator",
    cases: [
      // x = e^(...) = 1.0725; risk = 1 - 0.9096^1.0725 = 9.7%
      { given: { age: 70, sex: 1, region: 0, egfr: 36, acr: 170, alb: 4, p: 3.9, bc: 25.6, ca: 9.4 }, value: 9.7 },
      // x = 13.687; 1 - 0.9096^13.687 = 72.7%
      { given: { age: 60, sex: 0, region: 0, egfr: 25, acr: 1000, alb: 3.5, p: 4.5, bc: 20, ca: 9 }, value: 72.7 },
      // the same patient outside North America: 1 - 0.9245^13.687 = 65.9%
      { given: { age: 60, sex: 0, region: 1, egfr: 25, acr: 1000, alb: 3.5, p: 4.5, bc: 20, ca: 9 }, value: 65.9 },
    ],
  },
};

export default cases;
