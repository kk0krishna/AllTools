import type { Cases } from "./types";

const cases: Cases = {
  "possum-surgical-risk": {
    source: "possum-operative-morbidity-mortality-risk",
    deviates: "Atrial fibrillation scores 4, not 2 as in the reference (original publication). BUN is typed in mg/dL and converted to urea in mmol/L. Mortality uses P-POSSUM as headline.",
    cases: [
      // Physiology: 1 point for each of 12 items = 12 (BUN 14 mg/dL = 5.0 mmol/L urea). Operative: 1 x 6 = 6.
      // P-POSSUM x = -9.065 + 0.1692 * 12 + 0.155 * 6 = -6.1046 -> 0.22%. POSSUM mortality x = -4.52 -> 1.08%; morbidity x = -2.85 -> 5.47%
      {
        given: { age: 50, card: 1, resp: 1, sbp: 120, pulse: 70, gcs: 15, hb: 14, wbc: 7, bun: 14, na: 140, k: 4, ekg: 1, opsev: 1, proc: 1, bloodloss: 50, soil: 1, malig: 1, mode: 1 },
        value: 0.2,
        verdict: "Low",
        rows: [["Physiological score", "12"], ["Operative severity score", "6"], ["POSSUM predicted mortality", "1.1%"], ["POSSUM predicted morbidity", "5.5%"]],
      },
      // Physiology: 4 + 4 + 4 + 4 + 4 + 2 + 4 + 2 + 4 (urea 10.7) + 2 + 2 + 4 (AF) = 40. Operative: 4 x 6 = 24.
      // P-POSSUM x = -9.065 + 6.768 + 3.72 = 1.423 -> 80.6%. POSSUM mortality x = -7.04 + 5.2 + 3.84 = 2.0 -> 88.1%
      {
        given: { age: 75, card: 4, resp: 4, sbp: 95, pulse: 110, gcs: 13, hb: 10.5, wbc: 12, bun: 30, na: 133, k: 3.3, ekg: 4, opsev: 4, proc: 4, bloodloss: 600, soil: 4, malig: 4, mode: 4 },
        value: 80.6,
        verdict: "Very high",
        rows: [["Physiological score", "40"], ["Operative severity score", "24"], ["POSSUM predicted mortality", "88.1%"], ["POSSUM predicted morbidity", "99.4%"]],
      },
      // Physiology 22: age 65 (2) + 2 + 2 + SBP 105 (2) + pulse 90 (2) + GCS 14 (2) + Hb 12.0 (2) + WBC 11 (2) + urea 7.1 (1) + Na 134 (2) + K 5.2 (2) + ECG normal (1) = 22
      // Operative 13: 2 + 1 + blood loss 300 (2) + 2 + 2 + 4. P-POSSUM x = -9.065 + 3.7224 + 2.015 = -3.3276 -> 3.46%
      {
        given: { age: 65, card: 2, resp: 2, sbp: 105, pulse: 90, gcs: 14, hb: 12, wbc: 11, bun: 20, na: 134, k: 5.2, ekg: 1, opsev: 2, proc: 1, bloodloss: 300, soil: 2, malig: 2, mode: 4 },
        value: 3.5,
        verdict: "Low",
        rows: [["Physiological score", "22"], ["Operative severity score", "13"], ["POSSUM predicted mortality", "10.9%"], ["POSSUM predicted morbidity", "52%"]],
      },
    ],
  },
  "primacy-pediatric-hcm-hazard": {
    source: "precision-medicine-cardiomyopathy-primacy-score",
    deviates: "Only the two categorical risk factors are included. The full 5-year probability model is not published in the reference, so the measurement and genotype fields are left out.",
    cases: [
      { given: { hx_nsvt: 0, hx_syncope: 0 }, value: 1, verdict: "Neither" },
      // 2.87 rounded to one decimal
      { given: { hx_nsvt: 1, hx_syncope: 0 }, value: 2.9, verdict: "non-sustained VT" },
      { given: { hx_nsvt: 0, hx_syncope: 1 }, value: 7.4, verdict: "unexplained syncope" },
      // 2.87 * 7.40 = 21.238
      { given: { hx_nsvt: 1, hx_syncope: 1 }, value: 21.2, verdict: "and" },
    ],
  },
  "prevent-cvd-risk": {
    source: "predicting-risk-cardiovascular-disease-events-prevent",
    deviates: "Model option 3 (SDI, US ZIP code) is dropped and Full becomes uACR plus HbA1c (value 4). Cholesterol and eGFR use mg/dL and mL/min/1.73 m2 as first units. Only 10-year estimates are given.",
    cases: [
      // Published PREVENT example: woman 50, TC 200, HDL 45, SBP 160, eGFR 90, BMI 25, no other factors: total CVD 4.8%, ASCVD 3.2%, HF 1.5%
      // total CVD base female: x = -3.3077 + 0.7939 * -0.5 + ... (all terms from the table in the reference) -> 4.8%
      {
        given: { model: 0, sex: 0, age: 50, tc: 200, hdl: 45, sbp: 160, egfr: 90, bmi: 25 },
        value: 4.8,
        verdict: "3% to under 5%",
        rows: [["ASCVD (heart attack and stroke)", "3.2%"], ["Heart failure", "1.5%"], ["Coronary heart disease", "1.5%"], ["Stroke", "1.8%"]],
      },
      // Man 65, TC 220, HDL 40, SBP 140, diabetes, smoker, eGFR 50, treated, statin, BMI 32 (hand-worked from the coefficient tables)
      {
        given: { model: 0, sex: 1, age: 65, tc: 220, hdl: 40, sbp: 140, diabetes: 1, smoker: 1, egfr: 50, htn_med: 1, statin: 1, bmi: 32 },
        value: 36.2,
        verdict: "5% or higher",
        rows: [["ASCVD (heart attack and stroke)", "23.5%"], ["Heart failure", "23.5%"], ["Coronary heart disease", "15.1%"], ["Stroke", "11.6%"]],
      },
      // uACR model: woman 60, ACR 150 mg/g
      {
        given: { model: 1, sex: 0, age: 60, tc: 210, hdl: 55, sbp: 125, diabetes: 1, egfr: 70, htn_med: 1, bmi: 29, acr: 150 },
        value: 17.7,
        rows: [["ASCVD (heart attack and stroke)", "9.9%"], ["Heart failure", "10.5%"]],
      },
      // Both optional results, man 55
      {
        given: { model: 4, sex: 1, age: 55, tc: 190, hdl: 50, sbp: 118, egfr: 95, bmi: 27, acr: 20, a1c: 5.6 },
        value: 4.3,
        verdict: "under 3%",
        rows: [["ASCVD (heart attack and stroke)", "2.8%"]],
      },
      // HbA1c model with diabetes: woman 45, HbA1c 7.2
      { given: { model: 2, sex: 0, age: 45, tc: 180, hdl: 60, sbp: 105, diabetes: 1, egfr: 100, bmi: 35, a1c: 7.2 }, value: 2.5, verdict: "under 3%" },
      // BMI 42 is outside the heart failure range, other outcomes still shown
      {
        given: { model: 0, sex: 1, age: 70, tc: 200, hdl: 50, sbp: 150, egfr: 60, bmi: 42 },
        value: 15.9,
        rows: [["Heart failure", "Not estimated: BMI outside 18.5 to 39.9"], ["ASCVD (heart attack and stroke)", "10.3%"]],
      },
    ],
  },
  "seattle-heart-failure-score": {
    source: "seattle-heart-failure-model",
    deviates: "Survival percentages are not given (conversion not confirmed) and the ACE inhibitor coefficient could not be confirmed, so it is not scored. Device choices are coded 0 to 3 because the log hazard ratios cannot be option values. Dose inputs are in mg per day and weight in kg.",
    cases: [
      // dose 40 / 80 = 0.5. Terms: 6 ln1.09 + ln1.089 + 2 ln1.6 + (100/30) ln1.03 + ln1.354 + 11 ln0.877 + 0.5 ln1.178 + ln0.63 + ln0.66
      // + 0 + (100/180) ln2.206 + 3 ln1.124 + 5 ln0.897 + 6 ln1.064 = 0.5171 + 0.0853 + 0.9400 + 0.0985 + 0.3031 - 1.4411 + 0.0817 - 0.4620 - 0.4155 + 0.4390 + 0.3481 - 0.5400 + 0.3736 = 0.32
      {
        given: { age: 60, sex: 1, nyha: 2, ef: 30, isch: 1, sbp: 110, fur: 40, tor: 0, but: 0, met: 0, hctz: 0, wt: 80, allo: 0, stat: 1, acei: 0, bb: 1, arb: 0, diur: 0, dev: 0, na: 138, tchol: 180, hb: 13, lymph: 25, uric: 6 },
        value: 0.32,
        rows: [["Diuretic dose", "0.5 mg/kg furosemide equivalent"], ["Relative hazard e^score", "1.38"]],
      },
      // Sick patient: allopurinol, ARB, K-sparing, ICD (ln 0.73), furosemide 80 mg at 70 kg = 1.14 mg/kg, Na 130 (8 x ln 1.05)
      {
        given: { age: 75, sex: 0, nyha: 3, ef: 20, isch: 0, sbp: 100, fur: 80, tor: 0, but: 0, met: 0, hctz: 0, wt: 70, allo: 1, stat: 0, acei: 0, bb: 0, arb: 1, diur: 1, dev: 2, na: 130, tchol: 140, hb: 11, lymph: 15, uric: 9 },
        value: 2.52,
        rows: [["Diuretic dose", "1.14 mg/kg furosemide equivalent"], ["Relative hazard e^score", "12.48"]],
      },
      // Limits: SBP 170 -> 160, Na 142 -> 138, lymphocytes 50 -> 47, uric acid 3.0 -> 3.4, Hb 17 above 16, BiV ICD (ln0.79 + ln0.73 = -0.5504)
      // Terms: 0.4309 + 0.0853 + 0.4700 + 0.0657 - 2.0999 + 0.4373 - 0.5504 + 0.3596 + 0.2899 - 1.0218 + 0.2109 = -1.3225
      // dose = (0 + 2 * 40 + 0 + 40 * 2 + 3.2 * 25) / 90 = 240 / 90 = 2.67
      {
        given: { age: 50, sex: 1, nyha: 1, ef: 45, isch: 0, sbp: 170, fur: 0, tor: 40, but: 0, met: 2, hctz: 25, wt: 90, allo: 0, stat: 0, acei: 0, bb: 0, arb: 0, diur: 0, dev: 3, na: 142, tchol: 220, hb: 17, lymph: 50, uric: 3 },
        value: -1.32,
        rows: [["Diuretic dose", "2.67 mg/kg furosemide equivalent"], ["Relative hazard e^score", "0.27"]],
      },
      // Same patient with a biventricular pacemaker only: -0.7721 (no device) + ln0.79 (-0.2357) = -1.0078
      {
        given: { age: 50, sex: 1, nyha: 1, ef: 45, isch: 0, sbp: 170, fur: 0, tor: 40, but: 0, met: 2, hctz: 25, wt: 90, allo: 0, stat: 0, acei: 0, bb: 0, arb: 0, diur: 0, dev: 1, na: 142, tchol: 220, hb: 17, lymph: 50, uric: 3 },
        value: -1.01,
        rows: [["Relative hazard e^score", "0.36"]],
      },
    ],
  },
  "timi-risk-index": {
    source: "timi-risk-index",
    cases: [
      // 80 * (60 / 10)^2 / 120 = 80 * 36 / 120 = 24
      { given: { heart_rate: 80, age: 60, systolic_blood_pressure: 120 }, value: 24 },
      // 100 * 7.5^2 / 90 = 5625 / 90 = 62.5
      { given: { heart_rate: 100, age: 75, systolic_blood_pressure: 90 }, value: 62.5 },
      // 70 * 16 / 130 = 8.615
      { given: { heart_rate: 70, age: 40, systolic_blood_pressure: 130 }, value: 8.6 },
    ],
  },
  "t-macs-risk-bands": {
    source: "troponin-manchester-acute-coronary-syndromes-t-macs-decision-aid",
    deviates: "The logistic equation is not in the reference text and could not be confirmed, so the calculator takes the probability from the official tool and returns its band.",
    cases: [
      { given: { probability: 1.9 }, value: "Very low", verdict: "ruled out" },
      { given: { probability: 2 }, value: "Low" },
      { given: { probability: 4.9 }, value: "Low" },
      { given: { probability: 5 }, value: "Moderate" },
      { given: { probability: 94.9 }, value: "Moderate" },
      { given: { probability: 95 }, value: "High", verdict: "ruled in" },
    ],
  },
  "vancouver-chest-pain-rule": {
    source: "vancouver-chest-pain-rule",
    deviates: "Steps two and three only appear when the earlier steps allow them, and no question starts on No. Yes/No options are 0 and 1 as in the reference.",
    cases: [
      { given: { abnormal_ecg: 1, troponin: 0, acs_nitrate_use: 0 }, value: "Standard work-up", verdict: "Not eligible" },
      { given: { abnormal_ecg: 0, troponin: 1, acs_nitrate_use: 0 }, value: "Standard work-up" },
      { given: { abnormal_ecg: 0, troponin: 0, acs_nitrate_use: 1 }, value: "Standard work-up" },
      { given: { abnormal_ecg: 0, troponin: 0, acs_nitrate_use: 0, palpation: 1 }, value: "Early discharge", verdict: "early discharge" },
      { given: { abnormal_ecg: 0, troponin: 0, acs_nitrate_use: 0, palpation: 0, age_50: 0, pain_radiate: 0 }, value: "Early discharge" },
      { given: { abnormal_ecg: 0, troponin: 0, acs_nitrate_use: 0, palpation: 0, age_50: 1, pain_radiate: 0 }, value: "Standard work-up", verdict: "Not low risk" },
      { given: { abnormal_ecg: 0, troponin: 0, acs_nitrate_use: 0, palpation: 0, age_50: 0, pain_radiate: 1 }, value: "Standard work-up" },
    ],
  },
  "vacs-cci-score": {
    source: "veterans-aging-cohort-study-charlson-comorbidity-index-vacs-cci",
    deviates: "Result is the 0 to 100 index only. The reference gives no conversion to a mortality percentage. Kidney, cancer and liver options use Charlson weights as values, as in the reference.",
    cases: [
      // Healthy 50-year-old man at the reference centres (Hb 14, FIB-4 1, eGFR 90, albumin 4, WBC 4, BMI 25): x = 0.20496 - 0.00601 - 0.38614 = -0.18719
      // index = (-0.18719 + 2.5390222) / 10.6663937 * 100 = 22.0
      {
        given: { sex: 0, age: 50, nonmeta: 0, hgb: 14, fib4: 1, egfr: 90, albumin: 4, wbc: 4, bmi: 25 },
        value: 22,
        rows: [["Charlson comorbidity points", "0"]],
      },
      // Woman 72 with hepatitis C, heart failure, COPD, diabetes without complications and mild-moderate kidney disease: Charlson 4, 65-79 column of row 3+
      {
        given: { sex: 1, age: 72, nonmeta: 0, hgb: 11, fib4: 2.5, egfr: 45, albumin: 3.2, wbc: 9, bmi: 22, hepc: 1, chf: 1, copd: 1, diabetes: 1, kd: 1 },
        value: 62.7,
        rows: [["Charlson comorbidity points", "4"]],
      },
      // Limits: eGFR 160 -> 150, albumin 5.5 -> 5, WBC 3 stays, BMI 55 -> 50, age 85 in the 80+ column
      {
        given: { sex: 0, age: 85, nonmeta: 0, hgb: 16, fib4: 1, egfr: 160, albumin: 5.5, wbc: 3, bmi: 55, mi: 1, chf: 1, pvd: 1, dementia: 1, diabetes: 2, kd: 3, cancer: 6, ld: 3 },
        value: 86.9,
        rows: [["Charlson comorbidity points", "18"]],
      },
      { given: { sex: 0, age: 70, nonmeta: 2 }, value: "Not applicable" },
    ],
  },
  "pcp-hf-risk": {
    source: "pooled-cohort-equations-prevent-heart-failure-pcp-hf-risk-score",
    cases: [
      // White man 55, BMI 27, SBP 120 untreated, glucose 100 untreated, TC 200, HDL 50, QRS 90: sum 171.577, mean 171.5; 1 - 0.98752^exp(0.077) = 1.3%
      { given: { sex: 0, race: 0, age: 55, bmi: 27, sbp: 120, glu: 100, tc: 200, hdl: 50, qrs: 90 }, value: 1.3 },
      // White woman 65, smoker, treated BP and glucose: sum 103.503, mean 99.73; 1 - 0.99348^exp(3.773) = 24.8%
      { given: { sex: 1, race: 0, age: 65, smoker: 1, bmi: 30, htn: 1, sbp: 140, dm: 1, glu: 130, tc: 210, hdl: 45, qrs: 100 }, value: 24.8 },
      // Black man 60: sum 31.011, mean 28.73 -> 15.5%
      { given: { sex: 0, race: 1, age: 60, smoker: 1, bmi: 28, htn: 1, sbp: 150, glu: 105, tc: 190, hdl: 40, qrs: 110 }, value: 15.5 },
      // Black woman 50: sum 236.288, mean 233.9 -> 7.8%
      { given: { sex: 1, race: 1, age: 50, bmi: 34, htn: 1, sbp: 135, dm: 1, glu: 120, tc: 200, hdl: 55, qrs: 95 }, value: 7.8 },
    ],
  },
  "adhere-risk-tree": {
    source: "acute-decompensated-heart-failure-national-registry-adhere-algorithm",
    deviates: "Questions start unanswered, and the creatinine question is required when it appears. Mortality is quoted only for the lowest (2.1%) and highest (21.9%) groups, the figures confirmed in the abstract.",
    cases: [
      { given: { bun: 0, sbp: 0 }, value: "Low risk", verdict: "Lowest" },
      { given: { bun: 1, sbp: 0 }, value: "Intermediate risk" },
      { given: { bun: 0, sbp: 1 }, value: "Intermediate risk" },
      { given: { bun: 1, sbp: 1, cr: 0 }, value: "Intermediate risk" },
      { given: { bun: 1, sbp: 1, cr: 1 }, value: "High risk", verdict: "Highest" },
    ],
  },
  "care-cardiac-anesthesia-risk": {
    source: "cardiac-anesthesia-risk-evaluation-score-care",
    cases: [
      { given: { care: 1 }, value: "CARE 1", verdict: "lowest" },
      { given: { care: 2 }, value: "CARE 2" },
      { given: { care: 3, e: 0 }, value: "CARE 3" },
      { given: { care: 3, e: 1 }, value: "CARE 3E" },
      { given: { care: 5, e: 1 }, value: "CARE 5E", verdict: "highest" },
    ],
  },
};

export default cases;
