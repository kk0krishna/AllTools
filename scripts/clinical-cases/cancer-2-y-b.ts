import type { Cases } from "./types";

const cases: Cases = {
  "prostate-volume-psa-density": {
    source: "prostate-tumor-volume-density",
    deviates: "Clarified that the ellipsoid formula computes total prostate gland volume and PSA density (PSAD), not tumour volume; added standard 0.15 ng/mL/cm³ PSAD threshold.",
    cases: [
      // Volume = 4*4*3*pi/6 = 25.1327 cm³ -> 25.1; PSAD = 4.5 / 25.1327 = 0.1790 -> 0.18
      {
        given: { pro_length: 4, pro_width: 4, pro_height: 3, psa: 4.5 },
        value: 0.18,
        verdict: "Raised PSA density",
        rows: [["Prostate volume", "25.1 cm³"]],
      },
      // Volume = 5*4*4*pi/6 = 41.8879 cm³ -> 41.9; PSAD = 4.5 / 41.8879 = 0.1074 -> 0.11
      {
        given: { pro_length: 5, pro_width: 4, pro_height: 4, psa: 4.5 },
        value: 0.11,
        verdict: "below 0.15",
        rows: [["Prostate volume", "41.9 cm³"]],
      },
      // Volume = 6*5*4*pi/6 = 62.8319 cm³ -> 62.8; PSAD = 12 / 62.8319 = 0.1910 -> 0.19
      {
        given: { pro_length: 6, pro_width: 5, pro_height: 4, psa: 12 },
        value: 0.19,
        verdict: "Raised PSA density",
        rows: [["Prostate volume", "62.8 cm³"]],
      },
    ],
  },
  "rai-staging-cll": {
    source: "rai-staging-system-chronic-lymphocytic-leukemia-cll",
    deviates: "Corrected Stage II (includes hepatomegaly alone) and Stage IV (thrombocytopenia regardless of node or organ enlargement) per Rai 1975.",
    cases: [
      { given: {}, value: "Stage 0", verdict: "low risk" },
      { given: { lymph: 1 }, value: "Stage I", verdict: "Stage I" },
      { given: { liver: 1 }, value: "Stage II", verdict: "Stage II" },
      { given: { lymph: 1, spleen: 1, anemia: 1 }, value: "Stage III", verdict: "Stage III" },
      { given: { thrombocytopenia: 1 }, value: "Stage IV", verdict: "Stage IV" },
    ],
  },
  "reids-colposcopic-index": {
    source: "reids-colposcopic-index-rci",
    deviates: "Fixed 'punctuation' typo to 'punctation' in vascular pattern; omitted default selection so all four signs are actively scored.",
    cases: [
      { given: { q1: 0, q2: 0, q3: 0, q4: 0 }, value: 0, verdict: "Low-grade" },
      { given: { q1: 1, q2: 1, q3: 0, q4: 0 }, value: 2, verdict: "Low-grade" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 0 }, value: 3, verdict: "Intermediate" },
      { given: { q1: 2, q2: 1, q3: 2, q4: 0 }, value: 5, verdict: "High-grade" },
    ],
  },
  "multiple-myeloma-r-iss": {
    source: "revised-multiple-myeloma-international-staging-system-r-iss",
    deviates: "Aligned Stage III β2-microglobulin label to >=5.5 mg/L per Palumbo 2015 (reference input said >5.4); labelled 82%/62%/40% explicitly as 5-year overall survival.",
    cases: [
      { given: { micro: 0, alb: 1, ca: 0, ldh: 0 }, value: "R-ISS I", verdict: "82%" },
      { given: { micro: 0, alb: 1, ca: 0, ldh: 1 }, value: "R-ISS II", verdict: "62%" },
      { given: { micro: 1, alb: 1, ca: 0, ldh: 0 }, value: "R-ISS II", verdict: "62%" },
      { given: { micro: 2, alb: 0, ca: 0, ldh: 0 }, value: "R-ISS II", verdict: "62%" },
      { given: { micro: 2, alb: 0, ca: 1, ldh: 0 }, value: "R-ISS III", verdict: "40%" },
    ],
  },
  "revised-tokuhashi-score": {
    source: "revised-tokuhashi-scoring-system",
    deviates: "Omitted default selections on multi-option inputs so all six domains are actively chosen.",
    cases: [
      { given: { kps: 1, foci: 1, vert: 1, organs: 1, site: 3, grade: 1 }, value: 8, verdict: "under 6 months" },
      { given: { kps: 2, foci: 1, vert: 1, organs: 1, site: 3, grade: 1 }, value: 9, verdict: "6 months or more" },
      { given: { kps: 2, foci: 2, vert: 1, organs: 1, site: 4, grade: 1 }, value: 11, verdict: "6 months or more" },
      { given: { kps: 2, foci: 2, vert: 2, organs: 1, site: 4, grade: 1 }, value: 12, verdict: "12 months or more" },
    ],
  },
  "rema-mastocytosis-score": {
    source: "spanish-network-mastocytosis-rema-score",
    deviates: "Omitted default selections on sex, urticaria/angioedema (default Yes is not absent state), and tryptase so inputs are actively selected.",
    cases: [
      { given: { q1: -1, q2: -2, q3: 0, q4: -1 }, value: -4, verdict: "Low probability" },
      { given: { q1: 1, q2: 1, q3: 0, q4: -1 }, value: 1, verdict: "Low probability" },
      { given: { q1: -1, q2: -2, q3: 3, q4: 2 }, value: 2, verdict: "High probability" },
      { given: { q1: 1, q2: 1, q3: 3, q4: 2 }, value: 7, verdict: "High probability" },
    ],
  },
};

export default cases;
