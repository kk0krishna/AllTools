import type { Cases } from "./types";

const cases: Cases = {
  "duke-iscvid-2023-criteria": {
    source: "2023-duke-international-society-cardiovascular-infectious-diseases-iscvid-criteria",
    cases: [
      { given: {}, value: "Not met" },
      // 1 major (imaging) + 1 minor (fever)
      { given: { q6: 1, q19: 1 }, value: "Possible", rows: [["Major criteria met", "1"], ["Minor criteria met", "1"]] },
      // 3 minor: predisposition (q12 and q14 count once) + fever + vascular = 3
      { given: { q12: 1, q14: 1, q19: 1, q20: 1 }, value: "Possible", rows: [["Minor criteria met", "3"]] },
      // 2 major: micro + imaging
      { given: { q1: 1, q2: 1, q6: 1 }, value: "Definite", rows: [["Major criteria met", "2"]] },
      // 1 major + 3 minor
      { given: { q10: 1, q11: 1, q19: 1, q21: 1 }, value: "Definite" },
      { given: { p2: 1 }, value: "Definite", verdict: "pathology" },
    ],
  },
  "action-icu-score": {
    source: "action-icu-score-intensive-care-nstemi",
    deviates: "heart rate bands relabelled 85 to 99 and 100 or more, because the reference lists 100 twice",
    cases: [
      { given: { pci: 0 }, value: 0, verdict: "Lower", rows: [["Estimated risk of a complication needing ICU care", "3.4%"]] },
      // age 1 + hf 5 + pci No 1 = 7 ... use pci 1: 1+5 = 6 plus pci 1 = 7; here pci Yes (0): 6
      { given: { age: 1, hf: 5, pci: 0 }, value: 6, verdict: "Intermediate", rows: [["Estimated risk of a complication needing ICU care", "12%"]] },
      // 1 + 1 + 3 + 3 + 2 + 1 + 1 + 2 = 14
      { given: { age: 1, cr: 1, hr: 3, bp: 3, troponin: 2, stdep: 1, pci: 1, lung: 2 }, value: 14, verdict: "Higher", rows: [["Estimated risk of a complication needing ICU care", "39.3%"]] },
      // 14 + hf 5 = 19
      { given: { age: 1, cr: 1, hr: 3, bp: 3, troponin: 2, hf: 5, stdep: 1, pci: 1, lung: 2 }, value: 19, rows: [["Estimated risk of a complication needing ICU care", "above 39.3%"]] },
    ],
  },
  "adapt-chest-pain-protocol": {
    source: "adapt-protocol-cardiac-event-risk",
    cases: [
      { given: {}, value: "Low" },
      { given: { aspirin_use: 1 }, value: "Intermediate", verdict: "TIMI 1" },
      { given: { age_65: 1, known_cad: 1 }, value: "Intermediate", verdict: "above 1" },
      { given: { abnormal_troponin: 1 }, value: "High" },
      { given: { abnormal_ekg: 1, age_65: 1 }, value: "High" },
    ],
  },
  "ccs-angina-grade": {
    source: "canadian-cardiovascular-society-ccs-angina-grade",
    cases: [
      { given: { des: 0 }, value: "Grade I" },
      { given: { des: 2 }, value: "Grade III" },
      { given: { des: 3 }, value: "Grade IV" },
    ],
  },
  "canadian-syncope-risk-score": {
    source: "canadian-syncope-risk-score",
    deviates: "systolic pressure label corrected to below 90 or above 180 mmHg; ED diagnosis starts on Neither",
    cases: [
      { given: {}, value: 0, verdict: "Low", rows: [["Estimated 30-day serious adverse event risk", "1.9%"]] },
      // -1 - 2 = -3
      { given: { predis: -1, syncope: -2 }, value: -3, verdict: "Very low", rows: [["Estimated 30-day serious adverse event risk", "0.4%"]] },
      // 1 + 2 + 2 = 5
      { given: { hx: 1, trop: 2, syncope: 2 }, value: 5, verdict: "High", rows: [["Estimated 30-day serious adverse event risk", "19.7%"]] },
      // 1 + 2 + 2 + 1 + 1 + 2 + 2 = 11
      { given: { hx: 1, sys: 2, trop: 2, abn: 1, qrs: 1, cqt: 2, syncope: 2 }, value: 11, verdict: "Very high", rows: [["Estimated 30-day serious adverse event risk", "83.6%"]] },
      // 1 + 2 = 3, top of medium
      { given: { hx: 1, sys: 2 }, value: 3, verdict: "Medium" },
    ],
  },
  "fick-cardiac-output": {
    source: "cardiac-output-ficks-formula",
    cases: [
      // BSA = sqrt(170 x 70 / 3600) = 1.8181; VO2 = 125 x 1.8181 = 227.27 mL/min
      // CO = 227.27 / (0.33 x 14 x 13.4 = 61.908) = 3.671 L/min; CI = 2.019; SV = 3671 / 80 = 45.9 mL
      { given: { wt: 70, ht: 170, arterialsat: 98, venoussat: 65, hb: 14, hr: 80, age: 0 }, value: 3.7, verdict: "below", rows: [["Cardiac index", "2 L/min/m²"], ["Stroke volume", "46 mL/beat"]] },
      // Age 70 or more: VO2 = 110 x 1.8181 = 200.0; CO = 200.0 / 61.908 = 3.231
      { given: { wt: 70, ht: 170, arterialsat: 98, venoussat: 65, hb: 14, hr: 80, age: 1 }, value: 3.2, verdict: "below" },
      // diff 0.18: 0.18 x 14 x 13.4 = 33.768; CO = 227.27 / 33.768 = 6.730; CI = 3.70
      { given: { wt: 70, ht: 170, arterialsat: 98, venoussat: 80, hb: 14, hr: 80, age: 0 }, value: 6.7, verdict: "within" },
      // diff 0.40: 0.40 x 14 x 13.4 = 75.04; CO = 3.03; CI = 1.67
      { given: { wt: 70, ht: 170, arterialsat: 98, venoussat: 58, hb: 14, hr: 80, age: 0 }, value: 3, verdict: "below" },
      { given: { wt: 70, ht: 170, arterialsat: 60, venoussat: 65, hb: 14, hr: 80, age: 0 }, value: "Check values" },
    ],
  },
  "cardiac-power-output": {
    source: "cardiac-power-output-cpo",
    cases: [
      // 65 x 4 / 451 = 0.5765
      { given: { map: 65, co: 4 }, value: 0.58, verdict: "Below 0.6" },
      // 80 x 5 / 451 = 0.8869
      { given: { map: 80, co: 5 }, value: 0.89, verdict: "0.6 W or more" },
      // 90 x 5.6 / 451 = 1.1175
      { given: { map: 90, co: 5.6 }, value: 1.12 },
    ],
  },
  "charlson-comorbidity-index": {
    source: "charlson-comorbidity-index-cci",
    cases: [
      // 0.983 ^ exp(0) = 0.983
      { given: {}, value: 0, rows: [["Estimated 10-year survival", "98%"]] },
      // age 60-69 (2) + MI 1 + diabetes with damage 2 = 5; 0.983 ^ exp(4.5 = 90.02) = 0.2137
      { given: { age: 2, mi: 1, dm: 2 }, value: 5, rows: [["Estimated 10-year survival", "21%"]] },
      // age 70-79 (3) + lung 1 + diabetes with damage 2 = 6; exp(5.4) = 221.4; 0.983 ^ 221.4 = 0.0225
      { given: { age: 3, cpd: 1, dm: 2 }, value: 6, rows: [["Estimated 10-year survival", "2%"]] },
      // 4 + CHF 1 + dementia 1 + metastatic 6 + AIDS 6 = 18: below 1%
      { given: { age: 4, chf: 1, dementia: 1, solid: 6, aids: 6 }, value: 18, verdict: "under 1%" },
    ],
  },
  "qtc-calculator": {
    source: "corrected-qt-interval-qtc",
    deviates: "QT is typed in ms, so the paper speed and small-box inputs are dropped",
    cases: [
      // HR 75: RR 0.8 s. Bazett 360 / sqrt(0.8) = 360 / 0.8944 = 402.5
      { given: { formula: 0, heart_rate: 75, qt_interval: 360 }, value: 402, verdict: "not prolonged" },
      // 0.8 ^ (1/3) = 0.9283; 360 / 0.9283 = 387.8
      { given: { formula: 1, heart_rate: 75, qt_interval: 360 }, value: 388 },
      // 360 + 154 x 0.2 = 390.8
      { given: { formula: 2, heart_rate: 75, qt_interval: 360 }, value: 391 },
      // 360 + 1.75 x 15 = 386.25
      { given: { formula: 3, heart_rate: 75, qt_interval: 360 }, value: 386 },
      // 360 x 195 / 180 = 390
      { given: { formula: 4, heart_rate: 75, qt_interval: 360 }, value: 390 },
      // HR 60: RR 1 s, Bazett leaves QT unchanged
      { given: { formula: 0, heart_rate: 60, qt_interval: 520 }, value: 520, verdict: "Markedly prolonged" },
      { given: { formula: 0, heart_rate: 60, qt_interval: 485 }, value: 485, verdict: "Prolonged QTc (" },
      { given: { formula: 0, heart_rate: 60, qt_interval: 310 }, value: 310, verdict: "Short" },
    ],
  },
  "duke-activity-status-index": {
    source: "duke-activity-status-index-dasi",
    deviates: "no activity starts on Yes; every item must be answered; labels shortened",
    cases: [
      // 2.75 + 1.75 + 2.75 + 5.5 + 8 + 2.7 + 3.5 + 8 + 4.5 + 5.25 + 6 + 7.5 = 58.2; VO2 = 0.43 x 58.2 + 9.6 = 34.63; METs 9.9
      { given: { care: 2.75, indoor: 1.75, level: 2.75, climb: 5.5, run: 8, lightwork: 2.7, modwork: 3.5, heavywork: 8, yard: 4.5, sex: 5.25, modac: 6, strenac: 7.5 }, value: 58.2, verdict: "34 or above", rows: [["Peak oxygen uptake", "34.6 mL/kg/min"], ["Estimated METs", "9.9"]] },
      // all No: VO2 = 9.6; METs = 2.74
      { given: { care: 0, indoor: 0, level: 0, climb: 0, run: 0, lightwork: 0, modwork: 0, heavywork: 0, yard: 0, sex: 0, modac: 0, strenac: 0 }, value: 0, verdict: "Below 34", rows: [["Peak oxygen uptake", "9.6 mL/kg/min"], ["Estimated METs", "2.7"]] },
      // 2.75 + 1.75 + 2.75 + 5.5 + 2.7 + 3.5 + 4.5 + 5.25 + 6 = 34.7; VO2 = 14.92 + 9.6 = 24.52; METs 7.0
      { given: { care: 2.75, indoor: 1.75, level: 2.75, climb: 5.5, run: 0, lightwork: 2.7, modwork: 3.5, heavywork: 0, yard: 4.5, sex: 5.25, modac: 6, strenac: 0 }, value: 34.7, verdict: "34 or above", rows: [["Peak oxygen uptake", "24.5 mL/kg/min"], ["Estimated METs", "7"]] },
      // same without moderate recreation: 28.7; VO2 = 12.34 + 9.6 = 21.94; METs 6.3
      { given: { care: 2.75, indoor: 1.75, level: 2.75, climb: 5.5, run: 0, lightwork: 2.7, modwork: 3.5, heavywork: 0, yard: 4.5, sex: 5.25, modac: 0, strenac: 0 }, value: 28.7, verdict: "Below 34", rows: [["Peak oxygen uptake", "21.9 mL/kg/min"], ["Estimated METs", "6.3"]] },
    ],
  },
};

export default cases;
