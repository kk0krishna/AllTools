import type { Cases } from "./types";

const NEXUS_NONE = { skull: 0, scalp: 0, deficit: 0, alert: 0, behavior: 0, vomit: 0, coag: 0 };
const SICH_BASE = { ncct: 0, age: 0, sex: 0, htn: 0 };

const cases: Cases = {
  "pecarn-head-injury-rule": {
    source: "pecarn-pediatric-head-injury-trauma-algorithm",
    cases: [
      { given: { age: 0, gcs_palpable_fracture_ams: 1 }, value: "CT recommended", verdict: "4.4%" },
      { given: { age: 0, gcs_palpable_fracture_ams: 0, hematoma_loc_injury: 1 }, value: "Observe or CT", verdict: "0.9%" },
      { given: { age: 0, gcs_palpable_fracture_ams: 0, hematoma_loc_injury: 0 }, value: "CT not recommended", verdict: "0.02%" },
      { given: { age: 1, gcs_basilar_fracture_ams: 1 }, value: "CT recommended", verdict: "4.3%" },
      { given: { age: 1, gcs_basilar_fracture_ams: 0, loc_vomiting_headache_injury: 1 }, value: "Observe or CT", verdict: "0.9%" },
      { given: { age: 1, gcs_basilar_fracture_ams: 0, loc_vomiting_headache_injury: 0 }, value: "CT not recommended", verdict: "0.05%" },
    ],
  },
  "pediatric-gcs": {
    source: "pediatric-glasgow-coma-scale-pgcs",
    cases: [
      // infant best: 4 + 5 + 6 = 15
      { given: { age: 1, eyeInfant: 4, verbalInfant: 5, motorInfant: 6 }, value: 15, verdict: "Minor" },
      // older child: 3 + 4 + 5 = 12
      { given: { age: 0, eyePed: 3, verbalPed: 4, motorPed: 5 }, value: 12, verdict: "Moderate", rows: [["Components", "E3 V4 M5"]] },
      // 13 is minor, 9 is moderate, 8 is severe
      { given: { age: 0, eyePed: 4, verbalPed: 4, motorPed: 5 }, value: 13, verdict: "Minor" },
      { given: { age: 0, eyePed: 2, verbalPed: 3, motorPed: 4 }, value: 9, verdict: "Moderate" },
      // 2 + 3 + 3 = 8
      { given: { age: 1, eyeInfant: 2, verbalInfant: 3, motorInfant: 3 }, value: 8, verdict: "Severe" },
      // eye not testable: components only
      { given: { age: 0, eyePed: 0, verbalPed: 3, motorPed: 5 }, value: "ET V3 M5", verdict: "No total score" },
    ],
  },
  "pediatric-nexus-ii-head-ct": {
    source: "pediatric-nexus-ii-head-ct-decision-instrument-blunt-trauma",
    cases: [
      { given: NEXUS_NONE, value: "CT not needed" },
      { given: { ...NEXUS_NONE, skull: 1 }, value: "Consider CT" },
      { given: { ...NEXUS_NONE, coag: 1 }, value: "Consider CT" },
    ],
  },
  "plan-score-stroke": {
    source: "plan-score-stroke",
    cases: [
      // age 75 gives 7, AF 1: total 8 -> row 8: 2.1 / 2.5 / 6.4
      { given: { age: 75, afib: 1 }, value: 8, verdict: "2.1%", rows: [["Death within 30 days", "2.1%"], ["Severe disability at discharge (mRS 5 to 6)", "2.5%"], ["Death within 1 year", "6.4%"]] },
      // age 80 gives 8, dependence 1.5, cancer 1.5, reduced consciousness 5: 16 -> 35.4 / 43.9 / 57.7
      { given: { age: 80, pread: 1.5, cancer: 1.5, loc: 5 }, value: 16, verdict: "35.4%", rows: [["Death within 1 year", "57.7%"]] },
      // age 40 gives 4: below 6 -> 0.7 / 0.9 / 2.1
      { given: { age: 40 }, value: 4, verdict: "0.7%", rows: [["Death within 1 year", "2.1%"]] },
      // 7 + 1.5 = 8.5, rounded half up to 9 -> row 9: 4.4%
      { given: { age: 70, pread: 1.5 }, value: 8.5, verdict: "4.4%" },
      // 9 + 1 + 1 + 5 + 2 + 2 + 1 = 21 -> above 19: 65.9 / 78.4 / 83.6
      { given: { age: 90, chf: 1, afib: 1, loc: 5, armweak: 2, legweak: 2, neglect: 1 }, value: 21, verdict: "65.9%", rows: [["Death within 1 year", "83.6%"]] },
      // age points capped at 10: 10 -> row 10: 4.4%
      { given: { age: 105 }, value: 10, verdict: "4.4%", rows: [["Age points", "10"]] },
    ],
  },
  "race-scale-stroke": {
    source: "rapid-arterial-occlusion-evaluation-race-scale-stroke",
    cases: [
      { given: { facpal: 0, arm: 0, leg: 0, gaze: 0, hemi: 1, aph: 0 }, value: 0, verdict: "very unlikely" },
      // 1 + 1 + aphasia 1 = 3
      { given: { facpal: 1, arm: 1, leg: 0, gaze: 0, hemi: 1, aph: 1 }, value: 3, verdict: "Below the usual cut-off", rows: [["Cut-off of 3 or more", "sensitivity 93%, specificity 40%"]] },
      // 2 + 2 + 1 + agnosia 0 = 5
      { given: { facpal: 2, arm: 2, leg: 1, gaze: 0, hemi: 0, agn: 0 }, value: 5, verdict: "likely", rows: [["Cut-off of 5 or more", "sensitivity 85%, specificity 68%"]] },
      // left side: 1 + agnosia 2 = 3
      { given: { facpal: 1, arm: 0, leg: 0, gaze: 0, hemi: 0, agn: 2 }, value: 3 },
      // 2 + 2 + 2 + 1 + 2 = 9
      { given: { facpal: 2, arm: 2, leg: 2, gaze: 1, hemi: 1, aph: 2 }, value: 9, rows: [["Cut-off of 9 or more", "sensitivity 7%, specificity 99%"]] },
    ],
  },
  "sich-score": {
    source: "secondary-intracerebral-hemorrhage-sich-score",
    cases: [
      { given: SICH_BASE, value: 0, verdict: "very unlikely" },
      // age 46 to 70 scores 1
      { given: { ...SICH_BASE, age: 1 }, value: 1, verdict: "cause unlikely" },
      // indeterminate 1 + age 46 to 70 1
      { given: { ...SICH_BASE, ncct: 1, age: 1 }, value: 2, verdict: "uncommon" },
      // indeterminate 1 + age 18 to 45 2
      { given: { ...SICH_BASE, ncct: 1, age: 2 }, value: 3, verdict: "possible" },
      // high 2 + 46 to 70 1 + female 1
      { given: { ncct: 2, age: 1, sex: 1, htn: 0 }, value: 4, verdict: "likely" },
      { given: { ncct: 2, age: 2, sex: 1, htn: 0 }, value: 5, verdict: "very likely" },
      { given: { ncct: 2, age: 2, sex: 1, htn: 1 }, value: 6, verdict: "almost certain" },
    ],
  },
  "sedan-score": {
    source: "sedan-score-post-tpa-hemorrhage",
    deviates: "Risk figures are the published derivation and validation cohort percentages (Strbian 2012), not the single pooled figures shown in the reference text.",
    cases: [
      { given: {}, value: 0, verdict: "1.4% to 1%", rows: [["Derivation cohort", "1.4%"], ["Validation cohort", "1%"]] },
      { given: { infarct: 1 }, value: 1, verdict: "2.9% to 3.5%" },
      // glucose 145 to 216 (1) + age over 75 (1)
      { given: { gluc: 1, age: 1 }, value: 2, verdict: "8.5% to 5.1%" },
      // glucose above 216 (2) + age (1)
      { given: { gluc: 2, age: 1 }, value: 3, verdict: "12.2% to 9.2%" },
      // 1 + infarct 1 + dense artery 1 + NIHSS 1
      { given: { gluc: 1, infarct: 1, ct: 1, nihss: 1 }, value: 4, verdict: "21.7% to 16.9%" },
      // 2 + 1 + 1 + 0 + 1
      { given: { gluc: 2, infarct: 1, ct: 1, nihss: 1 }, value: 5, verdict: "33.3% to 27.8%" },
      { given: { gluc: 2, infarct: 1, ct: 1, age: 1, nihss: 1 }, value: 6, verdict: "Highest score" },
    ],
  },
  "setscore-tracheostomy": {
    source: "setscore",
    cases: [
      { given: {}, value: 0, verdict: "Below the cut-off" },
      // dysphagia 4 + aspiration 3
      { given: { dysphagia: 4, aspiration: 3 }, value: 7, verdict: "Below the cut-off" },
      // dysphagia 4 + brainstem 4
      { given: { dysphagia: 4, brainstem: 4 }, value: 8, verdict: "At or above 8" },
      // 4 + 4 + surgery 2
      { given: { dysphagia: 4, brainstem: 4, neurosurgery: 2 }, value: 10, verdict: "At or above 8" },
      // 4 + 4 + respiratory disease 3
      { given: { dysphagia: 4, brainstem: 4, resp: 3 }, value: 11, verdict: "Above 10" },
      // all items: 4+3+3+4+3+4+4+3+4+2+3+2+4+2+3
      { given: { dysphagia: 4, aspiration: 3, gcs: 3, brainstem: 4, space: 3, mca: 4, ich: 4, lesion: 3, hydro: 4, neurosurgery: 2, resp: 3, pao2: 2, apache: 4, lung: 2, sepsis: 3 }, value: 48, verdict: "Above 10" },
    ],
  },
  "four-score": {
    source: "four-full-outline-unresponsiveness-score",
    cases: [
      { given: { eyeresponse: 4, motorresponse: 4, brainstemreflex: 4, respirationpattern: 4 }, value: 16, verdict: "Full responsiveness" },
      { given: { eyeresponse: 0, motorresponse: 0, brainstemreflex: 0, respirationpattern: 0 }, value: 0, verdict: "Lowest possible" },
      { given: { eyeresponse: 1, motorresponse: 1, brainstemreflex: 1, respirationpattern: 1 }, value: 4, verdict: "Very low" },
      { given: { eyeresponse: 2, motorresponse: 1, brainstemreflex: 1, respirationpattern: 1 }, value: 5, verdict: "Reduced responsiveness" },
      // 3 + 3 + 2 + 2
      { given: { eyeresponse: 3, motorresponse: 3, brainstemreflex: 2, respirationpattern: 2 }, value: 10, rows: [["Components", "E3 M3 B2 R2"]] },
    ],
  },
  "pediatric-nihss": {
    source: "pediatric-nih-stroke-scale-nihss",
    deviates: "Amputation or fused joint (5A to 6B) and intubation or barrier (item 10) score 0 here, not 9, so they add nothing to the total.",
    cases: [
      { given: {}, value: 0, verdict: "No deficit" },
      { given: { onea: 1 }, value: 1, verdict: "Deficit present" },
      // consciousness 2 + left arm 3 + language 1
      { given: { onea: 2, fivea: 3, nine: 1 }, value: 6, verdict: "Deficit present" },
      // 3+2+2+2+3+3+4+4+4+4+2+2+3+2+2
      { given: { onea: 3, oneb: 2, onec: 2, two: 2, three: 3, four: 3, fivea: 4, fiveb: 4, sixa: 4, sixb: 4, seven: 2, eight: 2, nine: 3, ten: 2, eleven: 2 }, value: 42 },
    ],
  },
};

export default cases;
