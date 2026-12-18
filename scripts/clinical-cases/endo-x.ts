import type { Cases } from "./types";

// Reference patient: every centred term is zero (age 60, systolic 120, total cholesterol 6 mmol/L, HDL 1.3 mmol/L,
// diagnosis at 50, HbA1c 31 mmol/mol, eGFR e^4.5). Cholesterol is typed in mg/dL and HbA1c in %.
const centred = { age: 60, smoking: 0, sbp: 120, diabetes: 1, tc: 6 * 38.67, hdl: 1.3 * 38.67, age_diab: 50, a1c: 31 / 10.929 + 2.15, egfr: Math.exp(4.5) };

const cases: Cases = {
  "score2-diabetes": {
    source: "score2-diabetes",
    deviates: "Cholesterol is typed in mg/dL and HbA1c in %, and converted inside; a No answer for diabetes gives a not-applicable message because the model is for people with diabetes.",
    cases: [
      // male: x = 0.6457 (diabetes term only). e^x = 1.9073. 1 - 0.9605^1.9073 = 7.40%.
      // ln(-ln(1-0.0740)) = ln(0.07687) = -2.5657; low region: -0.5699 + 0.7476 x -2.5657 = -2.4880; 1 - exp(-e^-2.4880) = 1 - exp(-0.08308) = 7.97%
      { given: { ...centred, sex: 0, region: 1 }, value: 8, rows: [["Before regional calibration", "7.4%"]] },
      // same man, moderate region: -0.1565 + 0.8009 x -2.5657 = -2.2114; 1 - exp(-0.10955) = 10.38%
      { given: { ...centred, sex: 0, region: 2 }, value: 10.4 },
      // woman: x = 0.8096, e^x = 2.2470; 1 - 0.9776^2.2470 = 4.96%. ln(0.050905) = -2.9778;
      // high region: 0.5710 + 0.9369 x -2.9778 = -2.2189; 1 - exp(-0.10873) = 10.30%
      { given: { ...centred, sex: 1, region: 3 }, value: 10.3, rows: [["Before regional calibration", "5%"]] },
      // man aged 65: cage = 1. x = 0.5368 + 0.6457 - 0.0983 = 1.0842, e^x = 2.9571; 1 - 0.9605^2.9571 = 11.23%
      // ln(0.119174) = -2.1272; moderate region: -0.1565 + 0.8009 x -2.1272 = -1.8602; 1 - exp(-0.15565) = 14.41%
      { given: { ...centred, age: 65, sex: 0, region: 2 }, value: 14.4, rows: [["Before regional calibration", "11.2%"]] },
      { given: { sex: 0, age: 60, smoking: 0, sbp: 120, diabetes: 0, tc: 230, hdl: 50, a1c: 5.5, egfr: 90, region: 1 }, value: "Not applicable" },
      { given: { ...centred, age: 65, age_diab: 66, sex: 0, region: 1 }, value: "Check age" },
    ],
  },
  "estimated-average-glucose": {
    source: "estimated-average-glucose-eag-hba1c",
    cases: [
      // 28.7 x 7 - 46.7 = 154.2; 154.2 / 18.016 = 8.56
      { given: { hemoglobin_a1c: 7 }, value: 154, rows: [["In mmol/L", "8.6 mmol/L"]] },
      // 28.7 x 8 - 46.7 = 182.9; 182.9 / 18.016 = 10.15
      { given: { hemoglobin_a1c: 8 }, value: 183, rows: [["In mmol/L", "10.2 mmol/L"]] },
      // 28.7 x 5.5 - 46.7 = 111.15; 6.17
      { given: { hemoglobin_a1c: 5.5 }, value: 111, rows: [["In mmol/L", "6.2 mmol/L"]] },
      // 28.7 x 12 - 46.7 = 297.7; 16.52
      { given: { hemoglobin_a1c: 12 }, value: 298, rows: [["In mmol/L", "16.5 mmol/L"]] },
    ],
  },
  "homa-ir": {
    source: "homa-ir-homeostatic-model-assessment-insulin-resistance",
    cases: [
      // 10 x 90 / 405 = 2.222
      { given: { insulin: 10, glucose: 90 }, value: 2.22, verdict: "Below" },
      // 12 x 100 / 405 = 2.963
      { given: { insulin: 12, glucose: 100 }, value: 2.96, verdict: "At or above" },
      // 10.125 x 100 / 405 = 2.5 exactly
      { given: { insulin: 10.125, glucose: 100 }, value: 2.5, verdict: "At or above" },
    ],
  },
  "burch-wartofsky-score": {
    source: "burch-wartofsky-point-scale-bwps-thyrotoxicosis",
    cases: [
      { given: { temp: 0, cns: 0, gihep: 0, tachy: 0, chf: 0, afib: 0, precip: 0 }, value: 0, verdict: "unlikely" },
      // 10 + 10 + 5
      { given: { temp: 10, cns: 10, gihep: 0, tachy: 5, chf: 0, afib: 0, precip: 0 }, value: 25, verdict: "impending" },
      // 30 + 10
      { given: { temp: 30, cns: 10, gihep: 0, tachy: 0, chf: 0, afib: 0, precip: 0 }, value: 40, verdict: "impending" },
      // 30 + 10 + 5
      { given: { temp: 30, cns: 10, gihep: 0, tachy: 5, chf: 0, afib: 0, precip: 0 }, value: 45, verdict: "Highly suggestive" },
      // 30 + 30 + 20 + 25 + 15 + 10 + 10 = 140
      { given: { temp: 30, cns: 30, gihep: 20, tachy: 25, chf: 15, afib: 10, precip: 10 }, value: 140, verdict: "Highly suggestive" },
    ],
  },
  findrisc: {
    source: "findrisc-finnish-diabetes-risk-score",
    cases: [
      { given: { gender: 0, age: 0 }, value: 0, verdict: "Very low" },
      // man: BMI 25-29.9 1 + inactive 2 = 3
      { given: { gender: 1, age: 0, bmi: 1, physical: 2 }, value: 3, verdict: "Very low" },
      // woman: age 45-54 2 + BMI 1 + waist 80-88 cm 3 + inactive 2 = 8
      { given: { gender: 0, age: 2, bmi: 1, waistW: 3, physical: 2 }, value: 8, verdict: "Low" },
      // man: 2 + 3 + 4 = 9
      { given: { gender: 1, age: 2, bmi: 3, waistM: 4 }, value: 9, verdict: "Moderate" },
      // man: age 55-64 3 + 3 + 4 + medicine 2 + no daily vegetables 1 = 13
      { given: { gender: 1, age: 3, bmi: 3, waistM: 4, bpmed: 2, daily: 1 }, value: 13, verdict: "High" },
      // woman: 4 + 3 + 4 + 2 + 5 + 2 + 1 + 5 = 26
      { given: { gender: 0, age: 4, bmi: 3, waistW: 4, bpmed: 2, glucose: 5, physical: 2, daily: 1, famhx: 5 }, value: 26, verdict: "Very high" },
    ],
  },
  "hypoglycemia-risk-score": {
    source: "hypoglycemia-risk-score",
    cases: [
      // 3 or more past hypoglycaemia visits is always high
      { given: { hypoglycemia: 2 }, value: "High risk", verdict: "Over 5%" },
      // 1 or 2 past visits with insulin
      { given: { hypoglycemia: 1, emergencydept: 0, insulin: 1, sulfonylurea: 0, kidney: 0, age: 0 }, value: "High risk" },
      // 1 or 2 past visits without insulin
      { given: { hypoglycemia: 1, emergencydept: 0, insulin: 0, sulfonylurea: 0, kidney: 0, age: 0 }, value: "Intermediate risk", verdict: "About 1 to 5%" },
      // no past visits, no insulin, no sulfonylurea
      { given: { hypoglycemia: 0, emergencydept: 1, insulin: 0, sulfonylurea: 0, kidney: 1, age: 1 }, value: "Low risk", verdict: "Under 1%" },
      // sulfonylurea, under 77, no severe kidney disease
      { given: { hypoglycemia: 0, emergencydept: 0, insulin: 0, sulfonylurea: 1, kidney: 0, age: 0 }, value: "Low risk" },
      // sulfonylurea but aged 77 or over
      { given: { hypoglycemia: 0, emergencydept: 0, insulin: 0, sulfonylurea: 1, kidney: 0, age: 1 }, value: "Intermediate risk" },
      // insulin, under 77, fewer than 2 emergency visits
      { given: { hypoglycemia: 0, emergencydept: 0, insulin: 1, sulfonylurea: 0, kidney: 1, age: 0 }, value: "Low risk" },
      // insulin with 2 or more emergency visits
      { given: { hypoglycemia: 0, emergencydept: 1, insulin: 1, sulfonylurea: 0, kidney: 0, age: 0 }, value: "Intermediate risk" },
    ],
  },
};

export default cases;
