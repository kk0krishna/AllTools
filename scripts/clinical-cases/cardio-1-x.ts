import type { Cases } from "./types";

const cases: Cases = {
  "acef-ii-score": {
    source: "acef-ii-risk-score-cardiac-surgery",
    cases: [
      // 70 / 50 = 1.4; no creatinine, emergency or anaemia points; x = -4.86 + 0.75 * 1.4 = -3.81; 1 / (1 + e^3.81) = 0.0217
      { given: { age: 70, ef: 50, creat: 0, hematocrit: 40 }, value: 2.2, verdict: "Low", rows: [["ACEF II score", "1.4"]] },
      // 75 / 30 = 2.5; +2 creatinine, +3 emergency, 0.2 * (36 - 30) = 1.2; total 8.7; x = -4.86 + 6.525 = 1.665; 1 / (1 + e^-1.665) = 0.841
      { given: { age: 75, ef: 30, creat: 2, emsurg: 3, hematocrit: 30 }, value: 84.1, verdict: "Very high" },
      // haematocrit of exactly 36 adds nothing; 60 / 60 = 1; x = -4.11; 1 / (1 + e^4.11) = 0.0161
      { given: { age: 60, ef: 60, creat: 0, hematocrit: 36 }, value: 1.6, verdict: "Low" },
    ],
  },
  "ascvd-pooled-cohort-equations": {
    source: "ascvd-atherosclerotic-cardiovascular-disease-2013-risk-calculator-aha-acc",
    cases: [
      // Goff 2013 worked example: white woman 55, TC 213, HDL 50, SBP 120 untreated, no smoking or diabetes: 2.1% (appendix gives 2.05)
      { given: { age: 55, sex: 0, race: 1, chol_total: 213, chol_hdl: 50, sbp: 120 }, value: 2.1, verdict: "Low risk" },
      // same profile, African American woman: 3.0%
      { given: { age: 55, sex: 0, race: 2, chol_total: 213, chol_hdl: 50, sbp: 120 }, value: 3, verdict: "Low risk" },
      // same profile, African American man: 6.1%
      { given: { age: 55, sex: 1, race: 2, chol_total: 213, chol_hdl: 50, sbp: 120 }, value: 6.1, verdict: "Borderline" },
      // white man, same profile: 5.4%; the "other" race group uses the white equations
      { given: { age: 55, sex: 1, race: 3, chol_total: 213, chol_hdl: 50, sbp: 120 }, value: 5.4, verdict: "Borderline" },
      // white woman 40, TC 170, HDL 60, SBP 110, diabetic: sum = -109.92 + 66.46 + 69.54 - 59.00 - 55.59 + 47.56 + 9.20 + 0.661 = -31.09, risk = 1 - 0.9665^e^(-31.09 + 29.18) = 0.5%
      // low risk, but diabetes at 40 to 75 still needs a statin, so the advice must not say one is seldom needed
      { given: { age: 40, sex: 0, race: 1, chol_total: 170, chol_hdl: 60, sbp: 110, diabetes: 1 }, value: 0.5, verdict: "Low risk" },
      // white woman 60, TC 200, HDL 45, SBP 140 treated, diabetic: 11.4%
      { given: { age: 60, sex: 0, race: 1, chol_total: 200, chol_hdl: 45, sbp: 140, bptreated: 1, diabetes: 1 }, value: 11.4, verdict: "Intermediate" },
      // white man 65, TC 240, HDL 40, SBP 150 treated, smoker, diabetic: 53.1%
      { given: { age: 65, sex: 1, race: 1, chol_total: 240, chol_hdl: 40, sbp: 150, bptreated: 1, smoker: 1, diabetes: 1 }, value: 53.1, verdict: "High risk" },
    ],
  },
  "ascvd-statin-algorithm": {
    source: "ascvd-atherosclerotic-cardiovascular-disease-risk-algorithm-including-known-ascvd-aha-acc",
    deviates: "The reference names a second age field age2; kept as is. Statin advice is paraphrased from the 2018 guideline.",
    cases: [
      { given: { ascvd: 1, age: 70 }, value: "High-intensity statin" },
      { given: { ascvd: 1, age: 80 }, value: "Moderate or high-intensity statin" },
      { given: { ascvd: 0, ldl: 1 }, value: "High-intensity statin", verdict: "190" },
      { given: { ascvd: 0, ldl: 0, age2: 55, sex: 0, race: 1, chol_total: 213, chol_hdl: 50, sbp: 120 }, value: "2.1% over 10 years", verdict: "Low risk" },
      // same low-risk diabetic woman as the pooled cohort case: 0.5%, tone raised to elevated by the diabetes rule
      { given: { ascvd: 0, ldl: 0, age2: 40, sex: 0, race: 1, chol_total: 170, chol_hdl: 60, sbp: 110, diabetes: 1 }, value: "0.5% over 10 years", verdict: "Low risk" },
      { given: { ascvd: 0, ldl: 0, age2: 50, sex: 0, race: 2, chol_total: 220, chol_hdl: 50, sbp: 130, smoker: 1 }, value: "5% over 10 years", verdict: "Borderline" },
      { given: { ascvd: 0, ldl: 0, age2: 65, sex: 1, race: 1, chol_total: 240, chol_hdl: 40, sbp: 150, bptreated: 1, smoker: 1, diabetes: 1 }, value: "53.1% over 10 years", verdict: "High risk" },
    ],
  },
  "ehmrg-heart-failure": {
    source: "emergency-heart-failure-mortality-risk-grade-ehmrg",
    cases: [
      // 2*70 = 140; SBP -130; HR +90; O2 -2*92 = -184; creatinine 20*1.0 = 20; K 0; +12 => -52
      { given: { age: 70, sbp: 130, hr: 90, o2: 92, cre: 1, k: 0 }, value: "Group 1", rows: [["EHMRG score", "-52"], ["7-day mortality in group", "0.5%"]] },
      // 150 - 120 + 100 - 184 + 24 + 0 + 12 = -18
      { given: { age: 75, sbp: 120, hr: 100, o2: 92, cre: 1.2, k: 0 }, value: "Group 2", rows: [["EHMRG score", "-18"]] },
      // same with potassium 4.6 or more (+30) => 12
      { given: { age: 75, sbp: 120, hr: 100, o2: 92, cre: 1.2, k: 30 }, value: "Group 3", rows: [["EHMRG score", "12"]] },
      // -18 + troponin 60 => 42
      { given: { age: 75, sbp: 120, hr: 100, o2: 92, cre: 1.2, k: 0, troponin: 60 }, value: "Group 4", rows: [["EHMRG score", "42"]] },
      // 42 + cancer 45 => 87
      { given: { age: 75, sbp: 120, hr: 100, o2: 92, cre: 1.2, k: 0, troponin: 60, cancer: 45 }, value: "Group 5a", rows: [["EHMRG score", "87"]] },
      // 160 + 60 - 100 + 110 - 176 + 40 + 30 + 60 + 12 = 196
      { given: { age: 80, ems: 60, sbp: 100, hr: 110, o2: 88, cre: 2, k: 30, troponin: 60 }, value: "Group 5b", rows: [["EHMRG score", "196"], ["7-day mortality in group", "8.5%"]] },
      // limits: SBP 200 counts as 160, HR 150 as 120, saturation 98 as 92: 2*60 -160 +120 -184 +20 +12 +0 = -72
      { given: { age: 60, sbp: 200, hr: 150, o2: 98, cre: 1, k: 0 }, value: "Group 1", rows: [["EHMRG score", "-72"]] },
    ],
  },
  "gwtg-hf-risk-score": {
    source: "gwtg-heart-failure-risk-score",
    deviates: "Black race is optional with No=3 and Yes=0 (original model); the reference lists No=4, Yes=1. A blank answer scores 3. BUN uses the mg/dL unit first.",
    cases: [
      // SBP 120: 15; BUN 20: 4; Na 140: 0; age 70: 17; HR 80: 1; no COPD; Black: 0 => 37
      { given: { sbp: 120, bun: 20, na: 140, age: 70, hr: 80, black: 0 }, value: 37, verdict: "1% to 5%" },
      // 21 + 11 + 4 + 19 + 8 + 2 + 3 = 68
      { given: { sbp: 90, bun: 60, na: 130, age: 80, hr: 105, copd: 2, black: 3 }, value: 68, verdict: "20% to 30%" },
      // 0 + 0 + 0 + 8 + 0 + 0 + 0 = 8
      { given: { sbp: 200, bun: 9, na: 140, age: 40, hr: 70, black: 0 }, value: 8, verdict: "Under 1%" },
      // race blank counts as 3: 26 + 19 + 4 + 19 + 8 + 2 + 3 = 81
      { given: { sbp: 60, bun: 100, na: 125, age: 85, hr: 110, copd: 2 }, value: 81, verdict: "Over 50%" },
      // 11 + 0 + 0 + 8 + 0 + 0 + 3 (race blank) = 22
      { given: { sbp: 140, bun: 5, na: 139, age: 45, hr: 60 }, value: 22, verdict: "Under 1%" },
    ],
  },
  "infective-endocarditis-mortality-score": {
    source: "infective-endocarditis-ie-mortality-risk-score",
    cases: [
      // all absent, youngest age: total 4 (constant); 2.416*4 + 0.109*16 - 4.849 = 9.664 + 1.744 - 4.849 = 6.559
      { given: { age: 0 }, value: 7, verdict: "Lower", rows: [["Total points (including the constant of 4)", "4"]] },
      // 4 + 3 + 2 + 1 + 3 + 2 = 15, plus constant 4 = 19; 45.904 + 39.349 - 4.849 = 80.404
      { given: { age: 4, dialysis: 3, nosocomial: 2, staph: 1, nyha: 3, stroke: 2 }, value: 80, verdict: "Very high" },
      // 2 - 1 + 1 + 1 + 2 = 5, plus 4 = 9; 21.744 + 8.829 - 4.849 = 25.724
      { given: { age: 2, sx: -1, prosthetic: 1, aveg: 1, bact: 2 }, value: 26, verdict: "Moderate" },
      // 3 - 2 - 2 = -1, plus 4 = 3; 7.248 + 0.981 - 4.849 = 3.38
      { given: { age: 3, viridans: -2, surg: -2 }, value: 3, verdict: "Lower" },
    ],
  },
  "maggic-heart-failure-risk": {
    source: "maggic-risk-calculator-heart-failure",
    deviates: "Creatinine is typed in mg/dL (first unit) and converted to µmol/L for the bands; beta blocker and ACEi/ARB start on Yes as in the reference.",
    cases: [
      // EF 35: 2; BMI 27: 2; creatinine 88.4 µmol/L: 0; age 60 (EF 30-39): 4; SBP 125 (EF 30-39): 1; NYHA II 2; male 1 => 12; 1y 4.8%, 3y 12.2%
      { given: { age: 60, ef: 35, sbp: 125, bmi: 27, cr: 1, nyha: 2, sex: 1, bb: 0, ace: 0 }, value: 12, verdict: "4.8% die within 1 year", rows: [["3-year mortality", "12.2%"]] },
      // 7 + 5 + 3 + 8 (265 µmol/L) + 10 + 8 + 1 + 1 + 3 + 2 + 2 + 3 + 1 = 54, above the table
      { given: { age: 82, ef: 18, sbp: 100, bmi: 22, cr: 3, nyha: 8, sex: 1, smoke: 1, dm: 3, copd: 2, hfdx: 2, bb: 3, ace: 1 }, value: 54, verdict: "At least 84.2%" },
      // EF 45: 0; SBP 145 (EF 40+): 0; BMI 31: 0; creatinine 70.7: 0; age 70 (EF 40+): 9; NYHA I; female => 9; 1y 3.6%, 3y 9.2%
      { given: { age: 70, ef: 45, sbp: 145, bmi: 31, cr: 0.8, nyha: 0, sex: 0, bb: 0, ace: 0 }, value: 9, verdict: "3.6% die within 1 year", rows: [["3-year mortality", "9.2%"]] },
      // creatinine 1.3 mg/dL = 114.9 µmol/L (+2); EF 25: 5; BMI 14: 6; age 56 (EF <30): 1; SBP 112 (EF <30): 4; NYHA III 6; female => 24
      { given: { age: 56, ef: 25, sbp: 112, bmi: 14, cr: 1.3, nyha: 6, sex: 0, bb: 0, ace: 0 }, value: 24, verdict: "14.7% die within 1 year" },
    ],
  },
};

export default cases;
