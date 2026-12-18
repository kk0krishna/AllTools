import type { Cases } from "./types";

const cases: Cases = {
  "modified-duke-criteria": {
    source: "duke-criteria-infective-endocarditis",
    cases: [
      { given: {}, value: "Not met" },
      { given: { microorganisms: 1 }, value: "Definite", verdict: "pathology" },
      { given: { endocarditis: 1, evidence_endocardial: 1 }, value: "Definite" },
      { given: { endocarditis: 1, fever: 1 }, value: "Possible" },
      { given: { fever: 1, vascular: 1, immunologic: 1 }, value: "Possible" },
      // 1 major + 3 minor
      { given: { endocarditis: 1, fever: 1, vascular: 1, immunologic: 1 }, value: "Definite" },
      // 5 minor
      { given: { heart_condition_injection_drug: 1, fever: 1, vascular: 1, immunologic: 1, microbiological: 1 }, value: "Definite" },
      { given: { fever: 1, vascular: 1 }, value: "Not met" },
    ],
  },
  "egsys-syncope-score": {
    source: "egsys-evaluation-guidelines-syncope-study-score-syncope",
    cases: [
      { given: {}, value: 0, verdict: "less likely" },
      // 3 - 1 = 2
      { given: { ecg: 3, auto: -1 }, value: 2, verdict: "less likely" },
      { given: { ecg: 3 }, value: 3, verdict: "likely" },
      { given: { palp: 4, eff: 3, predis: -1 }, value: 6, verdict: "likely" },
    ],
  },
  "edacs-chest-pain-score": {
    source: "emergency-department-assessment-chest-pain-score-edacs",
    cases: [
      // age 40 = 2
      { given: { age: 40, sex: 0 }, value: 2, verdict: "under 16" },
      // age 61 = 10, male 6 = 16
      { given: { age: 61, sex: 6 }, value: 16, verdict: "16 or more" },
      // 10 + radiates 5 = 15
      { given: { age: 61, sex: 0, radiates: 5 }, value: 15, verdict: "under 16" },
      // age 50 = 4, male 6, risk factors 4 = 14
      { given: { age: 50, sex: 6, artery_disease_risk_factors: 4 }, value: 14, verdict: "under 16" },
      // age 90 = 20
      { given: { age: 90, sex: 0 }, value: 20, verdict: "16 or more" },
      // 2 + 6 - 4 - 6 = -2
      { given: { age: 30, sex: 6, pain_inspiration: -4, pain_palpation: -6 }, value: -2, verdict: "under 16" },
    ],
  },
  "framingham-heart-failure-criteria": {
    source: "framingham-heart-failure-diagnostic-criteria",
    cases: [
      { given: {}, value: "Not met" },
      { given: { rales: 1, s3: 1 }, value: "Met", rows: [["Major criteria", "2"]] },
      { given: { rales: 1, edema: 1 }, value: "Not met" },
      { given: { rales: 1, edema: 1, noccough: 1 }, value: "Met", rows: [["Minor criteria", "2"]] },
      { given: { edema: 1, dyspexert: 1, hepatomegaly: 1 }, value: "Not met" },
    ],
  },
  "framingham-hard-chd-risk": {
    source: "framingham-risk-score-hard-coronary-heart-disease",
    cases: [
      // Man 55, TC 213, HDL 50, SBP 120, untreated non-smoker: sum then 1 - 0.9402^exp(sum) = 6.5%
      { given: { age: 55, sex: 0, smoker: 0, cholesterol: 213, hdl_cholesterol: 50, systolic_bp: 120, blood_pressure: 0 }, value: 6.5, verdict: "Low" },
      // Same woman: 1 - 0.98767^exp(sum) = 1.2%
      { given: { age: 55, sex: 1, smoker: 0, cholesterol: 213, hdl_cholesterol: 50, systolic_bp: 120, blood_pressure: 0 }, value: 1.2, verdict: "Low" },
      // Man 72 smoker: smoking-age term uses ln(70); result 16.9%
      { given: { age: 72, sex: 0, smoker: 1, cholesterol: 200, hdl_cholesterol: 45, systolic_bp: 130, blood_pressure: 0 }, value: 16.9, verdict: "Intermediate" },
      // Man 60 smoker treated, 240/40/150: 29.2%
      { given: { age: 60, sex: 0, smoker: 1, cholesterol: 240, hdl_cholesterol: 40, systolic_bp: 150, blood_pressure: 1 }, value: 29.2, verdict: "High" },
      // Woman 75 smoker, 200/60/130: 5.4%
      { given: { age: 75, sex: 1, smoker: 1, cholesterol: 200, hdl_cholesterol: 60, systolic_bp: 130, blood_pressure: 0 }, value: 5.4, verdict: "Low" },
    ],
  },
  "gillmore-attr-cm-stage": {
    source: "gillmore-staging-system-transthyretin-amyloid-cardiomyopathy-attr-cm",
    cases: [
      { given: { nt_probnp: 0, egfr: 0 }, value: "Stage I" },
      { given: { nt_probnp: 1, egfr: 0 }, value: "Stage II" },
      { given: { nt_probnp: 0, egfr: 1 }, value: "Stage II" },
      { given: { nt_probnp: 1, egfr: 1 }, value: "Stage III" },
    ],
  },
  "grogan-attr-cm-stage": {
    source: "grogan-staging-system-transthyretin-amyloid-cardiomyopathy-attr-cm",
    cases: [
      { given: { bnp: 0, trop: 0 }, value: "Stage I" },
      { given: { bnp: 0, trop: 1 }, value: "Stage II" },
      { given: { bnp: 1, trop: 1 }, value: "Stage III" },
    ],
  },
  "gupta-mica-risk": {
    source: "gupta-perioperative-risk-myocardial-infarction-cardiac-arrest-mica",
    deviates: "ASA class has no default; labels shortened; procedure list is a plain choice",
    cases: [
      // x = -5.25 + 1.2 - 3.29 = -7.34; p = 0.0649%
      { given: { age: 60, status: 0, asa: -3.29, creatinine: 0, surgery: 0 }, value: 0.06, verdict: "Low risk" },
      // x = -5.25 + 1.5 + 0.65 - 1.92 + 0.61 + 1.6 = -2.81; p = 5.68%
      { given: { age: 75, status: 0.65, asa: -1.92, creatinine: 0.61, surgery: 1.6 }, value: 5.68, verdict: "Elevated" },
      // x = -5.25 + 1.6 + 1.03 - 0.95 + 0.61 + 1.01 = -1.95; p = 12.46%
      { given: { age: 80, status: 1.03, asa: -0.95, creatinine: 0.61, surgery: 1.01 }, value: 12.46, verdict: "Elevated" },
    ],
  },
  "heart-score": {
    source: "heart-score-major-cardiac-events",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { history: 2, ekg: 1 }, value: 3, verdict: "Low" },
      { given: { history: 2, ekg: 1, age: 1 }, value: 4, verdict: "Moderate" },
      { given: { history: 2, ekg: 2, age: 1, risk_factors: 1 }, value: 6, verdict: "Moderate" },
      { given: { history: 2, ekg: 2, age: 2, risk_factors: 1 }, value: 7, verdict: "High" },
    ],
  },
  "mean-arterial-pressure": {
    source: "mean-arterial-pressure-map",
    cases: [
      // (120 + 2 x 80) / 3 = 93.3
      { given: { systolic_blood_pressure: 120, diastolic_blood_pressure: 80 }, value: 93.3, verdict: "65 mmHg or above" },
      // (90 + 100) / 3 = 63.3
      { given: { systolic_blood_pressure: 90, diastolic_blood_pressure: 50 }, value: 63.3, verdict: "60 to 64" },
      // (80 + 80) / 3 = 53.3
      { given: { systolic_blood_pressure: 80, diastolic_blood_pressure: 40 }, value: 53.3, verdict: "Below 60" },
      { given: { systolic_blood_pressure: 70, diastolic_blood_pressure: 80 }, value: "Check values" },
    ],
  },
  "hcm-risk-scd": {
    source: "hcm-risk-scd",
    cases: [
      // PI = 3.18797 - 1.17708 + 1.03633 + 0.08923 - 0.71997 = 2.41647; 1 - 0.998^exp(2.41647) = 2.22%
      { given: { age: 40, max_wall: 20, lad: 40, lv_outflow: 20 }, value: 2.22, verdict: "Low risk", rows: [["Prognostic index", "2.416"]] },
      // family history adds 0.4583; risk 4.06%
      { given: { age: 45, scd: 1, max_wall: 22, lad: 45, lv_outflow: 30 }, value: 4.06, verdict: "Intermediate" },
      // NSVT adds 0.8264; risk 5.81%
      { given: { age: 45, max_wall: 22, lad: 45, lv_outflow: 30, nsvt: 1 }, value: 5.81, verdict: "Intermediate" },
      { given: { age: 30, scd: 1, max_wall: 30, lad: 50, lv_outflow: 60, nsvt: 1, syncope: 1 }, value: 29.38, verdict: "High risk" },
    ],
  },
};

export default cases;
