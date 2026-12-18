import type { Cases } from "./types";

const cases: Cases = {
  "ucsf-capra-score": {
    source: "ucsf-capra-score-prostate-cancer-risk",
    deviates: "Fixed overlapping PSA boundaries (6.1-10, 10.1-20, 20.1-30) and reversed 95% confidence intervals",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { age: 1, psa: 1 }, value: 2, verdict: "Low risk" },
      { given: { age: 1, psa: 2 }, value: 3, verdict: "Intermediate risk" },
      { given: { age: 1, psa: 3, biopsy: 1 }, value: 5, verdict: "Intermediate risk" },
      { given: { age: 1, psa: 2, gleason: 3 }, value: 6, verdict: "High risk" },
      { given: { age: 1, psa: 4, gleason: 3, stage: 1, biopsy: 1 }, value: 10, verdict: "High risk" },
    ],
  },
  "who-polycythemia-vera-criteria": {
    source: "world-health-organization-who-diagnostic-criteria-polycythemia-vera",
    cases: [
      { given: { major1: 1, major2: 1, major3: 1 }, value: "Met", verdict: "are met" },
      { given: { major1: 1, major2: 1, minor: 1 }, value: "Met", verdict: "are met" },
      { given: { major1: 1, major3: 1, minor: 1 }, value: "Possible exception", verdict: "exception" },
      { given: { major1: 1 }, value: "Not met", verdict: "not met" },
    ],
  },
  "who-systemic-mastocytosis-criteria": {
    source: "world-health-organization-who-diagnostic-criteria-systemic-mastocytosis",
    cases: [
      { given: { major: 1, minor1: 1 }, value: "Met", verdict: "are met" },
      { given: { minor1: 1, minor2: 1, minor3: 1 }, value: "Met", verdict: "are met" },
      { given: { major: 1 }, value: "Not met", verdict: "not met" },
      { given: { minor1: 1, minor2: 1 }, value: "Not met", verdict: "not met" },
    ],
  },
  "isth-ssc-bat-score": {
    source: "isth-ssc-bleeding-assessment-tool",
    deviates: "Used criteria kind so age/sex selectors do not display as points; hid menorrhagia and PPH for adult males; fixed Muscle/Joint/CNS option typos",
    cases: [
      { given: { age: 1, q1: 2 }, value: 2, verdict: "Within typical" },
      { given: { age: 1, q1: 2, q2: 1 }, value: 3, verdict: "Abnormal" },
      { given: { age: 0, sex: 0, q1: 2, q4: 1 }, value: 3, verdict: "Within typical" },
      { given: { age: 0, sex: 0, q1: 2, q11: 2 }, value: 4, verdict: "Abnormal" },
      { given: { age: 0, sex: 1, q9: 3, q10: 2 }, value: 5, verdict: "Within typical" },
      { given: { age: 0, sex: 1, q9: 3, q10: 3 }, value: 6, verdict: "Abnormal" },
    ],
  },
  "scorma-index": {
    source: "scoring-mastocytosis-scorma-index",
    cases: [
      // 10 / 5 + 5 * (1 + 0 + 1 + 0) + 2 * (2 + 0 + 0 + 3 + 0) / 5 = 2 + 10 + 2 = 14
      {
        given: { a: 10, b: 1, c: 0, d: 1, e: 0, f: 2, g: 0, h: 0, i: 3, j: 0 },
        value: 14,
        verdict: "SCORMA severity index",
        rows: [
          ["Extent (A ÷ 5)", "2 (max 20)"],
          ["Intensity (5 × B)", "10 (max 60)"],
          ["Symptoms (2C ÷ 5)", "2 (max 20)"],
        ],
      },
      // 35 / 5 + 5 * (2 + 1 + 2 + 1) + 2 * (5 + 4 + 1 + 6 + 2) / 5 = 7 + 30 + 7.2 = 44.2
      {
        given: { a: 35, b: 2, c: 1, d: 2, e: 1, f: 5, g: 4, h: 1, i: 6, j: 2 },
        value: 44.2,
        verdict: "SCORMA severity index",
      },
      // 100 / 5 + 5 * 12 + 2 * 50 / 5 = 20 + 60 + 20 = 100
      {
        given: { a: 100, b: 3, c: 3, d: 3, e: 3, f: 10, g: 10, h: 10, i: 10, j: 10 },
        value: 100,
        verdict: "SCORMA severity index",
      },
    ],
  },
};

export default cases;
