import type { Cases } from "./types";

const cases: Cases = {
  "fib-4-index": {
    source: "fibrosis-4-fib-4-index-liver-fibrosis",
    cases: [
      // (30 × 20) ÷ (250 × √25) = 600 ÷ 1250 = 0.48
      { given: { age: 30, ast: 20, alt: 25, plt: 250 }, value: 0.48, verdict: "Low" },
      // (58 × 25) ÷ (100 × √100) = 1450 ÷ 1000 = 1.45, which is not below 1.45
      { given: { age: 58, ast: 25, alt: 100, plt: 100 }, value: 1.45, verdict: "Indeterminate" },
      // (50 × 40) ÷ (200 × √40) = 2000 ÷ 1264.91 = 1.58
      { given: { age: 50, ast: 40, alt: 40, plt: 200 }, value: 1.58, verdict: "Indeterminate" },
      // (65 × 100) ÷ (200 × √100) = 6500 ÷ 2000 = 3.25, which is not above 3.25
      { given: { age: 65, ast: 100, alt: 100, plt: 200 }, value: 3.25, verdict: "Indeterminate", rows: [["Age note", "From 65 years a lower cut-off of 2.0 is advised"]] },
      // (60 × 100) ÷ (100 × √64) = 6000 ÷ 800 = 7.5
      { given: { age: 60, ast: 100, alt: 64, plt: 100 }, value: 7.5, verdict: "High" },
    ],
  },
  "bard-score": {
    source: "bard-score-nafld-fibrosis",
    cases: [
      // ratio 20 / 40 = 0.5, no points
      { given: { ast: 20, alt: 40 }, value: 0, verdict: "Low" },
      // ratio 31 / 40 = 0.775 (0 points) + BMI 1 = 1
      { given: { ast: 31, alt: 40, bmi: 1 }, value: 1, verdict: "Low" },
      // ratio 32 / 40 = 0.8 gives 2 points
      { given: { ast: 32, alt: 40 }, value: 2, verdict: "Higher" },
      // 1 + 2 + 1
      { given: { ast: 50, alt: 40, bmi: 1, diabetes: 1 }, value: 4, verdict: "Higher" },
    ],
  },
  "r-factor-liver-injury": {
    source: "r-factor-liver-injury",
    cases: [
      // (400 ÷ 40) ÷ (120 ÷ 120) = 10
      { given: { alt: 400, alt_uln: 40, alp: 120, alp_uln: 120 }, value: 10, verdict: "Hepatocellular" },
      // (200 ÷ 40) ÷ 1 = 5, which is not above 5
      { given: { alt: 200, alt_uln: 40, alp: 120, alp_uln: 120 }, value: 5, verdict: "Mixed" },
      // (80 ÷ 40) ÷ 1 = 2
      { given: { alt: 80, alt_uln: 40, alp: 120, alp_uln: 120 }, value: 2, verdict: "Mixed" },
      // 1 ÷ (360 ÷ 120) = 0.33
      { given: { alt: 40, alt_uln: 40, alp: 360, alp_uln: 120 }, value: 0.3, verdict: "Cholestatic" },
    ],
  },
  "westley-croup-score": {
    source: "westley-croup-score",
    cases: [
      { given: {}, value: 0, verdict: "Mild" },
      { given: { chest_wall_retractions: 2 }, value: 2, verdict: "Mild" },
      // 1 + 2 = 3
      { given: { chest_wall_retractions: 1, stridor: 2 }, value: 3, verdict: "Moderate" },
      // 3 + 2 = 5
      { given: { chest_wall_retractions: 3, stridor: 2 }, value: 5, verdict: "Moderate" },
      // 3 + 2 + 1 = 6
      { given: { chest_wall_retractions: 3, stridor: 2, air_entry: 1 }, value: 6, verdict: "Severe" },
      // 3 + 2 + 4 + 2 = 11
      { given: { chest_wall_retractions: 3, stridor: 2, cyanosis: 4, air_entry: 2 }, value: 11, verdict: "Severe" },
      // 3 + 2 + 5 + 2 = 12
      { given: { chest_wall_retractions: 3, stridor: 2, cyanosis: 5, air_entry: 2 }, value: 12, verdict: "Impending" },
      // 3 + 2 + 5 + 5 + 2 = 17
      { given: { chest_wall_retractions: 3, stridor: 2, cyanosis: 5, consciousness: 5, air_entry: 2 }, value: 17, verdict: "Impending" },
    ],
  },
  "travis-criteria": {
    source: "travis-criteria",
    deviates: "Answers are coded 0 and 1 for a rule; ids and order match the reference.",
    cases: [
      { given: { stools: 2 }, value: "High risk" },
      { given: { stools: 1, crp: 1 }, value: "High risk" },
      { given: { stools: 1, crp: 0 }, value: "Lower risk" },
      { given: { stools: 0, crp: 1 }, value: "Lower risk" },
    ],
  },
  "truelove-witts-index": {
    source: "truelove-witts-severity-index-ulcerative-colitis",
    deviates: "Fever, pulse, anaemia and ESR are yes/no questions with the same 0 and 1 values; options match the reference.",
    cases: [
      { given: {}, value: "Mild" },
      // 6 or more stools and a fast pulse
      { given: { bowel: 2, hr: 1 }, value: "Severe" },
      { given: { bowel: 2, esr: 1 }, value: "Severe" },
      // 6 or more stools but no systemic sign
      { given: { bowel: 2 }, value: "Moderate" },
      { given: { bowel: 1 }, value: "Moderate" },
      // mild stool count but a fast pulse is not mild
      { given: { hr: 1 }, value: "Moderate" },
    ],
  },
  "simplified-aih-score": {
    source: "simplified-autoimmune-hepatitis-aih-score",
    deviates: "ANA or SMA has three options (negative, 1:40, 1:80 or more) as in the original paper, the reference has two. Autoantibody total capped at 2.",
    cases: [
      // autoantibodies 2 + 2 + 2 capped to 2; IgG 2 + biopsy 2 + no virus 2 = 8
      { given: { ana: 2, lkm: 2, sla: 2, igg: 2, liver: 2, hep: 2 }, value: 8, verdict: "Definite", rows: [["Autoantibody points (capped at 2)", "2"]] },
      // 2 + 1 + 2 + 2 = 7
      { given: { ana: 2, igg: 1, liver: 2, hep: 2 }, value: 7, verdict: "Definite" },
      // 1 + 1 + 2 + 2 = 6
      { given: { ana: 1, igg: 1, liver: 2, hep: 2 }, value: 6, verdict: "Probable" },
      // 0 + 1 + 1 + 2 = 4
      { given: { igg: 1, liver: 1, hep: 2 }, value: 4, verdict: "Below" },
    ],
  },
  "aih-revised-original-score": {
    source: "revised-original-score-autoimmune-hepatitis-aih",
    deviates: "Yes/no items keep the reference order (Yes first) and values.",
    cases: [
      // 2 + 0 + 0 + 0 + 3 + 1 + 2 + (-5 for no biopsy feature) = 3
      { given: { sex: 2, hepa: 3, drug: 1, alcohol: 2 }, value: 3, verdict: "Below" },
      // 2 + 2 + 3 + 3 + 3 + 1 + 2 + 3 + 1 + 1 + 2 = 23
      { given: { sex: 2, ratio: 2, serum: 3, ana: 3, hepa: 3, drug: 1, alcohol: 2, liver_int: 3, liver_lymph: 1, liver_ros: 1, other: 2 }, value: 23, verdict: "Definite" },
      // 2 + 0 + 1 + 1 + 3 + 1 + 2 + 3 = 13, before treatment
      { given: { sex: 2, serum: 1, ana: 1, hepa: 3, drug: 1, alcohol: 2, liver_int: 3 }, value: 13, verdict: "Probable", rows: [["Setting used", "Before treatment"]] },
      // 13 + other autoimmune disease 2 = 15, not above 15
      { given: { sex: 2, serum: 1, ana: 1, hepa: 3, drug: 1, alcohol: 2, liver_int: 3, other: 2 }, value: 15, verdict: "Probable" },
      // 13 + 1 (ANA 1:80 instead of 1:40) + 2 = 16
      { given: { sex: 2, serum: 1, ana: 2, hepa: 3, drug: 1, alcohol: 2, liver_int: 3, other: 2 }, value: 16, verdict: "Definite" },
      // ANA negative, other autoantibodies 2: 2 + 1 + 2 + 3 + 1 + 2 + 3 = 14
      { given: { sex: 2, serum: 1, addtl: 2, hepa: 3, drug: 1, alcohol: 2, liver_int: 3 }, value: 14, verdict: "Probable" },
      // 13 + complete response 2 = 15, after treatment (probable is 12 to 17)
      { given: { sex: 2, serum: 1, ana: 1, hepa: 3, drug: 1, alcohol: 2, liver_int: 3, resp: 2 }, value: 15, verdict: "Probable", rows: [["Setting used", "After treatment"]] },
      // 13 + relapse 3 + other 2 = 18, above 17
      { given: { sex: 2, serum: 1, ana: 1, hepa: 3, drug: 1, alcohol: 2, liver_int: 3, resp: 3, other: 2 }, value: 18, verdict: "Definite" },
    ],
  },
  "vbac-flamm-score": {
    source: "vbac-risk-score-successful-vaginal-delivery-flamm-model",
    cases: [
      { given: { vaghx: 0, eff: 0 }, value: 0, verdict: "Lower" },
      // vaginal birth after cesarean 2 + other reason 1 = 3, about 60%
      { given: { vaghx: 2, eff: 0, reason: 1 }, value: 3, verdict: "Intermediate" },
      { given: { vaghx: 4, eff: 0 }, value: 4, verdict: "Intermediate" },
      // 4 + 1 = 5
      { given: { vaghx: 4, eff: 0, reason: 1 }, value: 5, verdict: "Good" },
      // 4 + 2 (age) = 6
      { given: { vaghx: 4, eff: 0, age: 2 }, value: 6, verdict: "High" },
      // 4 + 2 + 1 = 7
      { given: { vaghx: 4, eff: 0, age: 2, dil: 1 }, value: 7, verdict: "High" },
      // 4 + 2 + 2 = 8
      { given: { vaghx: 4, eff: 2, age: 2 }, value: 8, verdict: "Very high" },
      // 2 + 4 + 1 + 2 + 1 = 10
      { given: { vaghx: 4, eff: 2, age: 2, reason: 1, dil: 1 }, value: 10, verdict: "Very high" },
    ],
  },
  "car-olt-score": {
    source: "cardiovascular-risk-in-orthotopic-liver-transplantation-car-olt",
    cases: [
      // HCC absent = 6
      { given: { sex: 0, age: 0, race: 0, workstatus: 0, educ: 0, hcc: 6 }, value: 6, verdict: "Very low" },
      // age 45 to 49 gives -6
      { given: { sex: 0, age: -6, race: 0, workstatus: 0, educ: 0, hcc: 0 }, value: -6, verdict: "Very low" },
      // 1 + 2 + 7 = 10
      { given: { sex: 1, age: 2, race: 7, workstatus: 0, educ: 0, hcc: 0 }, value: 10, verdict: "Low" },
      // 5 + 7 + 4 = 16
      { given: { sex: 0, age: 5, race: 7, workstatus: 0, educ: 0, hcc: 0, hyp: 4 }, value: 16, verdict: "Moderate" },
      // 1 + 5 + 10 + 10 + 5 = 31
      { given: { sex: 1, age: 5, race: 10, workstatus: 10, educ: 5, hcc: 0 }, value: 31, verdict: "High" },
      // 8 + 10 + 10 + 25 = 53
      { given: { sex: 0, age: 8, race: 10, workstatus: 10, educ: 0, hcc: 0, atrial_fib: 25 }, value: 53, verdict: "Very high" },
    ],
  },
  "cdai-crohns": {
    source: "crohns-disease-activity-index-cdai",
    cases: [
      // all zero, haematocrit 47 in a man, weight equal to ideal
      { given: { wt: 70, ibw: 70, sex: 1, stool: 0, abdp: 0, well: 0, hem: 47 }, value: 0, verdict: "Remission" },
      // 6 × (47 − 22) = 150, weight 1% above ideal gives -1: 149
      { given: { wt: 101, ibw: 100, sex: 1, stool: 0, abdp: 0, well: 0, hem: 22 }, value: 149, verdict: "Remission" },
      // 6 × 25 = 150, weight equal to ideal
      { given: { wt: 70, ibw: 70, sex: 1, stool: 0, abdp: 0, well: 0, hem: 22 }, value: 150, verdict: "Mild" },
      // 28 + 35 + 49 + 20 + 0 + 0 + 6 × 5 + 0 = 162
      { given: { wt: 70, ibw: 70, sex: 1, stool: 14, abdp: 1, well: 1, arth: 1, hem: 42 }, value: 162, verdict: "Mild" },
      // 42 + 5 × 9.8 + 98 + 30 + 6 × (42 − 38) + 5% = 42 + 49 + 98 + 30 + 24 + 5 = 248
      { given: { wt: 57, ibw: 60, sex: 0, stool: 21, abdp: 1.4, well: 2, antid: 1, hem: 38 }, value: 248, verdict: "Moderate", rows: [["Weight below ideal", "5%"]] },
      // 112 + 70 + 147 + 60 + 30 + 50 + 72 + 10 = 551
      { given: { wt: 54, ibw: 60, sex: 0, stool: 56, abdp: 2, well: 3, antid: 1, abdm: 5, arth: 1, anal: 1, fev: 1, hem: 30 }, value: 551, verdict: "Severe" },
    ],
  },
};

export default cases;
