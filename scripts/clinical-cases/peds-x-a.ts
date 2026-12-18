import type { Cases } from "./types";

const cases: Cases = {
  "aap-pediatric-hypertension": {
    source: "aap-pediatric-hypertension-guidelines",
    deviates: "Rosner 2008 spline quantile tables for ages 1 to 12 years are not in the reference, so only ages >=13 years are staged automatically.",
    cases: [
      { given: { age: 14, sex: 0, ht: 165, sbp: 115, dbp: 75 }, value: "Normal BP", verdict: "Normal" },
      { given: { age: 15, sex: 1, ht: 160, sbp: 124, dbp: 78 }, value: "Elevated BP", verdict: "Elevated" },
      { given: { age: 14, sex: 0, ht: 170, sbp: 135, dbp: 90 }, value: "Stage 2 HTN", verdict: "Stage 2" },
      { given: { age: 6, sex: 1, ht: 115, sbp: 105, dbp: 65 }, value: "Check table", verdict: "Compare" },
    ],
  },
  "apgar-score": {
    source: "apgar-score",
    cases: [
      { given: { activity: 0, pulse: 1, grimace: 0, appearance: 1, respirations: 1 }, value: 3, verdict: "Critically low" },
      { given: { activity: 1, pulse: 2, grimace: 1, appearance: 1, respirations: 1 }, value: 6, verdict: "Moderately low" },
      { given: { activity: 2, pulse: 2, grimace: 2, appearance: 1, respirations: 2 }, value: 9, verdict: "Reassuring" },
    ],
  },
  "bacterial-meningitis-score": {
    source: "bacterial-meningitis-score-children",
    deviates: "Positive CSF Gram stain scores 2 points per Nigrovic 2007 rather than 1 point as listed in reference.",
    cases: [
      { given: {}, value: 0, verdict: "Very low risk" },
      { given: { prot: 1 }, value: 1, verdict: "Not very low risk" },
      { given: { gram: 2, seizures: 1 }, value: 3, verdict: "Not very low risk" },
    ],
  },
  "brue-2-0-criteria": {
    source: "brief-resolved-unexplained-events-2.0-brue-2.0-criteria-infants",
    cases: [
      { given: { infant_year: 1, asymptomatic: 0, explanation: 1, cyanosis: 1 }, value: "Not BRUE", verdict: "Does not meet" },
      // x = -2.9 - 0.0046*100 = -3.36 => 100/(1+e^3.36) = 3.3569% -> 3.4%; w = -2.82 + 0.36 = -2.46 => 7.871% -> 7.9%
      {
        given: { infant_year: 1, asymptomatic: 1, explanation: 1, cyanosis: 1, age: 100 },
        value: 3.4,
        rows: [
          ["Serious underlying condition", "3.4%"],
          ["Recurrent event", "7.9%"],
        ],
      },
      // x = -2.9 - 0.0046*50 + 1.22 + 0.35 = -1.56 => 17.365% -> 17.4%; w = -2.82 + 0.65 + 0.98 + 0.28 + 0.16 + 0.23 = -0.52 => 37.285% -> 37.3%
      {
        given: { infant_year: 1, asymptomatic: 1, explanation: 1, absent: 1, marked: 1, age: 50, similar: 1, multiple: 1, history: 1, premature: 1 },
        value: 17.4,
        rows: [
          ["Serious underlying condition", "17.4%"],
          ["Recurrent event", "37.3%"],
        ],
      },
    ],
  },
  "brue-criteria": {
    source: "brief-resolved-unexplained-events-brue-criteria-infants",
    cases: [
      { given: { infant: 1, asx: 1, hp: 1, episode: 0 }, value: "Not BRUE", verdict: "Entry" },
      { given: { infant: 1, asx: 1, hp: 1, episode: 1, cyanosis: 1, duration: 1, age: 1, prematurity: 1, prior: 1, cpr: 1 }, value: "Lower risk", verdict: "Lower-risk" },
      { given: { infant: 1, asx: 1, hp: 1, episode: 1, breathing: 1, duration: 1, age: 0, prematurity: 1, prior: 1, cpr: 1 }, value: "Higher risk", verdict: "Higher-risk" },
      // Born at 34 weeks but only 40 weeks corrected: the answer to "no prematurity" is No (both conditions are needed), so higher risk
      { given: { infant: 1, asx: 1, hp: 1, episode: 1, cyanosis: 1, duration: 1, age: 1, prematurity: 0, prior: 1, cpr: 1 }, value: "Higher risk", verdict: "Higher-risk" },
    ],
  },
  "bwh-egg-freezing-tool": {
    source: "bwh-egg-freezing-counseling-tool-efct",
    cases: [
      // Age 30, 15 eggs: pBlast = 0.95 * exp(2.8043 - 0.1112*30) = 0.95 * exp(-0.5317) = 0.55825; pEuploid = 0.574; perEgg = 0.6*0.574*0.55825 = 0.19226; 1 - (1 - 0.19226)^15 = 95.92% -> 95.9%
      { given: { age: 30, eggs: 15 }, value: 95.9, verdict: "95.9%" },
      // Age 38, 10 eggs: pBlast = 0.85 * exp(2.8043 - 0.1112*38) = 0.85 * exp(-1.4213) = 0.20519; pEuploid = 0.466; perEgg = 0.6*0.466*0.20519 = 0.057371; 1 - (1 - 0.057371)^10 = 44.60% -> 44.6%
      { given: { age: 38, eggs: 10 }, value: 44.6, verdict: "44.6%" },
      // Age 24, 10 eggs: raw 0.95*exp(0.1355) = 1.0878 capped at 1.0; pEuploid = 0.574; perEgg = 0.6*0.574*1.0 = 0.3444; 1 - 0.6556^10 = 98.53% -> 98.5%
      { given: { age: 24, eggs: 10 }, value: 98.5, verdict: "98.5%" },
    ],
  },
  "biophysical-profile": {
    source: "fetal-biophysical-profile-bpp-score",
    cases: [
      { given: { breathing: 2, movement: 2, tone: 2, volume: 2, test_normal: 3 }, value: "8/8", verdict: "NST omitted" },
      { given: { breathing: 2, movement: 2, tone: 2, volume: 0, test: 2 }, value: "8/10", verdict: "chronic fetal compromise" },
      { given: { breathing: 2, movement: 2, tone: 0, volume: 2, test: 0 }, value: "6/10", verdict: "Equivocal" },
      { given: { breathing: 0, movement: 0, tone: 0, volume: 0, test: 2 }, value: "2/10", verdict: "Almost certain" },
    ],
  },
};

export default cases;
