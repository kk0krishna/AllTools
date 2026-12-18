import type { Cases } from "./types";

const cases: Cases = {
  "breast-cancer-brain-metastasis-nomogram": {
    source: "nomogram-breast-cancer-brain-metastasis",
    cases: [
      // age 50: 55, grade 3: 25, HER2+: 60, delay 5 months: 73, more than one site: 35. 55+25+60+73+35 = 248
      { given: { age: 50, grade: 25, receptor: 60, delay: 5, sites: 35 }, value: 248, verdict: "about 38%" },
      // age 70: 34, delay 100 months: 0, everything else 0
      { given: { age: 70, grade: 0, receptor: 0, delay: 100, sites: 0 }, value: 34, verdict: "below 4%" },
      // age 30: 77, 25, 60, delay 12: 70, 35. 77+25+60+70+35 = 267
      { given: { age: 30, grade: 25, receptor: 60, delay: 12, sites: 35 }, value: 267, verdict: "about 47%" },
      // age 45: 55, grade 3: 25, delay 92 or more: 0. 55+25 = 80, lowest score of the 4% band
      { given: { age: 45, grade: 25, receptor: 0, delay: 100, sites: 0 }, value: 80, verdict: "about 4%" },
    ],
  },
  "tash-score": {
    source: "tash-score-trauma-associated-severe-hemorrhage",
    cases: [
      // 0 points: 1 / (1 + e^4.9) = 1 / 135.29 = 0.7%
      { given: { sex: 0, hemoglobin: 0, base_excess: 0, systolic_bp: 0, heart_rate: 0 }, value: 0, verdict: "unlikely", rows: [["Chance of massive transfusion", "0.7%"]] },
      // 1 + 4 + 4 = 9
      { given: { sex: 1, hemoglobin: 4, base_excess: 0, systolic_bp: 4, heart_rate: 0 }, value: 9, verdict: "unlikely" },
      // male 1 + Hb<10 4 + BE<-2 1 + SBP<100 4 = 10; x = 3 - 4.9 = -1.9; 1/(1+e^1.9) = 1/7.686 = 13.0%
      { given: { sex: 1, hemoglobin: 4, base_excess: 1, systolic_bp: 4, heart_rate: 0 }, value: 10, verdict: "Intermediate", rows: [["Chance of massive transfusion", "13%"]] },
      // 1 + 6 + 3 + 4 + 2 = 16; x = 4.8 - 4.9 = -0.1; 1/(1+e^0.1) = 47.5%
      { given: { sex: 1, hemoglobin: 6, base_excess: 3, systolic_bp: 4, heart_rate: 2 }, value: 16, verdict: "likely", rows: [["Chance of massive transfusion", "47.5%"]] },
      // 1 + 8 + 4 + 4 + 2 + 3 + 6 + 3 = 31; x = 9.3 - 4.9 = 4.4; 1/(1+e^-4.4) = 98.8%
      { given: { sex: 1, hemoglobin: 8, base_excess: 4, systolic_bp: 4, heart_rate: 2, fast: 3, pelvic_fracture: 6, femur_fracture: 3 }, value: 31, rows: [["Chance of massive transfusion", "98.8%"]] },
    ],
  },
  "tdn-grade": {
    source: "therapy-disability-neurology-tdn-grade",
    cases: [
      { given: { therapy: 0, d1: 0, neuro: 0 }, value: "Grade I" },
      { given: { therapy: 1, d1: 0, neuro: 0 }, value: "Grade II" },
      // new deficit alone gives at least grade II
      { given: { therapy: 0, d1: 0, neuro: 1 }, value: "Grade II" },
      // walking limited (D3) outranks no treatment (T1)
      { given: { therapy: 0, d1: 1, d2: 1, d3: 0, neuro: 0 }, value: "Grade III" },
      // walking not limited (D2 answered No) stops the disability questions at grade II
      { given: { therapy: 0, d1: 1, d2: 0, neuro: 0 }, value: "Grade II" },
      // procedure T3, bedridden D4, deficit N2: highest is 4
      { given: { therapy: 2, d1: 1, d2: 1, d3: 1, neuro: 1 }, value: "Grade IV" },
      { given: { therapy: 3, d1: 0, neuro: 0 }, value: "Grade IV" },
      { given: { therapy: 4 }, value: "Grade V" },
    ],
  },
  "thrive-score": {
    source: "thrive-score-stroke-outcome",
    deviates: "Added the field evt (endovascular treatment), which the reference formula uses but does not ask for.",
    cases: [
      // age 70: 1, NIHSS 15: 2, hypertension 1 = 4. No LVO, CDS1: x = 4.942 - 2.45 - 2.85 - 0.105 = -0.463; p = 1/(1+e^0.463) = 38.6%
      { given: { age: 70, nihss: 15, ht: 1 }, value: 4, verdict: "Intermediate", rows: [["Chance of a good outcome (mRS 0 to 2 at 90 days)", "39%"]] },
      // score 0. x = 4.942 - 1.75 - 0.95 = 2.242; p = 1/(1+e^-2.242) = 90.4%
      { given: { age: 50, nihss: 5 }, value: 0, verdict: "Low", rows: [["Chance of a good outcome (mRS 0 to 2 at 90 days)", "90%"]] },
      // age 75: 1, NIHSS 18: 2, ht + af: 2 = 5. LVO, ASPECTS 8, EVT, CDS2:
      // x = 1.828 - 2.325 - 1.746 - 0.419 + 0.848 + 1.224 = -0.590; p = 1/(1+e^0.59) = 35.7%
      { given: { age: 75, nihss: 18, ht: 1, af: 1, lvo: 1, aspects: 8, evt: 1 }, value: 5, verdict: "Intermediate", rows: [["Chance of a good outcome (mRS 0 to 2 at 90 days)", "36%"]] },
      // 2 + 4 + 3 = 9. LVO, ASPECTS unknown, no EVT, CDS3:
      // x = 2.864 - 2.125 - 2.332 - 1.665 = -3.258; p = 1/(1+e^3.258) = 3.7%
      { given: { age: 85, nihss: 22, ht: 1, db: 1, af: 1, lvo: 1, aspects: -1, evt: 0 }, value: 9, verdict: "High", rows: [["Chance of a good outcome (mRS 0 to 2 at 90 days)", "4%"]] },
    ],
  },
  "alteplase-stroke-dose": {
    source: "tpa-tissue-plasminogen-activator-dosing-stroke-calculator",
    cases: [
      // 0.9 x 70 = 63; bolus 6.3; infusion 56.7; 100 - 63 = 37
      { given: { weight: 70 }, value: 63, rows: [["Bolus over 1 minute", "6.3 mg"], ["Infusion over 60 minutes", "56.7 mg"], ["Left over from a 100 mg vial", "37 mg"]] },
      // 0.9 x 100 = 90; bolus 9; infusion 81; 100 - 90 = 10
      { given: { weight: 100 }, value: 90, rows: [["Bolus over 1 minute", "9 mg"], ["Infusion over 60 minutes", "81 mg"], ["Left over from a 100 mg vial", "10 mg"]] },
      // 0.9 x 120 = 108, capped at 90
      { given: { weight: 120 }, value: 90, rows: [["Bolus over 1 minute", "9 mg"]] },
    ],
  },
  "sudbury-vertigo-risk-score": {
    source: "sudbury-vertigo-risk-score",
    cases: [
      { given: { male: 0, age: 0 }, value: 0, verdict: "Low" },
      // male 1 + hypertension 3 = 4
      { given: { male: 1, age: 0, hypertension: 3 }, value: 4, verdict: "Low" },
      // age 1 + diabetes 1 + hypertension 3 = 5
      { given: { male: 0, age: 1, diabetes: 1, hypertension: 3 }, value: 5, verdict: "Moderate" },
      // hypertension 3 + motor or sensory 5 = 8
      { given: { male: 0, age: 0, hypertension: 3, motor_sensory: 5 }, value: 8, verdict: "Moderate" },
      // male 1 + 3 + 5 = 9
      { given: { male: 1, age: 0, hypertension: 3, motor_sensory: 5 }, value: 9, verdict: "High" },
      // cerebellar 6 - BPPV 5 = 1
      { given: { male: 0, age: 0, cerebellar: 6, bppv: -5 }, value: 1, verdict: "Low" },
    ],
  },
  "dragon-score": {
    source: "dragon-score-post-tpa-stroke-outcome",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Score 0 to 1" },
      // age 65 to 79: 1, prestroke mRS: 1
      { given: { age: 1, mrs_prestroke: 1 }, value: 2, verdict: "Score 2" },
      // age 1 + glucose 1 + late treatment 1
      { given: { age: 1, glucose: 1, treatment_onset: 1 }, value: 3, verdict: "Score 3" },
      // age 1 + CT sign 1 + glucose 1 + late 1
      { given: { age: 1, cerebral_artery: 1, glucose: 1, treatment_onset: 1 }, value: 4, verdict: "Score 4" },
      // age 2 + CT 2 + prestroke 1 + glucose 1 + NIHSS 10-15: 2
      { given: { age: 2, cerebral_artery: 2, mrs_prestroke: 1, glucose: 1, baseline_nihss: 2 }, value: 8, verdict: "Score 8" },
      // 2 + 2 + 1 + 1 + 1 + 3
      { given: { age: 2, cerebral_artery: 2, mrs_prestroke: 1, glucose: 1, treatment_onset: 1, baseline_nihss: 3 }, value: 10, verdict: "Score 9 to 10" },
    ],
  },
  "bjh-dysphagia-screen": {
    source: "barnes-jewish-hospital-stroke-dysphagia-screen",
    cases: [
      { given: { facial: 1 }, value: "Refer" },
      { given: { glasgow_coma_scale_13: 1 }, value: "Refer" },
      { given: {}, value: "Water test" },
      { given: { aspiration_signs: 1 }, value: "Refer" },
      { given: { aspiration_signs: 0 }, value: "Passed" },
    ],
  },
  "pre-score-endovascular": {
    source: "pittsburgh-response-endovascular-therapy-pre-score",
    cases: [
      // 70 + 2 x 15 - 10 x 8 = 20
      { given: { age: 70, nih: 15, asp: 8 }, value: 20, verdict: "Likely to benefit" },
      // 69 + 40 - 60 = 49
      { given: { age: 69, nih: 20, asp: 6 }, value: 49, verdict: "Likely to benefit" },
      // 70 + 40 - 60 = 50
      { given: { age: 70, nih: 20, asp: 6 }, value: 50, verdict: "Not likely" },
      // 80 + 40 - 30 = 90
      { given: { age: 80, nih: 20, asp: 3 }, value: 90, verdict: "Not likely" },
      // 40 + 10 - 100 = -50, below the studied range
      { given: { age: 40, nih: 5, asp: 10 }, value: -50, verdict: "Likely to benefit" },
    ],
  },
};

export default cases;
