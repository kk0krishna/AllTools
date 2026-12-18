import type { Cases } from "./types";

const cases: Cases = {
  "delta-p-score": {
    source: "dutch-english-lems-tumor-association-prediction-delta-p-score",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { q2: 1 }, value: 1, verdict: "Low risk" },
      { given: { q1: 1, q4: 1 }, value: 2, verdict: "Intermediate" },
      { given: { q1: 1, q3: 1, q4: 1 }, value: 3, verdict: "High risk" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1, q6: 1 }, value: 6, verdict: "High risk" },
    ],
  },
  "euroscore-ii": {
    source: "european-system-cardiac-operative-risk-evaluation-euroscore-ii",
    deviates: "Option values are the full-precision coefficients, because the reference rounds them to two decimals; PA pressure bands read 31 to 54 and 55 or more",
    cases: [
      // age term 1; y = -5.324537 + 0.0285181 = -5.2960189; p = 1 / (1 + e^5.2960189) = 1 / 200.54 = 0.4987%
      { given: { age: 60, sex: 0 }, value: 0.5 },
      // age 45 is below the free limit, so the same term of 1
      { given: { age: 45, sex: 0 }, value: 0.5 },
      // age term 11 = 0.3136991; y = -5.324537 + 0.3136991 + 0.2196434 = -4.7911945; p = 1 / 121.445 = 0.8234%
      { given: { age: 70, sex: 0.2196434 }, value: 0.82 },
      // age term 21 = 0.5988801; others 0.8592256 + 1.118599 + 0.2958358 + 0.8084096 + 0.7039121 + 0.5521478 = 4.3381299
      // y = -5.324537 + 0.5988801 + 4.3381299 = -0.387527; p = 1 / (1 + e^0.387527) = 1 / 2.47333 = 40.43%
      {
        given: { age: 80, sex: 0, renal: 0.8592256, previous: 1.118599, nyha: 0.2958358, lv: 0.8084096, urgency: 0.7039121, weight: 0.5521478 },
        value: 40.43,
        rows: [["Linear predictor", "-0.388"]],
      },
    ],
  },
  "fisher-grade-sah": {
    source: "fisher-grading-scale-subarachnoid-hemorrhage-sah",
    cases: [
      { given: { fisher: 1 }, value: "Grade 1" },
      { given: { fisher: 2 }, value: "Grade 2" },
      { given: { fisher: 3 }, value: "Grade 3", verdict: "highest" },
      { given: { fisher: 4 }, value: "Grade 4" },
    ],
  },
  "func-score-ich": {
    source: "functional-outcome-patients-primary-intracerebral-hemorrhage-func-score",
    cases: [
      { given: { ichvol: 0, age: 0, location: 0, gcs: 0, cog: 0 }, value: 0, verdict: "not seen" },
      // 2 + 1 + 1 + 2 + 1
      { given: { ichvol: 2, age: 1, location: 1, gcs: 2, cog: 1 }, value: 7, verdict: "13%" },
      // 4 + 2 + 1 + 0 + 1
      { given: { ichvol: 4, age: 2, location: 1, gcs: 0, cog: 1 }, value: 8, verdict: "42%" },
      // 4 + 2 + 2 + 2 + 0
      { given: { ichvol: 4, age: 2, location: 2, gcs: 2, cog: 0 }, value: 10, verdict: "66%" },
      { given: { ichvol: 4, age: 2, location: 2, gcs: 2, cog: 1 }, value: 11, verdict: "82%" },
    ],
  },
  "gcs-pupils-score": {
    source: "gcs-pupils-score",
    cases: [
      // 4 + 5 + 6 - 0
      { given: { eye: 4, verbal: 5, motor: 6, pupil: 0 }, value: 15, verdict: "2.54%" },
      // 4 + 5 + 6 - 1
      { given: { eye: 4, verbal: 5, motor: 6, pupil: -1 }, value: 14, verdict: "5.64%" },
      // 3 + 4 + 5 - 1
      { given: { eye: 3, verbal: 4, motor: 5, pupil: -1 }, value: 11, verdict: "11.60%" },
      // 1 + 1 + 1 - 2
      { given: { eye: 1, verbal: 1, motor: 1, pupil: -2 }, value: 1, verdict: "74.45%" },
    ],
  },
  "grace-score": {
    source: "grace-acs-risk-mortality-calculator",
    deviates: "Answers for arrest, ST deviation and enzymes are not preset; the in-hospital model is used, so the reference's six-month table is not reproduced",
    cases: [
      // age 55 41 + HR 80 9 + SBP 130 34 + creatinine 1.0 7 + Killip I 0 = 91
      { given: { age: 55, heart_rate: 80, systolic_blood_pressure: 130, creatinine: 1, cardiac_arrest: 0, st_segment_deviation: 0, elevated_cardiac_enzymes: 0, signs_symptoms: 1 }, value: 91, verdict: "Low risk", rows: [["In-hospital death, nomogram", "0.6% to 0.8%"]] },
      // age 50 41 + HR 55 3 + SBP 170 10 + creatinine 0.3 1 + arrest 39 + enzymes 14 = 108
      { given: { age: 50, heart_rate: 55, systolic_blood_pressure: 170, creatinine: 0.3, cardiac_arrest: 1, st_segment_deviation: 0, elevated_cardiac_enzymes: 1, signs_symptoms: 1 }, value: 108, verdict: "Low risk", rows: [["In-hospital death, nomogram", "0.8% to 1.1%"]] },
      // same, creatinine 0.5 gives 4 instead of 1: 111
      { given: { age: 50, heart_rate: 55, systolic_blood_pressure: 170, creatinine: 0.5, cardiac_arrest: 1, st_segment_deviation: 0, elevated_cardiac_enzymes: 1, signs_symptoms: 1 }, value: 111, verdict: "Intermediate", rows: [["In-hospital death, nomogram", "1.1% to 1.6%"]] },
      // 75 + 15 + 43 + 10 + ST 28 + enzymes 14 + Killip II 20 = 205
      { given: { age: 72, heart_rate: 105, systolic_blood_pressure: 110, creatinine: 1.4, cardiac_arrest: 0, st_segment_deviation: 1, elevated_cardiac_enzymes: 1, signs_symptoms: 2 }, value: 205, verdict: "High risk", rows: [["In-hospital death, nomogram", "18% to 23%"]] },
    ],
  },
  "hat-score-thrombolysis": {
    source: "hat-hemorrhage-thrombolysis-score-predicting-post-tpa-hemorrhage",
    deviates: "NIHSS band is 15 to 19 (the reference says 15 to 20, which overlaps the top band); option values are unchanged",
    cases: [
      { given: {}, value: 0, verdict: "about 2%" },
      { given: { hist: 1 }, value: 1, verdict: "about 5%" },
      { given: { hist: 1, nihss_score: 1 }, value: 2, verdict: "about 10%" },
      { given: { hist: 1, nihss_score: 1, hypodensity: 1 }, value: 3, verdict: "about 15%" },
      { given: { hist: 1, nihss_score: 2, hypodensity: 2 }, value: 5, verdict: "about 44%" },
    ],
  },
  "hfa-icos-raf-mek-risk": {
    source: "hfa-icos-baseline-cardio-oncology-risk-assessment-combination-rapidly-accelerated-fibrosarcoma-raf-mitogen-activated-extracellular-signal-regulated-kinase-mek-inhibitors",
    cases: [
      { given: {}, value: "Low" },
      // arrhythmia 1 point only
      { given: { f: 1 }, value: "Low", rows: [["Medium-factor points", "1"]] },
      // borderline LVEF 2 points
      { given: { e: 1 }, value: "Medium", rows: [["Medium-factor points", "2"]] },
      // 2 + 2 = 4 points
      { given: { e: 1, g: 1 }, value: "Medium" },
      // 2 + 2 + 1 = 5 points
      { given: { e: 1, g: 1, f: 1 }, value: "High" },
      { given: { m: 1 }, value: "High" },
      { given: { a: 1 }, value: "Very high" },
    ],
  },
  "hunt-hess-scale": {
    source: "hunt-hess-classification-subarachnoid-hemorrhage",
    cases: [
      { given: { signs_symptoms: 1 }, value: "Grade I", verdict: "30%" },
      { given: { signs_symptoms: 3 }, value: "Grade III", verdict: "50%" },
      { given: { signs_symptoms: 5 }, value: "Grade V", verdict: "90%" },
    ],
  },
  "ich-score": {
    source: "intracerebral-hemorrhage-ich-score",
    cases: [
      { given: { glasgow_coma_score: 0 }, value: 0, verdict: "about 0%" },
      { given: { age_80: 1 }, value: 1, verdict: "13%" },
      { given: { glasgow_coma_score: 1, age_80: 1 }, value: 2, verdict: "26%" },
      { given: { glasgow_coma_score: 1, age_80: 1, ich_volume_30: 1 }, value: 3, verdict: "72%" },
      { given: { glasgow_coma_score: 2, age_80: 1, ich_volume_30: 1 }, value: 4, verdict: "97%" },
      { given: { glasgow_coma_score: 2, age_80: 1, ich_volume_30: 1, intraventricular_hemorrhage: 1, infratentorial_hemorrhage: 1 }, value: 6, verdict: "100%" },
    ],
  },
  "lams-stroke-scale": {
    source: "los-angeles-motor-scale-lams",
    cases: [
      { given: {}, value: 0, verdict: "less likely" },
      { given: { facial: 1, arm: 1, grip: 1 }, value: 3, verdict: "less likely" },
      { given: { facial: 1, arm: 1, grip: 2 }, value: 4, verdict: "LVO likely" },
      { given: { facial: 1, arm: 2, grip: 2 }, value: 5, verdict: "LVO likely" },
    ],
  },
  "mascc-risk-index": {
    source: "mascc-risk-index-febrile-neutropenia",
    cases: [
      // 5 + 5 + 4 + 4 + 3 + 3 + 2
      { given: {}, value: 26, verdict: "Low risk" },
      // severe burden loses 5
      { given: { burden: 0 }, value: 21, verdict: "Low risk" },
      // moderate burden 3 + no hypotension 5 + COPD 0 + 4 + 3 + 3 + 2
      { given: { burden: 3, copd: 0 }, value: 20, verdict: "High risk" },
      { given: { burden: 0, bp: 0, copd: 0, solid: 0, hyd: 0, outpt: 0, age: 0 }, value: 0, verdict: "High risk" },
    ],
  },
  "midas-migraine-disability": {
    source: "migraine-disability-assessment-midas",
    deviates: "Item text shortened to topic labels (licensed questionnaire)",
    cases: [
      { given: { q1: 0, q2: 0, q3: 0, q4: 0, q5: 0 }, value: 0, verdict: "Grade I" },
      { given: { q1: 2, q2: 3, q3: 0, q4: 0, q5: 0 }, value: 5, verdict: "Grade I" },
      { given: { q1: 2, q2: 3, q3: 1, q4: 0, q5: 0 }, value: 6, verdict: "Grade II" },
      { given: { q1: 5, q2: 0, q3: 5, q4: 0, q5: 0 }, value: 10, verdict: "Grade II" },
      { given: { q1: 5, q2: 3, q3: 3, q4: 0, q5: 0 }, value: 11, verdict: "Grade III" },
      { given: { q1: 10, q2: 5, q3: 3, q4: 2, q5: 1 }, value: 21, verdict: "Grade IV" },
    ],
  },
  "mtoq-4-migraine": {
    source: "migraine-treatment-optimization-questionnaire-mtoq-4",
    deviates: "Item text shortened to topic labels (licensed questionnaire); answers not preset",
    cases: [
      { given: { q1: 0, q2: 0, q3: 0, q4: 0 }, value: 0, verdict: "Very poor" },
      { given: { q1: 1, q2: 0, q3: 0, q4: 0 }, value: 1, verdict: "Poor" },
      { given: { q1: 2, q2: 1, q3: 1, q4: 1 }, value: 5, verdict: "Poor" },
      { given: { q1: 2, q2: 2, q3: 1, q4: 1 }, value: 6, verdict: "Moderate" },
      { given: { q1: 2, q2: 2, q3: 2, q4: 2 }, value: 8, verdict: "Maximum" },
    ],
  },
};

export default cases;
