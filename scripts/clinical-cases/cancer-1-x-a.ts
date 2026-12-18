import type { Cases } from "./types";

const cases: Cases = {
  "additional-nodal-nomogram": {
    source: "additional-nodal-metastasis-nomogram",
    deviates: "Unpublished continuous weights and probability curve; computes categorical partial points only and reverses original vs validation reference order.",
    cases: [
      // Partial points: Ductal I (0) + LVI No (0) + Multi No (0) + ER Neg (0) + IHC (0) = 0
      { given: { nuc: 0, lvi: 0, multi: 0, er: 0, numneg: 3, numpos: 1, size: 1.5, meth: 0 }, value: 0, verdict: "Partial categorical score", rows: [["Predicted probability", "Not computed (coefficients unpublished)"]] },
      // Partial points: Ductal III (10) + LVI (22) + Multi (15) + ER (17) + Frozen (81) = 145
      { given: { nuc: 10, lvi: 1, multi: 1, er: 1, numneg: 0, numpos: 2, size: 3.2, meth: 81 }, value: 145, verdict: "Partial categorical score" },
      // Partial points: Lobular (6) + ER (17) + Routine (35) = 58; numpos = 0 triggers applicability warning
      { given: { nuc: 6, lvi: 0, multi: 0, er: 1, numneg: 2, numpos: 0, size: 1.0, meth: 35 }, value: 58, verdict: "at least one sentinel node is positive" },
    ],
  },
  "carg-tt-score": {
    source: "cancer-aging-research-group-chemotherapy-toxicity-tool-carg-tt",
    deviates: "Uses compute excluding sex from the score sum so Male=1 does not add 1 point; replaces erroneous Magnuson 2021 primary ref with Hurria 2011.",
    cases: [
      // Female (sex not summed): age 2 + dose 2 + meds 1 = 5 (Low edge)
      { given: { sex: 0, age: 2, cancer: 0, dose: 2, drugs: 0, hg: 0, creatinine: 0, hearing: 0, falls: 0, meds: 1, walking: 0, social: 0 }, value: 5, verdict: "Low" },
      // Male (sex=1 not summed): age 2 + cancer 2 + hg2 3 + hearing 2 = 9 (Intermediate edge)
      { given: { sex: 1, age: 2, cancer: 2, dose: 0, drugs: 0, hg2: 3, creatinine: 0, hearing: 2, falls: 0, meds: 0, walking: 0, social: 0 }, value: 9, verdict: "Intermediate" },
      // Male (sex=1 not summed): age 2 + cancer 2 + dose 2 + drugs 2 + walking 2 = 10 (High edge)
      { given: { sex: 1, age: 2, cancer: 2, dose: 2, drugs: 2, hg2: 0, creatinine: 0, hearing: 0, falls: 0, meds: 0, walking: 2, social: 0 }, value: 10, verdict: "High" },
    ],
  },
  "crash-score": {
    source: "chemotherapy-risk-assessment-scale-high-age-patients-crash-score",
    cases: [
      // Haem: 0+1+0+0=1 (Low); Non-haem: 0+1+0+0=1 (Low); Combined: 2
      {
        given: { chemo: 0, dbp: 1, iadl: 0, ldh: 0, ecog: 1, mmhs: 0, mna: 0 },
        value: 2,
        verdict: "Low combined",
        rows: [
          ["Haematologic score", "1 (Low)"],
          ["Non-haematologic score", "1 (Low)"],
        ],
      },
      // Haem: 1+1+1+2=5 (Int-high); Non-haem: 1+1+2+0=4 (Low-int); Combined: 1+1+1+2+1+2+0=8
      {
        given: { chemo: 1, dbp: 1, iadl: 1, ldh: 2, ecog: 1, mmhs: 2, mna: 0 },
        value: 8,
        verdict: "Intermediate-high combined",
        rows: [
          ["Haematologic score", "5 (Intermediate-high)"],
          ["Non-haematologic score", "4 (Low-intermediate)"],
        ],
      },
      // Haem: 2+1+1+2=6 (High); Non-haem: 2+2+2+0=6 (Int-high); Combined: 10
      { given: { chemo: 2, dbp: 1, iadl: 1, ldh: 2, ecog: 2, mmhs: 2, mna: 0 }, value: 10, verdict: "High combined" },
    ],
  },
  "ctcae-blood-lymphatic": {
    source: "common-terminology-criteria-adverse-events-ctcae",
    deviates: "Fixes off-by-one/skipped option values in reference inputs to match CTCAE v5.0 grades 1 to 5, bone marrow hypocellularity tip, febrile neutropenia typo, and haemolysis >=2 g/dL threshold.",
    cases: [
      { given: { ae_blood: 1, b1: 1 }, value: "Grade 1", verdict: "Mild" },
      { given: { ae_blood: 6, b6: 2 }, value: "Grade 2", verdict: "Moderate" },
      { given: { ae_blood: 5, b5: 3 }, value: "Grade 3", verdict: "Severe" },
      { given: { ae_blood: 2, b2: 4 }, value: "Grade 4", verdict: "Life-threatening" },
    ],
  },
  "dipss-myelofibrosis": {
    source: "dipss-dynamic-international-prognostic-scoring-system-myelofibrosis",
    cases: [
      // DIPSS: 0 pts = Low
      { given: { q1: 0, q2: 0, q3: 0, q4: 0, q5: 0, q6: 0 }, value: 0, verdict: "Low risk (DIPSS)" },
      // DIPSS: 1 + 2 = 3 pts = Intermediate-2
      { given: { q1: 1, q2: 0, q3: 2, q4: 0, q5: 0, q6: 0 }, value: 3, verdict: "Intermediate-2 risk (DIPSS)" },
      // DIPSS: 1 + 1 = 2 (Int-1 -> 1 pt); DIPSS Plus: 1 + 1 (karyotype) = 2 (Int-2)
      { given: { q1: 1, q2: 0, q3: 0, q4: 1, q5: 0, q6: 1, q7: 1, q8: 0, q9: 0 }, value: 2, verdict: "Intermediate-2 risk (DIPSS Plus)", rows: [["DIPSS score", "2 (Intermediate-1 risk)"]] },
      // DIPSS: 1 + 1 + 2 + 1 = 5 (High -> 3 pts); DIPSS Plus: 3 + 1 + 1 = 5 (High)
      { given: { q1: 1, q2: 1, q3: 2, q4: 1, q5: 0, q6: 1, q7: 1, q8: 1, q9: 0 }, value: 5, verdict: "High risk (DIPSS Plus)" },
    ],
  },
};

export default cases;
