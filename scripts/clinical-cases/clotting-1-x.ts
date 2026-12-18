import type { Cases } from "./types";

const patient = { sex: 0, age: 65, weight: 75, pulse: 120, dbp: 80, ethnicity: 0, oac: 0 };

const cases: Cases = {
  "caprini-vte-score": {
    source: "caprini-score-venous-thromboembolism-2005",
    cases: [
      { given: { sex: 0 }, value: 0, verdict: "Lowest risk" },
      // age 41-60: 1, varicose veins: 1
      { given: { sex: 0, age: 1, vari: 1 }, value: 2, verdict: "Low risk" },
      // age 61-74: 2 + major surgery: 2
      { given: { sex: 0, age: 2, type: 2 }, value: 4, verdict: "about 0.7%" },
      // 2 + 2 + BMI above 25: 1
      { given: { sex: 0, age: 2, type: 2, bmi: 1 }, value: 5, verdict: "about 1.8%" },
      // 2 + 2 + cancer 2 + bed rest 1
      { given: { sex: 0, age: 2, type: 2, cancer: 2, mobility: 1 }, value: 7, verdict: "about 4.0%" },
      // 1 + arthroplasty 5 + hip fracture 5
      { given: { sex: 1, age: 1, type: 5, fx: 5 }, value: 11, verdict: "10.7%" },
      // HIT 3 + age 61-74 2 + major surgery 2 = 7: high risk, and heparin must not be advised
      { given: { sex: 0, age: 2, type: 2, hep: 3 }, value: 7, verdict: "about 4.0%", rows: [["Heparin", "Contraindicated (HIT)"]] },
      // woman: pregnancy 1 + hormones 1 + obstetric history 1
      { given: { sex: 1, preg: 1, oralconp: 1, hx: 1 }, value: 3, verdict: "about 0.7%" },
    ],
  },
  "garfield-af-risk": {
    source: "garfield-af",
    cases: [
      // all terms zero (age 65, 75 kg, pulse 120, DBP 80): risk = 1 - baseline survival. 1 - 0.9791 = 2.09%; 1 - 0.9879 = 1.21%; 1 - 0.9969 = 0.31%
      { given: patient, value: 2.1, rows: [["All-cause mortality, 6 months", "1.2%"], ["All-cause mortality, 1 year", "2.1%"], ["Major bleeding, 6 months", "0.3%"]] },
      // age 85: x = 0.064594824 x 20 = 1.2919; e^x = 3.640; 1 - 0.9791^3.640 = 1 - e^(-0.0211215 x 3.640) = 1 - 0.9260 = 7.4%
      { given: { ...patient, age: 85 }, value: 7.4, rows: [["All-cause mortality, 1 year", "7.4%"]] },
      // NOAC, otherwise reference patient.
      // mortality x = -0.4146, e^x = 0.6606, 1 - 0.9791^0.6606 = 1.39%
      // stroke x = -0.5722, e^x = 0.5643, 1 - 0.9925^0.5643 = 0.42%
      // bleeding x = +0.2423, e^x = 1.2742, 1 - 0.9947^1.2742 = 0.67%
      { given: { ...patient, oac: 1 }, value: 1.4, rows: [["All-cause mortality, 1 year", "1.4%"], ["Ischaemic stroke or systemic embolism, 1 year", "0.4%"], ["Major bleeding, 1 year", "0.7%"]] },
    ],
  },
  "glasgow-blatchford-score": {
    source: "glasgow-blatchford-bleeding-score-gbs",
    deviates: "Sex options listed with Female first as in the reference; haemoglobin and BUN bands are applied with lower limits included (13 g/dL men and 12 g/dL women score 0; BUN 70 scores 6), following the original paper.",
    cases: [
      // male Hb 13: 0, BUN 18: 0, SBP 110: 0
      { given: { hemoglobin: 13, bun: 18, systolic_bp: 110, sex: 0 }, value: 0, verdict: "Low risk" },
      // male Hb 12: 1
      { given: { hemoglobin: 12, bun: 10, systolic_bp: 120, sex: 0 }, value: 1, verdict: "Not low risk" },
      // male Hb 12.5: 1, BUN 18.2: 2, SBP 100: 1
      { given: { hemoglobin: 12.5, bun: 18.2, systolic_bp: 100, sex: 0 }, value: 4 },
      // female Hb 11: 1, BUN 25: 3, SBP 95: 2, pulse 1, melaena 1
      { given: { hemoglobin: 11, bun: 25, systolic_bp: 95, sex: 1, heart_rate_100: 1, melena: 1 }, value: 8 },
      // female Hb 12: 0 (a man at 12 scores 1)
      { given: { hemoglobin: 12, bun: 10, systolic_bp: 120, sex: 1 }, value: 0 },
      // Hb<10: 6, BUN>70: 6, SBP<90: 3, pulse 1, melaena 1, syncope 2, liver 2, heart failure 2 = 23
      { given: { hemoglobin: 9, bun: 80, systolic_bp: 85, sex: 0, heart_rate_100: 1, melena: 1, syncope: 2, hepatic_disease: 2, heart_failure: 2 }, value: 23 },
    ],
  },
  "hestia-criteria-pe": {
    source: "hestia-criteria-outpatient-pulmonary-embolism-treatment",
    deviates: "Creatinine clearance label states the below 30 mL/min limit that the reference formula gives.",
    cases: [
      { given: {}, value: "Low risk" },
      { given: { preg: 1 }, value: "Not low risk", verdict: "1 criterion met" },
      { given: { unstable: 1, hit: 1 }, value: "Not low risk", verdict: "2 criteria met" },
    ],
  },
};

export default cases;
