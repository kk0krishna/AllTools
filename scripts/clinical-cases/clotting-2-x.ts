import type { Cases } from "./types";

const cases: Cases = {
  "mysec-pm-score": {
    source: "myelofibrosis-secondary-polycythemia-vera-pv-essential-thrombocythemia-et-prognostic-model",
    cases: [
      // 0.15 × 60 = 9
      { given: { age: 60 }, value: 9, verdict: "Low risk" },
      // 9 + 2 (Hb) = 11
      { given: { age: 60, hb: 2 }, value: 11, verdict: "Intermediate-1" },
      // 9 + 2 + 2 + 1 = 14
      { given: { age: 60, hb: 2, blst: 2, plt: 1 }, value: 14, verdict: "Intermediate-2" },
      // 9 + 2 + 2 + 2 + 1 = 16
      { given: { age: 60, hb: 2, blst: 2, calr: 2, plt: 1 }, value: 16, verdict: "High risk" },
      // 0.15 × 80 = 12; + 2 + 2 + 2 = 18
      { given: { age: 80, hb: 2, blst: 2, calr: 2 }, value: 18, verdict: "High risk" },
    ],
  },
  "pompe-c-pe-mortality": {
    source: "pompe-c-tool-pulmonary-embolism-mortality",
    cases: [
      // x = 3.718 + 0.044×20 − 0.0636×95 − 0.012×70 = 3.718 + 0.88 − 6.042 − 0.84 = −2.284; p = 1 ÷ (1 + e^2.284) = 1 ÷ 10.815 = 9.25%
      { given: { dnr: 0, resp_dist: 0, uls: 0, ams: 0, hr: 0, rr: 20, wt: 70, sat: 95 }, value: 9.2, verdict: "Higher risk" },
      // x = 3.718 + 1.551 + 0.799 + 0.734 + 1.473 + 1.027 + 1.32 − 5.5968 − 0.72 = 4.3052; p = 98.67%
      { given: { dnr: 1, resp_dist: 1, uls: 1, ams: 1, hr: 1, rr: 30, wt: 60, sat: 88 }, value: 98.7, verdict: "Higher risk" },
      // x = 3.718 + 0.616 − 6.2964 − 1.08 = −3.0424; p = 1 ÷ (1 + 20.955) = 4.55%
      { given: { dnr: 0, resp_dist: 0, uls: 0, ams: 0, hr: 0, rr: 14, wt: 90, sat: 99 }, value: 4.6, verdict: "Low risk" },
    ],
  },
  "riete-bleeding-score": {
    source: "riete-score-risk-hemorrhage-pulmonary-embolism-treatment",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // 1.5
      { given: { creatinine: 1.5 }, value: 1.5, verdict: "Intermediate" },
      // 2 + 1 + 1 = 4
      { given: { major_bleeding: 2, malignancy: 1, pulmonary_embolism: 1 }, value: 4, verdict: "Intermediate" },
      // 2 + 1.5 + 1 = 4.5
      { given: { major_bleeding: 2, creatinine: 1.5, malignancy: 1 }, value: 4.5, verdict: "High risk" },
      // 2 + 1.5 + 1.5 = 5
      { given: { major_bleeding: 2, creatinine: 1.5, anemia: 1.5 }, value: 5, verdict: "High risk" },
    ],
  },
  "rockall-score-complete": {
    source: "rockall-score-upper-gi-bleeding-complete",
    cases: [
      { given: { age: 0, diag: 0 }, value: 0, verdict: "Low risk", },
      // 1 + 2 + 0 = 3
      { given: { age: 1, comor: 2, diag: 0 }, value: 3, verdict: "Intermediate risk" },
      // 1 + 1 + 2 + 1 + 0 = 5
      { given: { age: 1, shock: 1, comor: 2, diag: 1 }, value: 5, verdict: "High risk" },
      // 2 + 1 + 3 = 6
      { given: { age: 2, shock: 1, comor: 3, diag: 0 }, value: 6, verdict: "High risk" },
      // 2 + 2 + 3 = 7
      { given: { age: 2, shock: 2, comor: 3, diag: 0 }, value: 7, verdict: "Very high risk" },
      // 2 + 2 + 3 + 2 + 2 = 11
      { given: { age: 2, shock: 2, comor: 3, diag: 2, srh: 2 }, value: 11, verdict: "Very high risk" },
    ],
  },
  "rockall-score-pre-endoscopy": {
    source: "rockall-score-upper-gi-bleeding-pre-endoscopy",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Low risk" },
      // 1 + 2 = 3
      { given: { age: 1, comor: 2 }, value: 3, verdict: "Intermediate risk" },
      // 2 + 1 + 2 = 5
      { given: { age: 2, shock: 1, comor: 2 }, value: 5, verdict: "High risk" },
      // 2 + 2 + 3 = 7
      { given: { age: 2, shock: 2, comor: 3 }, value: 7, verdict: "Very high risk" },
    ],
  },
  "simon-broome-fh-criteria": {
    source: "simon-broome-diagnostic-criteria-familial-hypercholesterolemia-fh",
    cases: [
      // Adult, total cholesterol 300 > 290, tendon xanthomas
      { given: { age: 2, tchol: 300, ldl: 150, xan: 1 }, value: "Definite FH" },
      // Adult, LDL 195 > 190, family history of early heart attack
      { given: { age: 2, tchol: 250, ldl: 195, cvd: 1 }, value: "Possible FH" },
      // Child, total 270 > 260, DNA variant
      { given: { age: 1, tchol: 270, ldl: 100, dna: 1 }, value: "Definite FH" },
      // Adult on treatment, total 200 and LDL 100 are under the limits, but a DNA-proven variant alone is definite
      { given: { age: 2, tchol: 200, ldl: 100, dna: 1 }, value: "Definite FH" },
      // Child, LDL 160 > 155, family history of very high cholesterol
      { given: { age: 1, tchol: 200, ldl: 160, fam: 1 }, value: "Possible FH" },
      // Exactly on the adult limits: not above them
      { given: { age: 2, tchol: 290, ldl: 190, xan: 1 }, value: "Unlikely" },
      // Lipids high but no supporting criterion
      { given: { age: 2, tchol: 320, ldl: 150 }, value: "Unlikely", verdict: "no further criterion" },
    ],
  },
  "trip-cast-score": {
    source: "thrombosis-risk-prediction-cast-immobilization-trip-cast-score",
    cases: [
      // 1; x = −6.677015 + 0.3332203 = −6.3437947; risk = 0.175%
      { given: { trauma: 1, immobilization: 0, age: 0, sex: 0, bmi: 0 }, value: 1, verdict: "Low risk", rows: [["3-month VTE risk", "0.2%"]] },
      // 2 + 2 + 2 = 6; x = −6.677015 + 1.9993218 = −4.6776932; risk = 0.92%
      { given: { trauma: 2, immobilization: 2, age: 2, sex: 0, bmi: 0 }, value: 6, verdict: "Low risk", rows: [["3-month VTE risk", "0.9%"]] },
      // 2 + 2 + 2 + 1 = 7; x = −4.3444729; risk = 1.28%
      { given: { trauma: 2, immobilization: 2, age: 2, sex: 1, bmi: 0 }, value: 7, verdict: "High risk", rows: [["3-month VTE risk", "1.3%"]] },
      // 3 + 3 + 3 + 1 + 2 + 4 + 4 = 20; x = −6.677015 + 6.664406 = −0.012609; risk = 49.7%
      { given: { trauma: 3, immobilization: 3, age: 3, sex: 1, bmi: 2, hx: 4, oc: 4 }, value: 20, verdict: "High risk", rows: [["3-month VTE risk", "49.7%"]] },
    ],
  },
  "medped-fh-criteria": {
    source: "us-medped-diagnostic-criteria-familial-hypercholesterolemia-fh",
    deviates:
      "Added a fourth relative option, no known affected relative (the general-population column of the cut-off table), which the reference omits. The reference age option '>40' is read as 40 or older, as in the table.",
    cases: [
      // 30 to 39 years, first degree: cut-off 270
      { given: { age: 3, rel: 1, tchol: 280 }, value: "Criteria met", rows: [["Cut-off for this age and relative", "270 mg/dL"]] },
      { given: { age: 3, rel: 1, tchol: 270 }, value: "Criteria not met" },
      // under 20, third degree: cut-off 240
      { given: { age: 1, rel: 3, tchol: 245 }, value: "Criteria met" },
      { given: { age: 1, rel: 3, tchol: 240 }, value: "Criteria not met" },
      // 40 or older, general population: cut-off 360
      { given: { age: 4, rel: 4, tchol: 361 }, value: "Criteria met", rows: [["Cut-off for this age and relative", "360 mg/dL"]] },
      { given: { age: 4, rel: 4, tchol: 360 }, value: "Criteria not met" },
      // 20 to 29, second degree: cut-off 250
      { given: { age: 2, rel: 2, tchol: 251 }, value: "Criteria met", rows: [["Cut-off for this age and relative", "250 mg/dL"]] },
    ],
  },
  "villalta-score": {
    source: "villalta-score-post-thrombotic-syndrome-pts",
    cases: [
      { given: {}, value: 0, verdict: "No post-thrombotic" },
      // 2 + 1 + 1 + 2 = 6
      { given: { pain: 2, cramps: 2, calf: 1, pe: 1 }, value: 6, verdict: "Mild" },
      // 2 + 2 = 4
      { given: { pain: 2, cramps: 2 }, value: 4, verdict: "No post-thrombotic" },
      // 2 + 2 + 1 = 5
      { given: { pain: 2, cramps: 2, pa: 1 }, value: 5, verdict: "Mild" },
      // ten items at 1 = 10
      { given: { pain: 1, cramps: 1, heavy: 1, pa: 1, pe: 1, skin: 1, hyper: 1, red: 1, ve: 1, calf: 1 }, value: 10, verdict: "Moderate" },
      // 3 + 3 + 3 + 3 + 2 = 14
      { given: { pain: 3, cramps: 3, heavy: 3, pa: 3, pru: 2 }, value: 14, verdict: "Moderate" },
      // 3 × 5 = 15
      { given: { pain: 3, cramps: 3, heavy: 3, pa: 3, pru: 3 }, value: 15, verdict: "Severe" },
      // Ulcer lifts a score of 1 to 15
      { given: { ulcer: 15, pain: 1 }, value: 15, verdict: "Severe" },
      // Ulcer does not lower a higher score: 3 × 6 + 2 = 20
      { given: { ulcer: 15, pain: 3, cramps: 3, heavy: 3, pa: 3, pru: 3, pe: 3, skin: 2 }, value: 20, verdict: "Severe" },
    ],
  },
  "vte-bleed-score": {
    source: "vte-bleed-score",
    cases: [
      { given: {}, value: 0, verdict: "Low bleeding risk" },
      // 1.5
      { given: { age: 1.5 }, value: 1.5, verdict: "Low bleeding risk" },
      // 2
      { given: { cancer: 2 }, value: 2, verdict: "Elevated bleeding risk" },
      // 1.5 + 1 = 2.5
      { given: { age: 1.5, hypertension: 1 }, value: 2.5, verdict: "Elevated bleeding risk" },
    ],
  },
  "wells-dvt-score": {
    source: "wells-criteria-dvt",
    cases: [
      { given: {}, value: 0, verdict: "Low probability" },
      // −2
      { given: { alt_diagnosis_dvt: -2 }, value: -2, verdict: "Low probability" },
      // 1
      { given: { cancer: 1 }, value: 1, verdict: "DVT unlikely on the two-level" },
      // 2
      { given: { cancer: 1, dvt: 1 }, value: 2, verdict: "DVT likely on the two-level" },
      // 3
      { given: { cancer: 1, bedridden: 1, calf_swelling: 1 }, value: 3, verdict: "High probability" },
      // 5 − 2 = 3
      { given: { cancer: 1, bedridden: 1, calf_swelling: 1, leg_swollen: 1, dvt: 1, alt_diagnosis_dvt: -2 }, value: 3, verdict: "High probability" },
    ],
  },
  "wells-pe-score": {
    source: "wells-criteria-pulmonary-embolism",
    cases: [
      { given: {}, value: 0, verdict: "Low probability" },
      // 1.5
      { given: { heart_rate_100: 1.5 }, value: 1.5, verdict: "Low probability" },
      // 1.5 + 1 = 2.5
      { given: { heart_rate_100: 1.5, hemoptysis: 1 }, value: 2.5, verdict: "PE unlikely on the two-level" },
      // 3 + 1 = 4
      { given: { pe: 3, hemoptysis: 1 }, value: 4, verdict: "PE unlikely on the two-level" },
      // 3 + 1.5 = 4.5
      { given: { pe: 3, heart_rate_100: 1.5 }, value: 4.5, verdict: "Moderate probability: PE likely" },
      // 3 + 3 = 6
      { given: { dvt: 3, pe: 3 }, value: 6, verdict: "Moderate probability: PE likely" },
      // 3 + 3 + 1 = 7
      { given: { dvt: 3, pe: 3, hemoptysis: 1 }, value: 7, verdict: "High probability" },
    ],
  },
  "years-algorithm-pe": {
    source: "years-algorithm-for-pulmonary-embolism-pe",
    cases: [
      // No items, D-dimer below 1000
      { given: { pregnant: 0, dvt: 0, hemoptysis: 0, likely: 0, dimer1000: 0 }, value: "PE excluded" },
      { given: { pregnant: 0, dvt: 0, hemoptysis: 0, likely: 0, dimer1000: 1 }, value: "Image", verdict: "1000" },
      // One item, limit 500
      { given: { pregnant: 0, dvt: 0, hemoptysis: 0, likely: 1, dimer500: 0 }, value: "PE excluded", verdict: "500" },
      { given: { pregnant: 0, dvt: 0, hemoptysis: 0, likely: 1, dimer500: 1 }, value: "Image", verdict: "500" },
      { given: { pregnant: 0, dvt: 1, hemoptysis: 0, likely: 0, dimer500: 1 }, value: "Image" },
      // Pregnant with DVT signs: ultrasound first
      { given: { pregnant: 1, dvt: 1, comp: 0 }, value: "Treat for DVT" },
      { given: { pregnant: 1, dvt: 1, comp: 1, dimer500: 0 }, value: "PE excluded" },
      // Pregnant without DVT signs and no other item
      { given: { pregnant: 1, dvt: 0, hemoptysis: 0, likely: 0, dimer1000: 1 }, value: "Image", verdict: "1000" },
    ],
  },
  "epiphany-index-pe-cancer": {
    source: "epiphany-index-pulmonary-embolism-pe-cancer",
    cases: [
      // Rule negative, responding or stable tumour
      { given: { tumor: 1 }, value: "Low risk" },
      // Rule negative, progressing tumour, primary removed
      { given: { tumor: 0, surgery: 1 }, value: "Low risk" },
      // Rule negative, progressing tumour, no surgery
      { given: { tumor: 0, surgery: 0 }, value: "Intermediate risk" },
      // Rule positive (low blood pressure), ECOG 2 or more
      { given: { bp: 1, ecog: 1 }, value: "High risk" },
      // Rule positive, ECOG below 2, no PE symptoms
      { given: { dyspnea: 1, ecog: 0, symptoms: 0 }, value: "Intermediate risk" },
      // Rule positive (bleeding), ECOG below 2, PE symptoms
      { given: { hemorrhage: 1, ecog: 0, symptoms: 1 }, value: "High risk" },
    ],
  },
  "chads-65-af": {
    source: "chads-65-canadian-society-of-cardiology",
    cases: [
      { given: { age: 1 }, value: "Anticoagulate" },
      { given: { age: 0, prior: 1 }, value: "Anticoagulate" },
      { given: { age: 0, prior: 0, disease: 1 }, value: "Antiplatelet" },
      { given: { age: 0, prior: 0, disease: 0 }, value: "No antithrombotic" },
    ],
  },
  "pe-sard-score": {
    source: "pulmonary-embolism-syncope-anemia-renal-dysfunction-pe-sard-score",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // 1
      { given: { renaldys: 1 }, value: 1, verdict: "Intermediate" },
      // 2.5
      { given: { anemia: 2.5 }, value: 2.5, verdict: "Intermediate" },
      // 1.5 + 1 = 2.5
      { given: { syncope: 1.5, renaldys: 1 }, value: 2.5, verdict: "Intermediate" },
      // 2.5 + 1 = 3.5
      { given: { anemia: 2.5, renaldys: 1 }, value: 3.5, verdict: "High risk" },
      // 2.5 + 1.5 + 1 = 5
      { given: { anemia: 2.5, syncope: 1.5, renaldys: 1 }, value: 5, verdict: "High risk" },
    ],
  },
  "arc-hbr-criteria": {
    source: "academic-research-consortium-high-bleeding-risk-arc-hbr-criteria",
    deviates: "The reference toggles are optional with no start value. Here each starts on No so that an absent factor needs no click.",
    cases: [
      { given: {}, value: "Not high risk" },
      { given: { a: 1 }, value: "High bleeding risk", rows: [["Major criteria", "1"], ["Minor criteria", "0"]] },
      { given: { n: 1 }, value: "High bleeding risk" },
      { given: { o: 1 }, value: "Not high risk" },
      { given: { o: 1, p: 1 }, value: "High bleeding risk", rows: [["Major criteria", "0"], ["Minor criteria", "2"]] },
    ],
  },
  "rope-score": {
    source: "risk-paradoxical-embolism-rope-score",
    cases: [
      // 4 + 1 (infarct) + 5 (age 25) = 10
      { given: { htn: 1, dm: 1, tia: 1, nonsmoker: 1, infarct: 1, age: 25 }, value: 10, rows: [["PFO-attributable fraction", "88% (83 to 91)"], ["2-year recurrence", "2% (0 to 4)"]] },
      // 0 + 1 + 1 + 1 + 1 + 3 (age 45) = 7
      { given: { htn: 0, dm: 1, tia: 1, nonsmoker: 1, infarct: 1, age: 45 }, value: 7, rows: [["PFO-attributable fraction", "72% (66 to 76)"], ["2-year recurrence", "6% (2 to 10)"]] },
      // all risk factors, no infarct, age 72 gives 0
      { given: { htn: 0, dm: 0, tia: 0, nonsmoker: 0, infarct: 0, age: 72 }, value: 0, rows: [["PFO-attributable fraction", "0% (0 to 4)"], ["2-year recurrence", "20% (12 to 28)"]] },
      // 1 + 1 + 0 + 0 + 0 + 2 (age 50) = 4
      { given: { htn: 1, dm: 1, tia: 0, nonsmoker: 0, infarct: 0, age: 50 }, value: 4, rows: [["PFO-attributable fraction", "38% (25 to 48)"], ["2-year recurrence", "12% (6 to 18)"]] },
      // 3 + 0 (age 70) = 3
      { given: { htn: 1, dm: 1, tia: 1, nonsmoker: 0, infarct: 0, age: 70 }, value: 3, rows: [["PFO-attributable fraction", "0% (0 to 4)"]] },
      // 4 + 0 + 5 = 9
      { given: { htn: 1, dm: 1, tia: 1, nonsmoker: 1, infarct: 0, age: 25 }, value: 9, rows: [["PFO-attributable fraction", "88% (83 to 91)"]] },
      // 5 + 1 (age 60) = 6
      { given: { htn: 1, dm: 1, tia: 1, nonsmoker: 1, infarct: 1, age: 60 }, value: 6, rows: [["PFO-attributable fraction", "62% (54 to 68)"]] },
      // 5 + 2 (age 59) = 7
      { given: { htn: 1, dm: 1, tia: 1, nonsmoker: 1, infarct: 1, age: 59 }, value: 7 },
    ],
  },
  "herdoo2-rule": {
    source: "herdoo2-rule-discontinuing-anticoagulation-unprovoked-vte",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { post: 1 }, value: 1, verdict: "Low risk" },
      { given: { post: 1, level: 1 }, value: 2, verdict: "High risk" },
      { given: { post: 1, level: 1, bmi: 1, age: 1 }, value: 4, verdict: "High risk" },
    ],
  },
};

export default cases;
