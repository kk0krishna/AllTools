import type { Cases } from "./types";

const cases: Cases = {
  "meld-na-score": {
    source: "meld-score-model-end-stage-liver-disease-12-older",
    cases: [
      // (0.643) * 10 -> 0.6 -> 6; at or under 11 so sodium is not applied
      { given: { creatinine: 1, bilirubin: 1, inr: 1, na: 137 }, value: 6, verdict: "Lower short-term" },
      // 0.957 ln2 + 0.378 ln3 + 1.12 ln1.8 + 0.643 = 2.37994 -> 2.4 -> 24; 24 + 1.32 * 7 - 0.033 * 24 * 7 = 27.696 -> 28
      { given: { creatinine: 2, bilirubin: 3, inr: 1.8, na: 130 }, value: 28, verdict: "High short-term" },
      // dialysis: Cr 4; 0.957 ln4 + 0.378 ln10 + 1.12 ln3 + 0.643 = 4.0705 -> 41; Na 125: 41 + 1.32 * 12 - 0.033 * 41 * 12 = 40.6 -> 41, capped to 40
      { given: { dialysis: 1, creatinine: 1, bilirubin: 10, inr: 3, na: 120 }, value: 40, verdict: "Highest", rows: [["Calculated before the cap of 40", "41"]] },
    ],
  },
  "meld-original-score": {
    source: "meld-score-original-pre-2016-model-end-stage-liver-disease",
    cases: [
      { given: { creatinine: 0.5, bilirubin: 0.5, inr: 0.9 }, value: 6, verdict: "Lower short-term" },
      // 0.957 ln1.5 + 0.378 ln2 + 1.12 ln1.5 + 0.643 = 1.7472 -> 1.7 -> 17
      { given: { creatinine: 1.5, bilirubin: 2, inr: 1.5 }, value: 17, verdict: "Intermediate short-term" },
      // dialysis: Cr 4: 0.957 ln4 + 0.643 = 1.9697 -> 2.0 -> 20
      { given: { dialysis: 1, creatinine: 1, bilirubin: 1, inr: 1 }, value: 20, verdict: "High short-term" },
    ],
  },
  "meld-3-0-score": {
    source: "model-end-stage-liver-disease-meld",
    cases: [
      // original MELD with the inputs of the MELD-Na case: 24
      { given: { equation: 0, dialysis: 0, creatinine: 2, bilirubin: 3, inr: 1.8 }, value: 24, verdict: "High short-term" },
      // MELD-Na: 24 + 9.24 - 5.544 = 27.7 -> 28
      { given: { equation: 1, dialysis: 0, creatinine: 2, bilirubin: 3, inr: 1.8, sodium: 130 }, value: 28 },
      // 1.33 + 3.1607 + 5.74 - 1.1645 + 3.6857 + 2.0311 + 0.925 - 0.1668 + 6 = 21.54 -> 22; survival 0.946^exp(0.17698 * 22 - 3.56) = 92.5%
      { given: { equation: 2, age_lt: 1, sex: 1, creatinine: 1.2, bilirubin: 2, inr: 1.5, sodium: 130, albumin: 3, dialysis2: 0 }, value: 22, verdict: "survival 93%" },
      // aged 12 to 17, no sex term: all terms 0 + 7.33 -> 7; survival 0.946^exp(0.17698 * 7 - 3.56) = 99.5%
      { given: { equation: 2, age_lt: 0, creatinine: 1, bilirubin: 1, inr: 1, sodium: 137, albumin: 3.5, dialysis2: 0 }, value: 7, verdict: "survival 99%" },
      // Cr 4 -> 3, Na 120 -> 125, albumin 1 -> 1.5; sum 42.78 -> 43, capped at 40; survival 15.4%
      { given: { equation: 2, age_lt: 1, sex: 0, creatinine: 4, bilirubin: 20, inr: 3, sodium: 120, albumin: 1, dialysis2: 0 }, value: 40, verdict: "survival 15%", rows: [["Calculated before the cap of 40", "43"]] },
    ],
  },
  "ukeld-score": {
    source: "united-kingdom-model-end-stage-liver-disease-ukeld",
    cases: [
      // 5.395 ln1.5 + 1.485 ln88.4 + 3.13 ln34.2 - 81.565 ln130 + 435 = 57.88 -> 58
      { given: { inr: 1.5, cr: 1, bili: 2, na: 130 }, value: 58, verdict: "Meets the UK listing threshold" },
      // 0 + 1.485 ln70.72 + 3.13 ln17.1 - 81.565 ln140 + 435 = 47.15 -> 47
      { given: { inr: 1, cr: 0.8, bili: 1, na: 140 }, value: 47, verdict: "Below the UK listing threshold" },
      // 4.9434 + 8.0163 + 16.0934 - 393.8215 + 435 = 70.23 -> 70
      { given: { inr: 2.5, cr: 2.5, bili: 10, na: 125 }, value: 70, verdict: "Above the listing threshold" },
      { given: { inr: 1.5, cr: 1, bili: 0, na: 130 }, value: "Not possible" },
    ],
  },
  "peld-score": {
    source: "peld-score-pediatric-end-stage-liver-disease-younger-12",
    deviates: "The reference text gives the age term for under 2 years; the original SPLIT model and OPTN use under 1 year.",
    cases: [
      // 0.436 - 0.687 ln3 + 0.48 ln5 + 1.857 ln1.5 = 1.2067 -> 1.2 -> 12
      { given: { age: 0.5, albumin: 3, bilirubin: 5, inr: 1.5 }, value: 12 },
      // bilirubin and INR below 1 set to 1: -0.687 ln2 + 0.667 = 0.1908 -> 0.2 -> 2
      { given: { age: 3, albumin: 2, bilirubin: 0.8, inr: 1, growth_failure: 1 }, value: 2 },
      // 0.436 + 0.48 ln20 + 1.857 ln3 + 0.667 = 4.581 -> 4.6 -> 46 (albumin 1 -> ln 0)
      { given: { age: 0.99, albumin: 1, bilirubin: 20, inr: 3, growth_failure: 1 }, value: 46 },
      // age 1: no age term; -0.687 ln3 = -0.7547 -> -0.8 -> -8
      { given: { age: 1, albumin: 3, bilirubin: 1, inr: 1 }, value: -8 },
    ],
  },
  "peld-cr-score": {
    source: "peld-cr",
    deviates: "CDC z-scores are typed in directly instead of height, weight and sex, which the formula only uses through the lower z-score.",
    cases: [
      // age -0.3934, albumin(1.9) -1.1823, bilirubin 1.0204, INR 1.3091, growth 0.5421, creatinine -1.0071; x = 0.2888; (0.2888 + 1.5287) * 10 + 2.82 = 20.99 -> 21
      { given: { age: 2, height_z: -1, weight_z: -3, albumin: 3, bilirubin: 2, inr: 1.5, creatinine: 0.5, dialysis: 0 }, value: 21 },
      // all terms at their caps, dialysis: x = -1.0819 + 0 + 2.3556 + 3.0536 + 0.9035 + 0.3812 = 5.6120; 71.407 + 2.82 = 74.23 -> 74
      { given: { age: 8, height_z: -6, weight_z: -6, albumin: 1, bilirubin: 50, inr: 12, creatinine: 0.3, dialysis: 1 }, value: 74 },
      // x = -3.2413; (-3.2413 + 1.5287) * 10 + 2.82 = -14.3, shown as the minimum of 6
      { given: { age: 6, height_z: 0, weight_z: 0, albumin: 4, bilirubin: 1, inr: 1, creatinine: 0.1, dialysis: 0 }, value: 6 },
    ],
  },
  "clif-c-aclf-score": {
    source: "clif-c-aclf-acute-chronic-liver-failure",
    cases: [
      // 10 * (0.33 * 6 + 0.04 * 50 + 0.63 ln8 - 2) = 32.9; 1 - exp(-0.0022 * exp(0.0995 * 32.9)) = 5.6%
      { given: { age: 50, wbc: 8 }, value: 32.9, verdict: "1-month mortality 5.6%", rows: [["CLIF organ failure score", "6"]] },
      // organ 3+3+2+2+3+2 = 15; 10 * (4.95 + 2.4 + 0.63 ln15 - 2) = 70.6; 1-month 91.5%
      { given: { age: 60, wbc: 15, bili: 3, cr: 3, grade: 2, inr: 2, map: 3, resp1: 2 }, value: 70.6, verdict: "1-month mortality 91.5%", rows: [["Death within 1 year", "98.2%"]] },
      // SpO2/FiO2 branch: organ 1+1+1+1+1+3 = 8; 10 * (2.64 + 1.6 + 0.63 ln10 - 2) = 36.9
      { given: { age: 40, wbc: 10, resp: 1, resp2: 3 }, value: 36.9, rows: [["CLIF organ failure score", "8"], ["Death within 1 year", "29%"]] },
    ],
  },
  "fibrotic-nash-index": {
    source: "fibrotic-nash-index-fni",
    cases: [
      // x = -10.33 + 2.54 ln40 + 3.86 ln6 - 1.66 ln45 = -0.3633; 1 / (1 + e^0.3633) = 0.41
      { given: { ast: 40, a1c: 6, hdl: 45 }, value: 0.41, verdict: "likely" },
      // x = -3.1537; 0.04
      { given: { ast: 20, a1c: 5.2, hdl: 60 }, value: 0.04, verdict: "unlikely" },
      // x = -1.3996; 0.20
      { given: { ast: 30, a1c: 5.8, hdl: 50 }, value: 0.2, verdict: "Indeterminate" },
    ],
  },
  "atlas-score-cdi": {
    source: "atlas-score-clostridium-difficile-infection",
    cases: [
      { given: {}, value: 0, verdict: "Low risk", rows: [["Cure rate in the source table", "95.7%"]] },
      { given: { age: 1, leuk: 1 }, value: 2, verdict: "Low risk" },
      { given: { age: 1, treat: 2 }, value: 3, verdict: "Intermediate risk", rows: [["Cure rate in the source table", "89.5%"]] },
      { given: { age: 2, treat: 2, leuk: 2, alb: 2, cr: 2 }, value: 10, verdict: "High risk" },
    ],
  },
  "parc-appendicitis-risk": {
    source: "pediatric-appendicitis-risk-calculator-parc",
    deviates: "Sex and age options use the full-precision coefficients from the formula table (1.2780, 0.3810, 0.6513, -0.6653, -0.0654) instead of the rounded input values.",
    cases: [
      // girl 8 to 11: ANC = 80% of 14 = 11.2, 1.7734 * sqrt(11.2) = 5.935; x = -8.6855 + 0.6513 + 0.4696 + 5.935 + 1.0494 + 1.1435 + 0.6736 + 0.4557 = 1.6925; ED 84.5%
      { given: { setting: 1, sex: 0, age1: 0.6513, duration: 0.4696, wbc: 14, neu: 80, pain: 1.0494, rlq: 1.1435, guarding: 0.6736, history: 0.4557 }, value: 84, verdict: "Moderate-high" },
      // community: -0.615 + 1.1 * 1.6925 = 1.2468; 77.7%
      { given: { setting: 0, sex: 0, age1: 0.6513, duration: 0.4696, wbc: 14, neu: 80, pain: 1.0494, rlq: 1.1435, guarding: 0.6736, history: 0.4557 }, value: 78, verdict: "Intermediate risk" },
      // boy over 13, no differential: ANC = (-0.8783 + 1.1008 * sqrt6)^2 = 3.305; 1.7734 * 1.818 = 3.224; x = -8.6855 + 1.278 + 3.2243 = -4.1832; 1.5%
      { given: { setting: 1, sex: 1.278, age2: 0, duration: 0, wbc: 6 }, value: 2, verdict: "Ultra-low risk" },
      // boy over 13, ANC 18 (plateau 6.6195), all findings: x = -8.6855 + 1.278 + 0.4696 + 6.6195 + 3.3222 = 3.0038 -> 95%
      { given: { setting: 1, sex: 1.278, age2: 0, duration: 0.4696, wbc: 20, neu: 90, pain: 1.0494, rlq: 1.1435, guarding: 0.6736, history: 0.4557 }, value: 95, verdict: "High risk" },
    ],
  },
  pcdai: {
    source: "pediatric-crohns-disease-activity-index-pcdai",
    deviates: "Sex is asked only from age 11, since the haematocrit table splits by sex only from 11 years.",
    cases: [
      { given: { age: 8, hct: 35, esr: 10, alb: 4 }, value: 0, verdict: "Remission" },
      // 5 + 2.5 (hct 30 under 33) = 7.5
      { given: { ap: 5, age: 8, hct: 30, esr: 10, alb: 4 }, value: 7.5, verdict: "Remission" },
      { given: { ap: 5, stools: 5, age: 8, hct: 35, esr: 10, alb: 4 }, value: 10, verdict: "Mild" },
      // 15 + 2.5 + 2.5 + 5 = 25
      { given: { ap: 5, stools: 5, func: 5, age: 8, hct: 30, esr: 30, alb: 3.2 }, value: 25, verdict: "Mild" },
      // 10 + 10 + 10 + 5 = 35; esr 25 adds 2.5 = 37.5
      { given: { ap: 10, stools: 10, func: 10, wt: 5, age: 16, sex: 0, hct: 38, esr: 25, alb: 3.5 }, value: 37.5, verdict: "Moderate" },
      // 40 + 5 + 5 + 10 = 60
      { given: { ap: 10, stools: 10, func: 10, abd: 10, age: 16, sex: 1, hct: 28, esr: 60, alb: 2.5 }, value: 60, verdict: "Severe" },
      // boy 17: cut-offs 37 and 32; 36 gives 2.5
      { given: { age: 17, sex: 0, hct: 36, esr: 10, alb: 4 }, value: 2.5, verdict: "Remission" },
    ],
  },
  "montreal-classification-ibd": {
    source: "montreal-classification-inflammatory-bowel-disease-ibd",
    cases: [
      { given: { type: 0, a: 2, l: 3, b: 4 }, value: "A2 L3 B1p" },
      { given: { type: 0, a: 1, l: 5, b: 3 }, value: "A1 L1+L4 B3" },
      { given: { type: 1, e: 2, s: 1 }, value: "E2 S1", verdict: "Left-sided colitis" },
      { given: { type: 1, e: 3, s: 3 }, value: "E3 S3", verdict: "severe activity" },
    ],
  },
};

export default cases;
