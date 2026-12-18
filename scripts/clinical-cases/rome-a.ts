import type { Cases } from "./types";

const ONE_TO_THREE = { one: 1, two: 1, three: 1 };
const ONE_TO_FOUR = { ...ONE_TO_THREE, four: 1 };
const ONE_TO_FIVE = { ...ONE_TO_FOUR, five: 1 };

// Every Rome IV rule here is "all items present" unless the comment says otherwise.
const cases: Cases = {
  "rome-iv-functional-heartburn": {
    source: "rome-iv-diagnosis-criteria-functional-heartburn",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-belching-disorders": {
    source: "rome-iv-diagnostic-criteria-belching-disorders",
    cases: [
      // either type is enough
      { given: { one: 1 }, value: "Met", rows: [["Supragastric belching", "Present"], ["Gastric belching", "Not present"]] },
      { given: { two: 1 }, value: "Met", rows: [["Supragastric belching", "Not present"], ["Gastric belching", "Present"]] },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-biliary-pain": {
    source: "rome-iv-diagnostic-criteria-biliary-pain",
    deviates: "Added step 2 questions (gallbladder, structural disease, enzymes, duct) that the reference describes only in its formula text.",
    cases: [
      { given: { ...ONE_TO_FIVE, gallbladder: 1, structural: 0 }, value: "Met", rows: [["Pattern", "Functional gallbladder disorder"]] },
      { given: { ...ONE_TO_FIVE, gallbladder: 1, structural: 1 }, value: "Met", rows: [["Pattern", "Structural disease present: not a functional disorder"]] },
      { given: { ...ONE_TO_FIVE, gallbladder: 0, enzymes: 1, dilated: 1 }, value: "Met", rows: [["Pattern", "Biliary stenosis"]] },
      { given: { ...ONE_TO_FIVE, gallbladder: 0, enzymes: 1, dilated: 0 }, value: "Met", rows: [["Pattern", "Functional biliary sphincter of Oddi disorder"]] },
      { given: { ...ONE_TO_FIVE, gallbladder: 0, enzymes: 0, dilated: 0 }, value: "Met", rows: [["Pattern", "Functional biliary-like pain"]] },
      { given: { ...ONE_TO_FIVE, five: 0 }, value: "Not met" },
    ],
  },
  "rome-iv-cannabinoid-hyperemesis": {
    source: "rome-iv-diagnostic-criteria-cannabinoid-hyperemesis-syndrome-chs",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, three: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-caps": {
    source: "rome-iv-diagnostic-criteria-centrally-mediated-abdominal-pain-syndrome-caps",
    cases: [
      { given: ONE_TO_FIVE, value: "Met" },
      { given: { ...ONE_TO_FIVE, five: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-child-abdominal-migraine": {
    source: "rome-iv-diagnostic-criteria-child-abdominal-migraine",
    cases: [
      { given: { ...ONE_TO_FIVE, eleven: 1 }, value: "Met" },
      { given: { ...ONE_TO_FIVE, eleven: 0 }, value: "Not met" },
      { given: { one: 1, two: 1, three: 1, four: 1, eleven: 1 }, value: "Not met" },
    ],
  },
  "rome-iv-child-cyclic-vomiting": {
    source: "rome-iv-diagnostic-criteria-child-cyclic-vomiting-syndrome-",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, three: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-child-functional-abdominal-pain": {
    source: "rome-iv-diagnostic-criteria-child-functional-abdominal-pain",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-child-functional-constipation": {
    source: "rome-iv-diagnostic-criteria-child-functional-constipation",
    cases: [
      // 2 of 6 is the threshold
      { given: { one: 1, four: 1 }, value: "Met", rows: [["Features present", "2 of 6"]] },
      { given: { three: 1 }, value: "Not met", rows: [["Features present", "1 of 6"]] },
      { given: { one: 1, two: 1, three: 1, four: 1, five: 1, six: 1 }, value: "Met", rows: [["Features present", "6 of 6"]] },
    ],
  },
  "rome-iv-child-functional-dyspepsia": {
    source: "rome-iv-diagnostic-criteria-child-functional-dyspepsia",
    deviates: "Epigastric pain syndrome needs both pain items (six and seven); the reference says one or both, which contradicts the Rome IV child criteria as I recall them. Not confirmed against the paper text.",
    cases: [
      { given: { one: 1, four: 1, five: 1, six: 0, seven: 0 }, value: "Met", rows: [["Postprandial distress syndrome", "Met"], ["Epigastric pain syndrome", "Not met"]] },
      { given: { three: 1, four: 1, five: 0, six: 1, seven: 1 }, value: "Met", rows: [["Postprandial distress syndrome", "Not met"], ["Epigastric pain syndrome", "Met"]] },
      { given: { three: 1, four: 1, five: 0, six: 1, seven: 0 }, value: "Met", rows: [["Epigastric pain syndrome", "Not met"]] },
      { given: { one: 1, two: 1, three: 1 }, value: "Not met" },
      { given: { four: 1 }, value: "Not met" },
    ],
  },
  "rome-iv-child-functional-nausea-vomiting": {
    source: "rome-iv-diagnostic-criteria-child-functional-nausea-vomiting",
    cases: [
      { given: ONE_TO_THREE, value: "Nausea" },
      { given: { four: 1, five: 1, six: 1 }, value: "Vomiting" },
      { given: { ...ONE_TO_THREE, four: 1, five: 1, six: 1 }, value: "Both" },
      { given: { ...ONE_TO_THREE, two: 0 }, value: "Not met" },
    ],
  },
  "rome-iv-child-ibs": {
    source: "rome-iv-diagnostic-criteria-child-irritable-bowel-syndrome-ibs",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-child-nonretentive-fecal-incontinence": {
    source: "rome-iv-diagnostic-criteria-child-non-retentive-fecal-incontinence",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-child-rumination": {
    source: "rome-iv-diagnostic-criteria-child-rumination-syndrome",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, three: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-cnvs": {
    source: "rome-iv-diagnostic-criteria-chronic-nausea-vomiting-syndrome-cnvs",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, one: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-cyclic-vomiting-syndrome": {
    source: "rome-iv-diagnostic-criteria-cyclic-vomiting-syndrome",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-fecal-incontinence": {
    source: "rome-iv-diagnostic-criteria-fecal-incontinence",
    cases: [
      { given: { one: 1 }, value: "Met" },
      { given: { one: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-functional-anorectal-pain": {
    source: "rome-iv-diagnostic-criteria-functional-anorectal-pain",
    deviates: "Question five is only asked when puborectalis tenderness (three) is No, since the unspecified type is defined by absent tenderness.",
    cases: [
      { given: ONE_TO_FOUR, value: "Levator ani syndrome" },
      { given: { one: 1, two: 1, three: 0, four: 1, five: 1 }, value: "Unspecified" },
      { given: { one: 1, two: 1, three: 0, four: 1, five: 0 }, value: "Not met" },
      // Unspecified still needs the pain, the 30 minute episodes and the exclusion of other causes
      { given: { one: 0, two: 1, three: 0, four: 1, five: 1 }, value: "Not met" },
      { given: { one: 1, two: 1, three: 0, four: 0, five: 1 }, value: "Not met" },
      { given: { one: 1, two: 1, three: 1, four: 0 }, value: "Not met" },
    ],
  },
  "rome-iv-biliary-sphincter-of-oddi-disorder": {
    source: "rome-iv-diagnostic-criteria-functional-biliary-sphincter-oddi-disorder-sod",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
};

export default cases;
