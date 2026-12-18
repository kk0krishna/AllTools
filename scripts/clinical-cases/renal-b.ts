import type { Cases } from "./types";

const cases: Cases = {
  "licurse-score": {
    source: "licurse-score-renal-ultrasound",
    deviates: "Yes/no items for heart failure, sepsis and drug exposure score 1 for No and 0 for Yes, as in the reference. Earlier hydronephrosis starts unanswered.",
    cases: [
      { given: { hn: 1 }, value: "High-risk group" },
      // Black 0, no UTI 0, no obstruction 0, then heart failure absent 1, sepsis absent 1, drug exposure absent 1 = 3
      { given: { hn: 0, race: 0 }, value: 3, verdict: "Medium" },
      // everything protective missing: 0
      { given: { hn: 0, race: 0, chf: 0, aki: 0, exposure: 0 }, value: 0, verdict: "Low" },
      // Black 0 + 0 + 0 + heart failure 0 + 1 + 1 = 2
      { given: { hn: 0, race: 0, chf: 0 }, value: 2, verdict: "Low" },
      // non-Black 1 + 0 + 0 + 1 + 1 + 1 = 4
      { given: { hn: 0, race: 1 }, value: 4, verdict: "High" },
      // 1 + 1 + 1 + 1 + 1 + 1 = 6
      { given: { hn: 0, race: 1, uti: 1, obs: 1 }, value: 6, verdict: "High" },
    ],
  },
  "mdrd-egfr": {
    source: "mdrd-gfr-equation",
    cases: [
      // 175 x 1.0^-1.154 x 60^-0.203 = 175 x 0.4355 = 76.2
      { given: { sex: 0, age: 60, creatinine: 1 }, value: 76, verdict: "G2" },
      // x 0.742 = 56.6
      { given: { sex: 1, age: 60, creatinine: 1 }, value: 57, verdict: "G3a" },
      // x 1.212 = 92.4
      { given: { sex: 0, age: 60, creatinine: 1, black_race: 1 }, value: 92, verdict: "G1" },
      // 175 x 3^-1.154 x 70^-0.203 = 20.8
      { given: { sex: 0, age: 70, creatinine: 3 }, value: 21, verdict: "G4" },
      // black_race answered No gives no uplift
      { given: { sex: 0, age: 60, creatinine: 1, black_race: 2 }, value: 76 },
    ],
  },
  "modified-sgarbossa-criteria": {
    source: "modified-sgarbossas-criteria-mi-left-bundle-branch-block",
    cases: [
      { given: { concordant_st_elevation: 0, concordant_st_depression: 0, discordant_st_elevation: 0 }, value: "Negative" },
      { given: { concordant_st_elevation: 1, concordant_st_depression: 0, discordant_st_elevation: 0 }, value: "Positive" },
      { given: { concordant_st_elevation: 0, concordant_st_depression: 1, discordant_st_elevation: 0 }, value: "Positive" },
      { given: { concordant_st_elevation: 0, concordant_st_depression: 0, discordant_st_elevation: 1 }, value: "Positive" },
    ],
  },
  "renal-nephrometry-score": {
    source: "renal-nephrometry-score",
    cases: [
      // 1 + 1 + 1 + 1 = 4, anterior
      { given: { radius: 1, exo: 1, nearness: 1, ant: 0, loc: 1 }, value: "4A", verdict: "Low" },
      // 2 + 1 + 1 + 2 = 6 is the top of low
      { given: { radius: 2, exo: 1, nearness: 1, ant: 1, loc: 2 }, value: "6P", verdict: "Low" },
      // 2 + 2 + 2 + 1 = 7, posterior, hilar
      { given: { radius: 2, exo: 2, nearness: 2, ant: 1, loc: 1, hilum: 1 }, value: "7PH", verdict: "Intermediate" },
      // 3 + 2 + 2 + 2 = 9 is the top of intermediate
      { given: { radius: 3, exo: 2, nearness: 2, ant: 2, loc: 2 }, value: "9X", verdict: "Intermediate" },
      // 3 + 3 + 2 + 2 = 10
      { given: { radius: 3, exo: 3, nearness: 2, ant: 0, loc: 2 }, value: "10A", verdict: "High" },
      // 3 + 3 + 3 + 3 (entirely between the lines scores 3) = 12
      { given: { radius: 3, exo: 3, nearness: 3, ant: 2, loc: 5 }, value: "12X", verdict: "High" },
    ],
  },
  "schwartz-egfr": {
    source: "revised-schwartz-equation-glomerular-filtration-rate-gfr-2009",
    cases: [
      // 0.413 x 120 / 0.6 = 82.6
      { given: { ht: 120, cr: 0.6 }, value: 83, verdict: "G2" },
      // 0.413 x 100 / 1.5 = 27.5
      { given: { ht: 100, cr: 1.5 }, value: 28, verdict: "G4" },
      // 0.413 x 160 / 5 = 13.2
      { given: { ht: 160, cr: 5 }, value: 13, verdict: "G5" },
    ],
  },
  "rifle-criteria": {
    source: "rifle-criteria-acute-kidney-injury-aki",
    deviates: "Each of the three criteria has an extra first option, value 0, for 'not reached', so one criterion alone can set the class. The creatinine option now reads '4 mg/dL after a sudden rise of 0.5 or more', as in the original paper.",
    cases: [
      { given: { esrd: 1 }, value: "E" },
      { given: { esrd: 0, arf: 1 }, value: "L" },
      { given: { esrd: 0, arf: 0, cr: 0, gfr: 0, uo: 0 }, value: "None" },
      { given: { esrd: 0, arf: 0, cr: 1, gfr: 0, uo: 0 }, value: "R" },
      // worst of the three: urine output gives injury
      { given: { esrd: 0, arf: 0, cr: 1, gfr: 1, uo: 2 }, value: "I" },
      { given: { esrd: 0, arf: 0, cr: 3, gfr: 0, uo: 0 }, value: "F" },
      // failure reached through oliguria
      { given: { esrd: 0, arf: 0, cr: 0, gfr: 0, uo: 3 }, value: "F (FO)" },
    ],
  },
  "sampson-ldl": {
    source: "sampson-equation-low-density-lipoprotein-cholesterol-ldl-c",
    cases: [
      // non-HDL 150: 200/0.948 - 50/0.971 - (150/8.56 + 150 x 150/2140 - 150^2/16100) - 9.44 = 210.97 - 51.49 - 26.64 - 9.44 = 123.4
      // modified: 150 - 17.92 - 8.52 + 1.29 = 124.8
      { given: { tc: 200, hdl: 50, tg: 150 }, value: 123, verdict: "Near optimal", rows: [["Modified Sampson", "125 mg/dL"]] },
      // non-HDL 210: original 106.5; modified 111.3
      { given: { tc: 250, hdl: 40, tg: 600 }, value: 106, rows: [["Modified Sampson", "111 mg/dL"]] },
      // above 800 only the modified equation: 300 - 40 = 260; 260 - 107.5 - 88.6 + 46.6 = 110.4
      { given: { tc: 300, hdl: 40, tg: 900 }, value: 110, rows: [["Original Sampson", "Not validated above 800 mg/dL"]] },
      // non-HDL 240: original 211.8
      { given: { tc: 280, hdl: 40, tg: 150 }, value: 212, verdict: "Very high" },
      { given: { tc: 200, hdl: 40, tg: 1200 }, value: "Not reliable" },
    ],
  },
  "serum-osmolality": {
    source: "serum-osmolality-osmolarity",
    cases: [
      // 2 x 140 + 14 / 2.8 + 90 / 18 = 280 + 5 + 5 = 290
      { given: { sodium: 140, bun: 14, glucose: 90 }, value: 290, rows: [["Traditional equation", "290 mOsm/kg"]] },
      // gap 300 - 290 = 10, not raised
      { given: { sodium: 140, bun: 14, glucose: 90, measured_serum: 300 }, value: 10, verdict: "not raised" },
      { given: { sodium: 140, bun: 14, glucose: 90, measured_serum: 302 }, value: 12, verdict: "Raised" },
      // ethanol 200: traditional 290 + 43.5 = 333.5; Purssell 290 + 54.05 = 344.05; gap 360 - 344.05 = 15.95
      { given: { sodium: 140, bun: 14, glucose: 90, ethanol: 200, measured_serum: 360 }, value: 16, verdict: "Raised", rows: [["Traditional equation", "333 mOsm/kg"], ["Purssell equation", "344 mOsm/kg"]] },
      { given: { sodium: 140, bun: 14, glucose: 90, ethanol: 200, measured_serum: 350 }, value: 6, verdict: "not raised" },
    ],
  },
  "sgarbossa-criteria": {
    source: "sgarbossas-criteria-mi-left-bundle-branch-block",
    deviates: "Third finding worded as a proportion of the S wave (Smith), with the 1996 5 mm rule named in the hint. Findings start unanswered.",
    cases: [
      { given: { concordant_st_elevation: 0, concordant_st_depression: 0, discordant_st_elevation: 0 }, value: 0, verdict: "below 3" },
      { given: { concordant_st_elevation: 0, concordant_st_depression: 0, discordant_st_elevation: 2 }, value: 2, verdict: "below 3" },
      { given: { concordant_st_elevation: 0, concordant_st_depression: 3, discordant_st_elevation: 0 }, value: 3, verdict: "3 or more" },
      { given: { concordant_st_elevation: 5, concordant_st_depression: 3, discordant_st_elevation: 2 }, value: 10, verdict: "3 or more" },
    ],
  },
  "corrected-sodium-hyperglycemia": {
    source: "sodium-correction-hyperglycemia",
    cases: [
      // Katz 140 + 0.016 x 400 = 146.4. Hillier 140 + 0.024 x 400 = 149.6
      { given: { sodium: 140, glucose: 500 }, value: 146.4, verdict: "High", rows: [["Hillier factor (2.4 per 100)", "149.6 mmol/L"]] },
      // Katz 120 + 0.016 x 500 = 128. Hillier 120 + 12 = 132
      { given: { sodium: 120, glucose: 600 }, value: 128, verdict: "low", rows: [["Hillier factor (2.4 per 100)", "132 mmol/L"]] },
      // Katz 132 + 6.4 = 138.4. Hillier 132 + 9.6 = 141.6
      { given: { sodium: 132, glucose: 500 }, value: 138.4, verdict: "usual range", rows: [["Hillier factor (2.4 per 100)", "141.6 mmol/L"]] },
      { given: { sodium: 138, glucose: 100 }, value: 138, verdict: "no correction" },
    ],
  },
};

export default cases;
