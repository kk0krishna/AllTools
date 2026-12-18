import type { Cases } from "./types";

const cases: Cases = {
  "gail-breast-cancer-risk": {
    source: "gail-model-breast-cancer-risk",
    deviates: "Reference omits the formula; race- and age-specific BCRAT baseline hazard tables could not be confirmed, so absolute risks are not computed.",
    cases: [
      {
        given: { userCurrentAge: 45, userMenarcheAge: 2, userFirstLiveBirthAge: 3, userFirstDegreeRel: 1, userHadBiopsy: 1, userRace: 0 },
        value: "Not computed",
        verdict: "NCI BCRAT hazard tables",
        rows: [
          ["Age", "45 years"],
          ["Model population", "White"],
          ["Chemoprevention threshold", "5-year risk >1.7%"],
        ],
      },
      {
        given: { userCurrentAge: 52, userMenarcheAge: 1, userFirstLiveBirthAge: 0, userFirstDegreeRel: 2, userHadBiopsy: 2, userHyperPlasia: 2, userRace: 3, asianSubRace: 3 },
        value: "Not computed",
        rows: [
          ["Age", "52 years"],
          ["Model population", "Asian-American"],
          ["Chemoprevention threshold", "5-year risk >1.7%"],
          ["Atypical hyperplasia", "Present (markedly raises risk)"],
        ],
      },
      {
        given: { userCurrentAge: 60, userMenarcheAge: 3, userFirstLiveBirthAge: 2, userFirstDegreeRel: 3, userHadBiopsy: 1, userRace: 2, hispanicSubRace: 4 },
        value: "Not computed",
        rows: [
          ["Age", "60 years"],
          ["Model population", "Hispanic"],
          ["Chemoprevention threshold", "5-year risk >1.7%"],
        ],
      },
    ],
  },
  "galad-score": {
    source: "galad-model-hepatocellular-carcinoma-hcc",
    cases: [
      // -10.08 + 0.09*40 + 1.67*0 + 2.34*log10(10) + 0.04*5 + 1.33*log10(1) = -10.08 + 3.60 + 2.34 + 0.20 = -3.94
      { given: { gender: 0, age: 40, afpl3: 5, afp: 10, dcp: 1 }, value: -3.94, verdict: "Low HCC likelihood" },
      // -10.08 + 0.09*50 + 0 + 2.34*2 + 0.04*5 + 0 = -0.70; 100/(1+exp(0.70)) = 33.18% -> 33.2%
      { given: { gender: 0, age: 50, afpl3: 5, afp: 100, dcp: 1 }, value: -0.7, verdict: "Borderline score", rows: [["Concurrent HCC probability", "33.2%"]] },
      // -10.08 + 0.09*60 + 1.67*1 + 2.34*1 + 0.04*10 + 1.33*1 = -10.08 + 5.40 + 1.67 + 2.34 + 0.40 + 1.33 = 1.06
      { given: { gender: 1, age: 60, afpl3: 10, afp: 10, dcp: 10 }, value: 1.06, verdict: "Elevated score" },
      // Zero AFP is outside log10 domain
      { given: { gender: 1, age: 19, afpl3: 8, afp: 0, dcp: 231376 }, value: "Invalid", verdict: "greater than zero" },
    ],
  },
  "gipss-myelofibrosis": {
    source: "genetically-inspired-prognostic-scoring-system-gipss-primary-myelofibrosis-pmf",
    cases: [
      { given: { q1: 0, q2: 0, q3: 0, q4: 0, q5: 0 }, value: 0, verdict: "Low risk" },
      { given: { q1: 0, q2: 1, q3: 0, q4: 0, q5: 0 }, value: 1, verdict: "Intermediate-1 risk" },
      { given: { q1: 2, q2: 0, q3: 0, q4: 0, q5: 0 }, value: 2, verdict: "Intermediate-2 risk" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 0, q5: 0 }, value: 3, verdict: "High risk" },
    ],
  },
  "gi-gpa": {
    source: "graded-prognostic-assessment-for-gastrointestinal-cancer-gigpa",
    deviates: "Uses Sperduto 2019 median survivals for 1.5-2 (7 months) and 2.5-3 (11 months); reference listed 9 and 12 months.",
    cases: [
      // 0.5 + 0 + 0 + 0.5 = 1
      { given: { age: 0.5, kps: 0, em: 0, num: 0.5 }, value: 1, verdict: "Poor prognosis" },
      // 0 + 1 + 0.5 + 0 = 1.5
      { given: { age: 0, kps: 1, em: 0.5, num: 0 }, value: 1.5, verdict: "Intermediate-poor prognosis" },
      // 0 + 2 + 0.5 + 0.5 = 3
      { given: { age: 0, kps: 2, em: 0.5, num: 0.5 }, value: 3, verdict: "Intermediate-good prognosis" },
      // 0.5 + 2 + 0.5 + 1 = 4
      { given: { age: 0.5, kps: 2, em: 0.5, num: 1 }, value: 4, verdict: "Favourable prognosis" },
    ],
  },
  "hfa-icos-anthracycline-risk": {
    source: "hfa-icos-baseline-cardio-oncology-risk-assessment-anthracycline-chemotherapy",
    cases: [
      // 1 medium-1 point (hypertension) = Low
      { given: { k: 1 }, value: "Low", verdict: "Low baseline" },
      // LVEF 50-54% (2 medium points) = Medium
      { given: { e: 1 }, value: "Medium", verdict: "Medium baseline" },
      // LVEF 50-54% (2) + age 65-79 (2) + hypertension (1) = 5 medium points = High
      { given: { e: 1, i: 1, k: 1 }, value: "High", verdict: "High baseline" },
      // Prior left chest radiotherapy (1 high factor) = High
      { given: { o: 1 }, value: "High", verdict: "High baseline" },
      // Heart failure / cardiomyopathy (1 very high factor) = Very high
      { given: { a: 1 }, value: "Very high", verdict: "Very high baseline" },
    ],
  },
};

export default cases;
