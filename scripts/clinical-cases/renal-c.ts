import type { Cases } from "./types";

const cases: Cases = {
  "sodium-correction-rate": {
    source: "sodium-correction-rate-hyponatremia-hypernatremia",
    deviates: "The two fluid lists for sodium of 136 and above are merged into one question (same options and values). Fluid lists appear by sodium: 135 or below hypertonic list, above 135 the other.",
    cases: [
      // man 70 kg: water 0.6 x 70 = 42 L; change per litre (513 - 120) / 43 = 9.14; rate 1000 x 0.33 / 9.14 = 36.1 mL/h
      { given: { sex: 0, age: 2, weight: 70, sodium: 120, fluid_type_hypo: 1, origrate: 0.33 }, value: 36, rows: [["Total body water", "42 L"], ["Sodium change per litre infused", "9.14 mmol/L"]] },
      // elderly woman 60 kg: water 0.45 x 60 = 27 L; change (0 - 160) / 28 = -5.71; rate 330 / 5.71 = 57.75
      { given: { sex: 1, age: 3, weight: 60, sodium: 160, fluid_type_hyper: 6, origrate: 0.33 }, value: 58, rows: [["Sodium change per litre infused", "-5.71 mmol/L"]] },
      // child 20 kg: water 12 L; change (154 - 118) / 13 = 2.77; rate 1000 x 0.5 / 2.77 = 180.6; pace of 12 per day is flagged
      { given: { sex: 0, age: 1, weight_nonadult: 20, sodium: 118, fluid_type_hypo: 2, origrate: 0.5 }, value: 181, verdict: "above 8", rows: [["Change over 24 hours at this pace", "12 mmol/L"]] },
    ],
  },
  "sodium-deficit": {
    source: "sodium-deficit-hyponatremia",
    cases: [
      // Watson, man: 2.447 - 0.09516 x 60 + 0.1074 x 175 + 0.3362 x 80 = 42.43 L; x (140 - 120) = 848.6
      { given: { sex: 1, age: 1, age_no: 60, height: 175, weight: 80, sodium: 120, desired_sodium: 140 }, value: 849 },
      // Watson, woman: -2.097 + 0.1069 x 165 + 0.2466 x 60 = 30.34 L; x 10 = 303.4
      { given: { sex: 0, age: 1, age_no: 50, height: 165, weight: 60, sodium: 125, desired_sodium: 135 }, value: 303 },
      // child: 0.6 x 20 x 10 = 120
      { given: { sex: 0, age: 0, weight: 20, sodium: 125, desired_sodium: 135 }, value: 120 },
      { given: { sex: 1, age: 0, weight: 20, sodium: 140, desired_sodium: 135 }, value: 0, verdict: "No deficit" },
    ],
  },
  "urine-protein-creatinine-ratio": {
    source: "urinary-protein-excretion-estimation",
    cases: [
      { given: { pro: 15, cre: 100 }, value: 0.15, verdict: "normal" },
      // 20 / 100 = 0.2 is the start of the middle band
      { given: { pro: 20, cre: 100 }, value: 0.2, verdict: "investigate" },
      { given: { pro: 350, cre: 100 }, value: 3.5, verdict: "investigate", rows: [["In mg per g", "3500 mg/g"]] },
      { given: { pro: 400, cre: 100 }, value: 4, verdict: "Nephrotic" },
    ],
  },
  "urine-anion-gap": {
    source: "urine-anion-gap",
    cases: [
      // 20 + 30 - 80 = -30
      { given: { na: 20, k: 30, cl: 80 }, value: -30, verdict: "Negative" },
      // 40 + 30 - 60 = 10
      { given: { na: 40, k: 30, cl: 60 }, value: 10, verdict: "positive" },
      // 30 + 20 - 50 = 0 counts with the positive side
      { given: { na: 30, k: 20, cl: 50 }, value: 0, verdict: "positive" },
    ],
  },
  "vurx-score": {
    source: "vesicoureteral-reflux-index-vurx",
    cases: [
      // male 0 + voiding 1 + 0 + 0 = 1
      { given: { gender: 0, time: 1, anomaly: 0, grade: 0 }, value: 1, verdict: "very likely to resolve" },
      // male 0 + late filling 2 = 2
      { given: { gender: 0, time: 2, anomaly: 0, grade: 0 }, value: 2, verdict: "likely to resolve" },
      // female 1 + late filling 2 = 3
      { given: { gender: 1, time: 2, anomaly: 0, grade: 0 }, value: 3, verdict: "about half" },
      // male 0 + early filling 3 + grade 4 to 5 1 = 4
      { given: { gender: 0, time: 3, anomaly: 0, grade: 1 }, value: 4, verdict: "unlikely" },
      // male 0 + 3 + anomaly 1 + grade 1 = 5
      { given: { gender: 0, time: 3, anomaly: 1, grade: 1 }, value: 5, verdict: "very unlikely" },
      // female 1 + 3 + 1 + 1 = 6
      { given: { gender: 1, time: 3, anomaly: 1, grade: 1 }, value: 6, verdict: "highest" },
    ],
  },
  "winters-formula": {
    source: "winters-formula-metabolic-acidosis-compensation",
    cases: [
      // 1.5 x 10 + 8 = 23, range 21 to 25, wide 18 to 28
      { given: { bicarbonate: 10 }, value: 23, verdict: "21 to 25", rows: [["Wider range (±5)", "18 to 28 mmHg"]] },
      // 1.5 x 15 + 8 = 30.5
      { given: { bicarbonate: 15 }, value: 30.5, verdict: "28.5 to 32.5" },
      // 1.5 x 24 + 8 = 44
      { given: { bicarbonate: 24 }, value: 44 },
    ],
  },
  "mehran-score": {
    source: "mehran-score-post-pci-contrast-nephropathy",
    deviates: "The contrast volume gives 1 point for each full 100 mL (rounded down). eGFR groups are choices with the reference's values.",
    cases: [
      { given: { cmv: 0 }, value: 0, verdict: "Low" },
      // heart failure 5 + 0 contrast = 5, top of low
      { given: { chf: 5, cmv: 0 }, value: 5, verdict: "Low" },
      // 5 + 100 mL = 1 point = 6
      { given: { chf: 5, cmv: 100 }, value: 6, verdict: "Moderate" },
      // 99 mL gives no point
      { given: { chf: 5, cmv: 99 }, value: 5, verdict: "Low" },
      // age 4 + diabetes 3 + contrast 1 + eGFR 2 = 10
      { given: { age: 4, diab: 3, cmv: 150, gfr: 2 }, value: 10, verdict: "Moderate" },
      // hypotension 5 + heart failure 5 + age 4 + contrast 1 = 15
      { given: { hypo: 5, chf: 5, age: 4, cmv: 100 }, value: 15, verdict: "High" },
      // 15 + eGFR 2 = 17
      { given: { hypo: 5, chf: 5, age: 4, cmv: 100, gfr: 2 }, value: 17, verdict: "Very high" },
      // 5 + 5 + 5 + 4 + 3 + 3 + 3 + 6 = 34
      { given: { hypo: 5, pump: 5, chf: 5, age: 4, anemia: 3, diab: 3, cmv: 300, gfr: 6 }, value: 34, verdict: "Very high" },
    ],
  },
  "kinetic-egfr": {
    source: "kinetic-estimated-glomerular-filtration-rate-kegfr",
    cases: [
      // man 50: MDRD at Cr 1.0 = 175 x 50^-0.203 = 79.1; mean Cr 2.5; multiplier 1 - 24 x 1 / (24 x 1.5) = 0.333; 1 x 79.1 / 2.5 x 0.333 = 10.5
      { given: { sex: 0, age: 50, Cr: 1, Cr1: 2, Cr2: 3, t: 24 }, value: 11, verdict: "At or below 30" },
      // creatinine steady at 1.5: multiplier 1; 79.1 / 1.5 = 52.7
      { given: { sex: 0, age: 50, Cr: 1, Cr1: 1.5, Cr2: 1.5, t: 24 }, value: 53, verdict: "Above 30" },
      // falling creatinine: multiplier capped at 1; 79.1 / 2.5 = 31.6
      { given: { sex: 0, age: 50, Cr: 1, Cr1: 3, Cr2: 2, t: 24 }, value: 32, verdict: "Above 30" },
      // Black woman 70, baseline 1.2: MDRD 175 x 1.2^-1.154 x 70^-0.203 x 1.212 x 0.742 = 53.8; mean 2.2; multiplier 1 - 24 x 0.4 / 18 = 0.467; 1.2 x 53.8 / 2.2 x 0.467 = 13.7
      { given: { sex: 1, age: 70, Cr: 1.2, Cr1: 2, Cr2: 2.4, t: 12, race: 1 }, value: 14, verdict: "At or below 30" },
      // man 60, baseline 0.8: MDRD 98.6; mean 1.1; multiplier 1 - 24 x 0.2 / 72 = 0.933; 0.8 x 98.6 / 1.1 x 0.933 = 66.9
      { given: { sex: 0, age: 60, Cr: 0.8, Cr1: 1, Cr2: 1.2, t: 48 }, value: 67 },
    ],
  },
  "martin-hopkins-ldl": {
    source: "martin-equation-low-density-lipoprotein-cholesterol-ldl-c",
    cases: [
      // non-HDL 150; TG 147 to 154 and non-HDL 130 to 159 give 5.7; 150 - 150 / 5.7 = 123.7
      { given: { tc: 200, hdl: 50, tg: 150 }, value: 124, rows: [["Factor used", "5.7"]] },
      // non-HDL 225; TG 293 to 399 and non-HDL 220 or more give 5.9; 225 - 300 / 5.9 = 174.2
      { given: { tc: 260, hdl: 35, tg: 300 }, value: 174 },
      // non-HDL 90; TG 174 to 185 and non-HDL under 100 give 7; 90 - 180 / 7 = 64.3. Friedewald 54
      { given: { tc: 140, hdl: 50, tg: 180 }, value: 64, rows: [["Friedewald, for comparison", "54 mg/dL"]] },
      { given: { tc: 260, hdl: 35, tg: 400 }, value: "Measure LDL" },
      { given: { tc: 100, hdl: 120, tg: 100 }, value: "Check values" },
    ],
  },
  "phenytoin-albumin-correction": {
    source: "phenytoin-dilantin-correction-albumin-renal-failure",
    deviates: "A correction is also applied when creatinine clearance is under 20, even if albumin is above 3.2, because the renal factor covers that case. The unit choice and the two level fields follow the reference.",
    cases: [
      // 12 / (0.275 x 2.5 + 0.1) = 12 / 0.7875 = 15.2
      { given: { unit: 0, phenytoin_microg: 12, albumin: 2.5 }, value: 15.2, verdict: "within" },
      // renal: 13 / (0.2 x 2.5 + 0.1) = 13 / 0.6 = 21.7
      { given: { unit: 0, phenytoin_microg: 13, albumin: 2.5, crcl_20: 1 }, value: 21.7, verdict: "above" },
      // 5 / (0.275 x 2 + 0.1) = 5 / 0.65 = 7.7
      { given: { unit: 0, phenytoin_microg: 5, albumin: 2 }, value: 7.7, verdict: "below" },
      // albumin above 3.2 and no renal failure: unchanged
      { given: { unit: 0, phenytoin_microg: 15, albumin: 4 }, value: 15, verdict: "No correction" },
      // 50 umol/L / 0.65 = 76.9 umol/L (19.4 ug/mL)
      { given: { unit: 1, phenytoin_microm: 50, albumin: 2 }, value: 76.9, verdict: "within" },
      // renal with albumin 4: 15 / (0.2 x 4 + 0.1) = 16.7
      { given: { unit: 0, phenytoin_microg: 15, albumin: 4, crcl_20: 1 }, value: 16.7, verdict: "within" },
    ],
  },
  "kawasaki-disease-criteria": {
    source: "kawasaki-disease-diagnostic-criteria",
    deviates: "Early and late hand and foot changes are kept as two questions but count as one principal feature, as in the AHA criteria. Fever starts unanswered.",
    cases: [
      // rash, eyes, mouth, node = 4 features with fever
      { given: { fever: 1, exanth: 1, conjunct: 1, lips: 1, lad: 1 }, value: "Met" },
      // early and late hand changes count once: 1 + rash + eyes = 3
      { given: { fever: 1, acute: 1, subacute: 1, exanth: 1, conjunct: 1 }, value: "Incomplete", rows: [["Principal features present", "3 of 5"]] },
      // one feature but coronary disease
      { given: { fever: 1, lips: 1, cad: 1 }, value: "Met" },
      { given: { fever: 1, lips: 1 }, value: "Not met" },
      { given: { fever: 0, exanth: 1, conjunct: 1, lips: 1, lad: 1 }, value: "Not yet" },
    ],
  },
};

export default cases;
