import type { Cases } from "./types";

const cases: Cases = {
  "improve-bleeding-risk-score": {
    source: "improve-bleeding-risk-score",
    deviates: "Platelet, kidney and age items are shown as questions with the same point values. Active cancer and liver failure labels shortened.",
    cases: [
      { given: { age: 0, gender: 0 }, value: 0, verdict: "No added" },
      // 1.5 + 2.5 + 2 = 6, just under the cut-off
      { given: { age: 1.5, gender: 0, gfr: 2.5, cancer: 2 }, value: 6, verdict: "No added" },
      // 1.5 + 1 (male) + 4.5 = 7
      { given: { age: 1.5, gender: 1, ulcer: 4.5 }, value: 7, verdict: "Raised" },
      // 1.5 + 1 + 1 + 2 + 2 = 7.5
      { given: { age: 1.5, gender: 1, gfr: 1, cancer: 2, rd: 2 }, value: 7.5, verdict: "Raised" },
    ],
  },
  "improve-vte-risk-score": {
    source: "improve-risk-score-venous-thromboembolism-vte",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // 2 + 2 = 4
      { given: { thrombophilia: 2, paralysis: 2 }, value: 4, verdict: "Moderate to high" },
      // 3 + 2 + 1 = 6
      { given: { vte: 3, cancer: 2, age: 1 }, value: 6, verdict: "High risk" },
      { given: { vte: 3 }, value: 3, verdict: "Raised risk" },
    ],
  },
  "improve-dd-vte-risk-score": {
    source: "improvedd-risk-score-venous-thromboembolism-vte",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // 2 + 2 = 4
      { given: { ddimer: 2, cancer: 2 }, value: 4, verdict: "Higher risk" },
      // 2 + 3 + 2 + 1 = 8
      { given: { ddimer: 2, vte: 3, cancer: 2, age: 1 }, value: 8, verdict: "High risk" },
    ],
  },
  "khorana-score": {
    source: "khorana-risk-score-venous-thromboembolism-cancer-patients",
    cases: [
      { given: { ca: 0 }, value: 0, verdict: "Low risk" },
      // lung 1 + low haemoglobin 1 = 2
      { given: { ca: 1, hb: 1 }, value: 2, verdict: "Intermediate" },
      // pancreas 2 + platelets 1 = 3
      { given: { ca: 2, plt: 1 }, value: 3, verdict: "High risk" },
      { given: { ca: 2, plt: 1, hb: 1, leuk: 1, bmi: 1 }, value: 6, verdict: "High risk" },
    ],
  },
  "michigan-picc-risk-score": {
    source: "michigan-risk-score-picc-related-thrombosis",
    cases: [
      { given: {}, value: 0, verdict: "Class I" },
      // 2 lumens 1 + other catheter 1 = 2
      { given: { num_pic: 1, cvc: 1 }, value: 2, verdict: "Class II" },
      // earlier VTE over 30 days 2 + 2 lumens 1 = 3
      { given: { vte_hx: 2, num_pic: 1 }, value: 3, verdict: "Class III" },
      // 2 + 3 = 5
      { given: { vte_hx: 2, ca: 3 }, value: 5, verdict: "Class IV" },
    ],
  },
  "orbit-bleeding-score": {
    source: "orbit-bleeding-risk-score-atrial-fibrillation",
    deviates: "The two sex-specific anaemia questions stay as separate ids; sex itself adds no points.",
    cases: [
      { given: { sex: 0, hemo1: 0 }, value: 0, verdict: "Low" },
      // anaemia 2 + age 1 = 3
      { given: { sex: 1, hemo2: 2, age: 1 }, value: 3, verdict: "Medium" },
      // anaemia 2 + bleeding 2 = 4
      { given: { sex: 0, hemo1: 2, history: 2 }, value: 4, verdict: "High" },
      // 2 + 1 + 2 + 1 + 1 = 7
      { given: { sex: 1, hemo2: 2, age: 1, history: 2, gfr: 1, treatment: 1 }, value: 7, verdict: "High" },
    ],
  },
  "padua-score": {
    source: "padua-prediction-score-risk-vte",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // 1 + 1 + 1 = 3
      { given: { age: 1, hf: 1, bmi: 1 }, value: 3, verdict: "Low risk" },
      // 2 + 1 + 1 = 4
      { given: { ts: 2, age: 1, bmi: 1 }, value: 4, verdict: "High risk" },
      { given: { ca: 3, mobile: 3 }, value: 6, verdict: "High risk" },
    ],
  },
  "perc-rule": {
    source: "perc-rule-pulmonary-embolism",
    deviates: "Questions start unanswered rather than on No, so a skipped item cannot pass the rule.",
    cases: [
      { given: { age: 0, hr: 0, o2: 0, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "Rule met" },
      { given: { age: 1, hr: 0, o2: 0, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "Rule not met", verdict: "1 finding present" },
      { given: { age: 1, hr: 1, o2: 1, leg_swelling: 0, hemoptysis: 0, trauma: 0, dvt_pe_history: 0, estrogen: 0 }, value: "Rule not met", verdict: "3 findings present" },
    ],
  },
  "pesi-score": {
    source: "pulmonary-embolism-severity-index-pesi",
    deviates: "Age is typed in and counts as its own points. Class V is above 125; the reference text printed 125 or more, which overlaps class IV.",
    cases: [
      // 40 + 0 = 40
      { given: { age: 40, sex: 0 }, value: 40, verdict: "Class I" },
      // 65 + 0 = 65, top of class I
      { given: { age: 65, sex: 0 }, value: 65, verdict: "Class I" },
      // 56 + 10 = 66
      { given: { age: 56, sex: 10 }, value: 66, verdict: "Class II" },
      // 76 + 10 = 86
      { given: { age: 76, sex: 10 }, value: 86, verdict: "Class III" },
      // 75 + 10 + 30 + 10 = 125
      { given: { age: 75, sex: 10, cancer: 30, heart_failure: 10 }, value: 125, verdict: "Class IV" },
      // 76 + 10 + 30 + 10 = 126
      { given: { age: 76, sex: 10, cancer: 30, heart_failure: 10 }, value: 126, verdict: "Class V" },
    ],
  },
  "simplified-pesi": {
    source: "simplified-pesi-pulmonary-embolism-severity-index",
    deviates: "Items are yes or no questions on the abnormal finding, with the same points.",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { age_80: 1 }, value: 1, verdict: "High risk" },
      { given: { cancer: 1, heart_rate_110: 1, o2_saturation_90: 1 }, value: 3, verdict: "High risk" },
    ],
  },
};

export default cases;
