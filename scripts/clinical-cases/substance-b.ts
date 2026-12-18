import type { Cases } from "./types";

const cases: Cases = {
  "hark-screen": {
    source: "humiliation-afraid-rape-kick-hark",
    cases: [
      { given: {}, value: 0, verdict: "Negative" },
      { given: { kick: 1 }, value: 1, verdict: "Positive" },
      { given: { hum: 1, afraid: 1, rape: 1, kick: 1 }, value: 4, verdict: "Positive" },
    ],
  },
  "hits-score": {
    source: "hurt-insult-threaten-scream-hits-score",
    cases: [
      // everything Never = 1 + 1 + 1 + 1
      { given: {}, value: 4, verdict: "Negative" },
      // 3 + 3 + 2 + 2 = 10
      { given: { hurt: 3, insult: 3, threaten: 2, scream: 2 }, value: 10, verdict: "Negative" },
      // 3 + 3 + 3 + 2 = 11
      { given: { hurt: 3, insult: 3, threaten: 3, scream: 2 }, value: 11, verdict: "Positive" },
      { given: { hurt: 5, insult: 5, threaten: 5, scream: 5 }, value: 20, verdict: "Positive" },
    ],
  },
  "mme-calculator": {
    source: "morphine-milligram-equivalents-mme-calculator",
    cases: [
      // 30 mg x 2 x 1 = 60
      { given: { drug: 5, dosage_1: 30, amount: 2 }, value: 60, verdict: "50 to under 100" },
      // 10 x 3 x 1.5 = 45
      { given: { drug: 6, dosage_1: 10, amount: 3 }, value: 45, verdict: "20 to under 50" },
      // patch 25 µg/h x 2.4 = 60
      { given: { drug: 1, dosage_3: 25 }, value: 60, verdict: "50 to under 100" },
      // 8 x 4 x 5 = 160
      { given: { drug: 3, dosage_1: 8, amount: 4 }, value: 160, verdict: "100 or more" },
      // 30 x 2 x 0.15 = 9
      { given: { drug: 0, dosage_1: 30, amount: 2 }, value: 9, verdict: "Under 20" },
      // 10 x 2 x 4.7 = 94
      { given: { drug: 4, dosage_1: 10, amount: 2 }, value: 94, verdict: "50 to under 100" },
      // 400 µg x 2 x 0.13 = 104
      { given: { drug: 10, dosage_2: 400, amount: 2 }, value: 104, verdict: "100 or more" },
      // edges: 20 x 1 = 20 and 100 x 1 = 100
      { given: { drug: 5, dosage_1: 20, amount: 1 }, value: 20, verdict: "20 to under 50" },
      { given: { drug: 5, dosage_1: 100, amount: 1 }, value: 100, verdict: "100 or more" },
      // morphine 20 x 2 = 40, plus oxycodone 10 x 2 x 1.5 = 30
      { given: { drug: 5, dosage_1: 20, amount: 2, add1: 1, drug2: 6, dosage2_1: 10, amount2: 2 }, value: 70, rows: [["Drug 1: Morphine", "40 MME/day"], ["Drug 2: Oxycodone", "30 MME/day"]] },
      // morphine 10, tramadol 50 x 2 x 0.2 = 20, tapentadol 50 x 2 x 0.4 = 40
      { given: { drug: 5, dosage_1: 10, amount: 1, add1: 1, drug2: 8, dosage2_1: 50, amount2: 2, add2: 1, drug3: 9, dosage3_1: 50, amount3: 2 }, value: 70 },
    ],
  },
  "nafld-activity-score": {
    source: "nafld-non-alcoholic-fatty-liver-disease-activity-score",
    cases: [
      { given: {}, value: 0, verdict: "No activity" },
      { given: { stenosis: 1 }, value: 1, verdict: "Mild" },
      // 1 + 1 + 1 = 3
      { given: { stenosis: 1, inflam: 1, injury: 1 }, value: 3, verdict: "Moderate", rows: [["Link to steatohepatitis in the original study", "Borderline"]] },
      // 2 + 2 + 1 = 5
      { given: { stenosis: 2, inflam: 2, injury: 1 }, value: 5, verdict: "Moderate", rows: [["Link to steatohepatitis in the original study", "Probable steatohepatitis"]] },
      // 3 + 3 + 2 = 8
      { given: { stenosis: 3, inflam: 3, injury: 2 }, value: 8, verdict: "Marked" },
    ],
  },
  "nafld-fibrosis-score": {
    source: "nafld-non-alcoholic-fatty-liver-disease-fibrosis-score",
    cases: [
      // -1.675 + 1.48 + 2.35 + 0 + 0.99 - 3.25 - 2.97 = -3.075
      { given: { age: 40, bmi: 25, ifg: 0, ast: 20, alt: 20, platelets: 250, alb: 4.5 }, value: -3.075, verdict: "F0 to F2" },
      // -1.675 + 2.22 + 3.008 + 1.13 + 1.485 - 1.56 - 2.31 = 2.298
      { given: { age: 60, bmi: 32, ifg: 1, ast: 60, alt: 40, platelets: 120, alb: 3.5 }, value: 2.298, verdict: "F3 to F4" },
      // -1.675 + 1.85 + 2.632 + 0 + 0.99 - 2.6 - 2.64 = -1.443
      { given: { age: 50, bmi: 28, ifg: 0, ast: 30, alt: 30, platelets: 200, alb: 4 }, value: -1.443, verdict: "Indeterminate" },
    ],
  },
  "ovat-partner-violence": {
    source: "ongoing-violence-assessment-tool-ovat",
    cases: [
      { given: {}, value: "Negative" },
      { given: { one: 1 }, value: "Positive" },
      // "Occasionally" is the lowest positive answer to the last question
      { given: { four: 3 }, value: "Positive" },
      { given: { four: 2 }, value: "Negative" },
    ],
  },
  "opioid-conversion": {
    source: "opiate-conversion-calculator",
    cases: [
      // 60 x 5 / 25 = 12; reduced 6 to 8.04
      { given: { fro: 0, dose: 60, to: 9 }, value: 12, verdict: "hydromorphone (oral)", rows: [["After a 33 to 50% reduction", "6 to 8.04 mg/day"]] },
      // 50 x 10 / 25 = 20
      { given: { fro: 0, dose: 50, to: 1 }, value: 20 },
      // 0.3 x 10 / 0.15 = 20
      { given: { fro: 6, dose: 0.3, to: 1 }, value: 20 },
      // 40 x 25 / 20 = 50
      { given: { fro: 12, dose: 40, to: 0 }, value: 50 },
    ],
  },
  "opioid-risk-tool": {
    source: "opioid-risk-tool-ort-narcotic-abuse",
    cases: [
      // female: age 1 + sexual abuse 3 = 4
      { given: { sex: 1, age_16_45: 1, sexual_abuse: 1 }, value: 4, verdict: "Moderate" },
      // male: age 1 + sexual abuse 0 = 1
      { given: { sex: 0, age_16_45: 1, sexual_abuse: 1 }, value: 1, verdict: "Low" },
      // female: age 1 + depression 1 + family alcohol 1 = 3
      { given: { sex: 1, age_16_45: 1, depression: 1, family_alcohol: 1 }, value: 3, verdict: "Low" },
      // female: own alcohol 3 + own illegal 4 = 7
      { given: { sex: 1, alcohol_abuse: 1, illegal_drug_abuse: 1 }, value: 7, verdict: "Moderate" },
      // female: own alcohol 3 + own prescription 5 = 8
      { given: { sex: 1, alcohol_abuse: 1, prescription_drug_abuse: 1 }, value: 8, verdict: "High" },
      // male: family alcohol 3 + family illegal 3 = 6
      { given: { sex: 0, family_alcohol: 1, family_illegal_drug: 1 }, value: 6, verdict: "Moderate" },
      // female, everything: 1 + 2 + 4 + 3 + 4 + 5 + 1 + 3 + 2 + 1 = 26
      {
        given: { sex: 1, age_16_45: 1, sexual_abuse: 1, depression: 1, psychological_disorder: 1, alcohol_abuse: 1, illegal_drug_abuse: 1, prescription_drug_abuse: 1, family_alcohol: 1, family_illegal_drug: 1, family_prescription_drug: 1 },
        value: 26,
        verdict: "High",
      },
    ],
  },
  pawss: {
    source: "prediction-alcohol-withdrawal-severity-scale",
    cases: [
      { given: {}, value: "Not applicable" },
      { given: { threshold: 1 }, value: 0, verdict: "Average" },
      { given: { threshold: 1, drunk: 1, previousep: 1, seizures: 1 }, value: 3, verdict: "Average" },
      { given: { threshold: 1, drunk: 1, previousep: 1, seizures: 1, dts: 1 }, value: 4, verdict: "High" },
      { given: { threshold: 1, drunk: 1, previousep: 1, seizures: 1, dts: 1, rehab: 1, blackout: 1, downers: 1, combined: 1, bal: 1, autonomic: 1 }, value: 10, verdict: "High" },
    ],
  },
  "ort-oud-revised": {
    source: "revised-opioid-risk-tool-ort-oud",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Low" },
      { given: { age: 1, depression: 1 }, value: 2, verdict: "Low" },
      { given: { age: 1, depression: 1, add: 1 }, value: 3, verdict: "High" },
    ],
  },
  "smast-g": {
    source: "short-michigan-alcoholism-screening-test-geriatric-version-smast-g",
    cases: [
      { given: {}, value: 0, verdict: "Negative" },
      { given: { q1: 1 }, value: 1, verdict: "Negative" },
      { given: { q1: 1, q2: 1 }, value: 2, verdict: "Positive" },
    ],
  },
  "smast-alcohol-screen": {
    source: "short-michigan-alcoholism-screening-test",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { spouse: 1, guilty: 1 }, value: 2, verdict: "Low" },
      // the three reversed items: feels 1 + think 1 + able 1 = 3
      { given: { feels: 1, think: 1, able: 1 }, value: 3, verdict: "Borderline" },
      { given: { feels: 1, think: 1, able: 1, aa: 1 }, value: 4, verdict: "High" },
    ],
  },
  "scoff-questionnaire": {
    source: "sick-control-one-fat-food-scoff-questionnaire",
    cases: [
      { given: {}, value: 0, verdict: "Negative" },
      { given: { q4: 1 }, value: 1, verdict: "Negative" },
      { given: { q4: 1, q5: 1 }, value: 2, verdict: "Positive" },
    ],
  },
  "wat-1": {
    source: "withdrawal-assessment-tool-wat-1-pediatric-withdrawal",
    cases: [
      { given: {}, value: 0, verdict: "Below 3" },
      { given: { stools: 1, vomit: 1 }, value: 2, verdict: "Below 3" },
      { given: { stools: 1, vomit: 1, temp: 1 }, value: 3, verdict: "3 or more" },
      // time to calm 2 + increased tone 1 = 3
      { given: { tone: 1, time: 2 }, value: 3, verdict: "3 or more" },
      // 4 yes items + 6 one-point items + time 2 = 12
      { given: { stools: 1, vomit: 1, temp: 1, sweat: 1, sbs: 1, tremor: 1, move: 1, yawn: 1, touch: 1, tone: 1, time: 2 }, value: 12, verdict: "3 or more" },
    ],
  },
  "wast-woman-abuse-screen": {
    source: "woman-abuse-screening-tool-wast",
    cases: [
      // All eight at Never: 8 x 1 = 8
      { given: {}, value: 8, verdict: "Negative" },
      // Opening answers 3 + 2 (not both extreme) still lead to the rest: 3 + 2 + six at 1 = 11
      { given: { one: 3, two: 2 }, value: 11, verdict: "Negative" },
      // 3 + 3 + six Never answers at 1 each = 12
      { given: { one: 3, two: 3 }, value: 12, verdict: "Negative" },
      // 3 + 2 + 3 + 3 + 3 + 3 + 3 + 3 = 23, positive although the opening answers were not both 3
      { given: { one: 3, two: 2, three: 3, four: 3, five: 3, six: 3, seven: 3, eight: 3 }, value: 23, verdict: "Positive" },
      // 12 + 1 = 13
      { given: { one: 3, two: 3, three: 2 }, value: 13, verdict: "Positive" },
      // 6 + 6 x 3 = 24
      { given: { one: 3, two: 3, three: 3, four: 3, five: 3, six: 3, seven: 3, eight: 3 }, value: 24, verdict: "Positive" },
    ],
  },
  "mminds-alcohol-withdrawal": {
    source: "modified-minnesota-detoxification-scale",
    cases: [
      { given: {}, value: 0, verdict: "Thresholds" },
      // 2 + 2 + 4 + 4 + 2 + 6 + 4 = 24
      { given: { pulse: 2, dbp: 2, tremor: 4, sweat: 4, hallucinations: 2, agitation: 6, orient: 4 }, value: 24, verdict: "Thresholds" },
      { given: { seizures: 6 }, value: 6, verdict: "Active seizure" },
      // 2 + 2 + 6 + 6 + 3 + 9 + 6 + 6 + 6 = 46
      { given: { pulse: 2, dbp: 2, tremor: 6, sweat: 6, hallucinations: 3, agitation: 9, orient: 6, delusions: 6, seizures: 6 }, value: 46, verdict: "Active seizure" },
    ],
  },
};

export default cases;
