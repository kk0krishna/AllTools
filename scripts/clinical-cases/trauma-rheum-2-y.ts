import type { Cases } from "./types";

const cases: Cases = {
  "revised-urinary-incontinence-scale": {
    source: "revised-urinary-incontinence-scale-ruis",
    cases: [
      { given: {}, value: 0, verdict: "No incontinence" },
      { given: { leakfreq: 2 }, value: 2, verdict: "Symptoms present" },
      // 3 + 2 + 1 + 4 + 3
      { given: { urgency: 3, activity: 2, drops: 1, leakfreq: 4, lose: 3 }, value: 13, verdict: "Symptoms present" },
    ],
  },
  "rule-of-7s-lyme-meningitis": {
    source: "rule-7s-lyme-meningitis",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      { given: { headache: 1 }, value: 1, verdict: "Not low risk" },
      { given: { headache: 1, csf: 1, palsy: 1 }, value: 3, verdict: "Not low risk" },
    ],
  },
  "rule-of-nines-burns": {
    source: "rule-nines",
    deviates: "Chest and abdomen is labelled for the reference's Torso; ids q1 to q8 kept. Result bands added from common burn referral and fluid thresholds.",
    cases: [
      { given: {}, value: 0, verdict: "No burned area" },
      { given: { q6: 1 }, value: 1, verdict: "Smaller burn" },
      // 9 + 1 = 10, edge of the smaller band
      { given: { q4: 9, q6: 1 }, value: 10, verdict: "Smaller burn" },
      // 9 + 4.5
      { given: { q4: 9, q5: 4.5 }, value: 13.5, verdict: "Over 10%" },
      // 9 + 18
      { given: { q1: 9, q2: 18 }, value: 27, verdict: "Large burn" },
    ],
  },
  "sdai-rheumatoid-arthritis": {
    source: "simple-disease-activity-index-sdai-rheumatoid-arthritis",
    deviates: "CRP is typed in mg/L (or mg/dL) and converted to mg/dL inside the formula.",
    cases: [
      // 0 + 0 + 0.5 + 1 + 1 = 2.5
      { given: { tender: 0, swollen: 0, crp: 5, pt: 1, md: 1 }, value: 2.5, verdict: "Remission" },
      // 1 + 1 + 0.3 + 0.5 + 0.5 = 3.3, edge
      { given: { tender: 1, swollen: 1, crp: 3, pt: 0.5, md: 0.5 }, value: 3.3, verdict: "Remission" },
      // 3 + 2 + 1 + 2.5 + 2.5 = 11, edge of low
      { given: { tender: 3, swollen: 2, crp: 10, pt: 2.5, md: 2.5 }, value: 11, verdict: "Low" },
      // 6 + 4 + 1 + 2.5 + 2 = 15.5
      { given: { tender: 6, swollen: 4, crp: 10, pt: 2.5, md: 2 }, value: 15.5, verdict: "Moderate" },
      // 10 + 8 + 1 + 4 + 3 = 26, edge of moderate
      { given: { tender: 10, swollen: 8, crp: 10, pt: 4, md: 3 }, value: 26, verdict: "Moderate" },
      // 10 + 8 + 2 + 5 + 4 = 29
      { given: { tender: 10, swollen: 8, crp: 20, pt: 5, md: 4 }, value: 29, verdict: "High" },
    ],
  },
  "simplified-motor-score": {
    source: "simplified-motor-score-sms",
    cases: [
      { given: { patient_response: 2 }, value: 2, verdict: "Obeys" },
      { given: { patient_response: 1 }, value: 1, verdict: "Localises" },
      { given: { patient_response: 0 }, value: 0, verdict: "Withdraws" },
    ],
  },
  "slics-subaxial-injury": {
    source: "subaxial-injury-classification-severity-scale-slics",
    deviates: "Reference label 'Indeterminate' kept; values identical. Cord compression question shown only when a neurological deficit is chosen.",
    cases: [
      { given: { morph: 1, dis: 0, neuro: 0 }, value: 1, verdict: "Non-operative" },
      // 2 + 1 + 0 = 3
      { given: { morph: 2, dis: 1, neuro: 0 }, value: 3, verdict: "Non-operative" },
      // 2 + 1 + 1 + 0 = 4
      { given: { morph: 2, dis: 1, neuro: 1, cord: 0 }, value: 4, verdict: "Non-operative or operative" },
      // 2 + 1 + 2 + 0 = 5
      { given: { morph: 2, dis: 1, neuro: 2, cord: 0 }, value: 5, verdict: "Operative" },
      // 4 + 2 + 3 + 1 = 10
      { given: { morph: 4, dis: 2, neuro: 3, cord: 1 }, value: 10, verdict: "Operative" },
    ],
  },
  "tlics-thoracolumbar-injury": {
    source: "thoracolumbar-injury-classification-severity-scale-tlics",
    deviates: "Starts on 'None of these' for injury shape, the harmless state; the reference's first option is compression.",
    cases: [
      // 2 + 0 + 0 = 2
      { given: { morph: 2, neuro: 0, pos: 0 }, value: 2, verdict: "Non-operative" },
      // 1 + 0 + 2 = 3
      { given: { morph: 1, neuro: 0, pos: 2 }, value: 3, verdict: "Non-operative" },
      // 2 + 2 + 0 = 4
      { given: { morph: 2, neuro: 2, pos: 0 }, value: 4, verdict: "Non-operative or operative" },
      // 2 + 3 + 0 = 5
      { given: { morph: 2, neuro: 3, pos: 0 }, value: 5, verdict: "Operative" },
      // 4 + 3 + 3 = 10
      { given: { morph: 4, neuro: 3, pos: 3 }, value: 10, verdict: "Operative" },
    ],
  },
  "triss-trauma-survival": {
    source: "trauma-score-injury-severity-score-triss",
    cases: [
      // b = -1.2470 + 0.9544 x 7.8408 - 0.0768 x 9 = 5.5451; 1 / (1 + e^-5.5451) = 0.9961
      { given: { traumatype: 0, rts: 7.8408, iss: 9, a: 0 }, value: 99.6, verdict: "more likely" },
      // b = -1.2470 + 3.8176 - 1.92 - 1.9052 = -1.2546; 1 / (1 + e^1.2546) = 0.2219
      { given: { traumatype: 0, rts: 4, iss: 25, a: 1 }, value: 22.2, verdict: "less likely" },
      // b = -0.6029 + 1.1430 x 5.5 - 0.1516 x 16 = 3.2580; 1 / (1 + e^-3.258) = 0.9630
      { given: { traumatype: 1, rts: 5.5, iss: 16, a: 0 }, value: 96.3, verdict: "more likely" },
    ],
  },
  "urine-output-fluid-balance": {
    source: "urine-output-fluid-balance",
    cases: [
      // 1680 / (70 x 24) = 1.0
      { given: { wt: 70, uop: 1680, hrs: 24 }, value: 1, verdict: "Above" },
      // 800 / (80 x 24) = 0.4167
      { given: { wt: 80, uop: 800, hrs: 24 }, value: 0.42, verdict: "Oliguria" },
      // 1200 / (70 x 24) = 0.714; balance 2000 - 1200 = +800
      { given: { wt: 70, uop: 1200, hrs: 24, ins: 2000 }, value: 0.71, verdict: "Normal for an adult", rows: [["Net balance (intake minus urine)", "+800 mL"]] },
      // 1200 / (100 x 24) = 0.5 exactly, not oliguria
      { given: { wt: 100, uop: 1200, hrs: 24 }, value: 0.5, verdict: "Normal for an adult" },
    ],
  },
  "vacs-index-1": {
    source: "veterans-aging-cohort-study-vacs-1.0-index",
    deviates: "CD4 band '50 - 100' written as 50 to 99 to remove the overlap with 100 to 199; age band 65 or older (the reference table once says 60).",
    cases: [
      { given: {}, value: 0, verdict: "Higher totals" },
      // 12 + 10 + 5
      { given: { age: 12, cd4: 10, hepc: 5 }, value: 27, verdict: "Higher totals" },
      // 27 + 29 + 14 + 38 + 25 + 26 + 5
      { given: { age: 27, cd4: 29, rna: 14, hgb: 38, fib4: 25, egfr: 26, hepc: 5 }, value: 164, verdict: "Higher totals" },
    ],
  },
  "vacs-index-2": {
    source: "veterans-aging-cohort-study-vacs-2.0-index",
    deviates:
      "Only the albumin, WBC and BMI terms and FIB-4 are computed (full model not confirmed). Sex, CD4, eGFR, HIV RNA, haemoglobin and HCV are optional because they do not affect the result.",
    cases: [
      // FIB-4 = 50 x 40 / (200 x sqrt(36)) = 1.667; all terms zero so hazard = 1
      { given: { age: 50, ast: 40, alt: 36, platelet: 200, alb: 4, wbc: 5.5, bmi: 25 }, value: 1, rows: [["FIB-4", "1.67"]] },
      // 0.443 + 0.126 x 3 + 0.055 x 5 = 1.096; e^1.096 = 2.99
      { given: { age: 50, ast: 40, alt: 36, platelet: 200, alb: 3, wbc: 8.5, bmi: 20 }, value: 2.99 },
      // clamped: albumin 2 (+0.886), WBC 11 (+0.693), BMI 35 (-0.55) = 1.029; e^1.029 = 2.80
      { given: { age: 50, ast: 40, alt: 36, platelet: 200, alb: 1, wbc: 20, bmi: 40 }, value: 2.8 },
    ],
  },
  "snellen-visual-acuity": {
    source: "visual-acuity-testing-snellen-chart",
    deviates: "Each line is mapped to its standard 20/x fraction (not given in the reference). Values 0 to 10 are kept.",
    cases: [
      { given: { line: 0 }, value: "20/200", verdict: "Markedly", rows: [["Metric", "6/60"], ["Decimal", "0.10"], ["logMAR", "1.00"]] },
      // log10(40 / 20) = 0.30
      { given: { line: 4 }, value: "20/40", verdict: "Slightly", rows: [["Metric", "6/12"], ["Decimal", "0.50"], ["logMAR", "0.30"]] },
      { given: { line: 7 }, value: "20/20", verdict: "Normal", rows: [["Metric", "6/6"], ["Decimal", "1.00"], ["logMAR", "0.00"]] },
      // log10(10 / 20) = -0.30
      { given: { line: 10 }, value: "20/10", verdict: "Normal", rows: [["logMAR", "-0.30"]] },
    ],
  },
  "wound-closure-classification": {
    source: "wound-closure-classification",
    cases: [
      { given: { classification: 1 }, value: "Primary" },
      { given: { classification: 2 }, value: "Secondary" },
      { given: { classification: 3 }, value: "Tertiary" },
    ],
  },
  "nrpe-natriuretic-response": {
    source: "natriuretic-response-prediction-equation-nrpe",
    cases: [
      // BSA = 0.007184 x 175^0.725 x 80^0.425 = 1.956; volume = 50 x (1.956/1.73) x (1.5/50) x 195 = 330.7 mL; Na = 330.7 x 60 / 1000 = 19.8
      { given: { egfr: 50, height: 175, weight: 80, cr_serum: 1.5, cr_urine: 50, na_urine: 60 }, value: 19.8, verdict: "Poor", rows: [["Body surface area (DuBois)", "1.96 m²"]] },
      // BSA = 1.622; volume = 30 x (1.622/1.73) x (2/20) x 195 = 548.5 mL; Na = 54.85
      { given: { egfr: 30, height: 160, weight: 60, cr_serum: 2, cr_urine: 20, na_urine: 100 }, value: 54.9, verdict: "Suboptimal" },
      // BSA = 2.195; volume = 70 x (2.195/1.73) x (1/20) x 195 = 866.0 mL; Na = 866.0 x 150 / 1000 = 129.9
      { given: { egfr: 70, height: 180, weight: 100, cr_serum: 1, cr_urine: 20, na_urine: 150 }, value: 129.9, verdict: "Excellent" },
    ],
  },
  "katz-adl-index": {
    source: "katz-index-independence-activities-daily-living-adl",
    deviates: "Option order and values (1 independent, 0 dependent) as in the reference. Grade is worked out from which functions are lost, not only how many.",
    cases: [
      { given: {}, value: "Grade A" },
      // one dependent, any function
      { given: { f: 0 }, value: "Grade B" },
      // bathing + dressing
      { given: { a: 0, b: 0 }, value: "Grade C" },
      // bathing + dressing + toileting + transferring + continence
      { given: { a: 0, b: 0, c: 0, d: 0, e: 0 }, value: "Grade F" },
      // bathing + any one other is still C
      { given: { a: 0, c: 0 }, value: "Grade C" },
      // toileting + transferring with bathing intact fits no grade
      { given: { c: 0, d: 0 }, value: "Other" },
      { given: { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 }, value: "Grade G" },
    ],
  },
};

export default cases;
