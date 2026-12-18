import type { Cases } from "./types";

const barthel = { feed: 0, bath: 0, groom: 0, dress: 0, bowel: 0, bladder: 0, toilet: 0, transfer: 0, mobile: 0, stairs: 0 };
const barthelBest = { feed: 10, bath: 5, groom: 5, dress: 10, bowel: 10, bladder: 10, toilet: 10, transfer: 15, mobile: 15, stairs: 10 };
const bergBest = { q1: 4, q2: 4, q3: 4, q4: 4, q5: 4, q6: 4, q7: 4, q8: 4, q9: 4, q10: 4, q11: 4, q12: 4, q13: 4, q14: 4 };

const cases: Cases = {
  "acr-eular-ra-criteria": {
    source: "2010-acr-eular-classification-criteria-rheumatoid-arthritis-ra",
    cases: [
      { given: { joint: 0, serology: 0, acute: 0, duration: 0 }, value: 0, verdict: "Not classifiable" },
      // 3 + 2 + 1 = 6
      { given: { joint: 3, serology: 2, acute: 1, duration: 0 }, value: 6, verdict: "Definite" },
      // 3 + 2 = 5
      { given: { joint: 3, serology: 2, acute: 0, duration: 0 }, value: 5, verdict: "Not classifiable" },
      // 5 + 3 + 1 + 1 = 10
      { given: { joint: 5, serology: 3, acute: 1, duration: 1 }, value: 10, verdict: "Definite" },
    ],
  },
  "acr-eular-pmr-criteria": {
    source: "2012-acr-eular-classification-criteria-polymyalgia-rheumatica-pmr",
    deviates: "Ultrasound answers score No = 0 and Yes = 1 (the source listing gave No = -1, which contradicts the published criteria and its own table).",
    cases: [
      // 2 + 1 + 0 + 1 = 4, cut-off 4 without ultrasound
      { given: { stiff: 2, hip: 1, rf: 0, other: 1 }, value: 4, verdict: "Classified" },
      // 2 + 0 + 0 + 1 = 3
      { given: { stiff: 2, hip: 0, rf: 0, other: 1 }, value: 3, verdict: "Below" },
      // with ultrasound, 4 + 0 + 0 = 4, cut-off 5
      { given: { stiff: 2, hip: 1, rf: 0, other: 1, u1: 0, u2: 0 }, value: 4, verdict: "Below" },
      // 4 + 1 + 0 = 5
      { given: { stiff: 2, hip: 1, rf: 0, other: 1, u1: 1, u2: 0 }, value: 5, verdict: "Classified" },
    ],
  },
  "acr-eular-gout-criteria": {
    source: "2015-acr-eular-classification-criteria-gout",
    cases: [
      { given: { entry: 0 }, value: "Not applicable", verdict: "Entry criterion not met" },
      { given: { entry: 1, sufficient: 1 }, value: "Gout", verdict: "Classified as gout" },
      // defaults: all 0
      { given: { entry: 1, sufficient: 0 }, value: 0, verdict: "Not classified" },
      // 2 + 1 + 2 + 2 = 7
      { given: { entry: 1, sufficient: 0, bursa: 2, charac: 1, time: 2, urate: 2 }, value: 7, verdict: "Not classified" },
      // 2 + 2 + 2 + 2 = 8
      { given: { entry: 1, sufficient: 0, bursa: 2, charac: 2, time: 2, urate: 2 }, value: 8, verdict: "Classified as gout" },
      // 2 + 3 + 2 + 0 + 2 + 0 + 0 + 0 = 9; with negative fluid -2 gives 7
      { given: { entry: 1, sufficient: 0, bursa: 2, charac: 3, time: 2, urate: 2, synovial: -2 }, value: 7, verdict: "Not classified" },
    ],
  },
  "ais-inhalation-injury": {
    source: "abbreviated-injury-score-ais-inhalation-injury",
    cases: [
      { given: { findings: 0 }, value: "Grade 0", verdict: "no injury", rows: [["In-hospital survival, grades 0 to 1", "84%"]] },
      { given: { findings: 1 }, value: "Grade 1", verdict: "mild injury", rows: [["In-hospital survival, grades 0 to 1", "84%"]] },
      { given: { findings: 2 }, value: "Grade 2", verdict: "moderate injury", rows: [["In-hospital survival, grades 2 to 4", "57%"]] },
      { given: { findings: 4 }, value: "Grade 4", verdict: "massive injury" },
    ],
  },
  "abc-score-massive-transfusion": {
    source: "abc-score-massive-transfusion",
    cases: [
      { given: {}, value: 0, verdict: "Massive transfusion unlikely" },
      { given: { penetrating_mechanism: 1 }, value: 1, verdict: "Massive transfusion unlikely" },
      { given: { penetrating_mechanism: 1, positive_fast_exam: 1 }, value: 2, verdict: "Massive transfusion likely" },
      { given: { penetrating_mechanism: 1, ed_systolic_bp_90: 1, ed_hr_120: 1, positive_fast_exam: 1 }, value: 4, verdict: "Massive transfusion likely" },
    ],
  },
  "abcd2-score": {
    source: "abcd2-score-tia",
    cases: [
      // default is "other symptoms" = 0
      { given: {}, value: 0, verdict: "Low" },
      // 1 + 1 + 0 + 1 = 3
      { given: { age_60: 1, bp_140: 1, tia_features: 0, duration: 1 }, value: 3, verdict: "Low" },
      // 3 + 1 diabetes = 4
      { given: { age_60: 1, bp_140: 1, tia_features: 0, duration: 1, diabetes: 1 }, value: 4, verdict: "Moderate" },
      // 1 + 1 + 2 + 1 = 5
      { given: { age_60: 1, bp_140: 1, tia_features: 2, duration: 1 }, value: 5, verdict: "Moderate" },
      // 1 + 1 + 2 + 2 = 6
      { given: { age_60: 1, bp_140: 1, tia_features: 2, duration: 2 }, value: 6, verdict: "High" },
      // 1 + 1 + 2 + 2 + 1 = 7
      { given: { age_60: 1, bp_140: 1, tia_features: 2, duration: 2, diabetes: 1 }, value: 7, verdict: "High" },
    ],
  },
  "absolute-neutrophil-count": {
    source: "absolute-neutrophil-count-anc",
    cases: [
      // 10 x 9.2 x (33 + 1) = 3128
      { given: { neutrophils: 33, bands: 1, white_blood_cell_count: 9.2 }, value: 3128, verdict: "No neutropenia", rows: [["NCI grade", "0 (within normal limits)"]] },
      // 10 x 1 x (11 + 5) = 160
      { given: { neutrophils: 11, bands: 5, white_blood_cell_count: 1 }, value: 160, verdict: "Severe" },
      // 10 x 5 x 30 = 1500
      { given: { neutrophils: 30, bands: 0, white_blood_cell_count: 5 }, value: 1500, verdict: "No neutropenia", rows: [["NCI grade", "1"]] },
      // 10 x 4 x 25 = 1000
      { given: { neutrophils: 24, bands: 1, white_blood_cell_count: 4 }, value: 1000, verdict: "Mild" },
      // 10 x 5 x 19 = 950
      { given: { neutrophils: 19, bands: 0, white_blood_cell_count: 5 }, value: 950, verdict: "Moderate" },
      // 10 x 20 x 40 = 8000
      { given: { neutrophils: 40, bands: 0, white_blood_cell_count: 20 }, value: 8000, verdict: "Neutrophilia" },
      { given: { neutrophils: 70, bands: 40, white_blood_cell_count: 5 }, value: "Check input" },
    ],
  },
  "acute-gout-diagnosis-rule": {
    source: "acute-gout-diagnosis-rule",
    cases: [
      { given: {}, value: 0, verdict: "Gout unlikely" },
      // 2 + 2 = 4
      { given: { male: 2, attack: 2 }, value: 4, verdict: "Gout unlikely" },
      // 4 + 0.5 = 4.5
      { given: { male: 2, attack: 2, onset: 0.5 }, value: 4.5, verdict: "Gout possible" },
      // 2 + 2 + 2.5 + 1 = 7.5
      { given: { male: 2, attack: 2, mtp: 2.5, red: 1 }, value: 7.5, verdict: "Gout possible" },
      // 7.5 + 0.5 = 8
      { given: { male: 2, attack: 2, mtp: 2.5, red: 1, onset: 0.5 }, value: 8, verdict: "Gout likely" },
      // 2 + 2 + 0.5 + 1 + 2.5 + 1.5 + 3.5 = 13
      { given: { male: 2, attack: 2, onset: 0.5, red: 1, mtp: 2.5, cvd: 1.5, uric: 3.5 }, value: 13, verdict: "Gout likely" },
    ],
  },
  "age-adjusted-esr-crp": {
    source: "age-adjusted-esr-crp-rheumatoid-arthritis",
    cases: [
      // male 40: ESR 40 / 2 = 20; CRP 40 / 50 = 0.8
      { given: { sex: 0, age: 40 }, value: 20, rows: [["CRP upper limit", "0.8 mg/dL (8 mg/L)"]] },
      // female 40: ESR (40 + 10) / 2 = 25; CRP 0.8 + 0.6 = 1.4
      { given: { sex: 1, age: 40 }, value: 25, rows: [["CRP upper limit", "1.4 mg/dL (14 mg/L)"]] },
      // male 75: ESR 37.5; CRP 1.5
      { given: { sex: 0, age: 75 }, value: 37.5, rows: [["CRP upper limit", "1.5 mg/dL (15 mg/L)"]] },
    ],
  },
  "ball-score-cll": {
    source: "ball-score-relapsed-refractory-cll",
    deviates: "Beta-2 microglobulin cut-off is 5 mg/L in the publication. The source listing said mg/dL.",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { q1: 1 }, value: 1, verdict: "Low" },
      { given: { q1: 1, q2: 1 }, value: 2, verdict: "Intermediate" },
      { given: { q1: 1, q2: 1, q3: 1 }, value: 3, verdict: "Intermediate" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1 }, value: 4, verdict: "High" },
    ],
  },
  "barthel-index": {
    source: "barthel-index-activities-daily-living-adl",
    cases: [
      { given: barthel, value: 0, verdict: "Totally dependent" },
      // 10 + 5 = 15
      { given: { ...barthel, feed: 10, bath: 5 }, value: 15, verdict: "Totally dependent" },
      // 15 + 5 = 20
      { given: { ...barthel, feed: 10, bath: 5, groom: 5 }, value: 20, verdict: "Very dependent" },
      // 20 + 10 + 10 + 10 = 50
      { given: { ...barthel, feed: 10, bath: 5, groom: 5, dress: 10, bowel: 10, bladder: 10 }, value: 50, verdict: "Partially dependent" },
      // 100 - 15 (mobility) - 10 (stairs) = 75
      { given: { ...barthelBest, mobile: 0, stairs: 0 }, value: 75, verdict: "Minimally dependent" },
      // 100 - 15 - 5 = 80
      { given: { ...barthelBest, mobile: 0, stairs: 5 }, value: 80, verdict: "Independent" },
      { given: barthelBest, value: 100, verdict: "Independent" },
    ],
  },
  "bastion-classification": {
    source: "bastion-classification-lower-limb-blast-injuries",
    cases: [
      { given: { classification: 1 }, value: "1", rows: [["Vascular control", "None needed"]] },
      { given: { classification: 3, s: 1, a: 1 }, value: "3SA", verdict: "segmental" },
      { given: { classification: 4, d: 1 }, value: "4D", rows: [["Associated injuries", "upper limb"]] },
      { given: { classification: 5, s: 1 }, value: "5S", rows: [["Likely surgery", "Debridement only"]] },
      { given: { classification: 2, b: 1, c: 1 }, value: "2BC" },
    ],
  },
  "berg-balance-scale": {
    source: "berg-balance-scale-bbs",
    cases: [
      { given: bergBest, value: 56, verdict: "not increased" },
      // 56 - 4 - 4 - 3 = 45
      { given: { ...bergBest, q1: 0, q2: 0, q3: 1 }, value: 45, verdict: "not increased" },
      // 56 - 4 - 4 - 4 = 44
      { given: { ...bergBest, q1: 0, q2: 0, q3: 0 }, value: 44, verdict: "Increased" },
      { given: { q1: 0, q2: 0, q3: 0, q4: 0, q5: 0, q6: 0, q7: 0, q8: 0, q9: 0, q10: 0, q11: 0, q12: 0, q13: 0, q14: 0 }, value: 0, verdict: "Increased" },
    ],
  },
  "fluid-balance-calculator": {
    source: "body-fluid-balance-calculator-inputs-outputs",
    deviates: "Injectable sodium phosphate sodium is taken as 4000 mmol/L (4 mEq/mL). The source listing wrote mEq/mL in one note, a unit slip. Extra 'other fluid' slots appear once the previous slot has a volume and a sodium value.",
    cases: [
      { given: {}, value: "No volumes entered" },
      // gastric 1000: saline -49 x 1000 / 154 = -318.2; water -1000 + 318.2 = -681.8. Saline 1000: +1000, water 0. Net 681.8 and -681.8
      { given: { gastric_volume: 1000, saline1_volume: 1000 }, value: 682, rows: [["Net 0.9% saline equivalent", "+682 mL"], ["Net free water", "-682 mL"]] },
      // D5W 1000: saline 0, water +1000
      { given: { d5w_volume: 1000 }, value: 0, rows: [["Net free water", "+1000 mL"]] },
      // red cells 350 x 2.8 = 980, no free water
      { given: { rbcs_volume: 350 }, value: 980, rows: [["Net free water", "+0 mL"]] },
      // urine 1500 at 65: saline -65 x 1500 / 154 = -633.1; water -1500 + 633.1 = -866.9
      { given: { urine_volume: 1500, urine_na: 65 }, value: -633, rows: [["Net free water", "-867 mL"]] },
      // insensible 800: saline 0, water -800
      { given: { insensible_volume: 800 }, value: 0, rows: [["Net free water", "-800 mL"]] },
      // other fluid 500 at 100: saline -324.7, water -175.3
      { given: { otherbody_volume: 500, otherbody_na: 100 }, value: -325, rows: [["Net free water", "-175 mL"]] },
    ],
  },
};

export default cases;
