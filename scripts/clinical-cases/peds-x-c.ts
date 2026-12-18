import type { Cases } from "./types";

const cases: Cases = {
  "pediatric-trauma-score": {
    source: "pediatric-trauma-score-pts",
    cases: [
      { given: { weight: -1, airway: -1, bp: 1, cns: 1, skeletal: 1, wounds: -1 }, value: 0, verdict: "Critical" },
      { given: { weight: 1, airway: 1, bp: 2, cns: 1, skeletal: 2, wounds: 1 }, value: 8, verdict: "Significant" },
      { given: { weight: 2, airway: 2, bp: 2, cns: 1, skeletal: 2, wounds: 2 }, value: 11, verdict: "Minor" },
    ],
  },
  "rochester-criteria": {
    source: "rochester-criteria-febrile-infants",
    deviates: "Uses <=10 urine WBC/hpf and <=5 stool WBC/hpf per Jaskiewicz 1994 rather than <10 and <5 in reference.",
    cases: [
      { given: { general: 0, infection: 1 }, value: "Not low risk", verdict: "Not low risk" },
      {
        given: { general: 1, infection: 1, gestation: 1, antibiotics: 1, hyperbilirubinemia: 1, hospitalization: 1, illness: 1, mother: 1, wbc: 1, neutrophils: 1, urinewbc: 1, diarrhea: 0 },
        value: "Not low risk",
        verdict: "Not low risk",
      },
      {
        given: { general: 1, infection: 1, gestation: 1, antibiotics: 1, hyperbilirubinemia: 1, hospitalization: 1, illness: 1, mother: 1, wbc: 1, neutrophils: 1, urinewbc: 1, diarrhea: 1 },
        value: "Low risk",
        verdict: "Low risk",
      },
    ],
  },
  "step-by-step-febrile-infant": {
    source: "step-step-approach-febrile-infants",
    cases: [
      { given: { ill: 1 }, value: "High risk", verdict: "High risk" },
      { given: { ill: 0, age: 1 }, value: "High risk", verdict: "High risk" },
      { given: { ill: 0, age: 0, leuk: 0, pct: 1 }, value: "Intermediate", verdict: "Intermediate" },
      { given: { ill: 0, age: 0, leuk: 0, pct: 0, crp: 0 }, value: "Low risk", verdict: "Low risk" },
    ],
  },
  "surgical-apgar-score": {
    source: "surgical-apgar-score-sas-postoperative-risk",
    cases: [
      { given: { estimated_blood_loss: 0, lowest_mean_arterial_pressure: 1, lowest_heart_rate: 1 }, value: 2, verdict: "High" },
      { given: { estimated_blood_loss: 1, lowest_mean_arterial_pressure: 2, lowest_heart_rate: 3 }, value: 6, verdict: "Moderate-to-high" },
      { given: { estimated_blood_loss: 2, lowest_mean_arterial_pressure: 2, lowest_heart_rate: 4 }, value: 8, verdict: "Low-to-moderate" },
      { given: { estimated_blood_loss: 3, lowest_mean_arterial_pressure: 3, lowest_heart_rate: 4 }, value: 10, verdict: "Minimal" },
    ],
  },
  "mfmu-vbac-calculator": {
    source: "vaginal-birth-after-cesarean-vbac",
    cases: [
      // w = -5.952 - 0.023*30 - 0.024*70 + 0.056*165 = 0.918; 100/(1+e^-0.918) = 71.46% -> 71.5%
      { given: { age: 30, weight: 70, height: 165, arrest: 0, history: 0, hypertension: 0 }, value: 71.5, verdict: "71.5%" },
      // w = -5.952 - 0.023*35 - 0.024*90 + 0.056*160 - 0.597 - 0.966 = -1.520; 100/(1+e^1.52) = 17.95% -> 17.9%
      { given: { age: 35, weight: 90, height: 160, arrest: 1, history: 0, hypertension: 1 }, value: 17.9, verdict: "17.9%" },
      // w = -5.952 - 0.023*28 - 0.024*65 + 0.056*170 + 1.869 = 3.233; 100/(1+e^-3.233) = 96.21% -> 96.2%
      { given: { age: 28, weight: 65, height: 170, arrest: 0, history: 2, hypertension: 0 }, value: 96.2, verdict: "96.2%" },
    ],
  },
};

export default cases;
