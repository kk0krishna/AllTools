/** Lung calculators, part B: childhood asthma indices and severity scores, COPD emergency risk, asthma exacerbation risk, smoke inhalation CT. */
import { banded, heading, num, pick, sum, yes } from "../kit";
import type { Band, Calc, Values } from "../types";

// Respiratory rate cut-offs for 1, 2 and 3 points: [highest rate scoring 1, highest rate scoring 2].
type RateCuts = readonly [number, number];
const ratePoints = (rate: number, [one, two]: RateCuts) => (rate <= one ? 1 : rate <= two ? 2 : 3);

/** Pediatric Asthma Score: rate cut-offs by whole years of age, as the age group changes. */
function pasRateCuts(age: number): RateCuts {
  const years = Math.floor(age);
  if (years < 4) return [34, 39];
  if (years < 6) return [30, 35];
  if (years < 13) return [26, 30];
  return [23, 27];
}

const PAS_BANDS: Band[] = [
  { upTo: 7, tone: "ok", verdict: "Mild exacerbation", detail: "Peak flow usually above 70% of best or predicted." },
  { upTo: 11, tone: "caution", verdict: "Moderate exacerbation", detail: "Peak flow usually 50 to 70% of best or predicted." },
  { upTo: Infinity, tone: "alarm", verdict: "Severe exacerbation", detail: "Peak flow usually below 50% of best or predicted." },
];

// Liu respiratory score: rate cut-offs for each age group (0 = under 2 months ... 7 = over 12 years), and which rate question shows.
const LIU_AGES: [string, number][] = [
  ["Under 2 months", 0],
  ["2 months to under 1 year", 1],
  ["1 to under 2 years", 2],
  ["2 to 3 years", 3],
  ["4 years", 4],
  ["5 years", 5],
  ["6 to 12 years", 6],
  ["Over 12 years", 7],
];
const liuRate = (id: string, label: string, ages: readonly number[], one: string, two: string, three: string) =>
  pick(id, label, [[one, 1], [two, 2], [three, 3]], { initial: 0, when: (v: Values) => ages.includes(v.age) });
const LIU_RATE_IDS = ["resp1", "resp2", "resp3", "resp4", "resp5", "resp5", "resp6", "resp7"] as const;
const LIU_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "Low severity" },
  { upTo: 8, tone: "caution", verdict: "Moderate severity" },
  { upTo: Infinity, tone: "alarm", verdict: "High severity" },
];

const RADS_OPTIONS: [string, number][] = [["Normal", 0], ["More interstitial markings", 1], ["Ground-glass change", 2], ["Consolidation", 3]];
const radsQuadrant = (side: "left" | "right", n: number) => pick(`${side}_q${n}`, `${side === "left" ? "Left" : "Right"} lung, quadrant ${n}`, RADS_OPTIONS, { initial: 0 });

const OTTAWA_RISKS = ["2.2%", "4.0%", "7.2%", "12.5%", "20.9%", "32.9%", "47.5%", "62.6%", "75.6%"];
const ottawaBands = (): Band[] => [
  { upTo: 0, tone: "ok", verdict: "Low risk group", detail: `About ${OTTAWA_RISKS[0]} had a serious event or died within 30 days.` },
  { upTo: 1, tone: "caution", verdict: "Medium risk group", detail: `About ${OTTAWA_RISKS[1]} had a serious event or died within 30 days.` },
  { upTo: 2, tone: "caution", verdict: "Medium risk group", detail: `About ${OTTAWA_RISKS[2]} had a serious event or died within 30 days.` },
  { upTo: 3, tone: "elevated", verdict: "High risk group", detail: `About ${OTTAWA_RISKS[3]} had a serious event or died within 30 days.` },
  { upTo: 4, tone: "elevated", verdict: "High risk group", detail: `About ${OTTAWA_RISKS[4]} had a serious event or died within 30 days.` },
  { upTo: 5, tone: "alarm", verdict: "Very high risk group", detail: `About ${OTTAWA_RISKS[5]} had a serious event or died within 30 days.` },
  { upTo: 6, tone: "alarm", verdict: "Very high risk group", detail: `About ${OTTAWA_RISKS[6]} had a serious event or died within 30 days.` },
  { upTo: 7, tone: "alarm", verdict: "Very high risk group", detail: `About ${OTTAWA_RISKS[7]} had a serious event or died within 30 days.` },
  { upTo: 8, tone: "alarm", verdict: "Very high risk group", detail: `About ${OTTAWA_RISKS[8]} had a serious event or died within 30 days.` },
  { upTo: 9, tone: "alarm", verdict: "Very high risk group", detail: "No patient in the study scored 9, so there is no measured risk. It is above the figure for 8." },
  { upTo: 10, tone: "alarm", verdict: "Very high risk group", detail: "About 91.4% had a serious event or died within 30 days." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk group", detail: "No patient in the study scored above 10, so there is no measured risk. It is above the figure for 10." },
];

const rseBand = (upTo: number, tone: Band["tone"], range: string): Band => ({ upTo, tone, verdict: `About ${range} chance of an exacerbation within 6 months` });

const calcs: Calc[] = [
  {
    slug: "modified-asthma-predictive-index",
    name: "Modified Asthma Predictive Index (mAPI)",
    description: "Checks whether a child aged 3 or under with frequent wheezing meets the modified index for later asthma.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "medicine", "community-medicine"],
    keywords: ["mapi", "modified asthma predictive index", "wheezing", "preschool wheeze", "childhood asthma"],
    kind: "criteria",
    fields: [
      yes("wheezing", "4 or more wheezing episodes in a year"),
      heading("Major criteria"),
      yes("asthma", "A parent has asthma"),
      yes("eczema", "Child has atopic dermatitis"),
      yes("airallerg", "Sensitised to airborne allergens", 1, { hint: "For example hay fever" }),
      heading("Minor criteria"),
      yes("cold", "Wheezing apart from colds"),
      yes("eos", "Blood eosinophils 4% or more"),
      yes("foodaller", "Allergy to milk, egg or peanut"),
    ],
    compute: ({ wheezing, asthma, eczema, airallerg, cold, eos, foodaller }) => {
      const major = asthma + eczema + airallerg;
      const minor = cold + eos + foodaller;
      const rows: [string, string][] = [["Major criteria", String(major)], ["Minor criteria", String(minor)]];
      if (wheezing === 0) return { value: "Negative", tone: "info", verdict: "Index not applicable: fewer than 4 wheezing episodes a year", rows };
      return major >= 1 || minor >= 2
        ? { value: "Positive", tone: "elevated", verdict: "Index positive: higher risk of later asthma", detail: "Specificity is high (about 98 to 100%) but sensitivity is only 8 to 19%, so a negative result does not rule out asthma.", rows }
        : { value: "Negative", tone: "ok", verdict: "Index negative", detail: "A negative index does not rule out later asthma.", rows };
    },
    guide: {
      use: "Use it in children aged 3 or under who wheeze often, to judge the chance of asthma at school age.",
      method: ["Needs 4 or more wheezing episodes a year, and in addition either 1 major or 2 minor criteria.", "Major: parental asthma, atopic dermatitis, sensitisation to airborne allergens.", "Minor: wheezing apart from colds, eosinophils 4% or more, food allergy to milk, egg or peanut."],
      cautions: ["How well it predicts depends on how common asthma is in the population.", "In a trial, inhaled steroids given to high-risk children did not change later asthma or lung function."],
    },
    references: [
      { text: "Guilbert TW, Morgan WJ, Zeiger RS, et al. N Engl J Med. 2006;354(19):1985-1997.", url: "https://pubmed.ncbi.nlm.nih.gov/16687711/" },
      { text: "Chang TS, Lemanske RF Jr, Guilbert TW, et al. J Allergy Clin Immunol Pract. 2013;1(2):152-156.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3811153/" },
    ],
  },
  {
    slug: "ottawa-copd-risk-scale",
    name: "Ottawa COPD Risk Scale",
    description: "Risk of death or a serious event within 30 days for an emergency patient with a COPD exacerbation, from ten findings.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["ottawa copd risk scale", "copd exacerbation", "emergency department", "disposition", "30-day outcome"],
    kind: "score",
    fields: [
      heading("History"),
      yes("cabg", "Past coronary bypass surgery"),
      yes("peri", "Past procedure for peripheral vascular disease"),
      yes("intu", "Ever intubated for respiratory distress", 2),
      heading("Examination"),
      yes("hr", "Heart rate 110 or more on arrival", 2),
      yes("walk", "Too unwell to walk after treatment", 2, { hint: "SaO₂ below 90% or heart rate 120 or more after a 3-minute walk" }),
      heading("Tests"),
      yes("ekg", "New ischaemic changes on ECG", 2, { hint: "By clinical judgement" }),
      yes("xray", "Lung congestion on chest x-ray", 1, { hint: "By clinical judgement" }),
      yes("hemo", "Haemoglobin below 10 g/dL", 3, { hint: "100 g/L" }),
      yes("urea", "Urea 12 mmol/L or more", 1, { hint: "BUN 34 mg/dL or more" }),
      yes("co2", "Serum CO₂ 35 mmol/L or more"),
    ],
    bands: ottawaBands(),
    guide: {
      use: "Use it in the emergency department after treatment of a COPD exacerbation, to support the choice between admission and discharge.",
      method: ["Add the points: bypass 1, peripheral vascular procedure 1, past intubation 2, heart rate 2, failed walk 2, ECG 2, x-ray 1, haemoglobin 3, urea 1, CO₂ 1.", "The outcome counts death in 30 days, or in 14 days: monitored-unit admission, intubation or non-invasive ventilation, myocardial infarction, major procedure, or an unplanned return with admission."],
      cautions: [
        "Not for patients who are clearly too ill to go home, for example with low blood pressure or ischaemic chest pain.",
        "Developed in 6 Canadian hospitals, where far fewer COPD patients are admitted than in the US. Allow for local practice.",
      ],
    },
    references: [
      { text: "Stiell IG, Clement CM, Aaron SD, et al. CMAJ. 2014;186(6):E193-E204.", url: "https://pubmed.ncbi.nlm.nih.gov/24549125/" },
      { text: "Stiell IG, Perry JJ, Clement CM, et al. CMAJ. 2018;190(48):E1406-E1413.", url: "https://pubmed.ncbi.nlm.nih.gov/30510045/" },
    ],
  },
  {
    slug: "pediatric-asthma-score",
    name: "Pediatric Asthma Score (PAS)",
    description: "Grades an asthma exacerbation as mild, moderate or severe in a child aged 2 to 18 from rate and four bedside findings.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "critical-care", "medicine"],
    keywords: ["pas", "pediatric asthma score", "paediatric asthma", "asthma exacerbation", "severity", "children"],
    kind: "score",
    fields: [
      num("rr", "Respiratory rate", "breaths", 5, 80),
      num("age", "Age", "years", 2, 18),
      pick("or", "Oxygen saturation", [["Above 95% on room air", 1], ["90 to 95% on room air", 2], ["Below 90%, or on any oxygen", 3]], { initial: 0 }),
      pick("a", "Breath sounds", [["Normal, or end-expiratory wheeze only", 1], ["Expiratory wheeze", 2], ["Wheeze in both phases, or reduced air entry", 3]], { initial: 0 }),
      pick("wb", "Retractions", [["None, or intercostal", 1], ["Intercostal and substernal", 2], ["Intercostal, substernal and supraclavicular", 3]], { initial: 0 }),
      pick("d", "Speech or cry", [["Full sentences (coos or babbles)", 1], ["Partial sentences (short cry)", 2], ["Single words or phrases (grunting)", 3]], { initial: 0 }),
    ],
    compute: ({ rr, age, or, a, wb, d }) => {
      const ratePoint = ratePoints(rr, pasRateCuts(age));
      return banded(sum({ ratePoint, or, a, wb, d }), PAS_BANDS, { rows: [["Respiratory rate points", String(ratePoint)]] });
    },
    guide: {
      use: "Use it to grade asthma severity in children aged 2 to 18, in the emergency department or on the ward, and to follow response to treatment.",
      method: [
        "Rate scores 1 to 3 by age. Ages 2 to 3: 34 or less, 35 to 39, 40 or more. Ages 4 to 5: 30, 31 to 35, 36. Ages 6 to 12: 26, 27 to 30, 31. Over 12: 23, 24 to 27, 28.",
        "Oxygen, breath sounds, retractions and speech each score 1 to 3.",
        "Total 5 to 7 mild, 8 to 11 moderate, 12 to 15 severe.",
      ],
      cautions: ["Not for children under 2, with severe distress, or with a clear other diagnosis such as sickle cell disease or cystic fibrosis.", "It rates severity but cannot predict how a child will respond to treatment."],
    },
    references: [
      { text: "Kelly CS, Andersen CL, Pestian JP, et al. Ann Allergy Asthma Immunol. 2000;84(5):509-516.", url: "https://pubmed.ncbi.nlm.nih.gov/10831004/" },
      { text: "National Asthma Education and Prevention Program. Expert Panel Report 3. J Allergy Clin Immunol. 2007;120(5 Suppl):S94-S138.", url: "https://pubmed.ncbi.nlm.nih.gov/17983880/" },
    ],
  },
  {
    slug: "pram-asthma-score",
    name: "Pediatric Respiratory Assessment Measure (PRAM)",
    description: "Scores asthma exacerbation severity from 0 to 12 in children aged 3 to 17 using oxygen saturation and four exam findings.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "critical-care", "medicine"],
    keywords: ["pram", "pediatric respiratory assessment measure", "asthma exacerbation", "children", "emergency"],
    kind: "score",
    fields: [
      pick("o2", "Oxygen saturation", [["95% or more", 0], ["92 to 94%", 1], ["Below 92%", 2]], { initial: 0 }),
      yes("sup", "Suprasternal retraction", 2),
      yes("scal", "Scalene muscle contraction", 2),
      pick("air", "Air entry", [["Normal", 0], ["Reduced at the base", 1], ["Reduced at the apex and base", 2], ["Minimal or absent", 3]], { initial: 0, hint: "With uneven loss, rate the worse lung field" }),
      pick(
        "wheezing",
        "Wheeze",
        [["None", 0], ["Expiratory only", 1], ["Inspiratory, with or without expiratory", 2], ["Heard without a stethoscope, or silent chest", 3]],
        { initial: 0, hint: "With uneven findings, rate the two worst zones" },
      ),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Mild exacerbation" },
      { upTo: 7, tone: "caution", verdict: "Moderate exacerbation" },
      { upTo: Infinity, tone: "alarm", verdict: "Severe exacerbation" },
    ],
    guide: {
      use: "Use it at presentation and again after treatment to show how an asthma exacerbation is changing in a child aged 3 to 17.",
      method: ["Add oxygen saturation (0 to 2), suprasternal retraction (0 or 2), scalene contraction (0 or 2), air entry (0 to 3) and wheeze (0 to 3).", "0 to 3 mild, 4 to 7 moderate, 8 to 12 severe."],
      cautions: ["Retraction findings also drive the decision to admit, so the score may overstate its own value.", "Less useful in clearly severe attacks, which need intensive treatment anyway."],
    },
    references: [
      { text: "Chalut DS, Ducharme FM, Davis GM. J Pediatr. 2000;137(6):762-768.", url: "https://pubmed.ncbi.nlm.nih.gov/11113831/" },
      { text: "Ducharme FM, Chalut D, Plotnick L, et al. J Pediatr. 2008;152(4):476-480.", url: "https://pubmed.ncbi.nlm.nih.gov/18346499/" },
    ],
  },
  {
    slug: "piama-risk-score",
    name: "PIAMA Risk Score for School-Age Asthma",
    description: "Estimates the chance that a preschool child with wheezing will have asthma at school age, from seven simple factors.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "medicine", "community-medicine"],
    keywords: ["piama", "asthma risk", "preschool wheeze", "childhood asthma", "prediction"],
    kind: "score",
    fields: [
      pick("sex", "Sex", [["Female", 0], ["Male", 2]]),
      yes("edu", "Parents with low or medium education"),
      yes("asthma", "A parent has asthma", 4),
      yes("birth", "Born before 37 weeks"),
      pick("wheezing", "Wheezing episodes", [["1 to 3 times a year", 4], ["4 or more times a year", 7]]),
      yes("colds", "Wheeze or breathlessness apart from colds", 2),
      yes("eczema", "Eczema", 6),
    ],
    bands: [
      { upTo: 7, tone: "ok", verdict: "Low risk of school-age asthma", detail: "About 5% or less." },
      { upTo: 15, tone: "caution", verdict: "Intermediate risk of school-age asthma", detail: "About 6 to 22%." },
      { upTo: Infinity, tone: "elevated", verdict: "Higher risk of school-age asthma", detail: "About 25 to 60%." },
    ],
    guide: {
      use: "Use it in a young child who already wheezes, to help counsel parents on the chance of asthma later.",
      method: ["Sex: boy 2. Low or medium parental education 1. Parental asthma 4. Birth before 37 weeks 1.", "Wheezing 1 to 3 times a year 4, 4 or more 7. Wheeze apart from colds 2. Eczema 6.", "7 or less is low, 8 to 15 intermediate, 16 or more higher risk."],
      cautions: ["Moderate predictive value. A low score is more reliable than a high one.", "How well it predicts depends on how common asthma is in the population."],
    },
    references: [
      { text: "Caudri D, Wijga A, Schipper CMA, et al. J Allergy Clin Immunol. 2009;124(5):903-910.e1-7." },
      { text: "Hafkamp-de Groen E, Lingsma HF, Caudri D, et al. J Allergy Clin Immunol. 2013;132(6):1303-1310." },
    ],
  },
  {
    slug: "rads-smoke-inhalation-ct",
    name: "RADS Score for Smoke Inhalation Injury (Chest CT)",
    description: "Scores one chest CT slice from the worst finding in each lung quadrant to grade inhalation injury after a fire.",
    category: "radiology",
    alsoIn: ["critical-care", "pulmonology", "forensic-medicine"],
    keywords: ["rads", "smoke inhalation", "inhalation injury", "burns", "chest ct", "radiologist score"],
    kind: "score",
    fields: [
      heading("Left lung"),
      radsQuadrant("left", 1),
      radsQuadrant("left", 2),
      radsQuadrant("left", 3),
      radsQuadrant("left", 4),
      heading("Right lung"),
      radsQuadrant("right", 1),
      radsQuadrant("right", 2),
      radsQuadrant("right", 3),
      radsQuadrant("right", 4),
    ],
    bands: [
      { upTo: 8, tone: "ok", verdict: "At or below the cut-off of 8", detail: "The cut-off applies to the average over all slices." },
      { upTo: Infinity, tone: "alarm", verdict: "Above the cut-off of 8", detail: "An average above 8 per slice carried about 12.7 times the risk of pneumonia, acute lung injury or death." },
    ],
    unit: "points per slice",
    guide: {
      use: "Use it on the admission chest CT of a patient with suspected smoke inhalation, together with bronchoscopy.",
      method: ["Split each lung into four quadrants on the slice. Score each quadrant by its worst finding: normal 0, more interstitial markings 1, ground-glass 2, consolidation 3.", "This page adds one slice (0 to 24). For the full score, add every slice and divide by the number of slices."],
      cautions: ["The cut-off of 8 is for the mean over all slices, so a single slice cannot confirm it.", "Derived in sheep and checked in retrospective human series, with little prospective testing.", "The best timing of CT is unsettled, and CT findings can disagree with bronchoscopy."],
    },
    references: [{ text: "Oh JS, Chung KK, Allen A, et al. J Burn Care Res. 2012;33(4):532-538.", url: "https://pubmed.ncbi.nlm.nih.gov/22210063/" }],
  },
  {
    slug: "respiratory-score-asthma-liu",
    name: "Respiratory Score for Pediatric Asthma (Liu)",
    description: "Age-adjusted bedside score of asthma exacerbation severity in children aged 1 to 18 in the emergency department.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "critical-care", "medicine"],
    keywords: ["respiratory score", "liu", "pediatric asthma", "exacerbation severity", "emergency department"],
    kind: "score",
    fields: [
      pick("age", "Age", LIU_AGES, { initial: 0 }),
      liuRate("resp1", "Respiratory rate (breaths/min)", [0], "60 or less", "61 to 69", "70 or more"),
      liuRate("resp2", "Respiratory rate (breaths/min)", [1], "50 or less", "51 to 59", "60 or more"),
      liuRate("resp3", "Respiratory rate (breaths/min)", [2], "40 or less", "41 to 44", "45 or more"),
      liuRate("resp4", "Respiratory rate (breaths/min)", [3], "34 or less", "35 to 39", "40 or more"),
      liuRate("resp5", "Respiratory rate (breaths/min)", [4, 5], "30 or less", "31 to 35", "36 or more"),
      liuRate("resp6", "Respiratory rate (breaths/min)", [6], "26 or less", "27 to 30", "31 or more"),
      liuRate("resp7", "Respiratory rate (breaths/min)", [7], "23 or less", "24 to 27", "28 or more"),
      pick("ret", "Retractions", [["None", 0], ["Intercostal", 1], ["Intercostal and substernal", 2], ["Intercostal, substernal and supraclavicular", 3]], { initial: 0 }),
      pick(
        "dys1",
        "Breathlessness (infant)",
        [["Feeds, vocalises and moves normally", 0], ["One sign: feeding difficulty, weak voice or agitation", 1], ["Two of those signs", 2], ["Stops feeding, silent, drowsy or confused", 3]],
        { initial: 0, when: (v) => v.age <= 2 },
      ),
      pick(
        "dys2",
        "Breathlessness (toddler)",
        [["Eats, vocalises and plays normally", 0], ["One sign: poor appetite, more cough after play, or overactivity", 1], ["Two of those signs", 2], ["Stops eating or drinking and playing, or drowsy or confused", 3]],
        { initial: 0, when: (v) => v.age === 3 || v.age === 4 },
      ),
      pick("dys3", "Breathlessness (counting in one breath)", [["10 or more", 0], ["7 to 9", 1], ["4 to 6", 2], ["3 or fewer", 3]], { initial: 0, when: (v) => v.age >= 5 }),
      pick(
        "wheezing",
        "Wheeze",
        [["None", 0], ["End-expiratory only", 1], ["Expiratory, longer than end-expiratory", 2], ["In both phases, or reduced breath sounds", 3]],
        { initial: 0 },
      ),
    ],
    compute: (values) => {
      const dyspnoeaId = values.age <= 2 ? "dys1" : values.age <= 4 ? "dys2" : "dys3";
      return banded(sum(values, [LIU_RATE_IDS[values.age], "ret", dyspnoeaId, "wheezing"]), LIU_BANDS);
    },
    guide: {
      use: "Use it at first assessment of a child with acute asthma in the emergency department, and repeat it during treatment.",
      method: ["Pick the age group, then score respiratory rate 1 to 3 for that age.", "Add retractions (0 to 3), breathlessness (0 to 3, worded for the age) and wheeze (0 to 3).", "1 to 4 low, 5 to 8 moderate, 9 to 12 high."],
      cautions: ["Taken from one hospital pathway. Follow the local asthma protocol for treatment.", "Rescore often. A fixed score says little about response."],
    },
    references: [{ text: "Liu LL, Gallaher MM, Davis RL, Rutter CM, Lewis TC, Marcuse EK. Pediatr Pulmonol. 2004;37(3):243-248.", url: "https://doi.org/10.1002/ppul.10425" }],
  },
  {
    slug: "pediatric-asthma-risk-score",
    name: "Pediatric Asthma Risk Score (PARS)",
    description: "Risk of asthma by age 7 for a young child with wheezing, from family history, eczema, wheeze, allergy tests and ancestry.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "medicine", "community-medicine"],
    keywords: ["pars", "pediatric asthma risk score", "asthma prediction", "wheezing", "atopy"],
    kind: "score",
    fields: [
      yes("a", "A parent has asthma", 2),
      yes("b", "Eczema before age 3", 2),
      yes("c", "Wheezing apart from colds", 3),
      yes("d", "Wheezing before age 3", 3, { hint: "Any wheeze in the past 12 months at the age 1, 2 or 3 visit" }),
      yes("e", "Positive skin prick test to 2 or more allergens", 2, { hint: "Air or food allergens, wheal at least 3 mm larger than the saline control" }),
      yes("f", "African American race", 2),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "Low risk of asthma by age 7", detail: "About 3 to 11%." },
      { upTo: 8, tone: "caution", verdict: "Moderate risk of asthma by age 7", detail: "About 15 to 32%." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of asthma by age 7", detail: "About 40 to 79%." },
    ],
    guide: {
      use: "Use it in a child up to age 3 or 4 who has wheezed, to talk with parents about the chance of asthma and the need to watch closely.",
      method: ["Add the points: parental asthma 2, early eczema 2, wheeze apart from colds 3, wheeze before age 3 is 3, positive skin test 2, African American race 2.", "0 to 4 low, 5 to 8 moderate, 9 to 14 high."],
      cautions: [
        "Built in 762 children born to parents with atopy. Sensitivity is about 68% and negative predictive value about 93%.",
        "Not a diagnosis. There is no agreed prevention strategy for high scores.",
        "The race item stands in for social and environmental exposures, not biology.",
      ],
    },
    references: [
      { text: "Biagini Myers JM, Schauberger E, He H, et al. J Allergy Clin Immunol. 2019;143(5):1803-1810.e2.", url: "https://pubmed.ncbi.nlm.nih.gov/30554722/" },
      { text: "Biagini JM, Martin LJ, He H, et al. NEJM Evid. 2023;2(10):EVIDoa2300026.", url: "https://pubmed.ncbi.nlm.nih.gov/38320177/" },
    ],
  },
  {
    slug: "risk-score-asthma-exacerbation",
    name: "Risk Score for Asthma Exacerbation (RSE)",
    description: "Six-month chance of an asthma exacerbation in adults with poorly controlled asthma, from five clinical factors.",
    category: "pulmonology",
    alsoIn: ["medicine", "pharmacology", "community-medicine"],
    keywords: ["rse", "asthma exacerbation risk", "acq-5", "fev1", "reliever use", "gina step"],
    kind: "score",
    fields: [
      yes("bmi", "BMI 30 kg/m² or more", 14),
      pick("acq", "Asthma Control Questionnaire (ACQ-5) score", [["Below 1.5", 0], ["1.5 to under 2.5", 7], ["2.5 or more", 13]]),
      pick("fev", "Post-bronchodilator FEV₁, percent of predicted", [["90% or more", 0], ["80 to under 90%", 13], ["Below 80%", 20]]),
      pick("reliever", "Reliever puffs a day", [["Under 2", 0], ["2 to under 4", 11], ["4 or more", 26]]),
      yes("gina", "On GINA step 4 or higher treatment", 27, { hint: "Medium or high dose inhaled steroid with a long-acting beta agonist" }),
    ],
    bands: [
      rseBand(10, "ok", "5%"),
      rseBand(20, "ok", "5 to 7%"),
      rseBand(30, "caution", "7 to 10%"),
      rseBand(40, "caution", "10 to 12%"),
      rseBand(50, "elevated", "12 to 15%"),
      rseBand(60, "elevated", "15 to 18%"),
      rseBand(70, "elevated", "18 to 24%"),
      rseBand(80, "alarm", "24 to 30%"),
      rseBand(90, "alarm", "30 to 37%"),
      rseBand(Infinity, "alarm", "37 to 45%"),
    ],
    guide: {
      use: "Use it in adults whose asthma is poorly controlled, to see who is likely to have an attack in the next 6 months.",
      method: ["Add the points: BMI 30 or more 14, ACQ-5 0 to 13, FEV₁ 0 to 20, reliever use 0 to 26, GINA step 4 or higher 27.", "The total (0 to 100) maps to a 6-month exacerbation risk of about 5% up to 45%."],
      cautions: ["Developed from drug trials in poorly controlled asthma, so it may not fit milder asthma.", "Checked only in its own derivation data, and still needs outside validation."],
    },
    references: [{ text: "Bateman ED, Buhl R, O'Byrne PM, et al. J Allergy Clin Immunol. 2015;135(6):1457-1464.e4." }],
  },
];

export default calcs;
