/** Gastroenterology and hepatology scores, part B: fibrosis, autoimmune hepatitis, colitis severity, Crohn's activity and others. */
import { banded, heading, num, pick, round, yes } from "../kit";
import type { Band, Calc } from "../types";

const FIB4_LOW = 1.45;
const FIB4_HIGH = 3.25;
const BARD_RATIO_CUTOFF = 0.8;
const CDAI_EXPECTED_HAEMATOCRIT = { male: 47, female: 42 };

/** One-year risk of major cardiovascular events after liver transplant, by CAR-OLT points (VanWagner 2017). */
const CAR_OLT_RISK: readonly { upTo: number; risk: string; group: string; tone: Band["tone"] }[] = [
  { upTo: 9, risk: "under 5%", group: "Very low", tone: "ok" },
  { upTo: 12, risk: "about 6%", group: "Low", tone: "ok" },
  { upTo: 15, risk: "about 8%", group: "Low", tone: "ok" },
  { upTo: 17, risk: "about 10%", group: "Moderate", tone: "caution" },
  { upTo: 19, risk: "about 12%", group: "Moderate", tone: "caution" },
  { upTo: 22, risk: "about 14%", group: "Moderate", tone: "caution" },
  { upTo: 24, risk: "about 17%", group: "Moderate", tone: "caution" },
  { upTo: 26, risk: "about 20%", group: "Moderate", tone: "caution" },
  { upTo: 28, risk: "about 22%", group: "Moderate", tone: "caution" },
  { upTo: 30, risk: "about 26%", group: "Moderate", tone: "caution" },
  { upTo: 32, risk: "about 30%", group: "High", tone: "elevated" },
  { upTo: 34, risk: "about 34%", group: "High", tone: "elevated" },
  { upTo: 36, risk: "about 38%", group: "High", tone: "elevated" },
  { upTo: 38, risk: "about 40%", group: "Very high", tone: "alarm" },
  { upTo: 40, risk: "about 43%", group: "Very high", tone: "alarm" },
  { upTo: Infinity, risk: "45% or more", group: "Very high", tone: "alarm" },
];
const CAR_OLT_BANDS: Band[] = CAR_OLT_RISK.map(({ upTo, risk, group, tone }) => ({
  upTo,
  tone,
  verdict: `${group} cardiovascular risk`,
  detail: `Estimated one-year risk of a major cardiovascular event after transplant: ${risk}.`,
}));

const WESTLEY_BANDS: Band[] = [
  { upTo: 2, tone: "ok", verdict: "Mild croup", detail: "Occasional barking cough, little or no stridor at rest. Usually managed at home." },
  { upTo: 5, tone: "caution", verdict: "Moderate croup", detail: "Stridor at rest is easy to hear, with chest wall retraction but little distress." },
  { upTo: 11, tone: "elevated", verdict: "Severe croup", detail: "Marked retractions with distress and agitation. Needs urgent treatment." },
  { upTo: Infinity, tone: "alarm", verdict: "Impending respiratory failure", detail: "Tiring child, drowsy or dusky. Needs immediate airway-capable care." },
];

const VBAC_BANDS: Band[] = [
  { upTo: 2, tone: "alarm", verdict: "Lower chance of VBAC", detail: "About 49% of women with this score had a successful vaginal birth." },
  { upTo: 3, tone: "elevated", verdict: "Intermediate chance of VBAC", detail: "About 60% had a successful vaginal birth." },
  { upTo: 4, tone: "caution", verdict: "Intermediate chance of VBAC", detail: "About 67% had a successful vaginal birth." },
  { upTo: 5, tone: "caution", verdict: "Good chance of VBAC", detail: "About 77% had a successful vaginal birth." },
  { upTo: 6, tone: "ok", verdict: "High chance of VBAC", detail: "About 89% had a successful vaginal birth." },
  { upTo: 7, tone: "ok", verdict: "High chance of VBAC", detail: "About 93% had a successful vaginal birth." },
  { upTo: Infinity, tone: "ok", verdict: "Very high chance of VBAC", detail: "About 95% had a successful vaginal birth." },
];

const calcs: Calc[] = [
  {
    slug: "fib-4-index",
    name: "FIB-4 Index for Liver Fibrosis",
    description: "Estimates liver scarring from age, AST, ALT and platelets, to decide who needs further fibrosis testing.",
    category: "gastroenterology",
    alsoIn: ["medicine", "pathology", "community-medicine"],
    keywords: ["fib-4", "fibrosis-4", "liver fibrosis", "nafld", "hepatitis c", "cirrhosis", "masld"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("ast", "AST", "enzyme", 1, 5000),
      num("alt", "ALT", "enzyme", 1, 5000),
      num("plt", "Platelet count", "cells", 5, 1000),
    ],
    compute: ({ age, ast, alt, plt }) => {
      const index = (age * ast) / (plt * Math.sqrt(alt));
      const value = round(index, 2);
      const rows: [string, string][] = age >= 65 ? [["Age note", "From 65 years a lower cut-off of 2.0 is advised"]] : [];
      if (index < FIB4_LOW) return { value, tone: "ok", verdict: "Low risk of advanced fibrosis", detail: "Advanced fibrosis is unlikely. Repeat in 1 to 3 years if risk factors persist.", rows };
      if (index <= FIB4_HIGH) return { value, tone: "caution", verdict: "Indeterminate", detail: "Follow with elastography or another second test.", rows };
      return { value, tone: "alarm", verdict: "High risk of advanced fibrosis", detail: "Refer to hepatology. Cirrhosis is likely and imaging or biopsy may confirm it.", rows };
    },
    guide: {
      use: "Use it as a first, cheap screen for advanced fibrosis in chronic viral hepatitis and fatty liver disease.",
      method: ["FIB-4 = (age × AST) ÷ (platelets × √ALT)", "Platelets in ×10⁹/L, AST and ALT in U/L.", "Under 1.45 low, 1.45 to 3.25 indeterminate, over 3.25 high."],
      cautions: [
        "It was developed in HIV and hepatitis C co-infection and is less reliable under 35 and over 65 years.",
        "A result in the middle band needs a second test.",
        "Acute liver injury raises AST and ALT and can distort it.",
      ],
    },
    references: [
      { text: "Sterling RK, Lissen E, Clumeck N, et al. Hepatology. 2006;43(6):1317-1325.", url: "https://pubmed.ncbi.nlm.nih.gov/16729309/" },
      { text: "McPherson S, Hardy T, Dufour JF, et al. Am J Gastroenterol. 2017;112(5):740-751.", url: "https://pubmed.ncbi.nlm.nih.gov/28127057/" },
    ],
  },
  {
    slug: "bard-score",
    name: "BARD Score for NAFLD Fibrosis",
    description: "Uses BMI, AST/ALT ratio and diabetes to rule out advanced fibrosis in people with fatty liver disease.",
    category: "gastroenterology",
    alsoIn: ["medicine", "endocrinology", "community-medicine"],
    keywords: ["bard", "nafld", "masld", "fatty liver", "liver fibrosis", "ast alt ratio"],
    kind: "score",
    fields: [
      yes("bmi", "BMI of 28 kg/m² or more"),
      num("ast", "AST", "enzyme", 1, 5000),
      num("alt", "ALT", "enzyme", 1, 5000),
      yes("diabetes", "Diabetes"),
    ],
    compute: ({ bmi, ast, alt, diabetes }) => {
      const ratioPoints = ast / alt >= BARD_RATIO_CUTOFF ? 2 : 0;
      return banded(
        bmi + ratioPoints + diabetes,
        [
          { upTo: 1, tone: "ok", verdict: "Low risk of advanced fibrosis", detail: "A score of 0 or 1 had a negative predictive value of 96% in the original study." },
          { upTo: Infinity, tone: "elevated", verdict: "Higher risk of advanced fibrosis", detail: "A score of 2 to 4 carried an odds ratio of about 17 for advanced fibrosis. Follow with a second test." },
        ],
        { rows: [["AST to ALT ratio", String(round(ast / alt, 2))]] },
      );
    },
    guide: {
      use: "Use it to find people with fatty liver who are unlikely to have advanced fibrosis.",
      method: ["BMI 28 or more: 1 point.", "AST to ALT ratio 0.8 or more: 2 points.", "Diabetes: 1 point. Total 0 to 4."],
      cautions: ["Its strength is ruling fibrosis out. A high score is not proof.", "The derivation group was mostly White. Other populations may differ."],
    },
    references: [{ text: "Harrison SA, Oliver D, Arnold HL, et al. Gut. 2008;57(10):1441-1447.", url: "https://pubmed.ncbi.nlm.nih.gov/18390575/" }],
  },
  {
    slug: "r-factor-liver-injury",
    name: "R Factor for Liver Injury Pattern",
    description: "Classifies acute liver injury as hepatocellular, mixed or cholestatic from ALT and ALP against their upper limits.",
    category: "gastroenterology",
    alsoIn: ["pharmacology", "medicine", "pathology"],
    keywords: ["r factor", "drug-induced liver injury", "dili", "hepatocellular", "cholestatic", "alt alp ratio"],
    kind: "equation",
    fields: [
      num("alt", "ALT", "enzyme", 1, 10000),
      num("alt_uln", "ALT upper limit of normal (your laboratory)", "enzyme", 10, 100, { initial: 40 }),
      num("alp", "ALP", "enzyme", 1, 5000),
      num("alp_uln", "ALP upper limit of normal (your laboratory)", "enzyme", 40, 300, { initial: 120 }),
    ],
    compute: ({ alt, alt_uln, alp, alp_uln }) => {
      const r = alt / alt_uln / (alp / alp_uln);
      const value = round(r, 1);
      if (r > 5) return { value, tone: "alarm", verdict: "Hepatocellular injury", detail: "Test for viral and autoimmune hepatitis, and image the liver.", rows: [["Suggested first tests", "Viral hepatitis serology, HCV RNA, autoimmune markers, ultrasound"]] };
      if (r >= 2) return { value, tone: "elevated", verdict: "Mixed injury", detail: "Test for viral and autoimmune hepatitis, and image the liver.", rows: [["Suggested first tests", "Viral hepatitis serology, HCV RNA, autoimmune markers, ultrasound"]] };
      return { value, tone: "caution", verdict: "Cholestatic injury", detail: "Image the biliary tree first.", rows: [["Suggested first tests", "Abdominal ultrasound"]] };
    },
    guide: {
      use: "Use it with suspected drug-induced liver injury to choose the first tests. Use the first abnormal results.",
      method: ["R = (ALT ÷ ALT upper limit) ÷ (ALP ÷ ALP upper limit)", "Over 5 hepatocellular, 2 to 5 mixed, under 2 cholestatic."],
      cautions: ["The pattern can change over time, so the day of the sample matters.", "Upper limits differ between laboratories. Enter your own.", "It is a convention in wide use and has not been validated as a diagnostic test."],
    },
    references: [
      { text: "Benichou C. Criteria of drug-induced liver disorders. J Hepatol. 1990;11(2):272-276.", url: "https://pubmed.ncbi.nlm.nih.gov/2254635/" },
      { text: "Chalasani NP, Hayashi PH, Bonkovsky HL, et al. Am J Gastroenterol. 2014;109(7):950-966." },
    ],
  },
  {
    slug: "westley-croup-score",
    name: "Westley Croup Score",
    description: "Rates croup severity from stridor, retractions, air entry, cyanosis and consciousness, mainly to track response to treatment.",
    category: "pediatrics",
    alsoIn: ["ent", "pulmonology", "critical-care", "microbiology"],
    keywords: ["westley", "croup", "laryngotracheobronchitis", "stridor", "barking cough"],
    kind: "score",
    fields: [
      pick("chest_wall_retractions", "Chest wall retractions", [["None", 0], ["Mild", 1], ["Moderate", 2], ["Severe", 3]], { initial: 0 }),
      pick("stridor", "Stridor", [["None", 0], ["On agitation", 1], ["At rest", 2]], { initial: 0 }),
      pick("cyanosis", "Cyanosis", [["None", 0], ["On agitation", 4], ["At rest", 5]], { initial: 0 }),
      pick("consciousness", "Level of consciousness", [["Normal", 0], ["Disoriented", 5]], { initial: 0 }),
      pick("air_entry", "Air entry", [["Normal", 0], ["Decreased", 1], ["Markedly decreased", 2]], { initial: 0 }),
    ],
    bands: WESTLEY_BANDS,
    guide: {
      use: "Use it in children aged about 6 months to 6 years with croup, to grade severity and follow the response to steroids or adrenaline.",
      method: ["Add the five items. Retractions 0 to 3, stridor 0 to 2, cyanosis 0, 4 or 5, consciousness 0 or 5, air entry 0 to 2.", "0 to 2 mild, 3 to 5 moderate, 6 to 11 severe, 12 or more impending failure."],
      cautions: ["It was designed to compare treatments over time and not to guide therapy alone.", "Studies used different definitions of stridor and retractions."],
    },
    references: [
      { text: "Westley CR, Cotton EK, Brooks JG. Am J Dis Child. 1978;132(5):484-487.", url: "https://pubmed.ncbi.nlm.nih.gov/347921/" },
      { text: "Super DM, Cartelli NA, Brooks LJ, et al. J Pediatr. 1989;115(2):323-329.", url: "https://pubmed.ncbi.nlm.nih.gov/2754562/" },
    ],
  },
  {
    slug: "travis-criteria",
    name: "Travis Criteria for Acute Severe Colitis",
    description: "On day 3 of treatment for acute severe ulcerative colitis, shows whether medical therapy is likely to fail and surgery may be needed.",
    category: "gastroenterology",
    alsoIn: ["surgery", "medicine"],
    keywords: ["travis", "oxford criteria", "acute severe ulcerative colitis", "colectomy", "rescue therapy"],
    kind: "criteria",
    fields: [
      pick("stools", "Stools per day on day 3", [["Fewer than 3", 0], ["3 to 8", 1], ["More than 8", 2]], { initial: 0 }),
      pick("crp", "CRP above 45 mg/L (428 nmol/L)", [["No", 0], ["Yes", 1]], { initial: 0 }),
    ],
    compute: ({ stools, crp }) =>
      stools === 2 || (stools === 1 && crp === 1)
        ? { value: "High risk", tone: "alarm", verdict: "Likely to fail medical therapy", detail: "In the original series about 85% of such patients needed colectomy. Plan rescue therapy or surgical review now." }
        : { value: "Lower risk", tone: "ok", verdict: "Not meeting the failure criteria", detail: "Continue treatment and reassess daily." },
    guide: {
      use: "Use it on day 3 of intravenous steroids for acute severe ulcerative colitis.",
      method: ["High risk if more than 8 stools a day.", "Or 3 to 8 stools a day together with a CRP over 45 mg/L."],
      cautions: ["It comes from a small retrospective series.", "Meeting neither rule does not make failure impossible."],
    },
    references: [
      { text: "Travis SP, Farrant JM, Ricketts C, et al. Predicting outcome in severe ulcerative colitis. Gut. 1996;38(6):905-910.", url: "https://pubmed.ncbi.nlm.nih.gov/8984031/" },
      { text: "Lynch RW, Churchhouse AMD, Protheroe A, Arnott IDR. Aliment Pharmacol Ther. 2016;43(11):1132-1141.", url: "https://pubmed.ncbi.nlm.nih.gov/27060985/" },
    ],
  },
  {
    slug: "truelove-witts-index",
    name: "Truelove and Witts Severity Index for Ulcerative Colitis",
    description: "Classifies ulcerative colitis as mild, moderate or severe from stool frequency, bleeding and signs of systemic upset.",
    category: "gastroenterology",
    alsoIn: ["medicine", "surgery", "pathology"],
    keywords: ["truelove witts", "ulcerative colitis", "colitis severity", "acute severe colitis", "inflammatory bowel disease"],
    kind: "criteria",
    fields: [
      pick("bowel", "Bowel movements per day", [["Fewer than 4", 0], ["4 to 5", 1], ["6 or more", 2]], { initial: 0 }),
      pick("blood", "Blood in stool", [["None or small amounts", 0], ["In between", 1], ["Visible blood", 2]], { initial: 0 }),
      yes("pyr", "Temperature 37.8 °C (100 °F) or more"),
      yes("hr", "Pulse over 90 beats per minute"),
      yes("an", "Anaemia: haemoglobin 10.5 g/dL or less"),
      yes("esr", "ESR over 30 mm/h"),
    ],
    compute: ({ bowel, blood, pyr, hr, an, esr }) => {
      const systemic = pyr + hr + an + esr;
      if (bowel === 2 && systemic >= 1) return { value: "Severe", tone: "alarm", verdict: "Severe ulcerative colitis", detail: "Admit for intravenous steroids and early specialist review." };
      if (bowel === 0 && blood === 0 && systemic === 0) return { value: "Mild", tone: "ok", verdict: "Mild ulcerative colitis", detail: "Usually treated with aminosalicylates as an outpatient." };
      return { value: "Moderate", tone: "elevated", verdict: "Moderate ulcerative colitis", detail: "Often needs oral steroids or an immunomodulator, with closer follow-up." };
    },
    guide: {
      use: "Use it at diagnosis and during flares to grade ulcerative colitis in adults.",
      method: ["Severe: 6 or more stools a day with at least one sign of systemic upset (fever, fast pulse, anaemia, raised ESR).", "Mild: all six items in the mild column.", "Moderate: anything between."],
      cautions: ["Visible blood is a matter of opinion and varies between observers.", "Treatment also depends on disease extent and past response."],
    },
    references: [{ text: "Truelove SC, Witts LJ. Cortisone in ulcerative colitis. Br Med J. 1955;2(4947):1041-1048.", url: "https://pubmed.ncbi.nlm.nih.gov/13260656/" }],
  },
  {
    slug: "simplified-aih-score",
    name: "Simplified Autoimmune Hepatitis (AIH) Score",
    description: "Four-item score that confirms autoimmune hepatitis from autoantibodies, IgG, liver biopsy and exclusion of viral hepatitis.",
    category: "gastroenterology",
    alsoIn: ["medicine", "rheumatology", "pathology"],
    keywords: ["simplified aih", "autoimmune hepatitis", "iaihg", "ana", "sma", "igg"],
    kind: "score",
    fields: [
      pick("ana", "ANA or smooth muscle antibody titre", [["Negative (under 1:40)", 0], ["1:40 or more", 1], ["1:80 or more", 2]], { initial: 0 }),
      pick("lkm", "LKM-1 antibody titre", [["Under 1:40", 0], ["1:40 or more", 2]], { initial: 0 }),
      pick("sla", "Soluble liver antigen antibody", [["Negative", 0], ["Positive", 2]], { initial: 0 }),
      pick("igg", "IgG level", [["Normal", 0], ["Above the upper limit", 1], ["More than 1.1 times the upper limit", 2]], { initial: 0 }),
      pick("liver", "Liver biopsy", [["Compatible with AIH", 1], ["Typical of AIH", 2]], { hint: "If the biopsy is normal, AIH is excluded and this score does not apply" }),
      pick("hep", "Viral hepatitis", [["Present", 0], ["Absent", 2]]),
    ],
    compute: ({ ana, lkm, sla, igg, liver, hep }) => {
      const serology = Math.min(2, ana + lkm + sla);
      const total = serology + igg + liver + hep;
      const rows: [string, string][] = [["Autoantibody points (capped at 2)", String(serology)]];
      if (total >= 7) return { value: total, unit: "points", tone: "alarm", verdict: "Definite autoimmune hepatitis", rows };
      if (total === 6) return { value: total, unit: "points", tone: "elevated", verdict: "Probable autoimmune hepatitis", rows };
      return { value: total, unit: "points", tone: "caution", verdict: "Below the cut-off for probable AIH", detail: "AIH is not excluded. Consider the revised original score and specialist review.", rows };
    },
    guide: {
      use: "Use it in a patient with hepatitis on biopsy when autoimmune hepatitis is a possible cause.",
      method: ["Autoantibodies (ANA or SMA, LKM-1, SLA) together score at most 2 points.", "Add IgG (0 to 2), biopsy (1 or 2) and absence of viral hepatitis (2 points).", "6 is probable, 7 or more definite."],
      cautions: ["Do not use it with a normal biopsy.", "It is more specific than sensitive, so a low score does not rule out AIH."],
    },
    references: [
      { text: "Hennes EM, Zeniya M, Czaja AJ, et al. Hepatology. 2008;48(1):169-176.", url: "https://pubmed.ncbi.nlm.nih.gov/18537184/" },
      { text: "Galaski J, Weiler-Normann C, Schakat M, et al. J Hepatol. 2021;74(2):312-320.", url: "https://pubmed.ncbi.nlm.nih.gov/32730794/" },
    ],
  },
  {
    slug: "aih-revised-original-score",
    name: "Revised Original Score for Autoimmune Hepatitis (AIH)",
    description: "Detailed 1999 scoring system that grades autoimmune hepatitis as probable or definite, before or after treatment.",
    category: "gastroenterology",
    alsoIn: ["medicine", "rheumatology", "pathology"],
    keywords: ["revised original aih score", "iaihg 1999", "autoimmune hepatitis", "ama", "hla-dr3"],
    kind: "score",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 2]]),
      pick("ratio", "ALP to AST (or ALT) ratio", [["Under 1.5", 2], ["1.5 to 3.0", 0], ["Over 3.0", -2]], { initial: 1 }),
      pick("serum", "Globulins or IgG, times the upper limit", [["Over 2.0", 3], ["1.5 to 2.0", 2], ["1.0 to 1.5", 1], ["Under 1.0", 0]], { initial: 3 }),
      pick("ana", "ANA, SMA or LKM-1 titre", [["Over 1:80", 3], ["1:80", 2], ["1:40", 1], ["Under 1:40", 0]], { initial: 3 }),
      pick("addtl", "Other autoantibodies or HLA type", [["Other defined autoantibodies", 2], ["HLA-DR3 or DR4", 1], ["None", 0]], { optional: true, when: (v) => v.ana === 0, hint: "Only when ANA, SMA and LKM-1 are all negative" }),
      pick("ama", "Antimitochondrial antibody (AMA)", [["Positive", -4], ["Negative", 0]], { initial: 1 }),
      pick("hepa", "Viral hepatitis markers", [["Positive", -3], ["Negative", 3]], { hint: "Hepatitis A, B and C markers" }),
      pick("drug", "Recent or current hepatotoxic drugs", [["Yes", -4], ["No", 1]]),
      pick("alcohol", "Average alcohol intake", [["Under 25 g a day", 2], ["25 to 60 g a day", 0], ["Over 60 g a day", -2]]),
      pick("liver_int", "Biopsy: interface hepatitis", [["Yes", 3], ["No", 0]], { initial: 1 }),
      pick("liver_lymph", "Biopsy: mainly lymphoplasmacytic infiltrate", [["Yes", 1], ["No", 0]], { initial: 1 }),
      pick("liver_ros", "Biopsy: rosettes of liver cells", [["Yes", 1], ["No", 0]], { initial: 1, hint: "With none of these three features, 5 points are subtracted" }),
      pick("liver_bil", "Biopsy: biliary changes", [["Yes", -3], ["No", 0]], { initial: 1, hint: "Bile duct changes typical of PBC or PSC, or ductular reaction with copper" }),
      pick("liver_other", "Biopsy: other features pointing to another cause", [["Yes", -3], ["No", 0]], { initial: 1 }),
      pick("other", "Other autoimmune disease in patient or first-degree relatives", [["Yes", 2], ["No", 0]], { initial: 1 }),
      pick("resp", "Response to treatment", [["Complete", 2], ["Relapse", 3]], { optional: true, hint: "Leave blank before treatment" }),
    ],
    compute: ({ sex, ratio, serum, ana, addtl, ama, hepa, drug, alcohol, liver_int, liver_lymph, liver_ros, liver_bil, liver_other, other, resp }) => {
      const noHistologyFeature = liver_int === 0 && liver_lymph === 0 && liver_ros === 0 ? -5 : 0;
      const total = sex + ratio + serum + ana + (addtl ?? 0) + ama + hepa + drug + alcohol + liver_int + liver_lymph + liver_ros + noHistologyFeature + liver_bil + liver_other + other + (resp ?? 0);
      const treated = resp !== undefined;
      const [probableFrom, definiteAbove] = treated ? [12, 17] : [10, 15];
      const stage = treated ? "After treatment" : "Before treatment";
      const rows: [string, string][] = [["Setting used", stage]];
      if (total > definiteAbove) return { value: total, unit: "points", tone: "alarm", verdict: "Definite autoimmune hepatitis", rows };
      if (total >= probableFrom) return { value: total, unit: "points", tone: "elevated", verdict: "Probable autoimmune hepatitis", rows };
      return { value: total, unit: "points", tone: "caution", verdict: "Below the cut-off for probable AIH", detail: "AIH is not excluded. Review with a hepatologist.", rows };
    },
    guide: {
      use: "Use it in established hepatitis with a liver biopsy when the cause is unclear and autoimmune hepatitis is possible.",
      method: ["Add the points for each item. Some are negative.", "Before treatment: over 15 definite, 10 to 15 probable.", "After treatment (response answered): over 17 definite, 12 to 17 probable."],
      cautions: [
        "Subtract 5 points when the biopsy shows none of interface hepatitis, lymphoplasmacytic infiltrate or rosettes. This is applied automatically.",
        "Extra autoantibody and HLA points count only when ANA, SMA and LKM-1 are negative.",
        "The simplified score is easier to use but misses some cases this score catches.",
      ],
    },
    references: [
      { text: "Alvarez F, Berg PA, Bianchi FB, et al. J Hepatol. 1999;31(5):929-938.", url: "https://pubmed.ncbi.nlm.nih.gov/10580593/" },
      { text: "Czaja AJ. Hepatology. 2008;48(5):1540-1548.", url: "https://pubmed.ncbi.nlm.nih.gov/18924244/" },
    ],
  },
  {
    slug: "vbac-flamm-score",
    name: "VBAC Success Score (Flamm Model)",
    description: "Admission score that estimates the chance of a vaginal birth after a previous caesarean section.",
    category: "obstetrics",
    alsoIn: ["surgery", "community-medicine"],
    keywords: ["vbac", "flamm", "trial of labour", "previous caesarean", "vaginal birth after cesarean"],
    kind: "score",
    fields: [
      yes("age", "Mother is under 40 years old", 2),
      pick("vaghx", "Earlier vaginal births", [
        ["Before and after the first caesarean", 4],
        ["After the first caesarean only", 2],
        ["Before the caesarean only", 1],
        ["None", 0],
      ]),
      yes("reason", "First caesarean was for a reason other than slow labour"),
      pick("eff", "Cervical effacement on admission", [["Over 75%", 2], ["25 to 75%", 1], ["Under 25%", 0]]),
      yes("dil", "Cervix dilated 4 cm or more on admission"),
    ],
    bands: VBAC_BANDS,
    guide: {
      use: "Use it on admission in labour, with one previous caesarean, to counsel about the chance of a successful vaginal birth.",
      method: ["Age under 40: 2. Vaginal birth history: 0 to 4. Earlier caesarean not for slow labour: 1.", "Effacement over 75%: 2, 25 to 75%: 1. Dilation of 4 cm or more: 1."],
      cautions: ["It needs the cervical examination, so it applies only once in labour.", "A low score does not predict failure. Clinical judgement comes first."],
    },
    references: [
      { text: "Flamm BL, Geiger AM. Obstet Gynecol. 1997;90(6):907-910.", url: "https://pubmed.ncbi.nlm.nih.gov/9397100/" },
      { text: "Dinsmoor MJ, Brock EL. Obstet Gynecol. 2004;103(2):282-286.", url: "https://pubmed.ncbi.nlm.nih.gov/14754696/" },
    ],
  },
  {
    slug: "car-olt-score",
    name: "CAR-OLT Score for Cardiovascular Risk in Liver Transplant",
    description: "Points score for the one-year risk of a major cardiovascular event after a first liver transplant.",
    category: "gastroenterology",
    alsoIn: ["cardiology", "surgery", "anesthesia"],
    keywords: ["car-olt", "liver transplant", "cardiovascular risk", "mace", "orthotopic liver transplantation"],
    kind: "score",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      pick("age", "Age", [["Under 45", 0], ["45 to 49", -6], ["50 to 54", -4], ["55 to 59", 2], ["60 to 64", 5], ["65 or older", 8]]),
      pick("race", "Race", [["Other", 0], ["White", 7], ["Black", 10]], { hint: "Included in the original model and in this score" }),
      pick("workstatus", "Work status", [["Working for income", 0], ["Not working for income", 10]]),
      pick("educ", "Education", [["College or higher", 0], ["High school or less, or unknown", 5]]),
      yes("atrial_fib", "Atrial fibrillation", 25),
      yes("resp_fail", "On a ventilator for respiratory failure at transplant", 13),
      yes("pulm_hyp", "Pulmonary hypertension", 9),
      pick("hcc", "Hepatocellular carcinoma", [["Yes", 0], ["No", 6]]),
      yes("hyp", "Hypertension", 4),
      yes("diabetes", "Diabetes", 4),
      yes("heart_fail", "Heart failure", 7),
    ],
    bands: CAR_OLT_BANDS,
    guide: {
      use: "Use it in adults assessed for a first liver transplant to guide how much cardiac testing is needed.",
      method: ["Add the points for age, sex, race, work, education and six conditions.", "The total maps to a one-year risk of death or hospital admission for a major cardiovascular event."],
      cautions: [
        "It was built from 1,024 patients at one centre and discriminated less well (c-statistic below 0.70) in outside validations.",
        "Race and social items are part of the published model. Interpret with care.",
        "Not validated for acute liver failure, re-transplant or children.",
      ],
    },
    references: [
      { text: "VanWagner LB, Ning H, Whitsett M, et al. Hepatology. 2017;66(6):1968-1979.", url: "https://pubmed.ncbi.nlm.nih.gov/28703300/" },
      { text: "Tang H, Shi C, Chapin S, et al. Liver Transpl. 2023;29(9):1008-1011.", url: "https://pubmed.ncbi.nlm.nih.gov/37036264/" },
    ],
  },
  {
    slug: "cdai-crohns",
    name: "Crohn's Disease Activity Index (CDAI)",
    description: "Classic 7-day index of Crohn's disease activity from symptoms, signs, haematocrit and weight, used in clinical trials.",
    category: "gastroenterology",
    alsoIn: ["medicine", "pharmacology", "pathology"],
    keywords: ["cdai", "crohn's disease", "disease activity", "best index", "inflammatory bowel disease"],
    kind: "equation",
    fields: [
      num("wt", "Current weight", "weight", 20, 300),
      num("ibw", "Ideal body weight", "weight", 20, 200),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      num("stool", "Soft or liquid stools in the last 7 days (total)", "none", 0, 300),
      num("abdp", "Abdominal pain, average daily rating over 7 days", "none", 0, 3, { hint: "0 none, 1 mild, 2 moderate, 3 severe" }),
      num("well", "General well-being, average daily rating over 7 days", "none", 0, 4, { hint: "Scale from 0 (feeling well) to 4 (feeling terrible)" }),
      yes("antid", "Took antidiarrhoeal drugs in the last 7 days"),
      pick("abdm", "Abdominal mass", [["No", 0], ["Questionable", 2], ["Definite", 5]], { initial: 0 }),
      num("hem", "Haematocrit", "percent", 10, 65),
      heading("Complications in the last 7 days"),
      yes("arth", "Arthritis or joint pain"),
      yes("irit", "Iritis or uveitis"),
      yes("eryth", "Erythema nodosum, pyoderma gangrenosum or mouth ulcers"),
      yes("anal", "Anal fissure, fistula or abscess"),
      yes("fist", "Other fistula"),
      yes("fev", "Temperature above 37.8 °C (100 °F)"),
    ],
    compute: ({ wt, ibw, sex, stool, abdp, well, antid, abdm, hem, arth, irit, eryth, anal, fist, fev }) => {
      const complications = arth + irit + eryth + anal + fist + fev;
      const expected = sex === 1 ? CDAI_EXPECTED_HAEMATOCRIT.male : CDAI_EXPECTED_HAEMATOCRIT.female;
      const belowIdeal = ((ibw - wt) / ibw) * 100;
      const total = 2 * stool + 5 * (abdp * 7) + 7 * (well * 7) + 20 * complications + 30 * antid + 10 * abdm + 6 * (expected - hem) + belowIdeal;
      const value = round(total, 0);
      const rows: [string, string][] = [["Weight below ideal", `${round(belowIdeal, 1)}%`]];
      if (value < 150) return { value, tone: "ok", verdict: "Remission", rows };
      if (value < 220) return { value, tone: "caution", verdict: "Mild active disease", rows };
      if (value <= 450) return { value, tone: "elevated", verdict: "Moderate active disease", rows };
      return { value, tone: "alarm", verdict: "Severe disease", rows };
    },
    guide: {
      use: "Use it for adults with Crohn's disease, mostly in trials, to put a number on disease activity.",
      method: [
        "CDAI = 2 × stools + 5 × pain sum + 7 × well-being sum + 20 × complications + 30 × antidiarrhoeal use + 10 × mass + 6 × haematocrit deficit + % below ideal weight.",
        "Pain and well-being sums are the 7-day average rating times 7.",
        "Haematocrit deficit is 47 minus the value in men, 42 minus the value in women.",
        "Under 150 remission, 150 to 219 mild, 220 to 450 moderate, over 450 severe.",
      ],
      cautions: ["Haematocrit and weight terms are used with their sign. Normal ranges differ between laboratories.", "The index is poorly linked to endoscopic findings, and the moderate and mild bands are conventions."],
    },
    references: [
      { text: "Best WR, Becktel JM, Singleton JW, Kern F Jr. Gastroenterology. 1976;70(3):439-444.", url: "https://pubmed.ncbi.nlm.nih.gov/1248701/" },
      { text: "Jorgensen LGM, Fredholm L, Hyltoft Petersen P, et al. Clin Chem Lab Med. 2005;43(4):403-411.", url: "https://pubmed.ncbi.nlm.nih.gov/15899657/" },
    ],
  },
];

export default calcs;
