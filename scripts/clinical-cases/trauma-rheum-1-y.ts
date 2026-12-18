import type { Cases } from "./types";

const cases: Cases = {
  "caspar-criteria": {
    source: "caspar-criteria-psoriatic-arthritis",
    cases: [
      { given: { articulardisease: 0 }, value: "Not classifiable" },
      // current psoriasis 2 only = 2 points
      { given: { articulardisease: 1, one: 2 }, value: "Does not meet criteria", rows: [["Points", "2 (3 needed)"]] },
      // current psoriasis 2 + nails 1 = 3 points
      { given: { articulardisease: 1, one: 2, two: 1 }, value: "Meets criteria", rows: [["Points", "3 (3 needed)"]] },
      // no psoriasis: RF negative + dactylitis + juxta-articular bone = 3
      { given: { articulardisease: 1, one: 0, three: 1, four: 1, five: 1 }, value: "Meets criteria" },
      // family history 1 only
      { given: { articulardisease: 1, one: 1 }, value: "Does not meet criteria" },
    ],
  },
  "centor-score": {
    source: "centor-score-modified-mcisaac-strep-pharyngitis",
    cases: [
      // 15-44: 0, no findings, cough present: 0
      { given: { age_range: 0, cough: 0 }, value: 0, verdict: "1 to 2.5%" },
      // 45+: -1, cough present: -1
      { given: { age_range: -1, cough: 0 }, value: -1, verdict: "1 to 2.5%" },
      // 3-14: 1
      { given: { age_range: 1, cough: 0 }, value: 1, verdict: "5 to 10%" },
      // 1 + fever 1 = 2
      { given: { age_range: 1, cough: 0, fever: 1 }, value: 2, verdict: "11 to 17%" },
      // 1 + fever 1 + exudate 1 = 3
      { given: { age_range: 1, cough: 0, fever: 1, exudate_swelling: 1 }, value: 3, verdict: "28 to 35%" },
      // 1 + 1 + 1 + 1 (nodes) = 4
      { given: { age_range: 1, cough: 0, fever: 1, exudate_swelling: 1, lymph_nodes: 1 }, value: 4, verdict: "51 to 53%" },
      // 1 + 1 + 1 + 1 + 1 (no cough) = 5
      { given: { age_range: 1, cough: 1, fever: 1, exudate_swelling: 1, lymph_nodes: 1 }, value: 5, verdict: "51 to 53%" },
    ],
  },
  "hiv-ckd-risk-score": {
    source: "ckd-prediction-hiv-patients",
    deviates: "Tenofovir starts unanswered (reference starts on No) so that both risk columns are shown until it is answered.",
    cases: [
      // all absent: 0 points
      { given: { age: 0 }, value: 0, verdict: "Low risk", rows: [["Tenofovir users, score 0", "1.4% in 5 years"], ["Tenofovir non-users, score 0", "0.5% in 5 years"]] },
      // sbp 1
      { given: { age: 0, sbp: 1 }, value: 1, verdict: "Between", rows: [["Tenofovir users, score 1", "2.2% in 5 years"], ["Tenofovir non-users, score 1", "0.3% in 5 years"]] },
      // age 40-49 2 + glucose 2 + proteinuria 2 = 6
      { given: { age: 2, gluc: 2, proturia: 2, tenofovir: 1 }, value: 6, verdict: "Between", rows: [["Tenofovir users, score 6", "10.9% in 5 years"], ["Tenofovir non-users, score 6", "5.1% in 5 years"]] },
      // age 4 + glucose 2 + hypertension 2 + CD4 1 = 9
      { given: { age: 4, gluc: 2, htn: 2, cd4: 1, tenofovir: 0 }, value: 9, verdict: "High risk", rows: [["Tenofovir users, score 9 or more", "21.4% in 5 years"], ["Tenofovir non-users, score 9 or more", "16.4% in 5 years"]] },
      // maximum 6 + 2 + 1 + 2 + 1 + 2 + 1 = 15
      { given: { age: 6, gluc: 2, sbp: 1, htn: 2, tg: 1, proturia: 2, cd4: 1 }, value: 15, verdict: "High risk" },
    ],
  },
  "cdai-score": {
    source: "clinical-disease-activity-index-cdai-rheumatoid-arthritis",
    deviates: "Global ratings have no starting answer, so a zero is never assumed.",
    cases: [
      // 2 + 0 + 0.5 + 0 = 2.5
      { given: { tender: 2, swollen: 0, pt: 0.5, md: 0 }, value: 2.5, verdict: "Remission" },
      // 3 + 0 + 0 + 0 = 3
      { given: { tender: 3, swollen: 0, pt: 0, md: 0 }, value: 3, verdict: "Low" },
      // 5 + 3 + 1 + 1 = 10
      { given: { tender: 5, swollen: 3, pt: 1, md: 1 }, value: 10, verdict: "Low" },
      // 5 + 3 + 1.5 + 1 = 10.5
      { given: { tender: 5, swollen: 3, pt: 1.5, md: 1 }, value: 10.5, verdict: "Moderate" },
      // 10 + 8 + 2 + 2 = 22
      { given: { tender: 10, swollen: 8, pt: 2, md: 2 }, value: 22, verdict: "Moderate" },
      // 10 + 8 + 2.5 + 2 = 22.5
      { given: { tender: 10, swollen: 8, pt: 2.5, md: 2 }, value: 22.5, verdict: "High" },
    ],
  },
  "denver-hiv-risk-score": {
    source: "denver-hiv-risk-score",
    deviates:
      "Sexual practices and other risk factors are separate yes/no questions that add up (the published model scores each; the reference let one be chosen). Race points are 9 and 3 as in the published score, not the 10, 4, 1, 1 of the reference option list. Race is optional.",
    cases: [
      // 12 + 21 + 22 = 55
      { given: { age: 12, gender: 21, sex_with_male: 22 }, value: 55, verdict: "Very high" },
      // 0 + 0 - 10 = -10
      { given: { age: 0, gender: 0, vaginal: -10 }, value: -10, verdict: "Very low" },
      // minimum: vaginal -10 and previous test -4 = -14
      { given: { age: 0, gender: 0, vaginal: -10, past_hiv_test: -4 }, value: -14, verdict: "Very low" },
      // 10 + 9 = 19
      { given: { age: 10, gender: 0, injection_drug_use: 9 }, value: 19, verdict: "Very low" },
      // 12 + 8 = 20
      { given: { age: 12, gender: 0, receptive_anal: 8 }, value: 20, verdict: "Low risk" },
      // 10 + 21 = 31
      { given: { age: 10, gender: 21 }, value: 31, verdict: "Moderate" },
      // 31 + Black 9 = 40
      { given: { age: 10, gender: 21, race: 9 }, value: 40, verdict: "High risk" },
      // maximum 12 + 21 + 22 + 8 + 9 + 9 = 81
      { given: { age: 12, gender: 21, sex_with_male: 22, receptive_anal: 8, injection_drug_use: 9, race: 9 }, value: 81, verdict: "Very high" },
    ],
  },
  "das28-crp": {
    source: "disease-activity-score-28-rheumatoid-arthritis-crp-das28-crp",
    deviates: "Global health has no starting answer, so a zero is never assumed.",
    cases: [
      // 0.96 only
      { given: { tender: 0, swollen: 0, crp: 0, pga: 0 }, value: 0.96, verdict: "Remission" },
      // 0.56 + 0.28 + 0.36 ln 6 (0.645033) + 0.014 × 30 (0.42) + 0.96 = 2.865033
      { given: { tender: 1, swollen: 1, crp: 5, pga: 3 }, value: 2.87, verdict: "Low" },
      // 0.56 × 2 (1.12) + 0.28 × 1.414214 (0.39598) + 0.36 × ln 11 (0.863242) + 0.7 + 0.96 = 4.039222
      { given: { tender: 4, swollen: 2, crp: 10, pga: 5 }, value: 4.04, verdict: "Moderate" },
      // 0.56 × 4.472136 (2.504396) + 0.28 × 3.872983 (1.084435) + 0.36 × ln 51 (1.415457) + 1.12 + 0.96 = 7.084288
      { given: { tender: 20, swollen: 15, crp: 50, pga: 8 }, value: 7.08, verdict: "High" },
    ],
  },
  "das28-esr": {
    source: "disease-activity-score-28-rheumatoid-arthritis-esr-das28-esr",
    deviates: "Global health has no starting answer. Global health is read as 0 to 10 cm and multiplied by 10 inside the formula, as the original scale is 0 to 100 mm.",
    cases: [
      // 0.7 ln 5 (1.126607) + 0.014 × 10 (0.14) = 1.266607
      { given: { tender: 0, swollen: 0, esr: 5, pga: 1 }, value: 1.27, verdict: "Remission" },
      // 0.84 + 0.7 ln 15 (1.895635) + 0.14 = 2.875635
      { given: { tender: 1, swollen: 1, esr: 15, pga: 1 }, value: 2.88, verdict: "Low" },
      // 1.12 + 0.39598 + 0.7 ln 30 (2.380838) + 0.7 = 4.596818
      { given: { tender: 4, swollen: 2, esr: 30, pga: 5 }, value: 4.6, verdict: "Moderate" },
      // 2.504396 + 1.084435 + 0.7 ln 60 (2.866042) + 1.12 = 7.574873
      { given: { tender: 20, swollen: 15, esr: 60, pga: 8 }, value: 7.57, verdict: "High" },
    ],
  },
  "euromacs-rhf-score": {
    source: "euromacs-rhf-score",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // 2
      { given: { ra: 2 }, value: 2, verdict: "Low" },
      // 2 + 1 = 3
      { given: { ra: 2, hem: 1 }, value: 3, verdict: "Intermediate" },
      // 2.5
      { given: { iv: 2.5 }, value: 2.5, verdict: "Intermediate" },
      // 2 + 2 = 4
      { given: { ra: 2, rv: 2 }, value: 4, verdict: "Intermediate" },
      // 2.5 + 2 = 4.5
      { given: { iv: 2.5, iclass: 2 }, value: 4.5, verdict: "High" },
      // maximum 2 + 1 + 2.5 + 2 + 2 = 9.5
      { given: { ra: 2, hem: 1, iv: 2.5, iclass: 2, rv: 2 }, value: 9.5, verdict: "High" },
    ],
  },
  "feverpain-score": {
    source: "feverpain-score-strep-pharyngitis",
    cases: [
      { given: {}, value: 0, verdict: "13 to 18%" },
      { given: { fev: 1 }, value: 1, verdict: "13 to 18%" },
      { given: { fev: 1, pur: 1 }, value: 2, verdict: "30 to 35%" },
      { given: { fev: 1, pur: 1, inf: 1 }, value: 3, verdict: "39 to 48%" },
      { given: { fev: 1, pur: 1, inf: 1, cough: 1 }, value: 4, verdict: "62 to 65%" },
      { given: { fev: 1, pur: 1, inf: 1, cough: 1, symp: 1 }, value: 5, verdict: "62 to 65%" },
    ],
  },
  "fast-exam": {
    source: "focused-assessment-sonography-trauma-fast",
    cases: [
      {
        given: { pericardial: 0, ruq: 0, luq: 0, suprapubic: 0 },
        value: "Negative",
        rows: [["Pericardium", "No fluid"], ["Right upper quadrant", "No fluid"], ["Left upper quadrant", "No fluid"], ["Suprapubic", "No fluid"]],
      },
      { given: { pericardial: 1, ruq: 0, luq: 0, suprapubic: 0 }, value: "Positive", verdict: "Pericardial" },
      { given: { pericardial: 0, ruq: 1, luq: 0, suprapubic: 0 }, value: "Positive", verdict: "abdominal" },
      { given: { pericardial: 0, ruq: 0, luq: 0, suprapubic: 1 }, value: "Positive" },
      { given: { pericardial: 0, ruq: 0, luq: 2, suprapubic: 0 }, value: "Equivocal" },
      { given: { pericardial: 2, ruq: 0, luq: 0, suprapubic: 0 }, value: "Equivocal" },
      // a definite abdominal finding outranks an equivocal heart view
      { given: { pericardial: 2, ruq: 1, luq: 0, suprapubic: 0 }, value: "Positive" },
    ],
  },
  "hiri-msm": {
    source: "hiv-incidence-risk-index-hiri-msm",
    cases: [
      { given: { q1: 0, q2: 0, q3: 0, q4: 0, q5: 0, q6: 0, q7: 0 }, value: 0, verdict: "Lower" },
      // 5 + 4 = 9
      { given: { q1: 5, q2: 4, q3: 0, q4: 0, q5: 0, q6: 0, q7: 0 }, value: 9, verdict: "Lower" },
      // 10
      { given: { q1: 0, q2: 0, q3: 10, q4: 0, q5: 0, q6: 0, q7: 0 }, value: 10, verdict: "Higher" },
      // maximum 8 + 7 + 10 + 8 + 6 + 5 + 3 = 47
      { given: { q1: 8, q2: 7, q3: 10, q4: 8, q5: 6, q6: 5, q7: 3 }, value: 47, verdict: "Higher" },
    ],
  },
  "ho-index": {
    source: "ho-index",
    cases: [
      { given: { msf: 0, cd: 0 }, value: 0, verdict: "Low risk" },
      // 1
      { given: { msf: 1, cd: 0 }, value: 1, verdict: "Low risk" },
      // 1 + 1 = 2
      { given: { msf: 1, cd: 0, ha: 1 }, value: 2, verdict: "Intermediate" },
      // 2 + 1 = 3
      { given: { msf: 2, cd: 0, ha: 1 }, value: 3, verdict: "Intermediate" },
      // 4
      { given: { msf: 4, cd: 0 }, value: 4, verdict: "High risk" },
      // maximum 4 + 4 + 1 = 9
      { given: { msf: 4, cd: 4, ha: 1 }, value: 9, verdict: "High risk" },
    ],
  },
  itas2010: {
    source: "indian-takayasu-clinical-activity-score-itas2010",
    cases: [
      { given: {}, value: 0, verdict: "Inactive" },
      { given: { malaise: 1 }, value: 1, verdict: "Inactive" },
      // 1 + 1 = 2
      { given: { malaise: 1, arthritis: 1 }, value: 2, verdict: "Active" },
      // stroke scores 2
      { given: { stroke: 2 }, value: 2, verdict: "Active" },
      // bruits 2 + right carotid 1 = 3
      { given: { bruits: 2, carotidright: 1 }, value: 3, verdict: "Active" },
      // new pulse loss 2 + two sites 2 = 4
      { given: { nlop: 2, cpr: 1, cpl: 1 }, value: 4, verdict: "Active" },
      // pulse inequality 2 + BP confirmation 1 + claudication 2 + leg 1 = 6
      { given: { pulse: 2, ineq: 1, claud: 2, leg: 1 }, value: 6, verdict: "Active" },
    ],
  },
};

export default cases;
