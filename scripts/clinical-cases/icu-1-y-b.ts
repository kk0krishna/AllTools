import type { Cases } from "./types";

const cases: Cases = {
  "nonverbal-pain-scale": {
    source: "nonverbal-pain-scale-nvps-nonverbal-patients",
    cases: [
      { given: {}, value: 0, verdict: "No significant pain" },
      // Face (1) + Guarding (1) = 2
      { given: { face: 1, guard: 1 }, value: 2, verdict: "No significant pain" },
      // Face (1) + Activity (1) + Guarding (1) = 3
      { given: { face: 1, activity: 1, guard: 1 }, value: 3, verdict: "Moderate pain" },
      // Face (2) + Activity (2) + Guarding (2) + Vital signs (1) = 7
      { given: { face: 2, activity: 2, guard: 2, vs: 1 }, value: 7, verdict: "Severe pain" },
    ],
  },
  "nutric-score": {
    source: "nutrition-risk-critically-ill-nutric-score",
    deviates: "Fixed IL-6 unit label from µ/mL typo to pg/mL; applied mNUTRIC >=5 high-risk cutoff when IL-6 is omitted",
    cases: [
      { given: {}, value: 0, verdict: "Low nutrition risk" },
      // Age 50-74 (+1) + APACHE II 20-27 (+2) + SOFA >=10 (+2) = 5 without IL-6 (mNUTRIC high risk >=5)
      { given: { age: 1, apache: 2, sofa: 2 }, value: 5, verdict: "High nutrition risk", rows: [["Variant", "Modified NUTRIC (0 to 9)"]] },
      // Same 5 points with IL-6 0-399 (+0) -> full NUTRIC low risk (<6)
      {
        given: { age: 1, apache: 2, sofa: 2, il: 0 },
        value: 5,
        verdict: "Low nutrition risk",
        rows: [
          ["Variant", "Full NUTRIC (0 to 10)"],
          ["Estimated 28-day mortality", "~20%"],
        ],
      },
      // Age (+1) + APACHE II >=28 (+3) + SOFA >=10 (+2) + IL-6 >=400 (+1) = 7
      { given: { age: 1, apache: 3, sofa: 2, il: 1 }, value: 7, verdict: "High nutrition risk", rows: [["Estimated 28-day mortality", "~45%"]] },
    ],
  },
  "pediatric-ett-size": {
    source: "pediatric-endotracheal-tube-ett-size",
    cases: [
      // Uncuffed: 1/4 + 4 = 4.25; cuffed Motoyama/PALS: 1/4 + 3.5 = 3.75
      { given: { age: 1 }, value: 4.25, verdict: "Uncuffed 4.25 mm; cuffed 3.75 mm" },
      // Uncuffed: 4/4 + 4 = 5; cuffed Motoyama/PALS: 4/4 + 3.5 = 4.5
      { given: { age: 4 }, value: 5, verdict: "Uncuffed 5 mm; cuffed 4.5 mm" },
      // Uncuffed: 10/4 + 4 = 6.5; cuffed Motoyama/PALS: 10/4 + 3.5 = 6
      { given: { age: 10 }, value: 6.5, verdict: "Uncuffed 6.5 mm; cuffed 6 mm" },
    ],
  },
  "pediatric-sirs-sepsis": {
    source: "pediatric-sirs-sepsis-septic-shock-criteria",
    cases: [
      { given: {}, value: "Not met" },
      // 2 SIRS criteria without abnormal temp or white cell count -> does not meet SIRS
      { given: { tachycardia: 1, tachypnea: 1 }, value: "Not met", verdict: "abnormal temperature or white cell count required" },
      { given: { temperature: 1, tachycardia: 1 }, value: "SIRS" },
      { given: { temperature: 1, tachycardia: 1, infection: 1 }, value: "Sepsis" },
      { given: { temperature: 1, leukocyte: 1, infection: 1, severe_sepsis: 1 }, value: "Severe sepsis" },
      { given: { temperature: 1, leukocyte: 1, infection: 1, septic_shock: 1 }, value: "Septic shock" },
    ],
  },
  "phoenix-sepsis-score": {
    source: "phoenix-sepsis-score",
    cases: [
      // Age 2-4y, SpO2 >97% (0), no support (0), MAP 60 (>44 -> 0), all else 0 = 0
      { given: { age: 3, choice: 1, spo2_check: 0, resp_support: 0, map: 60 }, value: 0, verdict: "not met" },
      // PaO2/FiO2 100/0.21=476 on no support (0) + MAP 55 (>43 -> 0) + all 4 coag criteria (capped at 2) = 2
      {
        given: { age: 2, choice: 0, pao2: 100, fio2: 21, resp_support: 0, map: 55, platelets: 1, inr: 1, ddimer: 1, fibrinogen: 1 },
        value: 2,
        verdict: "Sepsis",
        rows: [
          ["Respiratory", "0 / 3"],
          ["Cardiovascular", "0 / 6"],
          ["Coagulation (capped at 2)", "2 / 2"],
        ],
      },
      // SpO2/FiO2 80/1.0=80 (<148) on IMV (3) + <1mo MAP 15 (<17 -> 2) + 1 vaso med (1) = 6
      {
        given: { age: 0, choice: 1, spo2_check: 1, spo2: 80, fio2: 100, resp_support: 2, map: 15, vaso_meds: 1 },
        value: 6,
        verdict: "Septic shock",
        rows: [
          ["Respiratory", "3 / 3"],
          ["Cardiovascular", "3 / 6"],
        ],
      },
      // PaO2/FiO2 75/0.5=150 (100-200) on IMV (2) + 5-11y MAP 40 (36-48 -> 1) + GCS <=10 (1) = 4
      {
        given: { age: 4, choice: 0, pao2: 75, fio2: 50, resp_support: 2, map: 40, gcs: 1 },
        value: 4,
        verdict: "Septic shock",
        rows: [
          ["Respiratory", "2 / 3"],
          ["Cardiovascular", "1 / 6"],
          ["Neurological", "1 / 2"],
        ],
      },
    ],
  },
  "preset-ecmo-score": {
    source: "prediction-survival-ecmo-therapy-preset-score",
    cases: [
      { given: {}, value: 0, verdict: "Class I" },
      // MAP 71-80 (+3) + Lactate 3.01-6.00 (+2) = 5 (Class I upper edge)
      { given: { one: 3, two: 2 }, value: 5, verdict: "Class I" },
      // MAP 71-80 (+3) + Lactate 6.01-10.00 (+3) = 6 (Class II lower edge)
      { given: { one: 3, two: 3 }, value: 6, verdict: "Class II" },
      // MAP <=70 (+4) + Lactate 6.01-10.00 (+3) + pH 7.101-7.200 (+2) + Platelets 101-200 (+1) = 10 (Class III lower edge)
      { given: { one: 4, two: 3, three: 2, four: 1 }, value: 10, verdict: "Class III" },
    ],
  },
};

export default cases;
