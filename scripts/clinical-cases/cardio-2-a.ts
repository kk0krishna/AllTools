import type { Cases } from "./types";

const cases: Cases = {
  "oesil-score": {
    source: "oesil-score-syncope",
    cases: [
      { given: {}, value: 0, verdict: "Lowest" },
      { given: { age: 1 }, value: 1, verdict: "Low risk" },
      { given: { age: 1, hx: 1 }, value: 2, verdict: "Raised" },
      { given: { age: 1, hx: 1, wopro: 1 }, value: 3, verdict: "High risk" },
      { given: { age: 1, hx: 1, wopro: 1, aecg: 1 }, value: 4, verdict: "Very high" },
    ],
  },
  "revised-cardiac-risk-index": {
    source: "revised-cardiac-risk-index-pre-operative-risk",
    deviates: "cerebrovasclar_disease keeps the reference spelling of its id",
    cases: [
      { given: {}, value: 0, verdict: "Lowest" },
      { given: { surgery: 1 }, value: 1, verdict: "Low to moderate" },
      { given: { surgery: 1, heart_failure: 1 }, value: 2, verdict: "Elevated" },
      { given: { surgery: 1, heart_failure: 1, pre_op_insulin: 1 }, value: 3, verdict: "High" },
      { given: { surgery: 1, heart_disease: 1, heart_failure: 1, cerebrovasclar_disease: 1, pre_op_insulin: 1, pre_op_creatinine: 1 }, value: 6, verdict: "High" },
    ],
  },
  "rose-syncope-rule": {
    source: "rose-risk-stratification-syncope-emergency-department-rule",
    cases: [
      { given: {}, value: "No findings", verdict: "No ROSE" },
      { given: { bnp: 1 }, value: "Admit" },
      { given: { sat: 1, ecg: 1 }, value: "Admit" },
    ],
  },
  "san-francisco-syncope-rule": {
    source: "san-francisco-syncope-rule",
    cases: [
      { given: {}, value: "Low risk" },
      { given: { systolic_bp_90: 1 }, value: "Not low risk" },
      { given: { heart_failure: 1, ekg_abnormal: 1 }, value: "Not low risk" },
    ],
  },
  "shanghai-score-brugada": {
    source: "shanghai-score",
    cases: [
      { given: { q1: 2 }, value: 2, verdict: "Possible" },
      { given: { q1: 3, q2: 0 }, value: 3, verdict: "Possible" },
      // 3.5 + 2 + 1 + 0.5 = 7
      { given: { q1: 3.5, q2: 2, q3: 1, q4: 0.5 }, value: 7, verdict: "Probable or definite" },
      { given: { q1: 3, q3: 0.5 }, value: 3.5, verdict: "Probable or definite" },
    ],
  },
  "virsta-score": {
    source: "virsta-score",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { shock: 1, vert: 2 }, value: 3, verdict: "High risk" },
      { given: { c: 1, shock: 1 }, value: 2, verdict: "Low risk" },
      { given: { emboli: 5, meningitis: 5, device: 4, pre: 3, iv: 4, bact: 3, vert: 2, hc: 2, shock: 1, c: 1 }, value: 30, verdict: "High risk" },
    ],
  },
  "aub-has2-index": {
    source: "american-university-beirut-aub-has2-cardiovascular-risk-index",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { age: 1, hem: 1 }, value: 2, verdict: "Intermediate" },
      { given: { age: 1, hem: 1, heart: 1 }, value: 3, verdict: "Intermediate" },
      { given: { age: 1, hem: 1, heart: 1, angina: 1, vascular: 1, urgency: 1 }, value: 6, verdict: "High risk" },
    ],
  },
  "tisdale-qt-risk-score": {
    source: "tisdale-risk-score-qt-prolongation",
    cases: [
      { given: { sex: 0 }, value: 0, verdict: "Low" },
      // 1 + 1 + 2 + 2 = 6 -> low edge
      { given: { sex: 1, age: 1, potassium: 2, qtc: 2 }, value: 6, verdict: "Low" },
      // 6 + 1 loop = 7 -> moderate edge
      { given: { sex: 1, age: 1, potassium: 2, qtc: 2, loop: 1 }, value: 7, verdict: "Moderate" },
      // 3 sepsis + 6 drugs + 2 qtc = 11 -> high edge
      { given: { sex: 0, sepsis: 3, drugs: 6, qtc: 2 }, value: 11, verdict: "High" },
    ],
  },
  "ottawa-heart-failure-risk-scale": {
    source: "ottawa-heart-failure-risk-scale-ohfrs",
    cases: [
      { given: {}, value: 0, verdict: "2.8%" },
      { given: { stroke: 1 }, value: 1, verdict: "5.1%" },
      // 2 + 1 = 3
      { given: { heart: 2, sao: 1 }, value: 3, verdict: "15.9%" },
      // 2+2+2+2+1 = 9
      { given: { resp: 2, heart: 2, ecg: 2, troponin: 2, urea: 1 }, value: 9, verdict: "89" },
      // all items: 1+2+2+1+1+2+1+2+2+1 = 15
      { given: { stroke: 1, resp: 2, heart: 2, sao: 1, min: 1, ecg: 2, urea: 1, serum: 2, troponin: 2, probnp: 1 }, value: 15, verdict: "more than 89%" },
    ],
  },
  "timi-score-stemi": {
    source: "timi-risk-score-stemi",
    cases: [
      { given: {}, value: 0, verdict: "0.8%" },
      // 2 + 1 = 3
      { given: { age: 2, dm_hypertension_angina: 1 }, value: 3, verdict: "4.4%" },
      // 3 + 3 + 2 = 8
      { given: { age: 3, systolic_blood_pressure_100: 3, heart_rate_100: 2 }, value: 8, verdict: "26.8%" },
      // 3+1+3+2+2+1+1+1 = 14
      { given: { age: 3, dm_hypertension_angina: 1, systolic_blood_pressure_100: 3, heart_rate_100: 2, killip_class: 2, weight_67kg: 1, anterior_st_elevation_lbbb: 1, treatment_time_4hrs: 1 }, value: 14, verdict: "35.9%" },
    ],
  },
  "timi-score-ua-nstemi": {
    source: "timi-risk-score-ua-nstemi",
    cases: [
      { given: {}, value: 0, verdict: "4.7%" },
      { given: { age_65: 1, asa_use: 1 }, value: 2, verdict: "8.3%" },
      { given: { age_65: 1, asa_use: 1, angina: 1, ekg_changes: 1 }, value: 4, verdict: "19.9%" },
      { given: { age_65: 1, cad_risk_factors: 1, known_cad: 1, asa_use: 1, angina: 1, ekg_changes: 1, cardiac_marker: 1 }, value: 7, verdict: "40.9%" },
    ],
  },
};

export default cases;
