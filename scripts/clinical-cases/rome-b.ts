import type { Cases } from "./types";

const ONE_TO_TWO = { one: 1, two: 1 };
const ONE_TO_THREE = { ...ONE_TO_TWO, three: 1 };
const ONE_TO_FOUR = { ...ONE_TO_THREE, four: 1 };

const cases: Cases = {
  "rome-iv-functional-chest-pain": {
    source: "rome-iv-diagnostic-criteria-functional-chest-pain",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-functional-constipation": {
    source: "rome-iv-diagnostic-criteria-functional-constipation",
    cases: [
      // 2 features + both required items
      { given: { strain: 1, lumpy: 1, laxative: 1, ibs: 1 }, value: "Met", rows: [["Features present", "2 of 6"]] },
      // only 1 feature
      { given: { strain: 1, laxative: 1, ibs: 1 }, value: "Not met", rows: [["Features present", "1 of 6"]] },
      // 3 features but IBS criteria are met
      { given: { strain: 1, lumpy: 1, manual: 1, laxative: 1, ibs: 0 }, value: "Not met" },
      { given: { strain: 1, lumpy: 1, laxative: 0, ibs: 1 }, value: "Not met" },
    ],
  },
  "rome-iv-functional-defecation-disorders": {
    source: "rome-iv-diagnostic-criteria-functional-defecation-disorders",
    cases: [
      { given: { ...ONE_TO_TWO, four: 1, six: 0 }, value: "Met", rows: [["Inadequate defecatory propulsion", "Met"], ["Dyssynergic defecation", "Not met"]] },
      { given: { ...ONE_TO_TWO, four: 0, six: 1 }, value: "Met", rows: [["Inadequate defecatory propulsion", "Not met"], ["Dyssynergic defecation", "Met"]] },
      { given: { one: 1, two: 0 }, value: "Not met" },
    ],
  },
  "rome-iv-functional-diarrhea": {
    source: "rome-iv-diagnostic-criteria-functional-diarrhea",
    cases: [
      { given: { stools: 1, ibs: 1 }, value: "Met" },
      { given: { stools: 1, ibs: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-functional-dyspepsia": {
    source: "rome-iv-diagnostic-criteria-functional-dyspepsia",
    deviates: "Subtype questions renamed to say fullness or early satiety (the reference said and); subtype also needs a matching symptom.",
    cases: [
      { given: { fullness: 1, ruleout: 1, day3: 1, day1: 0 }, value: "Met", rows: [["Postprandial distress syndrome", "Met"], ["Epigastric pain syndrome", "Not met"]] },
      { given: { pain: 1, ruleout: 1, day3: 0, day1: 1 }, value: "Met", rows: [["Postprandial distress syndrome", "Not met"], ["Epigastric pain syndrome", "Met"]] },
      // day-count answered yes but no matching symptom: not counted
      { given: { burning: 1, ruleout: 1, day3: 1, day1: 1 }, value: "Met", rows: [["Postprandial distress syndrome", "Not met"], ["Epigastric pain syndrome", "Met"]] },
      { given: { fullness: 1, ruleout: 0 }, value: "Not met" },
      { given: { ruleout: 1 }, value: "Not met" },
    ],
  },
  "rome-iv-functional-dysphagia": {
    source: "rome-iv-diagnostic-criteria-functional-dysphagia",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, four: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-functional-gallbladder-disorder": {
    source: "rome-iv-diagnostic-criteria-functional-gallbladder-disorder",
    cases: [
      { given: ONE_TO_TWO, value: "Met" },
      { given: { one: 1, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-pancreatic-sphincter-of-oddi-disorder": {
    source: "rome-iv-diagnostic-criteria-functional-pancreatic-sphincter-oddi-disorder-sod",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, four: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-infant-colic": {
    source: "rome-iv-diagnostic-criteria-infant-colic",
    cases: [
      { given: ONE_TO_THREE, value: "Met" },
      { given: { ...ONE_TO_THREE, three: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-infant-dyschezia": {
    source: "rome-iv-diagnostic-criteria-infant-dyschezia",
    cases: [
      { given: ONE_TO_TWO, value: "Met" },
      { given: { one: 1, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-infant-functional-constipation": {
    source: "rome-iv-diagnostic-criteria-infant-functional-constipation",
    cases: [
      // not trained: 2 of the 5 base features
      { given: { trained: 0, one: 1, three: 1 }, value: "Met", rows: [["Features present", "2"]] },
      { given: { trained: 0, one: 1 }, value: "Not met", rows: [["Features present", "1"]] },
      // trained: one base feature plus the soiling item reaches 2
      { given: { trained: 1, one: 1, six: 1 }, value: "Met", rows: [["Features present", "2"]] },
      { given: { trained: 1, one: 1, seven: 1, six: 1 }, value: "Met", rows: [["Features present", "3"]] },
    ],
  },
  "rome-iv-infant-functional-diarrhea": {
    source: "rome-iv-diagnostic-criteria-infant-functional-diarrhea",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, three: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-infant-regurgitation": {
    source: "rome-iv-diagnostic-criteria-infant-regurgitation",
    cases: [
      { given: ONE_TO_TWO, value: "Met" },
      { given: { one: 1, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-ibs": {
    source: "rome-iv-diagnostic-criteria-irritable-bowel-syndrome-ibs",
    deviates: "Added a required question for recurrent abdominal pain (pain), which the reference only mentions in its section title. Subtype options are in the same order and values as the reference.",
    cases: [
      { given: { pain: 1, related: 1, frequency: 1, subtype: 0 }, value: "Met", rows: [["Stool-linked features", "2 of 3"], ["Subtype", "IBS-C (constipation predominant)"]] },
      { given: { pain: 1, related: 1, form: 1, subtype: 1 }, value: "Met", rows: [["Subtype", "IBS-D (diarrhoea predominant)"]] },
      { given: { pain: 1, related: 1, frequency: 1, form: 1, subtype: 2 }, value: "Met", rows: [["Stool-linked features", "3 of 3"], ["Subtype", "IBS-M (mixed bowel habits)"]] },
      { given: { pain: 1, related: 1, frequency: 1 }, value: "Met", rows: [["Subtype", "IBS-U (unclassified)"]] },
      { given: { pain: 1, related: 1 }, value: "Not met", rows: [["Stool-linked features", "1 of 3"]] },
      { given: { pain: 0, related: 1, frequency: 1, form: 1 }, value: "Not met" },
    ],
  },
  "rome-iv-proctalgia-fugax": {
    source: "rome-iv-diagnostic-criteria-proctalgia-fugax",
    deviates: "Reference item two had reversed options (Yes=0, No=1); standard No=0, Yes=1 used.",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-reflux-hypersensitivity": {
    source: "rome-iv-diagnostic-criteria-reflux-hypersensitivity",
    cases: [
      { given: ONE_TO_FOUR, value: "Met" },
      { given: { ...ONE_TO_FOUR, four: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-rumination-syndrome": {
    source: "rome-iv-diagnostic-criteria-rumination-syndrome",
    cases: [
      { given: ONE_TO_TWO, value: "Met" },
      { given: { one: 1, two: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
  "rome-iv-unspecified-functional-bowel-disorder": {
    source: "rome-iv-diagnostic-criteria-unspecified-functional-bowel-disorder",
    cases: [
      { given: { unspecified: 1 }, value: "Met" },
      { given: { unspecified: 0 }, value: "Not met" },
      { given: {}, value: "Not met" },
    ],
  },
};

export default cases;
