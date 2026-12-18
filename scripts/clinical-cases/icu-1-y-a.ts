import type { Cases } from "./types";

const cases: Cases = {
  "mews-score": {
    source: "modified-early-warning-score-mews-clinical-deterioration",
    deviates: "Changed heart rate <40 to <=40 bpm per Subbe 2001 so 40 bpm is not omitted",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // RR 15-20 (+1) + Temp >=38.5 (+2) = 3
      { given: { respiratory_rate: 1, temperature: 2 }, value: 3, verdict: "Borderline" },
      // AVPU unresponsive (+3) = 3, single parameter 3 flag
      { given: { avpu_score: 3 }, value: 3, verdict: "Single parameter at 3" },
      // SBP <=70 (+3) + HR 111-129 (+2) = 5
      { given: { systolic_bp: 3, heart_rate: 2 }, value: 5, verdict: "High risk" },
    ],
  },
  "modified-mallampati": {
    source: "modified-mallampati-classification",
    deviates: "Corrected Class II and III wording from the 1985 3-class text to Samsoon & Young 1987",
    cases: [
      { given: { classm: 1 }, value: "Class I", verdict: "Easy" },
      { given: { classm: 2 }, value: "Class II", verdict: "straightforward" },
      { given: { classm: 3 }, value: "Class III", verdict: "Moderate" },
      { given: { classm: 4 }, value: "Class IV", verdict: "Difficult" },
    ],
  },
  "murray-lung-injury-score": {
    source: "murray-score-acute-lung-injury",
    cases: [
      // (0 + 0 + 0 + 0) / 4 = 0
      { given: { cxr: 0, ratio: 0, peep: 0, comp: 0 }, value: 0, verdict: "No lung injury" },
      // (2 + 2 + 1) / 3 = 1.67 (compliance not recorded)
      { given: { cxr: 2, ratio: 2, peep: 1, comp: 5 }, value: 1.67, verdict: "Mild to moderate", rows: [["Components scored", "3 of 4"]] },
      // (4 + 4 + 3 + 3) / 4 = 3.5
      { given: { cxr: 4, ratio: 4, peep: 3, comp: 3 }, value: 3.5, verdict: "consider ECMO" },
      // All four not recorded
      { given: { cxr: 5, ratio: 5, peep: 5, comp: 5 }, value: "No data", verdict: "Score at least one" },
    ],
  },
  "news2-score": {
    source: "national-early-warning-score-news-2",
    cases: [
      { given: {}, value: 0, verdict: "Low clinical risk", rows: [["SpO₂ scale", "Scale 1 (standard)"]] },
      // Scale 1 SpO2 94-95% (+1) + supplemental O2 (+2) = 3
      { given: { scale1: 1, room: 2 }, value: 3, verdict: "Low clinical risk" },
      // RR <=8 (+3) = 3, single Red score
      { given: { resp: 3 }, value: 3, verdict: "Low-medium" },
      // Scale 2 SpO2 93-94% on O2 (+1) + supplemental O2 (+2) + HR 111-130 (+2) = 5
      { given: { failure: 1, scale2: 1, room: 2, pulse: 2 }, value: 5, verdict: "Medium", rows: [["SpO₂ scale", "Scale 2 (hypercapnic)"]] },
      // RR >=25 (+3) + SBP <=90 (+3) + Temp 35.1-36.0 (+1) = 7
      { given: { resp: 3, bp: 3, temp: 1 }, value: 7, verdict: "High" },
    ],
  },
  "news-score": {
    source: "national-early-warning-score-news",
    deviates: "Kept +2 for supplemental oxygen per RCP 2012, correcting the +1 typo in reference formula table",
    cases: [
      { given: {}, value: 0, verdict: "Low clinical risk" },
      // Supplemental O2 (+2) + RR 9-11 (+1) = 3
      { given: { oxygen_supplemental: 2, respiratory_rate: 1 }, value: 3, verdict: "Low clinical risk" },
      // Non-alert AVPU (+3) = 3, single Red score
      { given: { avpu_score: 3 }, value: 3, verdict: "Low-medium" },
      // SpO2 92-93% (+2) + supplemental O2 (+2) + RR 9-11 (+1) = 5
      { given: { oxygen: 2, oxygen_supplemental: 2, respiratory_rate: 1 }, value: 5, verdict: "Medium" },
      // RR <=8 (+3) + SpO2 92-93% (+2) + supplemental O2 (+2) = 7
      { given: { respiratory_rate: 3, oxygen: 2, oxygen_supplemental: 2 }, value: 7, verdict: "High" },
    ],
  },
  "neonatal-eos-calculator": {
    source: "neonatal-early-onset-sepsis-calculator",
    deviates: "Used numeric weeks for gestational_age instead of 7w3d text; showed all three post-exam LR outcomes in rows since exam was absent from inputs",
    cases: [
      // 40.5656 - 6.9325*40 + 0.0877*1600 + 0.868*98.6 + 1.2256*(0.05^0.2) = -10.1564; 1000/(1+e^10.1564) = 0.0388 -> 0.04
      {
        given: { gestational_age: 40, temp: 37, rom: 0, gbs: 0, antibiotics: 3 },
        value: 0.04,
        verdict: "Low baseline risk",
        rows: [
          ["Well-appearing exam (LR 0.41)", "0.02 per 1,000"],
          ["Equivocal exam (LR 5.0)", "0.19 per 1,000"],
          ["Clinical illness (LR 21.2)", "0.82 per 1,000"],
        ],
      },
      // 40.5656 - 6.9325*38 + 0.0877*1444 + 0.868*101.3 + 1.2256*(1^0.2) + 0.5771 = -6.4995; 1000/(1+e^6.4995) = 1.5019 -> 1.5
      { given: { gestational_age: 38, temp: 38.5, rom: 0.95, gbs: 1, antibiotics: 3 }, value: 1.5, verdict: "Intermediate baseline risk" },
      // 40.5656 - 6.9325*35 + 0.0877*1225 + 0.868*102.2 + 1.2256*(32^0.2) + 0.5771 = -2.9015; 1000/(1+e^2.9015) = 52.0795 -> 52.08
      { given: { gestational_age: 35, temp: 39, rom: 31.95, gbs: 1, antibiotics: 3 }, value: 52.08, verdict: "High baseline risk" },
    ],
  },
  "nivo-score": {
    source: "noninvasive-ventilation-outcomes-nivo-score",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // CXR consolidation (+1) + time to acidaemia >12h (+2) = 3
      { given: { q1: 1, q5: 2 }, value: 3, verdict: "Medium" },
      // CXR (+1) + pH <7.25 (+1) + eMRCD 5b (+3) = 5
      { given: { q1: 1, q4: 1, q6: 3 }, value: 5, verdict: "High" },
      // CXR (+1) + GCS <=14 (+1) + time >12h (+2) + eMRCD 5b (+3) = 7
      { given: { q1: 1, q2: 1, q5: 2, q6: 3 }, value: 7, verdict: "Very high" },
    ],
  },
};

export default cases;
