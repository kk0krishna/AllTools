import type { Cases } from "./types";

// Fields typed as plain numbers in every APACHE case: normal baseline unless noted.
const cases: Cases = {
  "apache-ii-score": {
    source: "apache-ii-score",
    deviates: "Age, vital signs and laboratory items are typed numbers, as in the reference. Oxygenation options hold the points directly.",
    cases: [
      // age 30 0, temp 37 0, MAP 80 0, HR 80 0, RR 16 0, pH 7.40 0, Na 140 0, K 4 0, creat 1 0, Hct 40 0, WBC 8 0, GCS 15 0, oxygen 0 = 0
      { given: { organ_insufficiency: 0, age: 30, temperature: 37, mean_arterial_pressure: 80, ph: 7.4, heart_rate: 80, respiratory_rate: 16, sodium: 140, potassium: 4, creatinine: 1, acute_renal_failure: 0, hematocrit: 40, white_blood_cell_count: 8, glasgow_coma_scale: 15, fio2: 0, pao2: 0 }, value: 0, verdict: "Lowest" },
      // age 50 2 + temp 38.6 1 = 3
      { given: { organ_insufficiency: 0, age: 50, temperature: 38.6, mean_arterial_pressure: 80, ph: 7.4, heart_rate: 80, respiratory_rate: 16, sodium: 140, potassium: 4, creatinine: 1, acute_renal_failure: 0, hematocrit: 40, white_blood_cell_count: 8, glasgow_coma_scale: 15, fio2: 0, pao2: 0 }, value: 3, verdict: "Lowest" },
      // age 60 3 + HR 55 2 = 5
      { given: { organ_insufficiency: 0, age: 60, temperature: 37, mean_arterial_pressure: 80, ph: 7.4, heart_rate: 55, respiratory_rate: 16, sodium: 140, potassium: 4, creatinine: 1, acute_renal_failure: 0, hematocrit: 40, white_blood_cell_count: 8, glasgow_coma_scale: 15, fio2: 0, pao2: 0 }, value: 5, verdict: "Low severity" },
      // creatinine 3.6, chronic: 4; PaO2 55-60 3; GCS 13 -> 2; total 9
      { given: { organ_insufficiency: 0, age: 30, temperature: 37, mean_arterial_pressure: 80, ph: 7.4, heart_rate: 80, respiratory_rate: 16, sodium: 140, potassium: 4, creatinine: 3.6, acute_renal_failure: 0, hematocrit: 40, white_blood_cell_count: 8, glasgow_coma_scale: 13, fio2: 0, pao2: 3 }, value: 9, verdict: "Low severity" },
      // same but acute: creatinine 8, so 8+3+2 = 13
      { given: { organ_insufficiency: 0, age: 30, temperature: 37, mean_arterial_pressure: 80, ph: 7.4, heart_rate: 80, respiratory_rate: 16, sodium: 140, potassium: 4, creatinine: 3.6, acute_renal_failure: 1, hematocrit: 40, white_blood_cell_count: 8, glasgow_coma_scale: 13, fio2: 0, pao2: 3 }, value: 13, verdict: "Moderate" },
      // chronic organ failure, emergency 5; age 70 5; temp 39.5 3; MAP 55 2; pH 7.2 3; HR 120 2; RR 30 1; Na 125 2; K 6.2 3;
      // creat 2.5 acute 6; Hct 25 2; WBC 25 2; GCS 10 -> 5; A-a 350-499 3; total 44
      { given: { organ_insufficiency: 1, surgery: 0, age: 70, temperature: 39.5, mean_arterial_pressure: 55, ph: 7.2, heart_rate: 120, respiratory_rate: 30, sodium: 125, potassium: 6.2, creatinine: 2.5, acute_renal_failure: 1, hematocrit: 25, white_blood_cell_count: 25, glasgow_coma_scale: 10, fio2: 1, aa_grad: 3 }, value: 44, verdict: "Highest" },
      // elective surgery with organ failure: 2 points only; others normal
      { given: { organ_insufficiency: 1, surgery: 1, age: 30, temperature: 37, mean_arterial_pressure: 80, ph: 7.4, heart_rate: 80, respiratory_rate: 16, sodium: 140, potassium: 4, creatinine: 1, acute_renal_failure: 0, hematocrit: 40, white_blood_cell_count: 8, glasgow_coma_scale: 15, fio2: 0, pao2: 0 }, value: 2, verdict: "Lowest" },
    ],
  },
  "behavioral-pain-scale": {
    source: "behavioral-pain-scale-bps-pain-assessment-intubated-patients",
    cases: [
      { given: { face: 1, limb: 1, vent: 1 }, value: 3, verdict: "No pain" },
      { given: { face: 2, limb: 1, vent: 1 }, value: 4, verdict: "Mild" },
      { given: { face: 2, limb: 2, vent: 2 }, value: 6, verdict: "unacceptable" },
      { given: { face: 4, limb: 4, vent: 4 }, value: 12, verdict: "Maximum" },
    ],
  },
  "blast-lung-injury-score": {
    source: "blast-lung-injury-severity-score",
    cases: [
      { given: { ratio: 0, chest: 0, bronchial: 0 }, value: 0, verdict: "Mild" },
      { given: { ratio: 1, chest: 1, bronchial: 1 }, value: 3, verdict: "Moderate" },
      { given: { ratio: 2, chest: 2, bronchial: 0 }, value: 4, verdict: "Moderate" },
      { given: { ratio: 2, chest: 2, bronchial: 1 }, value: 5, verdict: "Severe" },
    ],
  },
  "cahp-score": {
    source: "cahp-cardiac-arrest-hospital-prognosis-score",
    cases: [
      // 1.1×50 = 55; home 24; non-shockable 27; 2.8×5 = 14; 0.8×20 = 16; 585 − 77×7.1 = 38.3; adrenaline 27; total 201.3
      { given: { age: 60, setting: 24, shockable: 27, collapse: 5, rosc: 20, ph: 7.1, epi: 27 }, value: 201, verdict: "High" },
      // 1.1×40 = 44; 0; 0; 2.8×2 = 5.6; 0.8×10 = 8; 585 − 77×7.35 = 19.05; 0; total 76.65
      { given: { age: 50, setting: 0, shockable: 0, collapse: 2, rosc: 10, ph: 7.35, epi: 0 }, value: 77, verdict: "Low" },
      // 1.1×60 = 66; 24; 27; 2.8×3 = 8.4; 0.8×15 = 12; 585 − 77×7.2 = 30.6; 0; total 168
      { given: { age: 70, setting: 24, shockable: 27, collapse: 3, rosc: 15, ph: 7.2, epi: 0 }, value: 168, verdict: "Moderate" },
    ],
  },
  "cart-score": {
    source: "cart-cardiac-arrest-risk-triage-score",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Lower" },
      // 8 + 4 + 4 + 4 = 20
      { given: { rr: 8, hr: 4, bp: 4, age: 4 }, value: 20, verdict: "Lower" },
      // 15 + 0 + 6 + 0 = 21
      { given: { rr: 15, hr: 0, bp: 6, age: 0 }, value: 21, verdict: "High" },
      // 22 + 13 + 13 + 9 = 57
      { given: { rr: 22, hr: 13, bp: 13, age: 9 }, value: 57, verdict: "High" },
    ],
  },
  "cheops-pain-scale": {
    source: "childrens-hospital-eastern-ontario-pain-scale-cheops-post-op-pediatric-pain",
    deviates: "Cry, torso, wound and leg options are worded in my own terms. Points per option are unchanged.",
    cases: [
      // 1 + 0 + 0 + 1 + 1 + 1 = 4
      { given: { cry: 1, face: 0, verbal: 0, torso: 1, touch: 1, legs: 1 }, value: 4, verdict: "No pain" },
      // 2 + 0 + 0 + 1 + 1 + 1 = 5
      { given: { cry: 2, face: 0, verbal: 0, torso: 1, touch: 1, legs: 1 }, value: 5, verdict: "Pain likely" },
      // 3 + 2 + 2 + 2 + 2 + 2 = 13
      { given: { cry: 3, face: 2, verbal: 2, torso: 2, touch: 2, legs: 2 }, value: 13, verdict: "Pain likely" },
    ],
  },
  cpot: {
    source: "critical-care-pain-observation-tool-cpot",
    cases: [
      { given: { intubated: 0, vocal: 0, face: 0, body: 0, muscle: 0 }, value: 0, verdict: "Little" },
      // 1 + 1 + 0 + 0 = 2
      { given: { intubated: 1, vent: 1, face: 1, body: 0, muscle: 0 }, value: 2, verdict: "Little" },
      // 1 + 1 + 1 + 0 = 3
      { given: { intubated: 1, vent: 1, face: 1, body: 1, muscle: 0 }, value: 3, verdict: "unacceptable" },
      // voice 2 + face 2 + body 2 + muscle 2 = 8
      { given: { intubated: 0, vocal: 2, face: 2, body: 2, muscle: 2 }, value: 8, verdict: "unacceptable" },
    ],
  },
  "ett-depth-tidal-volume": {
    source: "endotracheal-tube-ett-depth-tidal-volume-calculator",
    cases: [
      // depth 0.1×170 + 4 = 21.0; IBW 50 + 2.3×(170/2.54 − 60) = 65.94; ×6 = 395.6; ×8 = 527.5
      { given: { height: 170, gender: 1 }, value: 21, verdict: "21", rows: [["Ideal body weight", "65.9 kg"], ["Tidal volume at 6 mL/kg", "396 mL"], ["Tidal volume at 8 mL/kg", "527 mL"]] },
      // depth 20.0; IBW 45.5 + 2.3×(160/2.54 − 60) = 52.38; ×6 = 314.3; ×8 = 419.1
      { given: { height: 160, gender: 0 }, value: 20, verdict: "20", rows: [["Ideal body weight", "52.4 kg"], ["Tidal volume at 6 mL/kg", "314 mL"], ["Tidal volume at 8 mL/kg", "419 mL"]] },
      // 0.1×150 + 4 = 19.0, below 152.4 cm so a caution
      { given: { height: 150, gender: 0 }, value: 19, verdict: "19" },
    ],
  },
  "flacc-scale": {
    source: "face-legs-activity-cry-consolability-flacc-scale",
    cases: [
      { given: {}, value: 0, verdict: "Relaxed" },
      { given: { q1: 1, q2: 1, q3: 1 }, value: 3, verdict: "Mild" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1 }, value: 4, verdict: "Moderate" },
      { given: { q1: 2, q2: 2, q3: 2 }, value: 6, verdict: "Moderate" },
      { given: { q1: 2, q2: 2, q3: 2, q4: 1 }, value: 7, verdict: "Severe" },
    ],
  },
  "hacor-score": {
    source: "hacor-score",
    cases: [
      { given: {}, value: 0, verdict: "Lower" },
      // GCS 13-14 2 + pH 7.25-7.29 3 = 5
      { given: { gcs: 2, ph: 3 }, value: 5, verdict: "Lower" },
      // heart rate 1 + pH 2 + GCS 2 + respiratory rate 1 = 6
      { given: { hr: 1, ph: 2, gcs: 2, resp: 1 }, value: 6, verdict: "High" },
      // 1 + 4 + 10 + 6 + 4 = 25
      { given: { hr: 1, ph: 4, gcs: 10, pao2: 6, resp: 4 }, value: 25, verdict: "High" },
    ],
  },
  "pf-ratio": {
    source: "horowitz-index-lung-function-p-f-ratio",
    cases: [
      // 90 ÷ 0.21 = 428.6
      { given: { pa: 90, fi: 21 }, value: 429, verdict: "Above" },
      // 63 ÷ 0.21 = 300
      { given: { pa: 63, fi: 21 }, value: 300, verdict: "Mild" },
      // 80 ÷ 0.40 = 200
      { given: { pa: 80, fi: 40 }, value: 200, verdict: "Moderate" },
      // 60 ÷ 0.40 = 150
      { given: { pa: 60, fi: 40 }, value: 150, verdict: "Moderate" },
      // 100 ÷ 1.0 = 100
      { given: { pa: 100, fi: 100 }, value: 100, verdict: "Severe" },
    ],
  },
  "hope-score": {
    source: "hypothermia-outcome-prediction-after-ecls-hope-score",
    cases: [
      // female, no asphyxia, 30 y, K 4 (log2 2), CPR 120 (log2 6.9069), 24 °C
      // 2.44 − 0.573 − 4.14 − 3.9577 + 22.488 − 14.2272 = 2.030; e^x/(1+e^x) = 88.4%
      { given: { sex: 0, asp: 0, age: 30, k: 4, cpr: 120, temp: 24 }, value: 88.4, verdict: "10% or more" },
      // male, asphyxia, 60 y, K 6 (2.58496), CPR 60 (5.90689), 20 °C
      // 2.44 − 1.55 − 1.95 − 1.146 − 5.3509 − 3.3847 + 18.74 − 9.88 = −2.0815; 11.1%
      { given: { sex: 1, asp: 1, age: 60, k: 6, cpr: 60, temp: 20 }, value: 11.1, verdict: "10% or more" },
      // male, asphyxia, 70 y, K 8 (3), CPR 120, 18 °C
      // 2.44 − 1.55 − 1.95 − 1.337 − 6.21 − 3.9577 + 16.866 − 8.0028 = −3.7015; 2.4%
      { given: { sex: 1, asp: 1, age: 70, k: 8, cpr: 120, temp: 18 }, value: 2.4, verdict: "below 10%" },
    ],
  },
  "lips-score": {
    source: "lung-injury-prediction-score-lips",
    cases: [
      { given: {}, value: 0, verdict: "Lower" },
      // shock 2 + aspiration 2 = 4
      { given: { one: 2, two: 2 }, value: 4, verdict: "Lower" },
      // shock 2 + pneumonia 1.5 + alcohol 1 = 4.5
      { given: { one: 2, four: 1.5, fifteen: 1 }, value: 4.5, verdict: "Higher" },
      // sepsis 1 + pneumonia 1.5 + brain injury 2 − diabetes 1 = 3.5
      { given: { three: 1, four: 1.5, ten: 2, twentythree: -1 }, value: 3.5, verdict: "Lower" },
      // same without diabetes = 4.5
      { given: { three: 1, four: 1.5, ten: 2 }, value: 4.5, verdict: "Higher" },
    ],
  },
  "macocha-score": {
    source: "macocha-score",
    cases: [
      { given: {}, value: 0, verdict: "No predictor" },
      // Mallampati 5
      { given: { mal: 5 }, value: 5, verdict: "more likely" },
      // sleep apnoea 2 + coma 1 = 3
      { given: { osa: 2, coma: 1 }, value: 3, verdict: "more likely" },
      // 5 + 2 + 1 + 1 + 1 + 1 + 1 = 12
      { given: { mal: 5, osa: 2, spine: 1, open: 1, coma: 1, o2: 1, doc: 1 }, value: 12, verdict: "more likely" },
    ],
  },
};

export default cases;
