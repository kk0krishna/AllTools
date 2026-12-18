import type { Cases } from "./types";

const cases: Cases = {
  "4c-mortality-score": {
    source: "4c-mortality-score-covid-19",
    cases: [
      { given: { one: 0, two: 0 }, value: 0, verdict: "Low" },
      // age 50-59 2 + male 1 = 3
      { given: { one: 2, two: 1 }, value: 3, verdict: "Low" },
      // 2 + 1 + one comorbidity 1 = 4
      { given: { one: 2, two: 1, three: 1 }, value: 4, verdict: "Intermediate" },
      // age 70-79 6 + male 1 + rate 20-29 1 = 8
      { given: { one: 6, two: 1, four: 1 }, value: 8, verdict: "Intermediate" },
      // 8 + one comorbidity 1 = 9
      { given: { one: 6, two: 1, three: 1, four: 1 }, value: 9, verdict: "High" },
      // 7 + 1 + 2 + 2 + CRP 2 = 14, urea branch left at under 7
      { given: { one: 7, two: 1, three: 2, four: 2, eight: 2 }, value: 14, verdict: "High" },
      // same with BUN 19.6 to 39.2 (1 point) = 15
      { given: { avail: 1, bun: 1, one: 7, two: 1, three: 2, four: 2, eight: 2 }, value: 15, verdict: "Very high" },
      // 7 + 1 + 2 + 2 + 2 + 2 + urea 3 + 2 = 21
      { given: { avail: 0, one: 7, two: 1, three: 2, four: 2, five: 2, six: 2, seven: 3, eight: 2 }, value: 21, verdict: "Very high" },
    ],
  },
  "brescia-covid-respiratory-severity-scale": {
    source: "brescia-covid-respiratory-severity-scale-bcrss-algorithm",
    deviates: "ques1 is coded 0 and 1 (reference 2 and 1); numbered levels of the flowchart are not shown",
    cases: [
      { given: {}, value: "0 of 4", verdict: "No criteria" },
      { given: { criteria1: 1, criteria2: 1 }, value: "2 of 4", verdict: "Two or fewer" },
      { given: { criteria1: 1, criteria2: 1, criteria3: 1 }, value: "3 of 4", verdict: "move to NIV" },
      { given: { criteria1: 1, criteria2: 1, criteria3: 1, ques1: 0 }, value: "3 of 4", verdict: "improved" },
      { given: { criteria1: 1, criteria2: 1, criteria3: 1, criteria4: 1, ques1: 1, question1: 0 }, value: "Intubate", verdict: "not on controlled" },
      { given: { criteria1: 1, criteria2: 1, criteria3: 1, ques1: 1, question1: 1, question2: 1, question3: 1, question4: 0 }, value: "Intubate", verdict: "prone positioning" },
    ],
  },
  "circ-covid-19-inpatient-risk": {
    source: "covid-19-inpatient-risk-calculator-circ",
    deviates: "only the Charlson index is calculated; the Cox risk model could not be confirmed",
    cases: [
      { given: {}, value: 0, verdict: "Charlson" },
      // MI 1 + moderate liver 3 + diabetes with complications 2 + renal 2 = 8
      { given: { mi: 1, liver: 3, diabetes: 2, renal: 2 }, value: 8 },
      // metastatic 6 + AIDS 6 + hemiplegia 2 = 14
      { given: { malignancy: 6, aids: 6, hemiplegia: 2 }, value: 14 },
    ],
  },
  "chosen-covid-19-discharge-score": {
    source: "covid-home-safely-now-chosen-risk-score-covid-19",
    cases: [
      // 5 + 21 + 29 = 55
      { given: { avail: 1, age: 5, spo2: 21, albumin: 29 }, value: 55 },
      // 5 + 9 + 15 = 29, just under the cut-off
      { given: { avail: 1, age: 5, spo2: 9, albumin: 15 }, value: 29, verdict: "Unlikely" },
      // 1 + 14 + 15 = 30
      { given: { avail: 1, age: 1, spo2: 14, albumin: 15 }, value: 30 },
      // modified: 3 + 0 + 16 = 19
      { given: { avail: 0, age2: 3, oxysat: 0, resp: 16 }, value: 19, verdict: "Unlikely" },
      // modified: 8 + 0 + 12 = 20
      { given: { avail: 0, age2: 8, oxysat: 0, resp: 12 }, value: 20 },
    ],
  },
  "vaco-index-covid-19": {
    source: "veterans-health-administration-covid-19-vaco-index-covid-19-mortality",
    deviates: "sex is coded 0 and 1 (the coefficient 0.3223 is applied inside); age is a typed number",
    cases: [
      // -4.216058 - 2.228679 = -6.444737; 1/(1+e^6.444737) = 0.159%
      { given: { one: 40, two: 0 }, value: 0.2, verdict: "Lower" },
      // age 70-74 1.629533 + male 0.322291 + CCI 2 (1-3) 0.612123 - 4.216058 = -1.652111 -> 16.08%
      { given: { one: 72, two: 1, five: 1, eight: 1 }, value: 16.1, verdict: "High", rows: [["Charlson comorbidity index", "2"]] },
      // age 80-89 1.927444 + age 85 or over term 1.529326 - 4.216058 = -0.759289 -> 31.88%
      { given: { one: 88, two: 0 }, value: 31.9, verdict: "Extreme" },
      // age 55-59 0.400599 + male 0.322291 + MI 0.267265 + CCI 11 (10 or more) 1.395165 - 4.216058 = -1.830737 -> 13.82%
      { given: { one: 58, two: 1, thirteen: 1, four: 2, six: 2, ten: 6 }, value: 13.8, verdict: "Moderate", rows: [["Charlson comorbidity index", "11"]] },
    ],
  },
  "vaco-index-covid-19-patient": {
    source: "covid-risk",
    deviates: "sex is coded 0 and 1 (the coefficient 0.3223 is applied inside); age is a typed number",
    cases: [
      { given: { age: 40, sex: 0 }, value: 0.2, verdict: "Lower" },
      // same sums as the clinician version: CCI 2 at 72, male -> 16.08%
      { given: { age: 72, sex: 1, cpd: 1, chf: 1 }, value: 16.1, verdict: "High" },
      { given: { age: 88, sex: 0 }, value: 31.9, verdict: "Extreme" },
      { given: { age: 58, sex: 1, heart_attack: 1, diabetes: 2, kidney: 2, cancer: 6 }, value: 13.8, verdict: "Moderate" },
    ],
  },
  "priest-covid-19-severity-score": {
    source: "priest-covid-19-clinical-severity-score",
    cases: [
      { given: { sex: 0, age: 0 }, value: 0, verdict: "Lower" },
      // male 1 + age 66-80 3 = 4
      { given: { sex: 1, age: 3 }, value: 4, verdict: "Lower" },
      // male 1 + age over 80 4 = 5
      { given: { sex: 1, age: 4 }, value: 5, verdict: "Raised" },
      // 1 + 4 + rate 3 + sat 3 + alert 3 + oxygen 2 = 16
      { given: { sex: 1, age: 4, res: 3, oxy: 3, alert: 3, ins: 2 }, value: 16, verdict: "Raised" },
      // 16 + status 1 = 17
      { given: { sex: 1, age: 4, res: 3, oxy: 3, alert: 3, ins: 2, status: 1 }, value: 17, verdict: "Very high" },
      // 1 + 4 + 3 + 3 + 3 + 3 + 3 + 3 + 2 + 4 = 29
      { given: { sex: 1, age: 4, res: 3, oxy: 3, bpm: 3, sys: 3, temp: 3, alert: 3, ins: 2, status: 4 }, value: 29, verdict: "Very high" },
    ],
  },
  "qcsi-covid-19": {
    source: "quick-covid-19-severity-index-qcsi",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // 1 + 2 = 3
      { given: { rate: 1, pulse: 2 }, value: 3, verdict: "Low risk" },
      // 2 + 2 = 4
      { given: { rate: 2, pulse: 2 }, value: 4, verdict: "Low to intermediate" },
      // 1 + 2 + 4 = 7
      { given: { rate: 1, pulse: 2, flow: 4 }, value: 7, verdict: "High to intermediate" },
      // 1 + 5 + 4 = 10
      { given: { rate: 1, pulse: 5, flow: 4 }, value: 10, verdict: "High risk" },
    ],
  },
  "acep-ed-covid-19-tool": {
    source: "acep-ed-covid-19-management-tool",
    cases: [
      { given: { severity: 0 }, value: "Mild", verdict: "Mild" },
      // male 1 + age 66-80 3 = 4 (3%); two risk factors
      {
        given: { severity: 1, calc_priest: 1, covid: 1, sex: 1, age: 3, risk8: 1, risk10: 1 },
        value: "Moderate",
        rows: [["PRIEST score", "4 (30-day poor outcome: 3%)"], ["Risk factors present", "2 of 16"]],
      },
      { given: { severity: 2 }, value: "Severe", verdict: "Severe" },
      { given: { severity: 3 }, value: "Critical", verdict: "Critical" },
    ],
  },
  "mulbsta-score": {
    source: "mulbsta-score-viral-pneumonia-mortality",
    cases: [
      { given: {}, value: 0, verdict: "0.47%" },
      // age 60 or over 2 + former smoker 2 = 4
      { given: { four: 2, seven: 2 }, value: 4, verdict: "1.6%" },
      // 5 + 4 + former smoker 2 = 11, top of the low-risk group
      { given: { one: 5, two: 4, four: 2 }, value: 11, verdict: "12.27%" },
      // 5 + 4 + current smoker 3 = 12
      { given: { one: 5, two: 4, four: 3 }, value: 12, verdict: "15.99%" },
      // 5 + 4 + 4 + 3 + 2 + 2 = 20
      { given: { one: 5, two: 4, three: 4, four: 3, six: 2, seven: 2 }, value: 20, verdict: "68.99%" },
    ],
  },
};

export default cases;
