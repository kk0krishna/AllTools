import type { Cases } from "./types";

const cases: Cases = {
  "alvarado-score": {
    source: "alvarado-score-acute-appendicitis",
    cases: [
      { given: {}, value: 0, verdict: "unlikely" },
      // tenderness 2 + anorexia 1 = 3
      { given: { right_lower_quadrant_tenderness: 2, anorexia: 1 }, value: 3, verdict: "unlikely" },
      // tenderness 2 + leukocytosis 2 = 4
      { given: { right_lower_quadrant_tenderness: 2, leukocytosis: 2 }, value: 4, verdict: "Equivocal" },
      // 2 + 2 + rebound 1 + nausea 1 = 6
      { given: { right_lower_quadrant_tenderness: 2, leukocytosis: 2, rebound_tenderness: 1, nausea: 1 }, value: 6, verdict: "Equivocal" },
      // 6 + anorexia 1 = 7
      { given: { right_lower_quadrant_tenderness: 2, leukocytosis: 2, rebound_tenderness: 1, nausea: 1, anorexia: 1 }, value: 7, verdict: "Appendicitis likely" },
      // 2+1+1+1+1+1+2+1 = 10
      { given: { right_lower_quadrant_tenderness: 2, elevated_temperature: 1, rebound_tenderness: 1, pain_right_lower_quadrant: 1, anorexia: 1, nausea: 1, leukocytosis: 2, leukocyte_left_shift: 1 }, value: 10, verdict: "Appendicitis likely" },
    ],
  },
  "air-score-appendicitis": {
    source: "appendicitis-inflammatory-response-air-score",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // 1 + 1 + 2 = 4
      { given: { vomit: 1, pain: 1, rebound: 2 }, value: 4, verdict: "Low" },
      // 1 + 1 + 2 + 1 = 5
      { given: { vomit: 1, pain: 1, rebound: 2, body: 1 }, value: 5, verdict: "Indeterminate" },
      // 1 + 1 + 3 + 1 + 1 + 1 = 8
      { given: { vomit: 1, pain: 1, rebound: 3, body: 1, poly: 1, wbc: 1 }, value: 8, verdict: "Indeterminate" },
      // 1 + 1 + 3 + 1 + 1 + 2 = 9
      { given: { vomit: 1, pain: 1, rebound: 3, body: 1, poly: 1, wbc: 2 }, value: 9, verdict: "High" },
      // 1 + 1 + 3 + 1 + 2 + 2 + 2 = 12
      { given: { vomit: 1, pain: 1, rebound: 3, body: 1, poly: 2, wbc: 2, crp: 2 }, value: 12, verdict: "High" },
    ],
  },
  "pediatric-appendicitis-score": {
    source: "pediatric-appendicitis-score-pas",
    cases: [
      { given: {}, value: 0, verdict: "unlikely" },
      // 2 + 1 = 3
      { given: { rlq: 2, anorexia: 1 }, value: 3, verdict: "unlikely" },
      // 2 + 2 = 4
      { given: { rlq: 2, rif: 2 }, value: 4, verdict: "Equivocal" },
      // 2 + 2 + 1 + 1 = 6
      { given: { rlq: 2, rif: 2, anorexia: 1, nausea: 1 }, value: 6, verdict: "Equivocal" },
      // 6 + fever 1 = 7
      { given: { rlq: 2, rif: 2, anorexia: 1, nausea: 1, fever: 1 }, value: 7, verdict: "likely" },
    ],
  },
  "ripasa-score": {
    source: "ripasa-score-acute-appendicitis",
    deviates: "Fever (37 to 39 °C) scores 1 point as in the original paper, the reference gives 2. Max total is then 16.5.",
    cases: [
      // female 0.5 + age 1 + duration over 48 h 0.5 = 2
      { given: { sex: 0.5, age: 1, dur: 0.5 }, value: 2, verdict: "unlikely" },
      // 1 + 1 + 1 + 0.5 + 0.5 + 1 + 1 = 6
      { given: { sex: 1, age: 1, dur: 1, rifpain: 0.5, rifmig: 0.5, ano: 1, nv: 1 }, value: 6, verdict: "Low probability" },
      // 1 + 1 + 1 + 0.5 + 1 + 1 + 1 + 1 = 7.5
      { given: { sex: 1, age: 1, dur: 1, rifpain: 0.5, ano: 1, nv: 1, rifttp: 1, reb: 1 }, value: 7.5, verdict: "probable" },
      // 3 + 3 + rifttp 1 + guard 2 + rebound 1 + rovsing 2 = 12
      { given: { sex: 1, age: 1, dur: 1, rifpain: 0.5, rifmig: 0.5, ano: 1, nv: 1, rifttp: 1, guard: 2, reb: 1, rovsing: 2 }, value: 12, verdict: "very likely" },
    ],
  },
  "child-pugh-score": {
    source: "child-pugh-score-cirrhosis-mortality",
    cases: [
      { given: { bilirubin: 1, albumin: 1, inr: 1, ascites: 1, encephalopathy: 1 }, value: 5, verdict: "Class A" },
      // 2 + 1 + 1 + 1 + 1 = 6
      { given: { bilirubin: 2, albumin: 1, inr: 1, ascites: 1, encephalopathy: 1 }, value: 6, verdict: "Class A" },
      // 2 + 2 + 1 + 1 + 1 = 7
      { given: { bilirubin: 2, albumin: 2, inr: 1, ascites: 1, encephalopathy: 1 }, value: 7, verdict: "Class B" },
      // 3 + 3 + 1 + 1 + 1 = 9
      { given: { bilirubin: 3, albumin: 3, inr: 1, ascites: 1, encephalopathy: 1 }, value: 9, verdict: "Class B" },
      // 3 + 3 + 1 + 2 + 1 = 10
      { given: { bilirubin: 3, albumin: 3, inr: 1, ascites: 2, encephalopathy: 1 }, value: 10, verdict: "Class C" },
    ],
  },
  "harvey-bradshaw-index": {
    source: "harvey-bradshaw-index-hbi-crohns-disease",
    cases: [
      { given: { stools: 4 }, value: 4, verdict: "Remission" },
      { given: { stools: 5 }, value: 5, verdict: "Mild" },
      // 3 stools + well-being 2 + pain 1 + mass 1 = 7
      { given: { stools: 3, wellbeing: 2, abpain: 1, mass: 1 }, value: 7, verdict: "Mild" },
      { given: { stools: 8 }, value: 8, verdict: "Moderate" },
      // 6 stools + 4 + 3 + 3 = 16
      { given: { stools: 6, wellbeing: 4, abpain: 3, mass: 3 }, value: 16, verdict: "Moderate" },
      // 6 + 4 + 3 + 3 + 1 complication = 17
      { given: { stools: 6, wellbeing: 4, abpain: 3, mass: 3, comp6: 1 }, value: 17, verdict: "Severe" },
    ],
  },
  uceis: {
    source: "ulcerative-colitis-endoscopic-index-of-severity-uceis",
    cases: [
      { given: {}, value: 0, verdict: "Remission" },
      // 1 + 0 + 1 = 2
      { given: { pattern: 1, ulcers: 1 }, value: 2, verdict: "Mild" },
      // 2 + 2 + 0 = 4
      { given: { pattern: 2, bleeding: 2 }, value: 4, verdict: "Mild" },
      // 2 + 2 + 1 = 5
      { given: { pattern: 2, bleeding: 2, ulcers: 1 }, value: 5, verdict: "Moderate" },
      { given: { pattern: 2, bleeding: 2, ulcers: 2 }, value: 6, verdict: "Moderate" },
      { given: { pattern: 2, bleeding: 2, ulcers: 3 }, value: 7, verdict: "Severe" },
      { given: { pattern: 2, bleeding: 3, ulcers: 3 }, value: 8, verdict: "Severe" },
    ],
  },
  "la-grading-esophagitis": {
    source: "los-angeles-la-grading-esophagitis",
    cases: [
      { given: { findings: 0 }, value: "Grade A", verdict: "Mild" },
      { given: { findings: 1 }, value: "Grade B", verdict: "Mild" },
      { given: { findings: 2 }, value: "Grade C", verdict: "Severe" },
      { given: { findings: 3 }, value: "Grade D", verdict: "Severe" },
    ],
  },
  "west-haven-criteria": {
    source: "west-haven-criteria",
    cases: [
      { given: {}, value: "Grade 0" },
      { given: { signs_symptoms: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { signs_symptoms: 2 }, value: "Grade 2", verdict: "Overt" },
      { given: { signs_symptoms: 3 }, value: "Grade 3" },
      { given: { signs_symptoms: 4 }, value: "Grade 4", verdict: "Coma" },
    ],
  },
  "mayo-score-ulcerative-colitis": {
    source: "mayo-score-disease-activity-index-dai-ulcerative-colitis",
    cases: [
      { given: {}, value: 0, verdict: "Remission" },
      // 1 + 1 = 2, no item above 1
      { given: { stool: 1, rating: 1 }, value: 2, verdict: "Remission" },
      // total 2 but endoscopy item is 2
      { given: { mucos: 2 }, value: 2, verdict: "Low activity" },
      // 1 + 1 + 1 = 3; partial = 1 + 1 + 0 = 2
      { given: { stool: 1, rectal: 1, mucos: 1 }, value: 3, verdict: "Mild", rows: [["Partial Mayo (no endoscopy)", "2 of 9"]] },
      // 2 + 1 + 1 + 1 = 5
      { given: { stool: 2, rectal: 1, mucos: 1, rating: 1 }, value: 5, verdict: "Mild" },
      // 2 + 2 + 1 + 1 = 6
      { given: { stool: 2, rectal: 2, mucos: 1, rating: 1 }, value: 6, verdict: "Moderate" },
      // 3 + 3 + 2 + 2 = 10
      { given: { stool: 3, rectal: 3, mucos: 2, rating: 2 }, value: 10, verdict: "Moderate" },
      // 3 + 3 + 3 + 2 = 11; partial = 3 + 3 + 2 = 8
      { given: { stool: 3, rectal: 3, mucos: 3, rating: 2 }, value: 11, verdict: "Severe", rows: [["Partial Mayo (no endoscopy)", "8 of 9"]] },
    ],
  },
};

export default cases;
