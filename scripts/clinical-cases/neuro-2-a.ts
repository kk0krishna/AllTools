import type { Cases } from "./types";

const NOC_NONE = { headache: 0, vomiting: 0, age_60: 0, alcohol_drug_intoxication: 0, amnesia: 0, visible_trauma: 0, seizure: 0 };
const NEXUS_NONE = { age: 0, skull: 0, scalp: 0, neuro: 0, alert: 0, behavior: 0, coag: 0, vomit: 0 };
const OTTAWA_NONE = { age: 0, neckpain: 0, loc: 0, exertion: 0, thunderclap: 0, neckflexion: 0 };
const MBIG_3_NONE = { meds: 0, edh: 0, ivh: 0, displaced: 0, sdh8: 0, iph8: 0, sah_bi: 0 };
const NIHSS_MAX = {
  consciousness: 3, month_age: 2, blink_squeeze: 2, horizontal_movements: 2, visual_fields: 3, facial_palsy: 3,
  left_arm_drift: 4, right_arm_drift: 4, left_leg_drift: 4, right_leg_drift: 4, limb_ataxia: 2, sensation: 2,
  language: 3, dysarthria: 2, extinction: 2,
};

const cases: Cases = {
  "mbig-guideline": {
    source: "modified-brain-injury-guideline-mbig",
    deviates: "Questions after the first Yes are hidden. Labels are shortened; ids and values follow the source.",
    cases: [
      { given: { meds: 1 }, value: "mBIG 3" },
      { given: { meds: 0, edh: 0, ivh: 0, displaced: 0, sdh8: 1 }, value: "mBIG 3" },
      // No category 3 finding, alcohol above 80 mg/dL: category 2
      { given: { ...MBIG_3_NONE, etoh: 1 }, value: "mBIG 2" },
      { given: { ...MBIG_3_NONE, etoh: 0, nondisplaced: 0, sdh4: 0, iph4: 0, sah1: 1 }, value: "mBIG 2" },
      { given: { ...MBIG_3_NONE, etoh: 0, nondisplaced: 0, sdh4: 0, iph4: 0, sah1: 0 }, value: "mBIG 1" },
    ],
  },
  "modified-fisher-scale": {
    source: "modified-fisher-grading-scale-subarachnoid-hemorrhage-sah",
    deviates: "Ventricular blood with no subarachnoid blood is reported as not graded, since the scale does not define it.",
    cases: [
      { given: { sah: 0, ivh: 0 }, value: 0 },
      { given: { sah: 1, ivh: 0 }, value: 1 },
      { given: { sah: 1, ivh: 1 }, value: 2 },
      { given: { sah: 2, ivh: 0 }, value: 3 },
      { given: { sah: 2, ivh: 1 }, value: 4, verdict: "Grade 4" },
      { given: { sah: 0, ivh: 1 }, value: "Not graded" },
    ],
  },
  mnihss: {
    source: "modified-nih-stroke-scale-score-mnihss",
    cases: [
      { given: {}, value: 0, verdict: "No deficit" },
      // 2 + 2 + 2 + 3 + 4 + 4 + 4 + 4 + 1 + 3 + 2 = 31
      { given: { consciousness: 2, commands: 2, horizontal_movement: 2, visual_fields: 3, left_arm_drift: 4, right_arm_drift: 4, left_leg_drift: 4, right_leg_drift: 4, sensation: 1, language: 3, extinction: 2 }, value: 31 },
      // 2 + 1 = 3
      { given: { left_arm_drift: 2, language: 1 }, value: 3 },
    ],
  },
  "modified-rankin-scale": {
    source: "modified-rankin-scale-neurologic-disability",
    cases: [
      { given: { baseline_activity: 0 }, value: 0, verdict: "Grade 0" },
      { given: { baseline_activity: 3 }, value: 3, verdict: "Grade 3" },
      { given: { baseline_activity: 6 }, value: 6, verdict: "Grade 6" },
    ],
  },
  "msoar-stroke-score": {
    source: "modified-soar-score-stroke",
    cases: [
      { given: {}, value: 0, verdict: "Low risk" },
      // age 2 = 2
      { given: { age: 2 }, value: 2, verdict: "Low to moderate" },
      // 1 + 2 + 1 = 4
      { given: { type: 1, classd: 2, age: 1 }, value: 4, verdict: "Moderate risk" },
      // 1 + 2 + 2 = 5
      { given: { type: 1, classd: 2, age: 2 }, value: 5, verdict: "High risk" },
      // 1 + 2 + 2 + 2 = 7
      { given: { type: 1, classd: 2, age: 2, disability: 2 }, value: 7, verdict: "Very high" },
      // 1 + 2 + 2 + 2 + 2 = 9
      { given: { type: 1, classd: 2, age: 2, disability: 2, nih: 2 }, value: 9, verdict: "Above the highest" },
    ],
  },
  "new-orleans-criteria": {
    source: "new-orleans-charity-head-trauma-injury-rule",
    deviates: "Questions start unanswered, so skipping one cannot read as No.",
    cases: [
      { given: NOC_NONE, value: "CT not needed" },
      { given: { ...NOC_NONE, seizure: 1 }, value: "CT advised" },
      { given: { ...NOC_NONE, age_60: 1 }, value: "CT advised" },
    ],
  },
  "nexus-head-ct": {
    source: "nexus-head-ct-instrument",
    deviates: "Items are required with no starting answer, so a rule-out is never read from unanswered items.",
    cases: [
      { given: NEXUS_NONE, value: "CT not needed" },
      { given: { ...NEXUS_NONE, age: 1 }, value: "CT advised" },
      { given: { ...NEXUS_NONE, vomit: 1, coag: 1 }, value: "CT advised" },
    ],
  },
  nihss: {
    source: "nih-stroke-scale-score-nihss",
    cases: [
      { given: {}, value: 0, verdict: "No stroke symptoms" },
      { given: { consciousness: 1, left_arm_drift: 1 }, value: 2, verdict: "Minor stroke" },
      { given: { left_arm_drift: 4 }, value: 4, verdict: "Minor stroke" },
      // 4 + 1 = 5
      { given: { left_arm_drift: 4, sensation: 1 }, value: 5, verdict: "Moderate stroke" },
      // 3 + 3 + 4 + 4 + 1 = 15
      { given: { consciousness: 3, language: 3, right_arm_drift: 4, right_leg_drift: 4, facial_palsy: 1 }, value: 15, verdict: "Moderate stroke" },
      // 3 + 3 + 4 + 4 + 2 = 16
      { given: { consciousness: 3, language: 3, right_arm_drift: 4, right_leg_drift: 4, facial_palsy: 2 }, value: 16, verdict: "Moderate to severe" },
      // 16 + 3 + 1 = 20
      { given: { consciousness: 3, language: 3, right_arm_drift: 4, right_leg_drift: 4, facial_palsy: 2, visual_fields: 3, extinction: 1 }, value: 20, verdict: "Moderate to severe" },
      // 16 + 3 + 2 = 21
      { given: { consciousness: 3, language: 3, right_arm_drift: 4, right_leg_drift: 4, facial_palsy: 2, visual_fields: 3, sensation: 2 }, value: 21, verdict: "Severe stroke" },
      // 3+2+2+2+3+3+16+2+2+3+2+2 = 42
      { given: NIHSS_MAX, value: 42, verdict: "Severe stroke" },
    ],
  },
  "ottawa-sah-rule": {
    source: "ottawa-subarachnoid-hemorrhage-sah-rule-for-headache-evaluation",
    deviates: "Questions start unanswered, so skipping one cannot read as a rule-out.",
    cases: [
      { given: OTTAWA_NONE, value: "Ruled out" },
      { given: { ...OTTAWA_NONE, thunderclap: 1 }, value: "Not ruled out" },
      { given: { ...OTTAWA_NONE, age: 1 }, value: "Not ruled out" },
    ],
  },
  "palchak-rule": {
    source: "palchak-uc-davis-rule-pediatric-head-trauma",
    deviates: "Questions start unanswered, so skipping one cannot read as No.",
    cases: [
      { given: { ams: 0, skull: 0, hx: 0, scalp: 0, ache: 0 }, value: "Low risk" },
      { given: { ams: 1 }, value: "Not low risk" },
      { given: { ams: 0, skull: 0, hx: 1 }, value: "Not low risk" },
      { given: { ams: 0, skull: 0, hx: 0, scalp: 0, ache: 1 }, value: "Not low risk" },
    ],
  },
};

export default cases;
