/** Hepatology and inflammatory bowel disease, part C: MELD family, PELD, CLIF-C ACLF, FNI, ATLAS, pARC, PCDAI and Montreal. */
import { banded, clamp, logistic, num, pick, round, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

const MELD_CAP = 40;
const MELD_CREATININE_CAP = 4;
const MELD3_CREATININE_CAP = 3;
const MELD_NA_RANGE = { low: 125, high: 137 };
const MELD3_ALBUMIN_RANGE = { low: 1.5, high: 3.5 };
const UKELD_CREATININE_UMOL_PER_MGDL = 88.4;
const UKELD_BILIRUBIN_UMOL_PER_MGDL = 17.1;
const PARC_MALE = 1.278;
const PARC_ANC_PLATEAU = 14;

/** Three-month mortality by MELD band (Wiesner 2003). */
const MELD_BANDS: Band[] = [
  { upTo: 9, tone: "ok", verdict: "Lower short-term mortality", detail: "About 1.9% three-month mortality in this band." },
  { upTo: 19, tone: "caution", verdict: "Intermediate short-term mortality", detail: "About 6.0% three-month mortality in this band." },
  { upTo: 29, tone: "elevated", verdict: "High short-term mortality", detail: "About 19.6% three-month mortality in this band." },
  { upTo: 39, tone: "alarm", verdict: "Very high short-term mortality", detail: "About 52.6% three-month mortality in this band." },
  { upTo: Infinity, tone: "alarm", verdict: "Highest short-term mortality", detail: "About 71.3% three-month mortality in this band." },
];

const floorAtOne = (value: number) => Math.max(1, value);

/** Initial MELD(i) as OPTN states it: the linear score rounded to one decimal, then times 10. */
function meldInitial(creatinine: number, bilirubin: number, inr: number, dialysis: boolean): number {
  const cr = dialysis || creatinine > MELD_CREATININE_CAP ? MELD_CREATININE_CAP : floorAtOne(creatinine);
  const linear = 0.957 * Math.log(cr) + 0.378 * Math.log(floorAtOne(bilirubin)) + 1.12 * Math.log(floorAtOne(inr)) + 0.643;
  return Math.round(round(linear, 1) * 10);
}

function meldWithSodium(initial: number, sodium: number): number {
  if (initial <= 11) return initial;
  const gap = MELD_NA_RANGE.high - clamp(sodium, MELD_NA_RANGE.low, MELD_NA_RANGE.high);
  return Math.round(initial + 1.32 * gap - 0.033 * initial * gap);
}

function meld3(sex: number | undefined, bilirubin: number, sodium: number, inr: number, creatinine: number, albumin: number, dialysis: boolean): number {
  const bili = Math.log(floorAtOne(bilirubin));
  const cr = Math.log(dialysis || creatinine > MELD3_CREATININE_CAP ? MELD3_CREATININE_CAP : floorAtOne(creatinine));
  const gapNa = MELD_NA_RANGE.high - clamp(sodium, MELD_NA_RANGE.low, MELD_NA_RANGE.high);
  const gapAlb = 3.5 - clamp(albumin, MELD3_ALBUMIN_RANGE.low, MELD3_ALBUMIN_RANGE.high);
  const shared = 4.56 * bili + 0.82 * gapNa - 0.24 * gapNa * bili + 9.09 * Math.log(floorAtOne(inr)) + 11.14 * cr + 1.85 * gapAlb - 1.83 * gapAlb * cr;
  return Math.round(sex === undefined ? shared + 7.33 : shared + 1.33 * sex + 6);
}

function meldOutcome(score: number, extra: [string, string][] = []): Outcome {
  const value = Math.min(score, MELD_CAP);
  const rows: [string, string][] = score > MELD_CAP ? [["Calculated before the cap of 40", String(score)], ...extra] : extra;
  return banded(value, MELD_BANDS, { rows, unit: "points" });
}

const MELD_BASE_GUIDE = {
  cautions: [
    "Values should be recent, ideally within 48 hours.",
    "Standard exception diagnoses, such as hepatocellular carcinoma, are scored differently for allocation.",
    "Scores above 40 are reported as 40.",
  ],
};

const SAFE_ID = "MELD estimates three-month mortality in end-stage liver disease and ranks transplant candidates.";

const calcs: Calc[] = [
  {
    slug: "meld-na-score",
    name: "MELD-Na Score (UNOS/OPTN 2016)",
    description: "Model for End-Stage Liver Disease with sodium, as used for liver transplant ranking in the United States from 2016 to 2023.",
    category: "gastroenterology",
    alsoIn: ["medicine", "surgery", "critical-care"],
    keywords: ["meld-na", "meld", "liver transplant", "end-stage liver disease", "cirrhosis", "optn"],
    kind: "equation",
    fields: [
      yes("dialysis", "Dialysis at least twice in the past week", 1, { hint: "Or 24 hours of CVVHD" }),
      num("creatinine", "Creatinine", "creatinine", 0.1, 30, { hint: "Values over 4.0 mg/dL are counted as 4.0" }),
      num("bilirubin", "Total bilirubin", "bilirubin", 0.1, 80),
      num("inr", "INR", "none", 0.5, 12),
      num("na", "Sodium", "electrolyte", 100, 160),
    ],
    compute: ({ dialysis, creatinine, bilirubin, inr, na }) => {
      const initial = meldInitial(creatinine, bilirubin, inr, dialysis === 1);
      return meldOutcome(meldWithSodium(initial, na), [["MELD before sodium", String(initial)]]);
    },
    guide: {
      use: `${SAFE_ID} Use it for patients aged 12 and over.`,
      method: [
        "Linear part L = 0.643 + 1.120 ln(INR) + 0.378 ln(bilirubin) + 0.957 ln(creatinine). MELD(i) = 10 × L, with L first rounded to one decimal.",
        "If MELD(i) is above 11, let g = 137 − Na. Then MELD = MELD(i) + 1.32 g − 0.033 g × MELD(i).",
        "Values under 1 are set to 1. Creatinine over 4, or dialysis, counts as 4. Sodium is kept between 125 and 137.",
      ],
      cautions: MELD_BASE_GUIDE.cautions,
    },
    references: [
      { text: "Kamath PS, Wiesner RH, Malinchoc M, et al. Hepatology. 2001;33(2):464-470.", url: "https://pubmed.ncbi.nlm.nih.gov/11172350/" },
      { text: "Wiesner R, Edwards E, Freeman R, et al. Gastroenterology. 2003;124(1):91-96.", url: "https://pubmed.ncbi.nlm.nih.gov/12512033/" },
    ],
  },
  {
    slug: "meld-original-score",
    name: "MELD Score (Original, Pre-2016)",
    description: "Original Model for End-Stage Liver Disease from creatinine, bilirubin and INR, still used where sodium is not part of allocation.",
    category: "gastroenterology",
    alsoIn: ["medicine", "surgery", "critical-care"],
    keywords: ["meld", "original meld", "liver transplant", "end-stage liver disease", "cirrhosis"],
    kind: "equation",
    fields: [
      yes("dialysis", "Dialysis at least twice in the past week"),
      num("creatinine", "Creatinine", "creatinine", 0.1, 30, { hint: "Values over 4.0 mg/dL are counted as 4.0" }),
      num("bilirubin", "Total bilirubin", "bilirubin", 0.1, 80),
      num("inr", "INR", "none", 0.5, 12),
    ],
    compute: ({ dialysis, creatinine, bilirubin, inr }) => meldOutcome(meldInitial(creatinine, bilirubin, inr, dialysis === 1)),
    guide: {
      use: `${SAFE_ID} This is the version without sodium.`,
      method: ["MELD = 10 × (0.643 + 1.120 ln(INR) + 0.378 ln(bilirubin) + 0.957 ln(creatinine))", "Values under 1 are set to 1. Creatinine over 4, or dialysis, counts as 4."],
      cautions: MELD_BASE_GUIDE.cautions,
    },
    references: [
      { text: "Kamath PS, Wiesner RH, Malinchoc M, et al. Hepatology. 2001;33(2):464-470.", url: "https://pubmed.ncbi.nlm.nih.gov/11172350/" },
      { text: "Wiesner R, Edwards E, Freeman R, et al. Gastroenterology. 2003;124(1):91-96.", url: "https://pubmed.ncbi.nlm.nih.gov/12512033/" },
    ],
  },
  {
    slug: "meld-3-0-score",
    name: "MELD 3.0 and Earlier MELD Versions",
    description: "One calculator for the original MELD, MELD-Na and the 2023 MELD 3.0 with sex and albumin, including 90-day survival.",
    category: "gastroenterology",
    alsoIn: ["medicine", "surgery", "critical-care"],
    keywords: ["meld 3.0", "meld-na", "meld", "liver transplant", "optn", "cirrhosis"],
    kind: "equation",
    fields: [
      pick("equation", "Equation", [["Original MELD (before 2016)", 0], ["MELD-Na (earlier OPTN version)", 1], ["MELD 3.0 (current OPTN version)", 2]]),
      pick("dialysis", "Dialysis at least twice in the past week", [["No", 0], ["Yes", 1]], { initial: 0, when: (v) => v.equation === 0 || v.equation === 1 }),
      pick("age_lt", "Age when added to the waiting list", [["Under 18", 0], ["18 or older", 1]], { hint: "For someone not yet listed, use age today", when: (v) => v.equation === 2 }),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]], { when: (v) => v.equation === 2 && v.age_lt === 1 }),
      num("creatinine", "Creatinine", "creatinine", 0.1, 30),
      num("bilirubin", "Total bilirubin", "bilirubin", 0.1, 80),
      num("inr", "INR", "none", 0.5, 12),
      num("sodium", "Sodium", "electrolyte", 100, 160, { when: (v) => v.equation === 1 || v.equation === 2 }),
      num("albumin", "Albumin", "albumin", 1, 6, { when: (v) => v.equation === 2 }),
      yes("dialysis2", "Dialysis twice, or 24 hours of CVVHD, in the week before the creatinine test", 1, { when: (v) => v.equation === 2 }),
    ],
    compute: ({ equation, dialysis, age_lt, sex, creatinine, bilirubin, inr, sodium, albumin, dialysis2 }) => {
      if (equation === 0) return meldOutcome(meldInitial(creatinine, bilirubin, inr, dialysis === 1));
      if (equation === 1) return meldOutcome(meldWithSodium(meldInitial(creatinine, bilirubin, inr, dialysis === 1), sodium));
      const score = meld3(age_lt === 1 ? sex : undefined, bilirubin, sodium, inr, creatinine, albumin, dialysis2 === 1);
      const value = Math.min(score, MELD_CAP);
      const survival = round(0.946 ** Math.exp(0.17698 * value - 3.56) * 100, 0);
      const tone = value <= 9 ? "ok" : value <= 19 ? "caution" : value <= 29 ? "elevated" : "alarm";
      const rows: [string, string][] = [["Estimated 90-day survival", `${survival}%`]];
      if (score > MELD_CAP) rows.push(["Calculated before the cap of 40", String(score)]);
      return { value, unit: "points", tone, verdict: `MELD 3.0 of ${value}: estimated 90-day survival ${survival}%`, rows };
    },
    guide: {
      use: `${SAFE_ID} MELD 3.0 is the current US standard for candidates aged 12 and over. Younger children use PELD-Cr.`,
      method: [
        "Original and MELD-Na: as in the separate calculators.",
        "With g = 137 − Na and h = 3.5 − albumin: MELD 3.0 = 6 + 1.33 (if female) + 9.09 ln(INR) + 4.56 ln(bili) + 11.14 ln(Cr) + 0.82 g − 0.24 g ln(bili) + 1.85 h − 1.83 h ln(Cr)",
        "For ages 12 to 17 at listing the sex term drops out and the constant is 7.33.",
        "90-day survival: take exp(0.17698 × score − 3.56), raise 0.946 to that power.",
      ],
      cautions: ["In MELD 3.0 creatinine is capped at 3.0 mg/dL, sodium kept between 125 and 137 and albumin between 1.5 and 3.5 g/dL.", ...MELD_BASE_GUIDE.cautions],
    },
    references: [
      { text: "Kim WR, Mannalithara A, Heimbach JK, et al. MELD 3.0. Gastroenterology. 2021;161(6):1887-1895.", url: "https://pubmed.ncbi.nlm.nih.gov/34481845/" },
      { text: "Kamath PS, Wiesner RH, Malinchoc M, et al. Hepatology. 2001;33(2):464-470.", url: "https://pubmed.ncbi.nlm.nih.gov/11172350/" },
    ],
  },
  {
    slug: "ukeld-score",
    name: "UKELD Score (UK Model for End-Stage Liver Disease)",
    description: "UK score from INR, creatinine, bilirubin and sodium that predicts one-year mortality and sets eligibility for liver transplant listing.",
    category: "gastroenterology",
    alsoIn: ["medicine", "surgery"],
    keywords: ["ukeld", "uk meld", "liver transplant", "nhsbt", "end-stage liver disease"],
    kind: "equation",
    fields: [
      num("inr", "INR", "none", 0.5, 12),
      num("cr", "Creatinine", "creatinine", 0.1, 30),
      num("bili", "Bilirubin", "bilirubin", 0.1, 80),
      num("na", "Sodium", "electrolyte", 100, 160),
    ],
    compute: ({ inr, cr, bili, na }) => {
      if (inr <= 0 || cr <= 0 || bili <= 0 || na <= 0) return { value: "Not possible", tone: "info", verdict: "Every value must be above zero." };
      const score =
        5.395 * Math.log(inr) + 1.485 * Math.log(cr * UKELD_CREATININE_UMOL_PER_MGDL) + 3.13 * Math.log(bili * UKELD_BILIRUBIN_UMOL_PER_MGDL) - 81.565 * Math.log(na) + 435;
      const value = round(score, 0);
      if (value >= 60) return { value, unit: "points", tone: "alarm", verdict: "Above the listing threshold", detail: "A score of 60 corresponds to about 50% one-year mortality without transplant." };
      if (value >= 49) return { value, unit: "points", tone: "elevated", verdict: "Meets the UK listing threshold", detail: "A score of 49 or more matches a one-year mortality over 9% without transplant." };
      return { value, unit: "points", tone: "ok", verdict: "Below the UK listing threshold", detail: "One-year mortality without transplant is under about 9%." };
    },
    guide: {
      use: "Use it in the UK for adults with chronic liver disease being considered for transplant listing, with NHS Blood and Transplant policy.",
      method: ["UKELD = 5.395 ln INR + 1.485 ln creatinine + 3.13 ln bilirubin − 81.565 ln sodium + 435", "Creatinine and bilirubin in µmol/L, sodium in mmol/L."],
      cautions: ["Do not use it for hepatocellular carcinoma or acute liver failure.", "It was built and checked in UK patients with chronic liver disease.", "Laboratory methods differ, so scores can vary between centres."],
    },
    references: [
      { text: "Barber K, Madden S, Allen J, et al. Transplantation. 2011;92(4):469-476.", url: "https://pubmed.ncbi.nlm.nih.gov/21775931/" },
      { text: "Neuberger J, Gimson A, Davies M, et al. Gut. 2008;57(2):252-257.", url: "https://pubmed.ncbi.nlm.nih.gov/17895356/" },
    ],
  },
  {
    slug: "peld-score",
    name: "PELD Score (Pediatric End-Stage Liver Disease, Under 12)",
    description: "Original PELD score from albumin, bilirubin, INR, age and growth failure, for children under 12 with chronic liver disease.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "surgery", "medicine"],
    keywords: ["peld", "pediatric liver", "biliary atresia", "liver transplant", "children"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 0, 11.99),
      num("albumin", "Albumin", "albumin", 0.5, 6),
      num("bilirubin", "Bilirubin", "bilirubin", 0.1, 80),
      num("inr", "INR", "none", 0.5, 12),
      yes("growth_failure", "Growth failure: height or weight more than 2 SD below the mean"),
    ],
    compute: ({ age, albumin, bilirubin, inr, growth_failure }) => {
      const linear =
        0.436 * (age < 1 ? 1 : 0) - 0.687 * Math.log(floorAtOne(albumin)) + 0.48 * Math.log(floorAtOne(bilirubin)) + 1.857 * Math.log(floorAtOne(inr)) + 0.667 * growth_failure;
      const value = Math.round(round(linear, 1) * 10);
      return { value, unit: "points", tone: "info", verdict: "A higher score means more urgent need for transplant", detail: "Allocation in the United States now uses PELD-Cr. Follow local policy." };
    },
    guide: {
      use: "Use it to estimate the severity of chronic liver disease in children under 12 and to compare candidates for transplant.",
      method: ["PELD = 10 × (0.436 if under 1 year − 0.687 ln albumin + 0.480 ln bilirubin + 1.857 ln INR + 0.667 if growth failure)", "Albumin, bilirubin and INR below 1.0 are set to 1.0."],
      cautions: ["The age term applies below 1 year of age.", "US allocation moved to PELD-Cr in 2023.", "The result is a rank score. It does not give a mortality figure here."],
    },
    references: [
      { text: "McDiarmid SV, Anand R, Lindblad AS. Transplantation. 2002;74(2):173-181.", url: "https://pubmed.ncbi.nlm.nih.gov/12151728/" },
      { text: "Shinkai M, Ohhama Y, Take H, et al. J Pediatr Surg. 2003;38(7):1001-1004.", url: "https://pubmed.ncbi.nlm.nih.gov/12861526/" },
    ],
  },
  {
    slug: "peld-cr-score",
    name: "PELD-Cr Score (Pediatric End-Stage Liver Disease, Under 12)",
    description: "Updated PELD that adds creatinine and continuous age and growth terms, adopted for US pediatric liver allocation in 2023.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "surgery", "nephrology"],
    keywords: ["peld-cr", "peld", "pediatric liver", "liver transplant", "optn", "creatinine"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 0, 11.99),
      num("height_z", "Height z-score (CDC)", "none", -10, 5, { hint: "From a CDC growth chart for age and sex" }),
      num("weight_z", "Weight z-score (CDC)", "none", -10, 5, { hint: "From a CDC growth chart for age and sex" }),
      num("albumin", "Albumin", "albumin", 0.5, 6),
      num("bilirubin", "Bilirubin", "bilirubin", 0.1, 80),
      num("inr", "INR", "none", 0.5, 12),
      num("creatinine", "Creatinine", "creatinine", 0.05, 30),
      yes("dialysis", "Dialysis twice, or 24 hours of CVVHD, in the week before the creatinine test"),
    ],
    compute: ({ age, height_z, weight_z, albumin, bilirubin, inr, creatinine, dialysis }) => {
      const ageTerm = -0.1967 * clamp(age, 1, 5.5);
      const albuminTerm = -1.842 * Math.log(clamp(albumin, 1, 1.9));
      const bili = clamp(bilirubin, 1, 40);
      const biliTerm = bili <= 4 ? 0.7854 * Math.log(bili) + 0.3434 * Math.log(4) : 0.7854 * Math.log(4) + 0.3434 * Math.log(bili);
      const inrValue = clamp(inr, 1, 10);
      const inrTerm = inrValue <= 2 ? 1.981 * Math.log(inrValue) + 0.7298 * Math.log(2) : 1.981 * Math.log(2) + 0.7298 * Math.log(inrValue);
      const growthTerm = -0.1807 * clamp(Math.min(height_z, weight_z), -5, -2.1);
      const creatinineTerm = 1.453 * Math.log(dialysis === 1 ? 1.3 : clamp(creatinine, 0.2, 1.3));
      const x = ageTerm + albuminTerm + biliTerm + inrTerm + growthTerm + creatinineTerm;
      const value = Math.max(6, Math.round((x + 1.5287) * 10 + 2.82));
      return { value, unit: "points", tone: "info", verdict: "A higher score means more urgent need for transplant", detail: "Scores below 6 are shown as 6. Use the OPTN calculator for official allocation.", rows: [["Lower of the two z-scores", String(round(Math.min(height_z, weight_z), 2))]] };
    },
    guide: {
      use: "Use it to rank children under 12 on the liver transplant list in the United States, and to estimate disease severity.",
      method: [
        "Each lab and growth term is capped as the policy states, for example albumin 1 to 1.9 g/dL and creatinine 0.2 to 1.3 mg/dL.",
        "Score = 10 × (sum of terms + 1.5287) + 2.82, rounded, with a minimum of 6.",
        "Growth uses the lower of the CDC height and weight z-scores, kept between −5 and −2.1.",
      ],
      cautions: [
        "Z-scores must come from CDC charts. They are entered here and not worked out from height and weight.",
        "The coefficients follow the published reference text and could not be re-checked against the OPTN policy text. Confirm with the official OPTN calculator before allocation use.",
      ],
    },
    references: [
      { text: "Hsu EK, Schladt DP, Wey A, Perito ER, Israni AK. Am J Transplant. 2021;21(1):222-228.", url: "https://pubmed.ncbi.nlm.nih.gov/32306489/" },
      { text: "Thalji L, Thalji NM, Heimbach JK, et al. Hepatology. 2021;73(3):1117-1131.", url: "https://pubmed.ncbi.nlm.nih.gov/32485002/" },
    ],
  },
  {
    slug: "clif-c-aclf-score",
    name: "CLIF-C ACLF Score",
    description: "Predicts mortality at 1, 3 and 6 months and 1 year in acute-on-chronic liver failure from organ failures, age and white cell count.",
    category: "gastroenterology",
    alsoIn: ["critical-care", "medicine", "nephrology"],
    keywords: ["clif-c aclf", "acute-on-chronic liver failure", "clif-sofa", "cirrhosis", "organ failure"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("wbc", "White cell count", "cells", 0.5, 300),
      pick("bili", "Bilirubin", [["Under 6 mg/dL", 1], ["6 to under 12 mg/dL", 2], ["12 mg/dL or more", 3]], { initial: 0 }),
      pick("cr", "Creatinine", [["Under 2 mg/dL", 1], ["2 to under 3.5 mg/dL", 2], ["3.5 mg/dL or more, or on renal replacement", 3]], { initial: 0 }),
      pick("grade", "West Haven grade of encephalopathy", [["Grade 0", 1], ["Grade 1 or 2", 2], ["Grade 3 or 4", 3]], { initial: 0, hint: "Count 3 if ventilated for encephalopathy rather than lung failure" }),
      pick("inr", "INR", [["Under 2.0", 1], ["2.0 to under 2.5", 2], ["2.5 or more", 3]], { initial: 0 }),
      pick("map", "Mean arterial pressure", [["70 mmHg or more", 1], ["Under 70 mmHg", 2], ["Any value with vasopressors", 3]], { initial: 0 }),
      pick("resp", "Respiratory measure available", [["PaO₂/FiO₂", 0], ["SpO₂/FiO₂", 1]], { initial: 0 }),
      pick("resp1", "PaO₂/FiO₂", [["Over 300", 1], ["Over 200 up to 300", 2], ["200 or less, or ventilated for lung failure", 3]], { initial: 0, when: (v) => v.resp === 0 }),
      pick("resp2", "SpO₂/FiO₂", [["Over 357", 1], ["Over 214 up to 357", 2], ["214 or less, or ventilated for lung failure", 3]], { initial: 0, when: (v) => v.resp === 1 }),
    ],
    compute: ({ age, wbc, bili, cr, grade, inr, map, resp1, resp2 }) => {
      const organ = bili + cr + grade + inr + map + (resp1 ?? resp2);
      const score = 10 * (0.33 * organ + 0.04 * age + 0.63 * Math.log(wbc) - 2);
      const death = (hazard: number, slope: number) => round((1 - Math.exp(-hazard * Math.exp(slope * score))) * 100, 1);
      const month1 = death(0.0022, 0.0995);
      const rows: [string, string][] = [
        ["CLIF organ failure score", String(organ)],
        ["Death within 1 month", `${month1}%`],
        ["Death within 3 months", `${death(0.0079, 0.0869)}%`],
        ["Death within 6 months", `${death(0.0115, 0.0824)}%`],
        ["Death within 1 year", `${death(0.0231, 0.0731)}%`],
      ];
      return { value: round(score, 1), unit: "points", tone: "info", verdict: `Estimated 1-month mortality ${month1}%`, detail: "Treat reversible causes, support failing organs and look for infection.", rows };
    },
    guide: {
      use: "Use it in adults with decompensated cirrhosis and organ failure (ACLF). It does not apply to acute liver failure.",
      method: [
        "Organ failure score: add six organ systems scored 1 to 3 (liver, kidney, brain, coagulation, circulation, lungs).",
        "CLIF-C ACLF = 10 × (0.33 × organ score + 0.04 × age + 0.63 × ln WBC − 2)",
        "Mortality = 1 − exp(−H × exp(b × score)) with H and b for each time point.",
      ],
      cautions: ["Not for acute liver failure such as paracetamol overdose.", "Short-term mortality in ACLF is high, and scores are best repeated over the first week.", "Use the organ thresholds exactly as listed."],
    },
    references: [{ text: "Jalan R, Saliba F, Pavesi M, et al. J Hepatol. 2014;61(5):1038-1047.", url: "https://pubmed.ncbi.nlm.nih.gov/24950482/" }],
  },
  {
    slug: "fibrotic-nash-index",
    name: "Fibrotic NASH Index (FNI)",
    description: "Three-lab screen (AST, HbA1c, HDL) that helps rule out fibrotic NASH in people at high risk of fatty liver disease.",
    category: "gastroenterology",
    alsoIn: ["endocrinology", "medicine", "biochemistry"],
    keywords: ["fni", "fibrotic nash", "masld", "nafld", "fatty liver", "hba1c"],
    kind: "equation",
    fields: [
      num("ast", "AST", "enzyme", 5, 2000),
      num("a1c", "HbA1c", "hba1c", 3, 20),
      num("hdl", "HDL cholesterol", "cholesterol", 5, 150),
    ],
    compute: ({ ast, a1c, hdl }) => {
      const probability = logistic(-10.33 + 2.54 * Math.log(ast) + 3.86 * Math.log(a1c) - 1.66 * Math.log(hdl)) / 100;
      const value = round(probability, 2);
      if (probability <= 0.1) return { value, tone: "ok", verdict: "Fibrotic NASH unlikely (rule-out range)", detail: "Values of 0.10 or less make fibrotic NASH unlikely, but the test is a screen, not proof." };
      if (probability < 0.33) return { value, tone: "caution", verdict: "Indeterminate", detail: "Follow with a second test, such as elastography, or hepatology review." };
      return { value, tone: "elevated", verdict: "Fibrotic NASH likely (rule-in range)", detail: "Refer for liver evaluation. Values of 0.33 or more are the rule-in range." };
    },
    guide: {
      use: "Use it in people with diabetes, obesity or metabolic syndrome to screen for fibrotic NASH. It is mainly a rule-out test.",
      method: ["x = 3.86 ln(HbA1c) + 2.54 ln(AST) − 1.66 ln(HDL, mg/dL) − 10.33", "FNI = e^x ÷ (1 + e^x)", "0.10 or less rule-out, 0.33 or more rule-in."],
      cautions: ["Do not use it with alcohol use disorder or known chronic liver disease.", "It was built and checked mainly in European cohorts.", "Its performance has not been compared head to head with other blood scores."],
    },
    references: [{ text: "Tavaglione F, Jamialahmadi O, De Vincentis A, et al. Clin Gastroenterol Hepatol. 2023;21(6):1523-1532.", url: "https://pubmed.ncbi.nlm.nih.gov/35421583/" }],
  },
  {
    slug: "atlas-score-cdi",
    name: "ATLAS Score for C. difficile Infection",
    description: "Five-item bedside score at diagnosis of C. difficile infection that predicts the chance of clinical cure with treatment.",
    category: "microbiology",
    alsoIn: ["gastroenterology", "medicine", "pharmacology"],
    keywords: ["atlas score", "clostridioides difficile", "c diff", "cdi", "clinical cure"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 60 years", 0], ["60 to 79 years", 1], ["80 years or more", 2]], { initial: 0 }),
      yes("treat", "On systemic antibiotics during C. difficile treatment", 2, { hint: "For at least 1 day" }),
      pick("leuk", "White cell count (per µL)", [["Under 16,000", 0], ["16,000 to 25,000", 1], ["Over 25,000", 2]], { initial: 0 }),
      pick("alb", "Serum albumin", [["Over 3.5 g/dL (35 g/L)", 0], ["2.6 to 3.5 g/dL (26 to 35 g/L)", 1], ["Under 2.6 g/dL (26 g/L)", 2]], { initial: 0 }),
      pick("cr", "Serum creatinine", [["1.3 mg/dL (120 µmol/L) or less", 0], ["1.4 to 2.0 mg/dL (121 to 179 µmol/L)", 1], ["2.1 mg/dL (180 µmol/L) or more", 2]], { initial: 0 }),
    ],
    compute: ({ age, treat, leuk, alb, cr }) => {
      const score = age + treat + leuk + alb + cr;
      // Cure rate and mortality by score, from the source table (small groups at high scores).
      const cure: readonly string[] = ["95.7%", "93.3%", "92.7%", "89.5%", "81.1%", "76.1%", "85.7%", "50.0%", "55.6%", "33.0%", "under 33%"];
      const mortality: readonly string[] = ["0.0%", "0.0%", "0.0%", "3.6%", "4.2%", "8.7%", "10.9%", "14.3%", "56.0%", "over 56.0%", "not given"];
      const rows: [string, string][] = [["Cure rate in the source table", cure[score]], ["Mortality in the source table", mortality[score]]];
      return banded(
        score,
        [
          { upTo: 2, tone: "ok", verdict: "Low risk of treatment failure", detail: "Cure rates of about 93% or more in the source table." },
          { upTo: 5, tone: "caution", verdict: "Intermediate risk of treatment failure" },
          { upTo: Infinity, tone: "alarm", verdict: "High risk of treatment failure", detail: "Cure rates in the source table fell to about 86% or lower, from small groups." },
        ],
        { rows },
      );
    },
    guide: {
      use: "Use it at diagnosis of C. difficile infection to gauge severity and the chance of cure. Treatment follows current guidelines.",
      method: ["Age 0 to 2, white cells 0 to 2, albumin 0 to 2, creatinine 0 to 2, and 2 points for systemic antibiotics. Total 0 to 10.", "Cure rate and mortality for each total come from the source table."],
      cautions: [
        "Fulminant disease was excluded from the derivation studies.",
        "The score tracked cure but not recurrence.",
        "Temperature was dropped from the final five-item version.",
      ],
    },
    references: [{ text: "Miller MA, Louie T, Mullane K, et al. BMC Infect Dis. 2013;13:148.", url: "https://pubmed.ncbi.nlm.nih.gov/23530807/" }],
  },
  {
    slug: "parc-appendicitis-risk",
    name: "Pediatric Appendicitis Risk Calculator (pARC)",
    description: "Percent risk of appendicitis in children aged 5 and over with acute abdominal pain, with advice by risk group for ED or community use.",
    category: "pediatrics",
    alsoIn: ["surgery", "radiology", "medicine"],
    keywords: ["parc", "pediatric appendicitis", "appendicitis risk", "abdominal pain child", "ultrasound"],
    kind: "equation",
    fields: [
      pick("setting", "Setting", [["Community", 0], ["Pediatric emergency department", 1]]),
      pick("sex", "Sex", [["Female", 0], ["Male", PARC_MALE]]),
      pick("age1", "Age", [["5 to 7 years", 0.381], ["8 to 11 years", 0.6513], ["Over 11 years", 0]], { when: (v) => v.sex === 0 }),
      pick("age2", "Age", [["5 to 7 years", -0.6653], ["8 to 13 years", -0.0654], ["Over 13 years", 0]], { when: (v) => v.sex === PARC_MALE }),
      pick("duration", "Duration of pain", [["Under 24 hours", 0], ["24 to under 48 hours", 0.4696], ["48 to 96 hours", 0.1003], ["Over 96 hours", 0], ["Unknown, treated as under 24 hours", 0]]),
      num("wbc", "White cell count", "cells", 0.5, 100),
      num("neu", "Neutrophils", "percent", 0, 100, { optional: true, hint: "Leave blank if not available" }),
      yes("pain", "Pain on walking", 1.0494),
      yes("rlq", "Greatest tenderness in the right lower quadrant", 1.1435),
      yes("guarding", "Abdominal guarding", 0.6736),
      yes("history", "Pain moved to the right lower quadrant", 0.4557),
    ],
    compute: ({ setting, sex, age1, age2, duration, wbc, neu, pain, rlq, guarding, history }) => {
      const anc = neu === undefined ? (-0.8783 + 1.1008 * Math.sqrt(wbc)) ** 2 : (neu * wbc) / 100;
      const ancTerm = anc < PARC_ANC_PLATEAU ? 1.7734 * Math.sqrt(anc) : 6.6195;
      const x = -8.6855 + sex + (age1 ?? age2 ?? 0) + duration + ancTerm + pain + rlq + guarding + history;
      const community = setting === 0;
      const exact = logistic(community ? -0.615 + 1.1 * x : x);
      const percent = round(exact, 0);
      const rows: [string, string][] = [["Estimate to one decimal", `${round(exact, 1)}%`], ["Absolute neutrophil count", `${round(anc, 1)} ×10⁹/L`]];
      if (community) {
        if (percent < 5) return { value: percent, unit: "%", tone: "ok", verdict: "Very low risk", detail: "Discharge with return advice is reasonable.", rows };
        if (percent < 15) return { value: percent, unit: "%", tone: "ok", verdict: "Low risk", detail: "Consider observation or discharge without imaging, depending on judgement and family comfort.", rows };
        if (percent < 85) return { value: percent, unit: "%", tone: "elevated", verdict: "Intermediate risk", detail: "Ultrasound or surgical review is usually needed.", rows };
        return { value: percent, unit: "%", tone: "alarm", verdict: "High risk", detail: "Involve surgery. Imaging may not be needed.", rows };
      }
      if (percent <= 5) return { value: percent, unit: "%", tone: "ok", verdict: "Ultra-low risk", detail: "Outpatient follow-up is suitable if the child can be seen within 24 hours. No imaging.", rows };
      if (percent <= 15) return { value: percent, unit: "%", tone: "ok", verdict: "Low risk", detail: "Consider 6 hours of ED observation with repeat examination. No imaging if improving.", rows };
      if (percent <= 25) return { value: percent, unit: "%", tone: "caution", verdict: "Low-moderate risk", detail: "If symptoms are under 24 hours, observe for 12 hours. Otherwise, or if not improving, do an ultrasound.", rows };
      if (percent <= 50) return { value: percent, unit: "%", tone: "elevated", verdict: "Moderate risk", detail: "Ultrasound first. Admit for observation if the result is equivocal.", rows };
      if (percent <= 75) return { value: percent, unit: "%", tone: "elevated", verdict: "Moderate risk, upper range", detail: "Ultrasound first, with CT if the ultrasound is equivocal.", rows };
      if (percent <= 90) return { value: percent, unit: "%", tone: "alarm", verdict: "Moderate-high risk", detail: "Consult surgery. Imaging depends on the surgeon's advice.", rows };
      return { value: percent, unit: "%", tone: "alarm", verdict: "High risk", detail: "Consult surgery. Imaging is usually not needed.", rows };
    },
    guide: {
      use: "Use it in children aged 5 to 18 with abdominal pain of under 96 hours, in a pediatric ED or a community setting.",
      method: [
        "x = −8.6855 + sex, age, duration, neutrophil, pain, tenderness, guarding and migration terms.",
        "Neutrophil term: 1.7734 × √ANC if ANC is under 14, else 6.6195. If no differential, ANC = (−0.8783 + 1.1008 √WBC)².",
        "Pediatric ED: risk = e^x ÷ (1 + e^x). Community: the same with −0.615 + 1.1x.",
      ],
      cautions: [
        "Excluded: pregnancy, earlier abdominal surgery, inflammatory bowel disease, sickle cell disease, cystic fibrosis and recent abdominal trauma.",
        "Not for children under 5, who present atypically.",
        "Advice by ED risk group came from the study authors and is not a guideline.",
      ],
    },
    references: [
      { text: "Kharbanda AB, Vazquez-Benitez G, Ballard DW, et al. Pediatrics. 2018;141(4):e20172699.", url: "https://pubmed.ncbi.nlm.nih.gov/29535251/" },
      { text: "Cotton DM, Vinson DR, Vazquez-Benitez G, et al. Ann Emerg Med. 2019;74(4):471-480." },
    ],
  },
  {
    slug: "pcdai",
    name: "Pediatric Crohn's Disease Activity Index (PCDAI)",
    description: "Scores symptoms, examination and blood tests to grade Crohn's disease activity in children and teenagers up to 19.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "medicine", "pathology"],
    keywords: ["pcdai", "pediatric crohn's", "crohn's disease children", "disease activity", "hyams"],
    kind: "score",
    fields: [
      pick("ap", "Abdominal pain (past week)", [["None", 0], ["Mild, no effect on activities", 5], ["Moderate or severe: daily, long, affects activity or night", 10]], { initial: 0 }),
      pick("stools", "Stools per day (past week)", [["0 to 1 liquid, no blood", 0], ["2 to 5 liquid, or up to 2 semi-formed with a little blood", 5], ["6 or more liquid, gross blood or night diarrhoea", 10]], { initial: 0 }),
      pick("func", "General well-being (past week)", [["Well, no limits", 0], ["Below par, occasional trouble with age-level activities", 5], ["Very poor, often limited", 10]], { initial: 0 }),
      pick("wt", "Weight (against a measure 4 to 6 months ago)", [["Gain, stable on purpose, or voluntary loss", 0], ["Involuntarily stable or loss of 1 to 9%", 5], ["Loss of 10% or more", 10]], { initial: 0 }),
      pick("ht", "Height", [["Under 1 centile channel down, or velocity above −1 SD", 0], ["1 to under 2 channels down, or velocity from −1 to −2 SD", 5], ["2 or more channels down, or velocity −2 SD or lower", 10]], { initial: 0 }),
      pick("abd", "Abdomen", [["No tenderness or mass", 0], ["Tender, or mass without tenderness", 5], ["Tender with guarding, or definite mass", 10]], { initial: 0 }),
      pick("peri", "Perirectal disease", [["None, or painless tags", 0], ["1 to 2 quiet fistulae, scant drainage, not tender", 5], ["Active fistula, drainage, tenderness or abscess", 10]], { initial: 0 }),
      pick("intest", "Extra-intestinal features", [["None", 0], ["One", 5], ["Two or more", 10]], { initial: 0, hint: "Fever of 38.5 °C or more for 3 days, arthritis, uveitis, erythema nodosum or pyoderma gangrenosum" }),
      num("age", "Age", "years", 1, 19.99),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]], { when: (v) => v.age >= 11 }),
      num("hct", "Haematocrit", "percent", 10, 65),
      num("esr", "ESR", "esr", 0, 150),
      num("alb", "Albumin", "albumin", 1, 6),
    ],
    compute: ({ ap, stools, func, wt, ht, abd, peri, intest, age, sex, hct, esr, alb }) => {
      const hctSteps = age < 11 ? [33, 28] : sex === 1 ? [34, 29] : age < 15 ? [35, 30] : [37, 32];
      const hctPoints = hct >= hctSteps[0] ? 0 : hct >= hctSteps[1] ? 2.5 : 5;
      const esrPoints = esr < 20 ? 0 : esr <= 50 ? 2.5 : 5;
      const albPoints = alb >= 3.5 ? 0 : alb > 3 ? 5 : 10;
      const total = ap + stools + func + wt + ht + abd + peri + intest + hctPoints + esrPoints + albPoints;
      return banded(total, [
        { upTo: 7.5, tone: "ok", verdict: "Remission" },
        { upTo: 27.5, tone: "caution", verdict: "Mild Crohn's disease" },
        { upTo: 37.5, tone: "elevated", verdict: "Moderate Crohn's disease" },
        { upTo: Infinity, tone: "alarm", verdict: "Severe Crohn's disease", detail: "A fall of 12.5 points or more is a clinically important response to treatment." },
      ]);
    },
    guide: {
      use: "Use it in patients up to 19 years with Crohn's disease at diagnosis and follow-up.",
      method: [
        "History and examination items score 0, 5 or 10 (eight items).",
        "Haematocrit 0, 2.5 or 5 by age and sex, ESR 0, 2.5 or 5, albumin 0, 5 or 10. Maximum 100.",
        "Under 10 remission, 10 to 27.5 mild, 30 to 37.5 moderate, 40 or more severe.",
      ],
      cautions: [
        "Height is scored by centile channels at diagnosis and by height velocity at follow-up.",
        "Perianal skin tags alone score 0.",
        "A haematocrit exactly on the upper bound and children aged 10 are scored in the nearest younger group.",
      ],
    },
    references: [
      { text: "Hyams JS, Ferry GD, Mandel FS, et al. J Pediatr Gastroenterol Nutr. 1991;12(4):439-447.", url: "https://pubmed.ncbi.nlm.nih.gov/1678008/" },
      { text: "Turner D, Griffiths AM, Walters TD, et al. Am J Gastroenterol. 2010;105(9):2085-2092.", url: "https://pubmed.ncbi.nlm.nih.gov/20372111/" },
    ],
  },
  {
    slug: "montreal-classification-ibd",
    name: "Montreal Classification of Inflammatory Bowel Disease",
    description: "Describes Crohn's disease by age, site and behaviour, or ulcerative colitis by extent and severity, using the standard Montreal codes.",
    category: "gastroenterology",
    alsoIn: ["medicine", "pathology", "surgery"],
    keywords: ["montreal classification", "crohn's disease", "ulcerative colitis", "ibd phenotype", "vienna classification"],
    kind: "scale",
    fields: [
      pick("type", "Type of IBD", [["Crohn's disease", 0], ["Ulcerative colitis", 1]]),
      pick("a", "Age at diagnosis (A)", [["16 years or younger (A1)", 1], ["17 to 40 years (A2)", 2], ["Over 40 years (A3)", 3]], { when: (v) => v.type === 0 }),
      pick("l", "Location (L)", [["Terminal ileum (L1)", 1], ["Colon (L2)", 2], ["Ileocolon (L3)", 3], ["Upper GI only (L4)", 4], ["Terminal ileum and upper GI (L1+L4)", 5], ["Colon and upper GI (L2+L4)", 6], ["Ileocolon and upper GI (L3+L4)", 7]], { hint: "L4 is added when upper gut disease is also present", when: (v) => v.type === 0 }),
      pick("b", "Behaviour (B)", [["Non-stricturing, non-penetrating (B1)", 1], ["Stricturing (B2)", 2], ["Penetrating (B3)", 3], ["B1 with perianal disease (B1p)", 4], ["B2 with perianal disease (B2p)", 5], ["B3 with perianal disease (B3p)", 6]], { hint: "The p modifier means perianal disease is also present", when: (v) => v.type === 0 }),
      pick("e", "Extent (E)", [["Proctitis: rectum only (E1)", 1], ["Left-sided: up to the splenic flexure (E2)", 2], ["Extensive: beyond the splenic flexure (E3)", 3]], { when: (v) => v.type === 1 }),
      pick("s", "Severity (S)", [["Remission, no symptoms (S0)", 0], ["Mild: 4 or fewer bloody stools a day, no systemic signs (S1)", 1], ["Moderate: more than 4 stools a day, minimal systemic signs (S2)", 2], ["Severe: 6 or more bloody stools, pulse 90 or more, fever, anaemia, ESR 30 or more (S3)", 3]], { when: (v) => v.type === 1 }),
    ],
    compute: ({ type, a, l, b, e, s }) => {
      if (type === 1) {
        const extent = ["", "Ulcerative proctitis", "Left-sided colitis", "Extensive colitis"][e];
        const severity = ["in clinical remission", "with mild activity", "with moderate activity", "with severe activity"][s ?? 0];
        return { value: `E${e} S${s}`, tone: "info", verdict: `${extent}, ${severity}`, rows: [["Extent", `E${e}`], ["Severity", `S${s}`]] };
      }
      const age = ["", "16 years or younger", "17 to 40 years", "over 40 years"][a];
      const site = ["", "terminal ileum", "colon", "ileocolon", "upper GI", "terminal ileum with upper GI", "colon with upper GI", "ileocolon with upper GI"][l];
      const behaviour = ["", "non-stricturing, non-penetrating", "stricturing", "penetrating", "non-stricturing, non-penetrating with perianal disease", "stricturing with perianal disease", "penetrating with perianal disease"][b];
      const locationCode = ["", "L1", "L2", "L3", "L4", "L1+L4", "L2+L4", "L3+L4"][l];
      const behaviourCode = ["", "B1", "B2", "B3", "B1p", "B2p", "B3p"][b];
      return { value: `A${a} ${locationCode} ${behaviourCode}`, tone: "info", verdict: `Crohn's disease: diagnosed at ${age}, ${site}, ${behaviour}`, rows: [["Age", `A${a}`], ["Location", locationCode], ["Behaviour", behaviourCode]] };
    },
    guide: {
      use: "Use it to record the phenotype of Crohn's disease or ulcerative colitis in clinic notes, research and multidisciplinary meetings.",
      method: ["Crohn's: age at diagnosis (A1 to A3), location (L1 to L4) and behaviour (B1 to B3, with p for perianal disease).", "Ulcerative colitis: extent (E1 to E3) and severity (S0 to S3)."],
      cautions: ["Behaviour changes over time, so the classification may need to be redone.", "It describes the disease. It does not choose treatment by itself."],
    },
    references: [
      { text: "Silverberg MS, Satsangi J, Ahmad T, et al. Can J Gastroenterol. 2005;19(Suppl A):5A-36A.", url: "https://pubmed.ncbi.nlm.nih.gov/16151544/" },
      { text: "Gasche C, Scholmerich J, Brynskov J, et al. Inflamm Bowel Dis. 2000;6(1):8-15.", url: "https://pubmed.ncbi.nlm.nih.gov/10701144/" },
    ],
  },
];

export default calcs;
