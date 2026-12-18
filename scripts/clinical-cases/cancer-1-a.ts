import type { Cases } from "./types";

const cases: Cases = {
  "smoldering-myeloma-risk": {
    source: "asymptomatic-myeloma-prognosis",
    cases: [
      // marrow 10% or more (0) and M protein 3 g/dL or more (0)
      { given: { bmp: 0, smp: 0 }, value: "High risk" },
      { given: { bmp: 0, smp: 1 }, value: "Intermediate risk" },
      // marrow under 10% (1), M protein 3 g/dL or more (0)
      { given: { bmp: 1, smp: 0 }, value: "Low risk" },
      { given: { bmp: 1, smp: 1 }, value: "Not smoldering" },
    ],
  },
  "binet-staging-cll": {
    source: "binet-staging-system-chronic-lymphocytic-leukemia-cll",
    cases: [
      { given: { areas: 0 }, value: "Stage A" },
      { given: { areas: 1 }, value: "Stage B" },
      { given: { areas: 1, anemia: 1 }, value: "Stage C" },
      { given: { areas: 0, thrombocytopenia: 1 }, value: "Stage C" },
    ],
  },
  "cns-ipi": {
    source: "central-nervous-system-international-prognostic-index-cns-ipi",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { age: 1 }, value: 1, verdict: "Low risk" },
      { given: { age: 1, ldh: 1 }, value: 2, verdict: "Intermediate" },
      { given: { age: 1, ldh: 1, ecog: 1 }, value: 3, verdict: "Intermediate" },
      { given: { age: 1, ldh: 1, ecog: 1, ann: 1 }, value: 4, verdict: "High risk" },
      { given: { age: 1, ldh: 1, ecog: 1, ann: 1, eds: 1, kidney: 1 }, value: 6, verdict: "High risk" },
    ],
  },
  "damico-risk-groups": {
    source: "damico-risk-classification-prostate-cancer",
    cases: [
      { given: { psa: 1, gleason: 1, stage: 1 }, value: "Low risk" },
      { given: { psa: 2, gleason: 1, stage: 1 }, value: "Intermediate risk" },
      { given: { psa: 1, gleason: 2, stage: 1 }, value: "Intermediate risk" },
      { given: { psa: 1, gleason: 1, stage: 2 }, value: "Intermediate risk" },
      { given: { psa: 2, gleason: 2, stage: 2 }, value: "Intermediate risk" },
      { given: { psa: 1, gleason: 3, stage: 1 }, value: "High risk" },
      { given: { psa: 3, gleason: 1, stage: 1 }, value: "High risk" },
      { given: { psa: 2, gleason: 2, stage: 3 }, value: "High risk" },
    ],
  },
  "ecog-performance-status": {
    source: "eastern-cooperative-oncology-group-ecog-performance-status",
    cases: [
      { given: { zubrod: 0 }, value: "ECOG 0", rows: [["Rough Karnofsky equivalent", "90 to 100"]] },
      { given: { zubrod: 2 }, value: "ECOG 2", rows: [["Rough Karnofsky equivalent", "50 to 60"]] },
      { given: { zubrod: 4 }, value: "ECOG 4", rows: [["Rough Karnofsky equivalent", "10 to 20"]] },
      { given: { zubrod: 5 }, value: "ECOG 5" },
    ],
  },
  "fong-clinical-risk-score": {
    source: "fong-clinical-risk-score-colorectal-cancer-recurrence",
    cases: [
      { given: {}, value: 0, verdict: "Lowest risk", },
      { given: { nodes: 1 }, value: 1, verdict: "Low risk" },
      { given: { nodes: 1, interval: 1 }, value: 2, verdict: "Moderate" },
      { given: { nodes: 1, interval: 1, tumor: 1 }, value: 3, verdict: "Higher risk" },
      { given: { nodes: 1, interval: 1, tumor: 1, cea: 1 }, value: 4, verdict: "High risk" },
      { given: { nodes: 1, interval: 1, tumor: 1, cea: 1, size: 1 }, value: 5, verdict: "Highest risk" },
    ],
  },
  "fuhrman-nuclear-grade": {
    source: "fuhrman-nuclear-grade-clear-cell-renal-carcinoma",
    deviates: "Grading rule (highest feature, bizarre nuclei give grade 4) is the usual convention; the reference gives no rule.",
    cases: [
      { given: { dia: 1, shape: 1, nucleoli: 1, biz: 0 }, value: "Grade 1" },
      { given: { dia: 2, shape: 1, nucleoli: 1, biz: 0 }, value: "Grade 2" },
      { given: { dia: 1, shape: 1, nucleoli: 3, biz: 0 }, value: "Grade 3" },
      { given: { dia: 1, shape: 1, nucleoli: 1, biz: 1 }, value: "Grade 4" },
    ],
  },
  "glasgow-prognostic-score": {
    source: "glasgow-prognostic-score-gps-cancer-outcomes",
    cases: [
      // CRP 10 or less (1), albumin 35 or above (2): neither abnormal
      { given: { crp: 1, alb: 2 }, value: 0 },
      { given: { crp: 2, alb: 2 }, value: 1 },
      { given: { crp: 1, alb: 1 }, value: 1 },
      { given: { crp: 2, alb: 1 }, value: 2 },
    ],
  },
  "imdc-risk-model": {
    source: "imdc-international-metastatic-rcc-database-consortium-risk-model-metastatic-renal-cell-carcinoma",
    cases: [
      { given: {}, value: 0, verdict: "Favourable" },
      { given: { dx: 1 }, value: 1, verdict: "Intermediate" },
      { given: { dx: 1, perf: 1 }, value: 2, verdict: "Intermediate" },
      { given: { dx: 1, perf: 1, hgb: 1 }, value: 3, verdict: "Poor" },
      { given: { dx: 1, perf: 1, hgb: 1, ca: 1, neut: 1, plt: 1 }, value: 6, verdict: "Poor" },
    ],
  },
  "i-see-eoe-severity": {
    source: "index-severity-eosinophilic-esophagitis-i-see",
    cases: [
      { given: {}, value: 0, verdict: "Inactive" },
      { given: { symptoms: 1 }, value: 1, verdict: "Mild" },
      // symptoms 4 + eosinophils 2
      { given: { symptoms: 4, eos: 2 }, value: 6, verdict: "Mild" },
      // 4 + 2 + edema 1
      { given: { symptoms: 4, eos: 2, edema: 1 }, value: 7, verdict: "Moderate" },
      // symptoms 4 + impaction 4 + admission 4 + eosinophils 2
      { given: { symptoms: 4, food: 4, hosp: 4, eos: 2 }, value: 14, verdict: "Moderate" },
      { given: { symptoms: 4, food: 4, hosp: 4, eos: 2, edema: 1 }, value: 15, verdict: "Severe" },
      { given: { perf: 15 }, value: 15, verdict: "Severe" },
    ],
  },
};

export default cases;
