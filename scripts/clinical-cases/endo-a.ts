import type { Cases } from "./types";

const cases: Cases = {
  "ada-diabetes-risk-score": {
    source: "american-diabetes-association-ada-risk-calculator",
    cases: [
      { given: { gender: 0, gest: 0 }, value: 0, verdict: "Lower" },
      // 2 (age 50s) + 1 (male) + 1 (family) = 4, just under the threshold
      { given: { gender: 1, age: 2, famhx: 1 }, value: 4, verdict: "Lower" },
      // 2 + 1 (gestational) + 1 (htn) + 1 (inactive) = 5
      { given: { gender: 0, gest: 1, age: 2, htn: 1, phys: 1 }, value: 5, verdict: "Higher" },
      // 3 + 1 + 3 = 7
      { given: { gender: 1, age: 3, bmi: 3 }, value: 7, verdict: "Higher" },
    ],
  },
  "bmi-and-bsa": {
    source: "body-mass-index-bmi-body-surface-area-bsa",
    deviates: "Weight and height canonical units; BMI class bands added; target weight shown as an extra row",
    cases: [
      // 70 / 1.75^2 = 22.857; sqrt(175 x 70 / 3600) = sqrt(3.4028) = 1.8447
      { given: { weight: 70, height: 175 }, value: 22.9, verdict: "Normal", rows: [["Body surface area (Mosteller)", "1.84 m²"]] },
      // 100 / 1.7^2 = 34.602; sqrt(17000 / 3600) = 2.1731
      { given: { weight: 100, height: 170 }, value: 34.6, verdict: "class 1", rows: [["Body surface area (Mosteller)", "2.17 m²"]] },
      // 120 / 1.6^2 = 46.875 -> 46.9; sqrt(19200 / 3600) = 2.3094
      { given: { weight: 120, height: 160 }, value: 46.9, verdict: "class 3", rows: [["Body surface area (Mosteller)", "2.31 m²"]] },
      // 74 / 2^2 = 18.5 exactly, lower edge of normal
      { given: { weight: 74, height: 200 }, value: 18.5, verdict: "Normal" },
      // 60 / 1.5^2 = 26.667; target 22 x 2.25 = 49.5 kg, difference -10.5
      { given: { weight: 60, height: 150, target: 22 }, value: 26.7, verdict: "Overweight", rows: [["Weight at BMI 22", "49.5 kg"], ["Difference from current weight", "-10.5 kg"]] },
    ],
  },
  "body-roundness-index": {
    source: "body-roundness-index-bri",
    cases: [
      // (80 / 2pi) / 85 = 0.14979; 1 - 0.022438 = 0.977562; sqrt = 0.988717; 364.2 - 365.5 x 0.988717 = 2.82
      { given: { wc: 80, ht: 170 }, value: 2.82, verdict: "Lowest fifth" },
      // (88 / 2pi) / 82.5 = 0.16976; 1 - 0.028818; sqrt = 0.985496; BRI = 364.2 - 360.2 = 4.01
      { given: { wc: 88, ht: 165 }, value: 4.01, verdict: "Second fifth" },
      // (102 / 2pi) / 85 = 0.19099; sq 0.036477; sqrt(0.963523) = 0.981593; BRI = 5.43
      { given: { wc: 102, ht: 170 }, value: 5.43, verdict: "Middle fifth" },
      // (105 / 2pi) / 82.5 = 0.20256; sq 0.041031; sqrt(0.958969) = 0.979269; BRI = 6.28
      { given: { wc: 105, ht: 165 }, value: 6.28, verdict: "Fourth fifth" },
      // (110 / 2pi) / 80 = 0.21884; sq 0.047892; sqrt(0.952108) = 0.975761; BRI = 7.56
      { given: { wc: 110, ht: 160 }, value: 7.56, verdict: "Highest fifth" },
    ],
  },
  "c-peptide-glucose-ratio": {
    source: "c-peptide-glucose-ratio",
    deviates: "Fasting C-peptide is typed in ng/mL like the postprandial one and converted to pmol/L inside the calculation (x 331.1)",
    cases: [
      // 3 / 150 x 100 = 2.0, at the cut-off
      { given: { picker: 0, cpr: 3, glu: 150 }, value: 2, verdict: "preserved" },
      // 1.99 / 100 x 100 = 1.99
      { given: { picker: 0, cpr: 1.99, glu: 100 }, value: 1.99, verdict: "Loss" },
      // 1 ng/mL = 331.1 pmol/L; 331.1 / 100 = 3.311
      { given: { picker: 1, cpr: 1, glu: 100 }, value: 3.31, verdict: "Impaired", rows: [["C-peptide", "331 pmol/L"]] },
      // 2 x 331.1 / 100 = 6.622
      { given: { picker: 1, cpr: 2, glu: 100 }, value: 6.62, verdict: "preserved" },
      // 0.3 x 331.1 / 150 = 0.662
      { given: { picker: 1, cpr: 0.3, glu: 150 }, value: 0.66, verdict: "deficit" },
    ],
  },
  "edmonton-obesity-staging-system": {
    source: "edmonton-obesity-staging-system-eoss",
    cases: [
      { given: {}, value: "Stage 0" },
      { given: { q2: 1 }, value: "Stage 1" },
      { given: { q1: 3, q2: 1, q3: 2 }, value: "Stage 3" },
      { given: { q3: 4 }, value: "Stage 4" },
    ],
  },
  "fat-free-mass-janmahasatian": {
    source: "fat-free-mass-ffm",
    cases: [
      // male: 9270 x 70 = 648900; 6680 + 216 x 22 = 11432; 56.76
      { given: { sex: 0, wt: 70, bmi: 22 }, value: 56.8 },
      // female: 9270 x 60 = 556200; 8780 + 244 x 24 = 14636; 38.00
      { given: { sex: 1, wt: 60, bmi: 24 }, value: 38 },
      // male: 9270 x 120 = 1112400; 6680 + 216 x 40 = 15320; 72.61
      { given: { sex: 0, wt: 120, bmi: 40 }, value: 72.6 },
    ],
  },
  "glucose-infusion-rate": {
    source: "glucose-infusion-rate-gir",
    cases: [
      // 10 x 10 x 6 / (2.5 x 60) = 4.0
      { given: { dex_concentration: 10, infusion_rate: 6, wt: 2500 }, value: 4, verdict: "term infant" },
      // 10 x 10 x 9 / 150 = 6.0
      { given: { dex_concentration: 10, infusion_rate: 9, wt: 2500 }, value: 6, verdict: "term infant" },
      // 100 x 12 / 180 = 6.667
      { given: { dex_concentration: 10, infusion_rate: 12, wt: 3000 }, value: 6.7, verdict: "preterm" },
      // 125 x 10 / 120 = 10.417
      { given: { dex_concentration: 12.5, infusion_rate: 10, wt: 2000 }, value: 10.4, verdict: "Above both" },
      // 100 x 3 / 180 = 1.667
      { given: { dex_concentration: 10, infusion_rate: 3, wt: 3000 }, value: 1.7, verdict: "Below" },
    ],
  },
  "ideal-and-adjusted-body-weight": {
    source: "ideal-body-weight-adjusted-body-weight",
    cases: [
      // 177.8 cm = 70 in; man: 50 + 2.3 x 10 = 73.0
      { given: { sex: 0, height: 177.8 }, value: 73 },
      // 162.56 cm = 64 in; woman: 45.5 + 2.3 x 4 = 54.7
      { given: { sex: 1, height: 162.56 }, value: 54.7 },
      // adjusted: 73 + 0.4 x (100 - 73) = 83.8
      { given: { sex: 0, height: 177.8, weight: 100 }, value: 73, rows: [["Adjusted body weight", "83.8 kg"]] },
      // actual 60 is below ideal 73: no adjusted row
      { given: { sex: 0, height: 177.8, weight: 60 }, value: 73, verdict: "Ideal body weight" },
      // 150 cm = 59.055 in; 50 + 2.3 x (-0.9449) = 47.83
      { given: { sex: 0, height: 150 }, value: 47.8 },
    ],
  },
  "must-malnutrition-screening": {
    source: "malnutrition-universal-screening-tool-must",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { bmi: 1 }, value: 1, verdict: "Medium" },
      { given: { bmi: 1, unplanned: 1 }, value: 2, verdict: "High" },
      { given: { acute: 2 }, value: 2, verdict: "High" },
      // 2 + 2 + 2
      { given: { bmi: 2, unplanned: 2, acute: 2 }, value: 6, verdict: "High" },
    ],
  },
  "mets-ir": {
    source: "metabolic-score-insulin-resistance-mets-ir",
    cases: [
      // ln(2 x 90 + 100) = ln 280 = 5.63479; x 25 = 140.870; ln 50 = 3.91202; = 36.01
      { given: { fglu: 90, tg: 100, bmi: 25, hdlc: 50 }, value: 36.01, verdict: "Lower" },
      // ln(2 x 100 + 150) = ln 350 = 5.85793; x 28 = 164.022; ln 45 = 3.80666; = 43.09
      { given: { fglu: 100, tg: 150, bmi: 28, hdlc: 45 }, value: 43.09, verdict: "Lower" },
      // ln(2 x 110 + 200) = ln 420 = 6.04025; x 32 = 193.288; ln 40 = 3.68888; = 52.40
      { given: { fglu: 110, tg: 200, bmi: 32, hdlc: 40 }, value: 52.4, verdict: "Higher" },
    ],
  },
};

export default cases;
