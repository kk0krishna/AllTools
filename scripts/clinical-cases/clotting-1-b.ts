import type { Cases } from "./types";

const cases: Cases = {
  "4peps-score": {
    source: "4-level-pulmonary-embolism-clinical-probability-score-4peps",
    cases: [
      // age 40: -2, male: +2 = 0
      { given: { age: 40, sex: 2 }, value: 0, verdict: "Low probability" },
      // age 30: -2, chronic respiratory disease -1, heart rate below 80 -1 = -4
      { given: { age: 30, sex: 0, resp: -1, bpm: -1 }, value: -4, verdict: "Very low" },
      // age 70: 0, female 0, PE most likely 5 = 5, top of the low level
      { given: { age: 70, sex: 0, pediag: 5 }, value: 5, verdict: "Low probability" },
      // age 55: -1, male 2, PE most likely 5 = 6
      { given: { age: 55, sex: 2, pediag: 5 }, value: 6, verdict: "Moderate" },
      // age 70: 0, male 2, PE most likely 5, calf 3, oxygen 3 = 13
      { given: { age: 70, sex: 2, pediag: 5, calf: 3, pulse: 3 }, value: 13, verdict: "High probability" },
    ],
  },
  "age-adjusted-d-dimer": {
    source: "age-adjusted-d-dimer-venous-thromboembolism-vte",
    cases: [
      // FEU: 68 × 10 = 680 µg/L
      { given: { age: 68 }, value: 680, verdict: "Compare", rows: [["Cutoff, DDU assay", "340 µg/L"]] },
      { given: { age: 68, lab: 650, type: 0 }, value: 680, verdict: "VTE unlikely" },
      { given: { age: 68, lab: 680, type: 0 }, value: 680, verdict: "VTE possible" },
      // DDU: 68 × 5 = 340 µg/L
      { given: { age: 68, lab: 300, type: 1 }, value: 340, verdict: "VTE unlikely" },
      { given: { age: 68, lab: 340, type: 1 }, value: 340, verdict: "VTE possible" },
    ],
  },
  "altitude-adjusted-perc-rule": {
    source: "altitude-adjusted-perc-rule",
    cases: [
      { given: { altitude: 0, lowo2: 0, age: 0, hr: 0, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "PERC negative" },
      // at altitude, saturation of 92% is allowed, so only the 90% item counts
      { given: { altitude: 1, higho2: 0, age: 0, hr: 0, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "PERC negative" },
      { given: { altitude: 1, higho2: 1, age: 0, hr: 0, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "PERC positive" },
      { given: { altitude: 0, lowo2: 1, age: 0, hr: 0, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "PERC positive" },
      { given: { altitude: 0, lowo2: 0, age: 1, hr: 0, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "PERC positive" },
    ],
  },
  "atria-stroke-score": {
    source: "atria-stroke-risk-score",
    cases: [
      // no stroke: age 75-84 = 5, female 1 = 6
      { given: { age: 5, female: 1 }, value: 6, verdict: "Intermediate" },
      // no stroke: 3 + 1 = 4
      { given: { age: 3, female: 1 }, value: 4, verdict: "Low" },
      { given: { age: 5 }, value: 5, verdict: "Low" },
      // stroke, under 65: 8
      { given: { stroke: 1, age: 0 }, value: 8, verdict: "High" },
      // stroke, 65-74: 7, diabetes 1 = 8
      { given: { stroke: 1, age: 3, diabetes: 1 }, value: 8, verdict: "High" },
      // stroke, 85 or over: 9, plus six 1-point factors = 15
      { given: { stroke: 1, age: 6, female: 1, diabetes: 1, congestive_heart_failure: 1, hypertension: 1, proteinuria: 1, egfr_esrd: 1 }, value: 15, verdict: "High" },
    ],
  },
  "bova-score": {
    source: "bova-score-pulmonary-embolism-complications",
    cases: [
      { given: { bp: 0, hr: 0 }, value: 0, verdict: "Stage I" },
      // pressure 90-100: 2
      { given: { bp: 2, hr: 0 }, value: 2, verdict: "Stage I" },
      // troponin 2 + heart rate 1 = 3
      { given: { bp: 0, trop: 2, hr: 1 }, value: 3, verdict: "Stage II" },
      // 2 + 2 = 4
      { given: { bp: 2, trop: 2, hr: 0 }, value: 4, verdict: "Stage II" },
      // 2 + 2 + 1 = 5
      { given: { bp: 0, trop: 2, rv: 2, hr: 1 }, value: 5, verdict: "Stage III" },
      // 2 + 2 + 2 + 1 = 7
      { given: { bp: 2, trop: 2, rv: 2, hr: 1 }, value: 7, verdict: "Stage III" },
    ],
  },
  "crusade-bleeding-score": {
    source: "crusade-score-post-mi-bleeding-risk",
    cases: [
      // heart rate 60: 0, systolic 130: 1, haematocrit 42: 0, clearance 100: 7, male 0 = 8
      { given: { heart_rate: 60, systolic_blood_pressure: 130, hematocrit: 42, creatinine_clearance: 100, sex: 0 }, value: 8, verdict: "Very low" },
      // 1 + 1 + 2 + 7 + female 8 + diabetes 6 = 25
      { given: { heart_rate: 72, systolic_blood_pressure: 125, hematocrit: 38, creatinine_clearance: 100, sex: 8, diabetes: 6 }, value: 25, verdict: "Low risk" },
      // 3 + 5 + 3 + 17 + diabetes 6 = 34
      { given: { heart_rate: 85, systolic_blood_pressure: 110, hematocrit: 35, creatinine_clearance: 70, sex: 0, diabetes: 6 }, value: 34, verdict: "Moderate" },
      // 6 + 1 + 9 + 28 = 44
      { given: { heart_rate: 95, systolic_blood_pressure: 150, hematocrit: 30, creatinine_clearance: 55, sex: 0 }, value: 44, verdict: "High risk" },
      // edges: 70 -> 0, 90 -> 10, 40 -> 0, 15 -> 39 = 49
      { given: { heart_rate: 70, systolic_blood_pressure: 90, hematocrit: 40, creatinine_clearance: 15, sex: 0 }, value: 49, verdict: "High risk" },
      // 8 + 8 + 7 + 28 + 8 + 7 + 6 + 6 = 78
      { given: { heart_rate: 105, systolic_blood_pressure: 95, hematocrit: 32, creatinine_clearance: 45, sex: 8, congestive_heart_failure: 7, vascular_disease: 6, diabetes: 6 }, value: 78, verdict: "Very high" },
    ],
  },
  "dash-recurrent-vte-score": {
    source: "dash-prediction-score-recurrent-vte",
    deviates: "Annual risks are given for the three groups of the derivation study (1 or less, 2, 3 or more), not per single score.",
    cases: [
      { given: {}, value: 0, verdict: "Lower" },
      // abnormal D-dimer 2 + male 1 = 3
      { given: { ddimer: 2, male: 1 }, value: 3, verdict: "Higher" },
      { given: { ddimer: 2 }, value: 2, verdict: "Intermediate" },
      // woman on hormones at first clot: -2
      { given: { male: 0, hormone: -2 }, value: -2, verdict: "Lower" },
      // 2 + 1 = 3
      { given: { ddimer: 2, age_50: 1 }, value: 3, verdict: "Higher" },
    ],
  },
  "dutch-lipid-clinic-criteria-fh": {
    source: "dutch-criteria-familial-hypercholesterolemia-fh",
    deviates: "Added an LDL option below 4.0 mmol/L so that every patient can answer. Within each group only the highest item counts, as in the published criteria.",
    cases: [
      { given: { entry: 0 }, value: "Not scored" },
      // family history max(1, 2) = 2, history max(2, 1) = 2, signs max(6, 4) = 6, LDL 5 = 15
      { given: { entry: 1, relative_corvasc: 1, relative_xan: 2, premcad: 2, premvasc: 1, xan: 6, arcus: 4, ldl: 5 }, value: 15, verdict: "Definite" },
      // xanthomata 6 and arcus 4 count once: 6
      { given: { entry: 1, xan: 6, arcus: 4, ldl: 0 }, value: 6, verdict: "Probable" },
      // LDL 190-249 = 3
      { given: { entry: 1, ldl: 3 }, value: 3, verdict: "Possible" },
      // family 1 + LDL 1 = 2
      { given: { entry: 1, relative_corvasc: 1, ldl: 1 }, value: 2, verdict: "unlikely" },
      // family 1 + early CAD 2 + LDL 5 = 8
      { given: { entry: 1, relative_corvasc: 1, premcad: 2, ldl: 5 }, value: 8, verdict: "Probable" },
      // family 2 + early CAD 2 + LDL 5 = 9
      { given: { entry: 1, relative_xan: 2, premcad: 2, ldl: 5 }, value: 9, verdict: "Definite" },
    ],
  },
  "esus-criteria": {
    source: "embolic-stroke-undetermined-source-esus-criteria",
    cases: [
      { given: { ischemic: 1, arteries: 1, embolic: 1, other: 1 }, value: "ESUS" },
      { given: { ischemic: 0, arteries: 1, embolic: 1, other: 1 }, value: "Not ESUS" },
      { given: { ischemic: 1, arteries: 1, embolic: 0, other: 1 }, value: "Not ESUS" },
    ],
  },
  "forrest-classification": {
    source: "forrest-classification-upper-gi-bleeding",
    cases: [
      { given: { clas: 1 }, value: "Class Ia", verdict: "spurting" },
      { given: { clas: 11 }, value: "Class Ib", verdict: "oozing" },
      { given: { clas: 2 }, value: "Class IIa", verdict: "visible vessel" },
      { given: { clas: 22 }, value: "Class IIb", verdict: "clot" },
      { given: { clas: 222 }, value: "Class IIc", verdict: "pigmented" },
      { given: { clas: 3 }, value: "Class III", verdict: "Clean" },
    ],
  },
};

export default cases;
