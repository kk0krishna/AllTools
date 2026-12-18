import type { Cases } from "./types";

const cases: Cases = {
  "saps-3-score": {
    source: "simplified-acute-physiology-score-saps-3",
    deviates: "Added Operating room (0 points) to location from Moreno 2005, omitted in reference",
    cases: [
      // 16 + 0 (age<40) + 0 (OR) + 0 (sched) - 11 (transplant) - 5 (rhythm) = 0; logit = -32.6659 + ln(20.5958)*7.3068 = -10.5622; p = 0.0026%
      { given: { age: 0, location: 0, surgerystatus: 0, surgerysite: -11, cardioneuro: -5 }, value: 0, verdict: "Low" },
      // 16 + 9 + 5 + 5 + 2 + 5 + 3 + 5 = 50; logit = -32.6659 + ln(70.5958)*7.3068 = -1.5611; p = 17.349%
      { given: { age: 9, location: 5, surgerystatus: 5, gcs: 2, hr: 5, sbp: 3, cardioseptic: 5 }, value: 17.3, verdict: "Moderate", rows: [["SAPS 3 total score", "50 points"]] },
      // 16 + 18 + 7 + 8 + 3 + 6 + 5 + 11 + 8 + 8 = 90; logit = -32.6659 + ln(110.5958)*7.3068 = 1.7190; p = 84.800%
      { given: { age: 18, stay: 7, location: 8, unplanned: 3, surgerystatus: 6, surgerysite: 5, oxygen: 11, platelets: 8, sbp: 8 }, value: 84.8, verdict: "Very high", rows: [["SAPS 3 total score", "90 points"]] },
    ],
  },
  "saps-ii-score": {
    source: "simplified-acute-physiology-score-saps-ii",
    deviates: "Closed urea conversion gap (10.0 to 29.9 mmol/L) and added missing x 100 in mortality formula",
    cases: [
      // score = 0; logit = -7.7631; p = 0.0425%
      { given: {}, value: 0, verdict: "Low" },
      // 12 + 4 + 5 + 3 + 6 = 30; logit = -7.7631 + 0.0737*30 + 0.9971*ln(31) = -2.1281; p = 10.64%
      { given: { age: 12, heartrate: 4, bloodpressure: 5, temperature: 3, admission: 6 }, value: 10.6, verdict: "Moderate", rows: [["SAPS II total score", "30 points"]] },
      // 18 + 13 + 11 + 10 + 8 = 60; logit = -7.7631 + 0.0737*60 + 0.9971*ln(61) = 0.7579; p = 68.09%
      { given: { age: 18, gcs: 13, mmhg: 11, bun: 10, admission: 8 }, value: 68.1, verdict: "Very high", rows: [["SAPS II total score", "60 points"]] },
    ],
  },
  "sirs-sepsis-criteria": {
    source: "sirs-sepsis-septic-shock-criteria",
    cases: [
      { given: {}, value: "No SIRS" },
      { given: { temperature: 1, heart_rate: 1 }, value: "SIRS" },
      { given: { temperature: 1, heart_rate: 1, infection: 1 }, value: "Sepsis" },
      { given: { temperature: 1, heart_rate: 1, infection: 1, lactic_acidosis: 1 }, value: "Severe sepsis" },
      { given: { temperature: 1, heart_rate: 1, infection: 1, lactic_acidosis: 1, severe_sepsis: 1, organ_failure: 1 }, value: "Septic shock", verdict: "MODS" },
      { given: { temperature: 1, infection: 1 }, value: "Incomplete" },
      // 2 SIRS + infection + organ failure: organ dysfunction alone makes severe sepsis
      { given: { temperature: 1, heart_rate: 1, infection: 1, organ_failure: 1 }, value: "Severe sepsis", rows: [["Severe sepsis", "Met"], ["Septic shock", "Not met"]] },
      // refractory hypotension is septic shock and so also meets severe sepsis
      { given: { temperature: 1, heart_rate: 1, infection: 1, severe_sepsis: 1 }, value: "Septic shock", rows: [["Severe sepsis", "Met"], ["Septic shock", "Met"]] },
    ],
  },
  "spo2-fio2-ratio": {
    source: "spo2-fio2-ratio",
    cases: [
      // (96 / 21) * 100 = 457.14 -> 457
      { given: { spo2: 96, fio2: 21 }, value: 457, verdict: "Above ARDS" },
      // (94 / 40) * 100 = 235
      { given: { spo2: 94, fio2: 40 }, value: 235, verdict: "Moderate" },
      // (88 / 60) * 100 = 146.67 -> 147
      { given: { spo2: 88, fio2: 60 }, value: 147, verdict: "Severe" },
      // (99 / 30) * 100 = 330 (SpO2 > 97% warning)
      { given: { spo2: 99, fio2: 30 }, value: 330, verdict: "unreliable" },
    ],
  },
  "newsom-chest-pain-rule": {
    source: "newsom-score-non-traumatic-chest-pain",
    cases: [
      { given: {}, value: "No CXR needed", verdict: "Low risk" },
      { given: { smoking: 1 }, value: "Consider CXR", verdict: "Not low risk" },
      { given: { age: 1, fever: 1, rales: 1 }, value: "Consider CXR", rows: [["Risk predictors present", "3 of 12"]] },
    ],
  },
  "local-anaesthetic-dose": {
    source: "local-anesthetic-dosing-calculator",
    cases: [
      // Bupivacaine 2 mg/kg * 70 kg = 140 mg; 140 / 2.5 mg/mL = 56 mL
      { given: { drug_1: 1, weight: 70, concentration: 2.5 }, value: 56, rows: [["Maximum dose (mass)", "140 mg"]] },
      // Lidocaine with epi 7 mg/kg * 60 kg = 420 mg; 420 / 10 mg/mL = 42 mL
      { given: { drug_1: 2, weight: 60, concentration: 10, epi: 1 }, value: 42, rows: [["Maximum dose (mass)", "420 mg"]] },
      // Ropivacaine 3 mg/kg * 80 kg = 240 mg; 240 / 2 mg/mL = 120 mL
      { given: { drug_1: 4, weight: 80, con_ropi: 2 }, value: 120, rows: [["Maximum dose (mass)", "240 mg"]] },
    ],
  },
  "sic-score": {
    source: "sepsis-induced-coagulopathy-sic-score",
    cases: [
      { given: { inr: 0, platelet: 0, sofa: 0 }, value: 0, verdict: "not met" },
      // Total 4, but INR(1) + platelet(1) = 2 < 3 -> NOT met!
      { given: { inr: 1, platelet: 1, sofa: 2 }, value: 4, verdict: "not met" },
      // Total 4 with INR(2) + platelet(1) = 3 >= 3 -> MET!
      { given: { inr: 2, platelet: 1, sofa: 1 }, value: 4, verdict: "criteria met" },
      { given: { inr: 2, platelet: 2, sofa: 2 }, value: 6, verdict: "criteria met" },
    ],
  },
};

export default cases;
