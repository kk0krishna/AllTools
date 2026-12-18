import type { Cases } from "./types";

const cases: Cases = {
  "imwg-multiple-myeloma-criteria": {
    source: "multiple-myeloma-diagnostic-criteria",
    deviates: "Fixed truncated renal hint (<40 mL/min or Cr >2 mg/dL); added sFLC >=100 mg/L and MRI lesion >=5 mm conditions from Rajkumar 2014.",
    cases: [
      {
        given: { a: 1, c1: 1 },
        value: "Criteria met",
        verdict: "Meets IMWG criteria",
        rows: [
          ["Core plasma cell criterion", "Met"],
          ["Myeloma-defining events", "1 CRAB, 0 biomarkers"],
        ],
      },
      {
        given: { b: 1, d2: 1 },
        value: "Criteria met",
        verdict: "Meets IMWG criteria",
        rows: [
          ["Core plasma cell criterion", "Met"],
          ["Myeloma-defining events", "0 CRAB, 1 biomarker"],
        ],
      },
      { given: { a: 1 }, value: "Criteria not met", verdict: "without a myeloma-defining event" },
      { given: { c3: 1 }, value: "Criteria not met", verdict: "without clonal plasma cell confirmation" },
      { given: {}, value: "Criteria not met", verdict: "are not met" },
    ],
  },
  "multiple-myeloma-iss": {
    source: "multiple-myeloma-international-staging-system-iss",
    deviates: "Aligned Stage III β2-microglobulin label to >=5.5 mg/L per Greipp 2005 (reference input said >5.4); removed unrelated Durie-Salmon 1975 primary reference.",
    cases: [
      { given: { micro: 1, alb: 2 }, value: "Stage I", verdict: "62 months" },
      { given: { micro: 1, alb: 1 }, value: "Stage II", verdict: "44 months" },
      { given: { micro: 2, alb: 2 }, value: "Stage II", verdict: "44 months" },
      { given: { micro: 3, alb: 2 }, value: "Stage III", verdict: "29 months" },
    ],
  },
  "imwg-myeloma-response-criteria": {
    source: "multiple-myeloma-response-criteria",
    deviates: "Made stringent CR (two) conditional on CR (one); separated non-percentage progression items (nine, ten) from 25% rise heading; noted 2016 >11 mg/dL calcium threshold.",
    cases: [
      { given: { one: 1, two: 1, nine: 1 }, value: "PD", verdict: "Relapse from complete response" },
      { given: { one: 1, two: 1 }, value: "sCR", verdict: "Stringent complete response" },
      { given: { one: 1 }, value: "CR", verdict: "Complete response" },
      { given: { three: 1 }, value: "VGPR", verdict: "Very good partial response" },
      { given: { four: 1 }, value: "PR", verdict: "Partial response" },
      { given: { five: 1 }, value: "PD", verdict: "Progressive disease" },
      { given: { three: 1, nine: 1 }, value: "PD", verdict: "Progressive disease" },
      { given: {}, value: "SD", verdict: "Stable disease" },
    ],
  },
  "nccn-ipi-dlbcl": {
    source: "national-comprehensive-cancer-network-international-prognostic-index-nccn-ipi",
    deviates: "Corrected extranodal site criterion from '>1 extranodal site' (reference) to involvement of any of bone marrow, CNS, liver/GI tract, or lung per Zhou 2014.",
    cases: [
      { given: { age: 1 }, value: 1, verdict: "Low risk" },
      { given: { age: 1, site: 1 }, value: 2, verdict: "Low-intermediate risk" },
      { given: { age: 2, ldh: 1, ecog: 1 }, value: 4, verdict: "High-intermediate risk" },
      { given: { age: 3, ldh: 2, ann: 1 }, value: 6, verdict: "High risk" },
    ],
  },
  "prevail-prostate-cancer-survival": {
    source: "prevail-model-prostate-cancer-survival",
    deviates: "Fixed Eur Urol 2020 citation from 9(6) to 78(3):347-357; individual 1- to 5-year survival probabilities not computed as published only via visual nomograms.",
    cases: [
      // (ln(10)+2.3026)*9.52244917 + (275.9-36)*0.1543483 + (4.9-4.2)*16.0447656796 + (16.8-13.8)*7.7519235 = 43.8526 + 37.0282 + 11.2313 + 23.2558 = 115.3679 -> 115.4
      {
        given: { treat: 0, psa: 10, time: 36, alb: 4.2, hemo: 13.8, nlr: 0, ldh: 0, pain: 0, bone: 0, alp: 0, spread: 0 },
        value: 115.4,
        verdict: "PREVAIL nomogram score calculated",
      },
      // (ln(1)+2.3026)*9.52244917 + 200*0.1543483 + 0 + 2*7.7519235 + 17.613 + 12.2248 = 21.9264 + 30.8697 + 15.5038 + 17.613 + 12.2248 = 98.1377 -> 98.1
      {
        given: { treat: 0, psa: 1, time: 75.9, alb: 4.9, hemo: 14.8, nlr: 1, ldh: 0, pain: 1, bone: 0, alp: 0, spread: 0 },
        value: 98.1,
        verdict: "PREVAIL nomogram score calculated",
      },
      // 18.1376 + (ln(100)+2.3026)*9.52244917 + 260*0.1543483 + 2*16.0447656796 + 7*7.7519235 + 110.55695 = 18.1376 + 65.7789 + 40.1306 + 32.0895 + 54.2635 + 110.5570 = 320.9570 -> 321
      {
        given: { treat: 1, psa: 100, time: 15.9, alb: 2.9, hemo: 9.8, nlr: 1, ldh: 1, pain: 1, bone: 1, alp: 1, spread: 1 },
        value: 321,
        verdict: "PREVAIL nomogram score calculated",
      },
    ],
  },
  "prognostic-index-cancer": {
    source: "prognostic-index-cancer-outcomes",
    deviates: "Added missing interpretation bands and median overall survival figures from Kasymjanova 2010 (reference interpretation was blank).",
    cases: [
      { given: { crp: 0, wbc: 0 }, value: 0, verdict: "Score 0" },
      { given: { crp: 1, wbc: 0 }, value: 1, verdict: "Score 1" },
      { given: { crp: 1, wbc: 1 }, value: 2, verdict: "Score 2" },
    ],
  },
};

export default cases;
