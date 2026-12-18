/** Substance use and violence screens, part 2: opioid tools, liver scores, abuse screens and eating-disorder screen. */
import { banded, num, pick, round, sum, yes } from "../kit";
import type { Calc, Field, Values } from "../types";

const SHORTENED = "Item wording is shortened here. Use the official form for formal scoring.";

// Opioid morphine milligram equivalents (CDC 2022). Keys are the option values.
const MME_DRUGS: [string, number][] = [
  ["Codeine", 0],
  ["Fentanyl buccal or sublingual tablet", 10],
  ["Fentanyl patch", 1],
  ["Hydrocodone", 2],
  ["Hydromorphone", 3],
  ["Methadone", 4],
  ["Morphine", 5],
  ["Oxycodone", 6],
  ["Oxymorphone", 7],
  ["Tapentadol", 9],
  ["Tramadol", 8],
];
const MME_FACTOR: Record<number, number> = { 0: 0.15, 10: 0.13, 1: 2.4, 2: 1, 3: 5, 4: 4.7, 5: 1, 6: 1.5, 7: 3, 9: 0.4, 8: 0.2 };
const FENTANYL_PATCH = 1;
const FENTANYL_BUCCAL = 10;
const PATCH_STRENGTHS: [string, number][] = [12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100].map((strength) => [`${strength} µg/h`, strength]);

interface MmeSlot {
  drug: string;
  mg: string;
  mcg: string;
  patch: string;
  amount: string;
}

const MME_SLOTS: MmeSlot[] = [
  { drug: "drug", mg: "dosage_1", mcg: "dosage_2", patch: "dosage_3", amount: "amount" },
  { drug: "drug2", mg: "dosage2_1", mcg: "dosage2_2", patch: "dosage2_3", amount: "amount2" },
  { drug: "drug3", mg: "dosage3_1", mcg: "dosage3_2", patch: "dosage3_3", amount: "amount3" },
];

function mmeSlotFields(slot: MmeSlot, active: (v: Values) => boolean): Field[] {
  const isDrug = (v: Values, code: number) => active(v) && v[slot.drug] === code;
  return [
    pick(slot.drug, "Drug", MME_DRUGS, { when: active }),
    num(slot.mg, "Dose each time", "mg", 0.1, 2000, { when: (v) => active(v) && v[slot.drug] !== FENTANYL_PATCH && v[slot.drug] !== FENTANYL_BUCCAL }),
    num(slot.mcg, "Tablet strength", "mcg", 25, 2000, { when: (v) => isDrug(v, FENTANYL_BUCCAL) }),
    pick(slot.patch, "Patch strength", PATCH_STRENGTHS, { hint: "One patch every 3 days", when: (v) => isDrug(v, FENTANYL_PATCH) }),
    num(slot.amount, "Doses per day", "none", 0.25, 48, { when: (v) => active(v) && v[slot.drug] !== FENTANYL_PATCH }),
  ];
}

function mmeOf(values: Values, slot: MmeSlot): number {
  const code = values[slot.drug];
  const factor = MME_FACTOR[code];
  if (code === FENTANYL_PATCH) return values[slot.patch] * factor;
  const strength = code === FENTANYL_BUCCAL ? values[slot.mcg] : values[slot.mg];
  return strength * values[slot.amount] * factor;
}

// Equal analgesic doses in mg, by option value (McPherson). Index = option value.
const OPIOID_LABELS = [
  "Morphine (oral)", "Morphine (parenteral)", "Buprenorphine (sublingual)", "Buprenorphine (parenteral)", "Codeine (oral)",
  "Codeine (parenteral)", "Fentanyl (parenteral)", "Hydrocodone (oral)", "Hydromorphone (parenteral)", "Hydromorphone (oral)",
  "Meperidine (oral)", "Meperidine (parenteral)", "Oxycodone (oral)", "Oxycodone (parenteral)", "Oxymorphone (parenteral)",
  "Oxymorphone (oral)", "Tapentadol (oral)", "Tramadol (oral)", "Tramadol (parenteral)",
];
const OPIOID_EQUAL_MG = [25, 10, 0.4, 0.3, 200, 100, 0.15, 25, 2, 5, 300, 100, 20, 10, 1, 10, 100, 120, 100];
const OPIOID_OPTIONS: [string, number][] = OPIOID_LABELS.map((label, index) => [label, index]);

// Opioid Risk Tool weights as [female, male] (Webster 2005).
const ORT_WEIGHTS: Record<string, [number, number]> = {
  family_alcohol: [1, 3],
  family_illegal_drug: [2, 3],
  family_prescription_drug: [4, 4],
  alcohol_abuse: [3, 3],
  illegal_drug_abuse: [4, 4],
  prescription_drug_abuse: [5, 5],
  age_16_45: [1, 1],
  sexual_abuse: [3, 0],
  psychological_disorder: [2, 2],
  depression: [1, 1],
};

const PAWSS_ITEMS = ["drunk", "previousep", "seizures", "dts", "rehab", "blackout", "downers", "combined", "bal", "autonomic"];
const pawssOn = (v: Values) => v.threshold === 1;

const WAST_SCALE: [string, number][] = [["Never", 1], ["Sometimes", 2], ["Often", 3]];
const wastExtra = (v: Values) => v.one === 3 && v.two === 3;
const WAST_IDS = ["one", "two", "three", "four", "five", "six", "seven", "eight"];

const FREQUENCY: [string, number][] = [["Never", 1], ["Rarely", 2], ["Sometimes", 3], ["Fairly often", 4], ["Frequently", 5]];

function roundDose(value: number): number {
  return round(value, value < 1 ? 3 : 2);
}

const calcs: Calc[] = [
  {
    slug: "hark-screen",
    name: "HARK Partner Violence Screen",
    description: "Four questions that screen women for emotional, physical or sexual partner violence in the past year.",
    category: "forensic-medicine",
    alsoIn: ["community-medicine", "obstetrics", "psychiatry"],
    keywords: ["hark", "intimate partner violence", "domestic abuse", "screening", "primary care"],
    kind: "questionnaire",
    fields: [
      yes("hum", "Humiliated or emotionally abused"),
      yes("afraid", "Afraid of partner or ex-partner"),
      yes("rape", "Forced into sexual activity"),
      yes("kick", "Kicked, hit or physically hurt"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Negative screen", detail: "No partner violence reported in the past year. Keep the door open for later disclosure." },
      { upTo: Infinity, tone: "alarm", verdict: "Positive screen: partner violence may be present", detail: "Any Yes counts. Ask more, check immediate safety, document and offer support and referral." },
    ],
    guide: {
      use: "Use it for women over 17 in primary care, obstetrics, emergency and mental health services, or whenever injuries or symptoms raise concern.",
      method: ["Each Yes scores 1, and the questions cover the last 12 months.", "Any Yes is a positive screen."],
      cautions: [SHORTENED, "In the first study it found about 81% of past-year cases, with 95% of non-cases screening negative. Not validated in men.", "It does not grade severity. Ask only when the woman is alone."],
    },
    references: [
      { text: "Sohal H, Eldridge S, Feder G. The sensitivity and specificity of four questions (HARK) to identify intimate partner violence. BMC Fam Pract. 2007;8:49.", url: "https://pubmed.ncbi.nlm.nih.gov/17727730/" },
      { text: "Clark CJ, Renner LM, Wang Q, et al. Longitudinal trends in screening males and females for intimate partner violence. BMC Res Notes. 2021;14(1):344.", url: "https://pubmed.ncbi.nlm.nih.gov/34479644/" },
    ],
  },
  {
    slug: "hits-score",
    name: "HITS Domestic Violence Screen",
    description: "Four frequency questions that screen women and men for partner violence in family practice and similar settings.",
    category: "forensic-medicine",
    alsoIn: ["community-medicine", "psychiatry", "medicine"],
    keywords: ["hits", "domestic violence", "intimate partner violence", "screening", "family practice"],
    kind: "questionnaire",
    fields: [
      pick("hurt", "Partner physically hurts you", FREQUENCY, { initial: 0 }),
      pick("insult", "Partner insults or talks down", FREQUENCY, { initial: 0 }),
      pick("threaten", "Partner threatens harm", FREQUENCY, { initial: 0 }),
      pick("scream", "Partner screams or curses", FREQUENCY, { initial: 0 }),
    ],
    bands: [
      { upTo: 10, tone: "ok", verdict: "Negative screen", detail: "Below the usual cut-off. Ask again if something changes or you stay concerned." },
      { upTo: Infinity, tone: "alarm", verdict: "Positive screen: partner violence may be present", detail: "Check safety, document, and offer support and referral. The score does not show how severe the abuse is." },
    ],
    guide: {
      use: "Use it for routine screening or when unexplained injuries, pain, anxiety or low mood suggest abuse. It can be used for men and women.",
      method: ["Each answer scores 1 (never) to 5 (frequently), so the total runs 4 to 20.", "A total above 10 is positive."],
      cautions: [SHORTENED, "The male validation study suggests a cut-off above 11 in men.", "Never ask with the partner or others present."],
    },
    references: [
      { text: "Sherin KM, Sinacore JM, Li XQ, Zitter RE, Shakil A. HITS: a short domestic violence screening tool for use in a family practice setting. Fam Med. 1998;30(7):508-512.", url: "https://pubmed.ncbi.nlm.nih.gov/9669164/" },
      { text: "Shakil A, Donald S, Sinacore JM, Krepcho M. Validation of the HITS domestic violence screening tool with males. Fam Med. 2005;37(3):193-198.", url: "https://pubmed.ncbi.nlm.nih.gov/15739135/" },
    ],
  },
  {
    slug: "mme-calculator",
    name: "Morphine Milligram Equivalents (MME) Calculator",
    description: "Adds up the daily morphine milligram equivalents of up to three oral or transdermal opioids a patient takes.",
    category: "pharmacology",
    alsoIn: ["anesthesia", "medicine", "community-medicine", "forensic-medicine"],
    keywords: ["mme", "morphine milligram equivalents", "opioid dose", "cdc", "overdose risk"],
    kind: "equation",
    fields: [
      ...mmeSlotFields(MME_SLOTS[0], () => true),
      yes("add1", "Add another drug"),
      ...mmeSlotFields(MME_SLOTS[1], (v) => v.add1 === 1),
      yes("add2", "Add a third drug", 1, { when: (v) => v.add1 === 1 }),
      ...mmeSlotFields(MME_SLOTS[2], (v) => v.add1 === 1 && v.add2 === 1),
    ],
    compute: (values) => {
      const used = MME_SLOTS.filter((slot) => values[slot.drug] !== undefined);
      const parts = used.map((slot) => ({ name: MME_DRUGS.find(([, code]) => code === values[slot.drug])?.[0] ?? "Opioid", mme: mmeOf(values, slot) }));
      const total = round(parts.reduce((sumSoFar, part) => sumSoFar + part.mme, 0), 1);
      const rows: [string, string][] = parts.map((part, index) => [`Drug ${index + 1}: ${part.name}`, `${round(part.mme, 1)} MME/day`]);
      if (total < 20) return { value: total, unit: "MME/day", tone: "ok", verdict: "Under 20 MME a day: lowest overdose risk group", detail: "Reference group. About 0.2% a year had an overdose in the cohort. No dose is completely safe.", rows };
      if (total < 50) return { value: total, unit: "MME/day", tone: "caution", verdict: "20 to under 50 MME a day", detail: "About 2 times the overdose risk of under 20. Use the lowest effective dose.", rows };
      if (total < 100) return { value: total, unit: "MME/day", tone: "elevated", verdict: "50 to under 100 MME a day", detail: "About 3.7 times the overdose risk, with about 0.7% a year overdosing. Think about non-opioid options and a lower dose.", rows };
      return { value: total, unit: "MME/day", tone: "alarm", verdict: "100 or more MME a day", detail: "About 8.9 times the overdose risk, with about 1.8% a year overdosing. Ask a pain specialist to review and reduce or wean.", rows };
    },
    guide: {
      use: "Use it to put a patient's total opioid load on one scale, mainly for adults on oral or transdermal opioids for pain.",
      method: [
        "MME per day = strength × doses per day × factor.",
        "Factors: codeine 0.15, hydrocodone 1, hydromorphone 5, methadone 4.7, morphine 1, oxycodone 1.5, oxymorphone 3, tapentadol 0.4, tramadol 0.2.",
        "Fentanyl patch: µg/h × 2.4. Buccal or sublingual fentanyl: µg × 0.13.",
      ],
      cautions: [
        "Not for children, cancer pain or end-of-life care, and not for converting one opioid to another.",
        "Enter only the opioid part of a combination tablet. Buprenorphine is left out.",
        "Factors are estimates and methadone and tapentadol are especially hard to convert. Risk figures come from one 2010 cohort.",
      ],
    },
    references: [
      { text: "Dowell D, Ragan KR, Jones CM, Baldwin GT, Chou R. CDC clinical practice guideline for prescribing opioids for pain, United States, 2022. MMWR Recomm Rep. 2022;71(3):1-95.", url: "https://pubmed.ncbi.nlm.nih.gov/36327391/" },
      { text: "Dunn KM, Saunders KW, Rutter CM, et al. Opioid prescriptions for chronic pain and overdose: a cohort study. Ann Intern Med. 2010;152(2):85-92.", url: "https://pubmed.ncbi.nlm.nih.gov/20083827/" },
    ],
  },
  {
    slug: "nafld-activity-score",
    name: "NAFLD Activity Score (NAS)",
    description: "Adds liver biopsy features of steatosis, inflammation and ballooning to grade activity in fatty liver disease.",
    category: "gastroenterology",
    alsoIn: ["pathology", "medicine"],
    keywords: ["nas", "nafld", "masld", "nash", "steatohepatitis", "liver biopsy", "histology"],
    kind: "score",
    fields: [
      pick("stenosis", "Steatosis", [["Under 5%", 0], ["5 to 33%", 1], ["34 to 66%", 2], ["Over 66%", 3]], { initial: 0, hint: "Share of liver cells with fat, at low to medium power" }),
      pick("inflam", "Lobular inflammation", [["No foci", 0], ["1 focus per 200× field", 1], ["2 to 4 foci per 200× field", 2], ["Over 4 foci per 200× field", 3]], { initial: 0 }),
      pick("injury", "Hepatocyte ballooning", [["None", 0], ["Few balloon cells", 1], ["Many cells or prominent ballooning", 2]], { initial: 0 }),
    ],
    compute: (values) => {
      const score = sum(values);
      const link = score >= 5 ? "Probable steatohepatitis" : score >= 3 ? "Borderline" : "Not steatohepatitis";
      return banded(
        score,
        [
          { upTo: 0, tone: "ok", verdict: "No activity" },
          { upTo: 2, tone: "caution", verdict: "Mild activity" },
          { upTo: 5, tone: "elevated", verdict: "Moderate activity" },
          { upTo: Infinity, tone: "alarm", verdict: "Marked activity" },
        ],
        { detail: "A guide to histological activity. Do not use it alone to diagnose steatohepatitis.", rows: [["Link to steatohepatitis in the original study", link]] },
      );
    },
    guide: {
      use: "Use it on a liver biopsy from a patient with fatty liver disease to grade activity and to follow change in trials.",
      method: ["Add steatosis (0 to 3), lobular inflammation (0 to 3) and ballooning (0 to 2).", "In the original study a total under 3 fitted no steatohepatitis, 3 to 4 borderline, and 5 or more steatohepatitis."],
      cautions: [
        "Fibrosis is not part of the score.",
        "It was made to measure change in trials. The pathologist's diagnosis of steatohepatitis counts, not the number.",
        "Pathologists can differ in how they score the same slide.",
      ],
    },
    references: [
      { text: "Kleiner DE, Brunt EM, Van Natta M, et al. Design and validation of a histological scoring system for nonalcoholic fatty liver disease. Hepatology. 2005;41(6):1313-1321.", url: "https://pubmed.ncbi.nlm.nih.gov/15915461/" },
      { text: "Brunt EM, Kleiner DE, Wilson LA, Belt P, Neuschwander-Tetri BA. Nonalcoholic fatty liver disease (NAFLD) activity score and the histopathologic diagnosis in NAFLD. Hepatology. 2011;53(3):810-820.", url: "https://pubmed.ncbi.nlm.nih.gov/21319198/" },
    ],
  },
  {
    slug: "nafld-fibrosis-score",
    name: "NAFLD Fibrosis Score (NFS)",
    description: "Estimates whether advanced liver fibrosis is likely in fatty liver disease, from age, BMI, glucose and blood tests.",
    category: "gastroenterology",
    alsoIn: ["endocrinology", "pathology", "medicine"],
    keywords: ["nfs", "nafld", "masld", "fibrosis", "cirrhosis", "ast alt ratio", "non-invasive"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 100),
      num("bmi", "BMI", "bmi", 12, 80),
      yes("ifg", "Impaired fasting glucose or diabetes"),
      num("ast", "AST", "enzyme", 1, 3000),
      num("alt", "ALT", "enzyme", 1, 3000),
      num("platelets", "Platelet count", "cells", 5, 1000),
      num("alb", "Albumin", "albumin", 1, 6),
    ],
    compute: ({ age, bmi, ifg, ast, alt, platelets, alb }) => {
      const ratio = ast / alt;
      const score = -1.675 + 0.037 * age + 0.094 * bmi + 1.13 * ifg + 0.99 * ratio - 0.013 * platelets - 0.66 * alb;
      const value = round(score, 3);
      const rows: [string, string][] = [["AST/ALT ratio", `${round(ratio, 2)}`]];
      if (score < -1.455) return { value, tone: "ok", verdict: "Advanced fibrosis unlikely (F0 to F2)", detail: "Below -1.455. A low score has a high negative predictive value for advanced fibrosis.", rows };
      if (score <= 0.675) return { value, tone: "caution", verdict: "Indeterminate: advanced fibrosis not excluded", detail: "Between -1.455 and 0.675. Use another test, such as elastography or biopsy.", rows };
      return { value, tone: "alarm", verdict: "Advanced fibrosis likely (F3 to F4)", detail: "Above 0.675. Assess for advanced fibrosis and cirrhosis and refer for liver care.", rows };
    },
    guide: {
      use: "Use it in patients known to have fatty liver disease to find those unlikely to need a biopsy and those who need further work-up.",
      method: [
        "Score = -1.675 + 0.037 × age + 0.094 × BMI + 1.13 × (1 if impaired glucose or diabetes) + 0.99 × AST/ALT − 0.013 × platelets (×10⁹/L) − 0.66 × albumin (g/dL).",
        "Below -1.455 low, -1.455 to 0.675 indeterminate, above 0.675 high.",
      ],
      cautions: [
        "Very high BMI can distort it. Consider FIB-4, which has no BMI term.",
        "Built in patients with other liver diseases excluded. Less reliable in those under 35.",
        "In adults aged 65 or over a higher lower cut-off (about 0.12) has been proposed to cut false positives.",
      ],
    },
    references: [
      { text: "Angulo P, Hui JM, Marchesini G, et al. The NAFLD fibrosis score: a noninvasive system that identifies liver fibrosis in patients with NAFLD. Hepatology. 2007;45(4):846-854.", url: "https://pubmed.ncbi.nlm.nih.gov/17393509/" },
      { text: "McPherson S, Hardy T, Dufour JF, et al. Age as a confounding factor for the accurate non-invasive diagnosis of advanced NAFLD fibrosis. Am J Gastroenterol. 2017;112(5):740-751.", url: "https://pubmed.ncbi.nlm.nih.gov/27725647/" },
    ],
  },
  {
    slug: "ovat-partner-violence",
    name: "Ongoing Violence Assessment Tool (OVAT)",
    description: "Four-question screen for current partner violence in women and men presenting to acute care settings.",
    category: "forensic-medicine",
    alsoIn: ["community-medicine", "psychiatry", "critical-care"],
    keywords: ["ovat", "intimate partner violence", "domestic violence", "emergency department", "screening"],
    kind: "criteria",
    fields: [
      yes("one", "Threatened with a weapon, past month"),
      yes("two", "Beaten badly enough to need care"),
      yes("three", "Partner acted as if wanting to kill"),
      pick("four", "Partner disrespects your feelings", [["Never", 1], ["Rarely", 2], ["Occasionally", 3], ["Frequently", 4], ["Very frequently", 5]], { initial: 0, hint: "Past month" }),
    ],
    compute: ({ one, two, three, four }) =>
      one === 1 || two === 1 || three === 1 || four >= 3
        ? { value: "Positive", tone: "alarm", verdict: "Positive screen: ongoing partner violence likely", detail: "Check for immediate danger, separate from the partner, make a safety plan and offer referral. Reported sensitivity 86%, specificity 83%." }
        : { value: "Negative", tone: "ok", verdict: "Negative screen", detail: "The screen leans to severe physical violence and can miss controlling or milder emotional abuse. Look further if you remain concerned." },
    guide: {
      use: "Use it for adults in emergency, urgent care or other acute settings, universally or when clues suggest current partner violence.",
      method: ["Positive if any of the first three questions is Yes, or the last is answered occasionally, frequently or very frequently.", "All questions cover the past month."],
      cautions: [SHORTENED, "Ask in private, without the partner present.", "A negative screen does not exclude abuse."],
    },
    references: [
      { text: "Weiss SJ, Ernst AA, Cham E, Nick TG. Development of a screen for ongoing intimate partner violence. Violence Vict. 2003;18(2):131-141.", url: "https://pubmed.ncbi.nlm.nih.gov/12816400/" },
      { text: "Ernst AA, Weiss SJ, Cham E, Hall L, Nick TG. Detecting ongoing intimate partner violence in the emergency department using a simple 4-question screen: the OVAT. Violence Vict. 2004;19(3):375-384.", url: "https://pubmed.ncbi.nlm.nih.gov/15631287/" },
    ],
  },
  {
    slug: "opioid-conversion",
    name: "Opioid Conversion Calculator",
    description: "Approximate equal daily dose when switching between opioids or between oral and injected routes.",
    category: "pharmacology",
    alsoIn: ["anesthesia", "medicine", "surgery"],
    keywords: ["opioid conversion", "opiate conversion", "equianalgesic", "morphine", "hydromorphone", "route change"],
    kind: "equation",
    fields: [pick("fro", "Converting from", OPIOID_OPTIONS), num("dose", "Total daily dose", "mgPerDay", 0.01, 10000), pick("to", "Converting to", OPIOID_OPTIONS)],
    compute: ({ fro, dose, to }) => {
      const converted = roundDose((dose * OPIOID_EQUAL_MG[to]) / OPIOID_EQUAL_MG[fro]);
      return {
        value: converted,
        unit: "mg/day",
        tone: "info",
        verdict: `About ${converted} mg a day of ${OPIOID_LABELS[to].toLowerCase()}`,
        detail: "A cross-check only, not an order. Cut the new dose by a third to a half for incomplete cross-tolerance, unless pain is severe and uncontrolled.",
        rows: [
          ["Changing from", OPIOID_LABELS[fro]],
          ["After a 33 to 50% reduction", `${roundDose(converted * 0.5)} to ${roundDose(converted * 0.67)} mg/day`],
        ],
      };
    },
    guide: {
      use: "Use it to double-check a switch of opioid or route in someone on a stable daily dose. Do not use it as the main way to write orders.",
      method: [
        "Each drug and route has an equal-analgesic dose: oral morphine 25 mg, IV morphine 10 mg, oral hydromorphone 5 mg, IV hydromorphone 2 mg, oral oxycodone 20 mg, and so on.",
        "New dose = current dose × (equal dose of new drug ÷ equal dose of current drug).",
      ],
      cautions: [
        "There is no accepted standard table. Other sources give different ratios.",
        "Always check doses and units. Mix-ups between mg and µg are dangerous, especially with fentanyl.",
        "Long-term use brings tolerance and responses vary widely, so reduce and watch closely.",
      ],
    },
    references: [{ text: "McPherson ML. Demystifying Opioid Conversion Calculations: A Guide for Effective Dosing. 2nd ed. American Society of Health-System Pharmacists; 2018.", url: "https://www.ncbi.nlm.nih.gov/nlmcatalog/101727260" }],
  },
  {
    slug: "opioid-risk-tool",
    name: "Opioid Risk Tool (ORT)",
    description: "Weighted checklist that estimates the risk of aberrant drug-related behaviour before opioids are started for pain.",
    category: "medicine",
    alsoIn: ["psychiatry", "pharmacology", "anesthesia", "community-medicine"],
    keywords: ["ort", "opioid risk", "aberrant behavior", "chronic pain", "misuse", "opioid prescribing"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 1], ["Male", 0]], { hint: "Some items are weighted by sex" }),
      yes("age_16_45", "Age 16 to 45"),
      yes("sexual_abuse", "Sexual abuse before puberty"),
      yes("depression", "Depression"),
      yes("psychological_disorder", "ADD, OCD, bipolar or schizophrenia"),
      yes("alcohol_abuse", "Own alcohol abuse"),
      yes("illegal_drug_abuse", "Own illegal drug abuse"),
      yes("prescription_drug_abuse", "Own prescription drug abuse"),
      yes("family_alcohol", "Family alcohol abuse"),
      yes("family_illegal_drug", "Family illegal drug abuse"),
      yes("family_prescription_drug", "Family prescription drug abuse"),
    ],
    compute: (values) => {
      const column = values.sex === 1 ? 0 : 1;
      const score = Object.entries(ORT_WEIGHTS).reduce((total, [id, weights]) => total + (values[id] === 1 ? weights[column] : 0), 0);
      if (score <= 3) return { value: score, unit: "points", tone: "ok", verdict: "Low risk", detail: "Some low-risk patients still show aberrant behaviour, so keep monitoring." };
      if (score <= 7) return { value: score, unit: "points", tone: "caution", verdict: "Moderate risk", detail: "Closer monitoring is sensible, with a clear treatment agreement." };
      return { value: score, unit: "points", tone: "alarm", verdict: "High risk", detail: "Consider non-opioid options and specialist pain input. Do not withhold pain relief only because of the score." };
    },
    guide: {
      use: "Use it before starting opioids in a patient with chronic pain to plan monitoring and decide who needs extra support.",
      method: [
        "Each present item adds its weight, which can differ for women and men.",
        "Family history: alcohol 1 (women) or 3 (men), illegal drugs 2 or 3, prescription drugs 4 for both. Personal history: alcohol 3, illegal drugs 4, prescription drugs 5.",
        "Age 16 to 45: 1. Childhood sexual abuse: 3 for women, 0 for men. ADD, OCD, bipolar or schizophrenia: 2. Depression: 1.",
        "0 to 3 low, 4 to 7 moderate, 8 or more high.",
      ],
      cautions: [SHORTENED, "Studied in a pain clinic with 185 patients, so the evidence is limited.", "Later work found it a weak predictor of opioid use disorder. Self-report can be hidden."],
    },
    references: [{ text: "Webster LR, Webster RM. Predicting aberrant behaviors in opioid-treated patients: preliminary validation of the Opioid Risk Tool. Pain Med. 2005;6(6):432-442.", url: "https://pubmed.ncbi.nlm.nih.gov/16336480/" }],
  },
  {
    slug: "pawss",
    name: "Prediction of Alcohol Withdrawal Severity Scale (PAWSS)",
    description: "Screens admitted adults for the risk of complicated alcohol withdrawal, such as seizures or delirium tremens.",
    category: "psychiatry",
    alsoIn: ["medicine", "critical-care", "gastroenterology"],
    keywords: ["pawss", "alcohol withdrawal", "delirium tremens", "withdrawal seizures", "risk prediction", "inpatient"],
    kind: "score",
    fields: [
      yes("threshold", "Alcohol in the last 30 days, or positive blood alcohol on admission", 1, { hint: "Answer Yes if either holds. If No, the scale does not apply" }),
      yes("drunk", "Intoxicated in the last 30 days", 1, { when: pawssOn }),
      yes("previousep", "Earlier alcohol withdrawal", 1, { when: pawssOn }),
      yes("seizures", "Earlier withdrawal seizures", 1, { when: pawssOn }),
      yes("dts", "Earlier delirium tremens", 1, { when: pawssOn }),
      yes("rehab", "Earlier alcohol treatment or AA", 1, { when: pawssOn }),
      yes("blackout", "Earlier blackouts", 1, { when: pawssOn }),
      yes("downers", "Alcohol with sedatives, past 90 days", 1, { when: pawssOn }),
      yes("combined", "Alcohol with other drugs, past 90 days", 1, { when: pawssOn }),
      yes("bal", "Positive blood alcohol on arrival", 1, { when: pawssOn }),
      yes("autonomic", "Signs of autonomic overactivity", 1, { hint: "Heart rate over 120, tremor, sweating, agitation or nausea", when: pawssOn }),
    ],
    compute: (values) => {
      if (values.threshold !== 1) return { value: "Not applicable", tone: "info", verdict: "Threshold not met: PAWSS does not apply", detail: "No alcohol in the last 30 days and a negative blood alcohol level." };
      const score = sum(values, PAWSS_ITEMS);
      return score >= 4
        ? { value: score, unit: "points", tone: "alarm", verdict: "High risk of complicated alcohol withdrawal", detail: "Positive likelihood ratio about 174. Use symptom-triggered treatment, monitor closely, and think of preventive treatment." }
        : { value: score, unit: "points", tone: "ok", verdict: "Average risk of complicated alcohol withdrawal", detail: "Negative likelihood ratio about 0.07. Keep watching if symptoms appear." };
    },
    guide: {
      use: "Use it in adults admitted to a general ward, with or without known alcohol problems, to find who needs close withdrawal monitoring.",
      method: ["Start with the threshold question. If it is No, stop.", "Add one point for each Yes among the ten items. 4 or more is high risk."],
      cautions: [
        SHORTENED,
        "Not for patients with active or uncontrolled seizures, or who cannot understand the questions.",
        "Studied mostly on medical wards. Pair it with a severity scale such as CIWA-Ar once at risk.",
        "The likelihood ratios come from a pooled review and are rough.",
      ],
    },
    references: [
      { text: "Maldonado JR, Sher Y, Das S, et al. Prospective validation study of the Prediction of Alcohol Withdrawal Severity Scale (PAWSS) in medically ill inpatients. Alcohol Alcohol. 2015;50(5):509-518.", url: "https://pubmed.ncbi.nlm.nih.gov/25999438/" },
      { text: "Wood E, Albarqouni L, Tkachuk S, et al. Will this hospitalized patient develop severe alcohol withdrawal syndrome? JAMA. 2018;320(8):825-833.", url: "https://pubmed.ncbi.nlm.nih.gov/30167704/" },
    ],
  },
  {
    slug: "ort-oud-revised",
    name: "Revised Opioid Risk Tool (ORT-OUD)",
    description: "Nine-item checklist of the risk of opioid use disorder in adults with chronic non-cancer pain.",
    category: "medicine",
    alsoIn: ["psychiatry", "pharmacology", "anesthesia", "community-medicine"],
    keywords: ["ort-oud", "revised opioid risk tool", "opioid use disorder", "chronic pain", "risk screening"],
    kind: "questionnaire",
    fields: [
      yes("age", "Age 16 to 45", 1, { initial: undefined }),
      yes("depression", "Depression"),
      yes("add", "ADD, OCD, bipolar or schizophrenia"),
      yes("p_alc", "Own alcohol abuse"),
      yes("p_drug", "Own illegal drug abuse"),
      yes("p_drug2", "Own prescription drug abuse"),
      yes("f_alc", "Family alcohol abuse"),
      yes("f_drug", "Family illegal drug abuse"),
      yes("f_drug2", "Family prescription drug abuse"),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk of opioid use disorder", detail: "Routine education, agreement and monitoring." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of opioid use disorder", detail: "Prefer non-opioid or multimodal care. If opioids are needed, use the lowest dose for the shortest time, co-prescribe naloxone and monitor closely." },
    ],
    guide: {
      use: "Use it before starting or renewing long-term opioids in adults with chronic non-cancer pain, in any prescribing setting.",
      method: ["Each Yes scores 1 (maximum 9).", "Under 3 is low risk, 3 or more high risk."],
      cautions: [SHORTENED, "Built in adults of European ancestry with musculoskeletal or neuropathic pain. It may not carry over to other groups.", "Negative predictive value was high (about 91%), positive value modest (about 76%)."],
    },
    references: [{ text: "Cheatle MD, Compton PA, Dhingra L, Wasser TE, O'Brien CP. Development of the revised Opioid Risk Tool to predict opioid use disorder in patients with chronic nonmalignant pain. J Pain. 2019;20(7):842-851.", url: "https://pubmed.ncbi.nlm.nih.gov/30690168/" }],
  },
  {
    slug: "smast-g",
    name: "Short Michigan Alcoholism Screening Test, Geriatric (SMAST-G)",
    description: "Ten yes/no questions that screen older adults for alcohol problems.",
    category: "psychiatry",
    alsoIn: ["community-medicine", "medicine", "gastroenterology"],
    keywords: ["smast-g", "geriatric", "alcohol", "older adults", "michigan", "screening"],
    kind: "questionnaire",
    fields: [
      yes("q1", "Underestimates drinking to others"),
      yes("q2", "Skips meals after drinking"),
      yes("q3", "Drinks to ease shakiness"),
      yes("q4", "Memory gaps from drinking"),
      yes("q5", "Drinks to relax"),
      yes("q6", "Drinks to escape problems"),
      yes("q7", "Drinks more after a loss"),
      yes("q8", "Clinician worried about drinking"),
      yes("q9", "Has made rules about drinking"),
      yes("q10", "Drinks to ease loneliness"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Negative screen", detail: "Below the cut-off for an alcohol problem." },
      { upTo: Infinity, tone: "elevated", verdict: "Positive screen: possible alcohol problem", detail: "A score of 2 or more calls for further interview and assessment." },
    ],
    guide: {
      use: "Use it to screen older adults for alcohol problems in primary care, hospital and community settings.",
      method: ["Each Yes scores 1 (maximum 10).", "2 or more is a positive screen."],
      cautions: [SHORTENED, "It is a screen, not a diagnosis. Follow a positive result with a fuller assessment."],
    },
    references: [
      { text: "Blow FC, Brower KJ, Schulenberg JE, Demo-Dananberg LM, Young JP, Beresford TP. The Michigan Alcoholism Screening Test, Geriatric Version (MAST-G): a new elderly-specific screening instrument. Alcohol Clin Exp Res. 1992;16:372." },
      { text: "Johnson-Greene D, McCaul ME, Roger P. Screening for hazardous drinking using the Michigan Alcohol Screening Test, Geriatric Version (MAST-G) in elderly persons with acute cerebrovascular accidents. Alcohol Clin Exp Res. 2009;33(9):1555-1561.", url: "https://pubmed.ncbi.nlm.nih.gov/19485968/" },
    ],
  },
  {
    slug: "smast-alcohol-screen",
    name: "Short Michigan Alcoholism Screening Test (SMAST)",
    description: "Thirteen-question self-report screen for alcohol problems in adults who are not elderly.",
    category: "psychiatry",
    alsoIn: ["community-medicine", "medicine", "gastroenterology"],
    keywords: ["smast", "michigan", "alcoholism", "alcohol screening", "mast"],
    kind: "questionnaire",
    fields: [
      pick("feels", "Sees self as a normal drinker", [["Yes", 0], ["No", 1]], { initial: 0 }),
      yes("spouse", "Relative has complained or worried"),
      yes("guilty", "Ever felt guilty about drinking"),
      pick("think", "Others see them as a normal drinker", [["Yes", 0], ["No", 1]], { initial: 0 }),
      pick("able", "Can stop drinking when wanted", [["Yes", 0], ["No", 1]], { initial: 0 }),
      yes("aa", "Ever attended Alcoholics Anonymous"),
      yes("problems", "Drinking caused family problems"),
      yes("trouble", "Trouble at work from drinking"),
      yes("row", "Neglected duties 2 days or more"),
      yes("help", "Ever sought help for drinking"),
      yes("hospital", "Hospitalised because of drinking"),
      yes("dui", "Arrested for drunk driving"),
      yes("arrested", "Arrested for other drunken behaviour"),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk, no clear problem", detail: "Repeat the screen as needed." },
      { upTo: 3, tone: "caution", verdict: "Borderline risk: possible early problem", detail: "Look further into drinking." },
      { upTo: Infinity, tone: "elevated", verdict: "High risk: alcohol misuse likely", detail: "A full assessment is advised." },
    ],
    guide: {
      use: "Use it for adults under about 60. For older people, use the geriatric version.",
      method: ["Each answer in the problem direction scores 1.", "Three questions are reversed: seeing oneself as a normal drinker, others seeing them as normal, and being able to stop. Here No scores 1.", "0 to 2 low, 3 borderline, 4 or more high."],
      cautions: [SHORTENED, "Authors and services use different cut-offs. Some treat 3 or more as positive. Follow local advice.", "Heavy drinkers should also be asked about other drug use."],
    },
    references: [
      { text: "Selzer ML, Vinokur A, van Rooijen L. A self-administered Short Michigan Alcoholism Screening Test (SMAST). J Stud Alcohol. 1975;36(1):117-126.", url: "https://pubmed.ncbi.nlm.nih.gov/238068/" },
      { text: "Shields AL, Howell RT, Potter JS, Weiss RD. The Michigan Alcoholism Screening Test and its shortened form: a meta-analytic inquiry into score reliability. Subst Use Misuse. 2007;42(11):1783-1800.", url: "https://pubmed.ncbi.nlm.nih.gov/17934995/" },
    ],
  },
  {
    slug: "scoff-questionnaire",
    name: "SCOFF Eating Disorder Screen",
    description: "Five yes/no questions that flag a possible eating disorder such as anorexia or bulimia nervosa.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine", "pediatrics"],
    keywords: ["scoff", "eating disorder", "anorexia nervosa", "bulimia", "screening", "primary care"],
    kind: "questionnaire",
    fields: [
      yes("q1", "Makes self vomit when too full"),
      yes("q2", "Worries about loss of control over eating"),
      yes("q3", "Lost over 6.35 kg in 3 months", 1, { hint: "More than one stone, or 14 lb" }),
      yes("q4", "Feels fat when others say thin"),
      yes("q5", "Food dominates life"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Negative screen", detail: "An eating disorder is less likely. A negative result is fairly reassuring." },
      { upTo: Infinity, tone: "elevated", verdict: "Positive screen: possible eating disorder", detail: "Two or more Yes answers. Arrange a fuller assessment to confirm or exclude a diagnosis." },
    ],
    guide: {
      use: "Use it in primary care for people at higher risk of an eating disorder.",
      method: ["Each Yes scores 1 (maximum 5).", "2 or more is a positive screen."],
      cautions: [SHORTENED, "It raises suspicion but does not diagnose.", "Performance varies between studies and works better in at-risk groups than the general population. Most evidence is in young women."],
    },
    references: [
      { text: "Morgan JF, Reid F, Lacey JH. The SCOFF questionnaire: assessment of a new screening tool for eating disorders. BMJ. 1999;319(7223):1467-1468.", url: "https://pubmed.ncbi.nlm.nih.gov/10582927/" },
      { text: "Feltner C, Peat C, Reddy S, et al. Screening for eating disorders in adolescents and adults: evidence report for the US Preventive Services Task Force. JAMA. 2022;327(11):1068-1082.", url: "https://pubmed.ncbi.nlm.nih.gov/35289875/" },
    ],
  },
  {
    slug: "wat-1",
    name: "Withdrawal Assessment Tool (WAT-1)",
    description: "Scores withdrawal from opioids and benzodiazepines in children who were sedated for several days.",
    category: "pediatrics",
    alsoIn: ["critical-care", "pharmacology", "anesthesia"],
    keywords: ["wat-1", "iatrogenic withdrawal", "pediatric", "icu sedation", "opioid", "benzodiazepine"],
    kind: "score",
    fields: [
      yes("stools", "Loose or watery stools", 1, { hint: "Previous 12 hours" }),
      yes("vomit", "Vomiting, retching or gagging", 1, { hint: "Previous 12 hours" }),
      yes("temp", "Temperature above 37.8 °C (100 °F)", 1, { hint: "Previous 12 hours" }),
      pick("sbs", "Behaviour state before stimulus", [["Asleep, or awake and calm (SBS 0 or below)", 0], ["Awake and distressed (SBS +1 or above)", 1]], { initial: 0, hint: "Watch for 2 minutes" }),
      pick("tremor", "Tremor", [["None or mild", 0], ["Moderate to severe", 1]], { initial: 0 }),
      yes("sweat", "Any sweating"),
      pick("move", "Uncoordinated or repeated movements", [["None or mild", 0], ["Moderate to severe", 1]], { initial: 0 }),
      pick("yawn", "Yawning or sneezing", [["0 or 1 time", 0], ["2 or more times", 1]], { initial: 0 }),
      pick("touch", "Startle to touch", [["None or mild", 0], ["Moderate to severe", 1]], { initial: 0, hint: "During a 1-minute graded stimulus" }),
      pick("tone", "Muscle tone", [["Normal", 0], ["Increased", 1]], { initial: 0 }),
      pick("time", "Time to calm after stimulus (SBS 0 or below)", [["Under 2 minutes", 0], ["2 to 5 minutes", 1], ["Over 5 minutes", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Below 3: withdrawal less likely", detail: "Children who stayed below 3 at every check took a median of 6 days to wean (opioids) in one validation study." },
      { upTo: Infinity, tone: "elevated", verdict: "3 or more: clinically significant withdrawal likely", detail: "A score of 3 or more at any time went with a median of about 10 days of weaning, for opioids and benzodiazepines." },
    ],
    guide: {
      use: "Use it in children after 5 or more days of opioids or benzodiazepines, from the first day of weaning until 72 hours after the last dose.",
      method: [
        "Score 11 items over the last 12 hours, a 2-minute watch, a graded stimulus and the recovery time. Maximum 12.",
        "Behaviour state scale: -3 unresponsive, -2 responds to pain, -1 to touch or voice, 0 calm, +1 restless, +2 agitated.",
        "3 or more suggests withdrawal. In the validation, 87% sensitivity and 88% specificity for severe withdrawal.",
      ],
      cautions: [
        "Tested in children aged 2 weeks to 18 years ventilated for breathing problems. It may not fit other sedation.",
        "Signs in infants can be subtle: jitteriness, irritability, being hard to console.",
        "Watch for oversedation and slow breathing while weaning from continuous sedation.",
      ],
    },
    references: [
      { text: "Franck LS, Harris SK, Soetenga DJ, Amling JK, Curley MAQ. The Withdrawal Assessment Tool-1 (WAT-1). Pediatr Crit Care Med. 2008;9(6):573-580.", url: "https://pubmed.ncbi.nlm.nih.gov/18838933/" },
      { text: "Franck LS, Scoppettuolo LA, Wypij D, Curley MAQ. Validity and generalizability of the Withdrawal Assessment Tool-1 (WAT-1) for monitoring iatrogenic withdrawal syndrome in pediatric patients. Pain. 2012;153(1):142-148.", url: "https://pubmed.ncbi.nlm.nih.gov/22093817/" },
    ],
  },
  {
    slug: "wast-woman-abuse-screen",
    name: "Woman Abuse Screening Tool (WAST)",
    description: "Opening two-question screen for partner abuse in women, with six follow-up questions when tension is high.",
    category: "forensic-medicine",
    alsoIn: ["community-medicine", "obstetrics", "psychiatry"],
    keywords: ["wast", "woman abuse", "intimate partner violence", "domestic violence", "screening", "family practice"],
    kind: "questionnaire",
    fields: [
      pick("one", "Relationship tension", [["No tension", 1], ["Some tension", 2], ["A lot of tension", 3]], { initial: 0 }),
      pick("two", "Working out arguments", [["No difficulty", 1], ["Some difficulty", 2], ["Great difficulty", 3]], { initial: 0 }),
      pick("three", "Arguments leave you feeling bad", WAST_SCALE, { initial: 0, when: wastExtra }),
      pick("four", "Arguments turn physical", WAST_SCALE, { initial: 0, when: wastExtra }),
      pick("five", "Frightened by partner", WAST_SCALE, { initial: 0, when: wastExtra }),
      pick("six", "Physical abuse", WAST_SCALE, { initial: 0, when: wastExtra }),
      pick("seven", "Emotional abuse", WAST_SCALE, { initial: 0, when: wastExtra }),
      pick("eight", "Sexual abuse", WAST_SCALE, { initial: 0, when: wastExtra }),
    ],
    compute: (values) => {
      if (!wastExtra(values)) {
        return { value: sum(values, ["one", "two"]), unit: "points", tone: "ok", verdict: "Opening questions do not lead to the full set", detail: "Only the top answer on both opening questions brings in the other six. Ask again if concerns remain." };
      }
      return banded(sum(values, WAST_IDS), [
        { upTo: 12, tone: "ok", verdict: "Negative screen", detail: "Below the usual cut-off of 13. Stay alert to other signs of abuse." },
        { upTo: Infinity, tone: "alarm", verdict: "Positive screen: partner abuse likely", detail: "Check safety, listen without judgement, document and offer support and referral." },
      ]);
    },
    guide: {
      use: "Use it in private with women in primary care, obstetrics or mental health, or when injuries or symptoms suggest abuse.",
      method: ["Score each answer 1 to 3.", "The six further questions appear only when both opening answers are 3.", "With all eight answered, 13 or more is positive."],
      cautions: [SHORTENED, "Ask only when the woman is alone, never with the partner or others.", "It is not clear how useful further questions are when the opening two do not trigger them."],
    },
    references: [
      { text: "Brown JB, Lent B, Brett PJ, Sas G, Pederson LL. Development of the Woman Abuse Screening Tool for use in family practice. Fam Med. 1996;28(6):422-428.", url: "https://pubmed.ncbi.nlm.nih.gov/8791071/" },
    ],
  },
  {
    slug: "mminds-alcohol-withdrawal",
    name: "Modified Minnesota Detoxification Scale (mMINDS)",
    description: "Nine-item ICU score of alcohol withdrawal severity, used to guide symptom-triggered benzodiazepine dosing.",
    category: "critical-care",
    alsoIn: ["psychiatry", "medicine", "pharmacology"],
    keywords: ["mminds", "minds", "alcohol withdrawal", "icu", "delirium tremens", "benzodiazepine protocol"],
    kind: "score",
    fields: [
      pick("pulse", "Pulse", [["Under 90", 0], ["90 to 110", 1], ["Over 110", 2]], { initial: 0 }),
      pick("dbp", "Diastolic blood pressure", [["Under 90", 0], ["90 to 110", 1], ["Over 110", 2]], { initial: 0 }),
      pick("tremor", "Tremor", [["Absent", 0], ["Slight, or felt fingertip to fingertip", 2], ["Clearly visible with arms out", 4], ["Obvious even with arms down", 6]], { initial: 0, hint: "Arms out, fingers spread. Score 0 if sedated or ventilated and not assessable" }),
      pick("sweat", "Sweat", [["Absent", 0], ["Faint, damp palms", 2], ["Beads visible", 4], ["Drenching", 6]], { initial: 0 }),
      pick("hallucinations", "Hallucinations", [["Absent", 0], ["Mild, rare, mostly lucid", 1], ["Intermittent, can be reoriented", 2], ["Severe, constant while awake", 3]], { initial: 0, hint: "Touch, hearing or sight. Score 0 if not assessable" }),
      pick("agitation", "Agitation (RASS)", [["Normal or sedated (RASS 0 or below)", 0], ["Somewhat more than normal (RASS +1)", 3], ["Fidgety and restless (RASS +2)", 6], ["Pacing or thrashing (RASS +3 or above)", 9]], { initial: 0 }),
      pick("orient", "Orientation", [["Oriented to 3, at baseline, or too sedated to test", 0], ["Oriented to 2", 2], ["Oriented to 1", 4], ["Disoriented", 6]], { initial: 0 }),
      pick("delusions", "Delusions", [["Absent or not assessable", 0], ["Present", 6]], { initial: 0, hint: "Unfounded suspicion, such as theft or persecution" }),
      pick("seizures", "Seizures", [["Not seizing", 0], ["Actively seizing", 6]], { initial: 0 }),
    ],
    compute: (values) => {
      const total = sum(values);
      return values.seizures === 6
        ? { value: total, unit: "points", tone: "alarm", verdict: "Active seizure: treat as an emergency", detail: "Follow your seizure protocol, then reassess the withdrawal score." }
        : { value: total, unit: "points", tone: "info", verdict: "Thresholds for treatment are set by your unit's protocol", detail: "Score at set intervals and give benzodiazepines as your protocol directs. If scores stay high on treatment, look for other causes." };
    },
    guide: {
      use: "Use it to monitor alcohol withdrawal in ICU patients and to trigger benzodiazepine doses.",
      method: ["Add nine items (pulse and diastolic BP 0 to 2, tremor, sweat and orientation 0 to 6, hallucinations 0 to 3, agitation 0 to 9, delusions and seizures 0 or 6).", "The maximum is 46."],
      cautions: [
        "No cut-offs are built in because protocols differ. Use the thresholds from your own unit.",
        "Items that cannot be judged because of sedation or ventilation score 0.",
        "Mainly tested in medical and surgical ICUs.",
      ],
    },
    references: [
      { text: "DeCarolis DD, Rice KL, Ho L, Willenbring ML, Cassaro S. Symptom-driven lorazepam protocol for treatment of severe alcohol withdrawal delirium in the intensive care unit. Pharmacotherapy. 2007;27(4):510-518.", url: "https://pubmed.ncbi.nlm.nih.gov/17381377/" },
      { text: "Heavner JJ, Akgun KM, Heavner MS, et al. Implementation of an ICU-specific alcohol withdrawal syndrome management protocol reduces the need for mechanical ventilation. Pharmacotherapy. 2018;38(7):701-713.", url: "https://pubmed.ncbi.nlm.nih.gov/29800507/" },
    ],
  },
];

export default calcs;
