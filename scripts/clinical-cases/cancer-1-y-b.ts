import type { Cases } from "./types";

const cases: Cases = {
  "irae-diabetes-mellitus": {
    source: "immune-related-adverse-events-endocrine-toxicities-diabetes-mellitus",
    deviates: "Corrected Grade 1 fasting glucose from >160 to <=160 mg/dL per ASCO 2018 guideline",
    cases: [
      { given: { grading: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { grading: 2 }, value: "Grade 2", verdict: "Moderate" },
      { given: { grading: 3 }, value: "Grade 3", verdict: "Severe" },
      { given: { grading: 4 }, value: "Grade 4", verdict: "Life-threatening" },
    ],
  },
  "irae-hypothyroidism": {
    source: "immune-related-adverse-events-endocrine-toxicities-hypothyroidism",
    cases: [
      { given: { grading: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { grading: 2 }, value: "Grade 2", verdict: "Moderate" },
      { given: { grading: 3 }, value: "Grade 3-4", verdict: "Severe" },
    ],
  },
  "irae-hepatitis": {
    source: "immune-related-adverse-events-gi-toxicity-hepatitis",
    deviates: "Fixed Grade 2 AST/ALT range (>3.0 to 5.0 x ULN) and Grade 4 typo (leg, -> e.g.) per ASCO 2018 guideline",
    cases: [
      { given: { grading: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { grading: 2 }, value: "Grade 2", verdict: "Moderate" },
      { given: { grading: 3 }, value: "Grade 3", verdict: "Severe" },
      { given: { grading: 4 }, value: "Grade 4", verdict: "Life-threatening" },
    ],
  },
  "irae-pneumonitis": {
    source: "immune-related-adverse-events-lung-toxicity-pneumonitis",
    cases: [
      { given: { grading: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { grading: 2 }, value: "Grade 2", verdict: "Moderate" },
      { given: { grading: 3 }, value: "Grade 3", verdict: "Severe" },
      { given: { grading: 4 }, value: "Grade 4", verdict: "Life-threatening" },
    ],
  },
  "irae-nephritis": {
    source: "immune-related-adverse-events-renal-toxicities-nephritis",
    cases: [
      { given: { grading: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { grading: 2 }, value: "Grade 2", verdict: "Moderate" },
      { given: { grading: 3 }, value: "Grade 3", verdict: "Severe" },
      { given: { grading: 4 }, value: "Grade 4", verdict: "Life-threatening" },
    ],
  },
  "icc-primary-myelofibrosis": {
    source: "international-consensus-classification-icc-diagnostic-criteria-primary-myelofibrosis-pmf",
    cases: [
      // Pre-PMF major 1 + clonal marker (major 2) + exclusions (major 3) + anaemia (minor) -> Pre-PMF
      { given: { m1_1: 1, m2_1: 1, m3: 1, mi1: 1 }, value: "Pre-PMF", verdict: "early/prefibrotic" },
      // Leukoerythroblastosis alone does not satisfy pre-PMF minor criteria -> Not met
      { given: { m1_1: 1, m2_2_1: 1, m3: 1, mi5: 1 }, value: "Not met", verdict: "not met" },
      // Overt PMF major 1 + no reactive myelofibrosis (major 2) + exclusions + leukoerythroblastosis -> Overt PMF
      { given: { m1_2: 1, m2_2_2: 1, m3: 1, mi5: 1 }, value: "Overt PMF", verdict: "overt fibrotic" },
      // Conflicting fibrosis grades (<2 and 2-3 both selected) -> Unclear
      { given: { m1_1: 1, m1_2: 1, m2_1: 1, m3: 1, mi1: 1 }, value: "Unclear", verdict: "conflict" },
    ],
  },
};

export default cases;
