import type { Cases } from "./types";

const cases: Cases = {
  "abuse-assessment-screen": {
    source: "abuse-assessment-screen-aas",
    cases: [
      { given: {}, value: 0, verdict: "Negative" },
      { given: { two: 1 }, value: 1, verdict: "Positive" },
      { given: { one: 1, five: 1 }, value: 2, verdict: "Positive" },
    ],
  },
  "audit-c": {
    source: "audit-c-alcohol-use",
    cases: [
      // 0 + 0 + 0 = 0
      { given: { sex: 1 }, value: 0, verdict: "Negative" },
      // 2 + 1 + 1 = 4, at the male cut-off of 4
      { given: { often: 2, count: 1, more: 1, sex: 1 }, value: 4, verdict: "Positive" },
      // 2 + 1 + 0 = 3: below the male cut-off, at the female cut-off
      { given: { often: 2, count: 1, more: 0, sex: 1 }, value: 3, verdict: "Negative" },
      { given: { often: 2, count: 1, more: 0, sex: 0 }, value: 3, verdict: "Positive" },
    ],
  },
  "benzodiazepine-conversion": {
    source: "benzodiazepine-conversion-calculator",
    cases: [
      // alprazolam 1 mg: diazepam 10 / 0.5 = 20 times; chlordiazepoxide equals 25 per 10 mg diazepam: 1 x 25 / 0.5 = 50
      { given: { from: 0, dose: 1, to: 1 }, value: 50, verdict: "chlordiazepoxide" },
      // diazepam 10 mg is lorazepam 1 mg
      { given: { from: 2, dose: 10, to: 4 }, value: 1, verdict: "lorazepam" },
      // lorazepam 2 mg = diazepam 20 mg
      { given: { from: 4, dose: 2, to: 2 }, value: 20, verdict: "diazepam" },
    ],
  },
  "brief-addiction-monitor": {
    source: "brief-addiction-monitor-bam",
    cases: [
      // six protective items at 4 each = 24, everything else 0
      { given: { q9: 4, q10: 4, q12: 4, q13: 4, q14: 4, q16: 4 }, value: 24, verdict: "three groups", rows: [["Use factors (alcohol and drugs)", "0"], ["Risk factors", "0"], ["Protective factors", "24"]] },
      // use 2+1+1=4, risk 3+2+0+1+0+4=10, protective 0+0+1+2+0+1=4, opioid item 3, satisfaction 1: 22
      { given: { q1: 3, q2: 2, q4: 2, q5: 1, q6: 1, q7e: 3, q8: 1, q15: 4, q17: 1, q9: 0, q10: 0, q12: 1, q13: 2, q14: 0, q16: 1 }, value: 22, rows: [["Use factors (alcohol and drugs)", "4"], ["Risk factors", "10"], ["Protective factors", "4"]] },
      // no alcohol or drug use, protective items all 0
      { given: { q9: 0, q10: 0, q12: 0, q13: 0, q14: 0, q16: 0 }, value: 0 },
    ],
  },
  "baws-alcohol-withdrawal": {
    source: "brief-alcohol-withdrawal-scale-baws",
    cases: [
      { given: {}, value: 0, verdict: "Mild or no" },
      // 2 + 1 = 3
      { given: { tremor: 2, sweats: 1 }, value: 3, verdict: "Moderate withdrawal" },
      // 3 + 2 = 5
      { given: { tremor: 3, sweats: 2 }, value: 5, verdict: "Moderate withdrawal" },
      // 3 + 3 = 6
      { given: { tremor: 3, sweats: 3 }, value: 6, verdict: "Severe withdrawal" },
      // 3 + 3 + 2 = 8
      { given: { tremor: 3, sweats: 3, agitation: 2 }, value: 8, verdict: "Severe withdrawal" },
      // 3 + 3 + 2 + 1 = 9
      { given: { tremor: 3, sweats: 3, agitation: 2, confusion: 1 }, value: 9, verdict: "Very severe" },
    ],
  },
  "cage-questionnaire": {
    source: "cage-questions-alcohol-use",
    cases: [
      { given: {}, value: 0, verdict: "Negative" },
      { given: { guilty: 1 }, value: 1, verdict: "Below" },
      { given: { guilty: 1, annoyed: 1 }, value: 2, verdict: "Positive" },
    ],
  },
  "crafft-screen": {
    source: "car-relax-alone-forget-friends-trouble-crafft-questionnaire",
    cases: [
      // no use in part A and car question No
      { given: {}, value: 0, verdict: "Low" },
      // no use, car question Yes: 1
      { given: { q1: 1 }, value: 1, verdict: "Medium" },
      // cannabis use; relax 1 + friends 1 = 2
      { given: { aq2: 1, q2: 1, q5: 1 }, value: 2, verdict: "High" },
      // use reported, nothing endorsed: score 0, but past-year use makes it medium, not low
      { given: { aq1: 1 }, value: 0, verdict: "Medium" },
    ],
  },
  "ciwa-ar": {
    source: "ciwa-ar-alcohol-withdrawal",
    cases: [
      { given: {}, value: 0, verdict: "Absent" },
      // 4 + 4 = 8
      { given: { nausea: 4, tremor: 4 }, value: 8, verdict: "Absent" },
      // 4 + 4 + 1 = 9
      { given: { nausea: 4, tremor: 4, sweats: 1 }, value: 9, verdict: "Mild to moderate" },
      // 7 + 7 + 5 = 19
      { given: { nausea: 7, tremor: 7, sweats: 5 }, value: 19, verdict: "Mild to moderate" },
      // 19 + 1 = 20
      { given: { nausea: 7, tremor: 7, sweats: 5, headache: 1 }, value: 20, verdict: "Severe" },
    ],
  },
  "cows-opioid-withdrawal": {
    source: "cows-score-opiate-withdrawal",
    cases: [
      { given: {}, value: 0, verdict: "No active" },
      // pulse 4
      { given: { pulse: 4 }, value: 4, verdict: "No active" },
      // 4 + 1 = 5
      { given: { pulse: 4, sweat: 1 }, value: 5, verdict: "Mild" },
      // 4 + 4 + 3 + 1 = 12
      { given: { pulse: 4, sweat: 4, restless: 3, yawn: 1 }, value: 12, verdict: "Mild" },
      // 4 + 4 + 5 = 13
      { given: { pulse: 4, sweat: 4, restless: 5 }, value: 13, verdict: "Moderate" },
      // 4 + 4 + 5 + 5 + 4 + 2 = 24
      { given: { pulse: 4, sweat: 4, restless: 5, pupil: 5, bone: 4, noise: 2 }, value: 24, verdict: "Moderate" },
      // 24 + 1 = 25
      { given: { pulse: 4, sweat: 4, restless: 5, pupil: 5, bone: 4, noise: 2, yawn: 1 }, value: 25, verdict: "Moderately severe" },
      // 4 + 4 + 5 + 5 + 4 + 4 + 5 + 4 = 35, + 1 = 36
      { given: { pulse: 4, sweat: 4, restless: 5, pupil: 5, bone: 4, noise: 4, gi: 5, tremor: 4, yawn: 1 }, value: 36, verdict: "Moderately severe" },
      // 35 + 2 = 37
      { given: { pulse: 4, sweat: 4, restless: 5, pupil: 5, bone: 4, noise: 4, gi: 5, tremor: 4, yawn: 2 }, value: 37, verdict: "Severe withdrawal" },
    ],
  },
  "danger-assessment-5": {
    source: "danger-assessment-tool-domestic-abuse",
    cases: [
      { given: {}, value: 0, verdict: "Lower" },
      { given: { weapon: 1, jealousy: 1 }, value: 2, verdict: "Lower" },
      { given: { weapon: 1, jealousy: 1, capability: 1 }, value: 3, verdict: "High" },
    ],
  },
  "dire-score": {
    source: "dire-score-opioid-treatment",
    cases: [
      // seven items at 1 = 7
      { given: { diagnosis: 1, intractability: 1, psychological: 1, chemical: 1, reliability: 1, social: 1, efficacy: 1 }, value: 7, verdict: "Not a suitable" },
      // six at 2 + one at 1 = 13
      { given: { diagnosis: 2, intractability: 2, psychological: 2, chemical: 2, reliability: 2, social: 2, efficacy: 1 }, value: 13, verdict: "Not a suitable" },
      // seven at 2 = 14
      { given: { diagnosis: 2, intractability: 2, psychological: 2, chemical: 2, reliability: 2, social: 2, efficacy: 2 }, value: 14, verdict: "Good candidate" },
      // seven at 3 = 21
      { given: { diagnosis: 3, intractability: 3, psychological: 3, chemical: 3, reliability: 3, social: 3, efficacy: 3 }, value: 21, verdict: "Good candidate" },
    ],
  },
  "dast-10": {
    source: "drug-abuse-screening-test-10-dast-10",
    cases: [
      { given: {}, value: 0, verdict: "No drug-related" },
      // only "not always able to stop" scores
      { given: { q3: 1 }, value: 1, verdict: "Low" },
      { given: { q1: 1, q2: 1, q4: 1 }, value: 3, verdict: "Moderate" },
      { given: { q1: 1, q2: 1, q4: 1, q5: 1, q6: 1, q7: 1 }, value: 6, verdict: "Substantial" },
      // q1 q2 q3 q4 q5 q6 q7 q8 q9 = 9
      { given: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1, q6: 1, q7: 1, q8: 1, q9: 1 }, value: 9, verdict: "Severe" },
    ],
  },
  "embed-ed-buprenorphine": {
    source: "emergency-department-initiated-buprenorphine-opioid-use-disorder-embed",
    cases: [
      { given: { oud: 0 }, value: "Not applicable" },
      { given: { oud: 1, treatment: 1 }, value: "Not ready" },
      { given: { oud: 1, treatment: 0, withdrawal: 0, pregnant: 0, waiver: 1 }, value: "Wait" },
      { given: { oud: 1, treatment: 0, withdrawal: 2, pregnant: 1, waiver: 0 }, value: "Start", rows: [["Withdrawal", "Moderate to severe"]] },
    ],
  },
};

export default cases;
