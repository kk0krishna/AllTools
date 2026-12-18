/** Lung calculators, part A: walk test, COPD tools, asthma questionnaire and index, fibrosis staging, sleep apnoea screen. */
import { heading, num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const ITEM_NOTE = "Item wording is shortened here. Use the official form for formal scoring.";

// Enright and Sherrill 1998: coefficients for height (cm), age (years), weight (kg), constant, and the lower limit of normal.
const WALK_MEN = { height: 7.57, age: -5.02, weight: -1.76, constant: -309, lowerLimit: 153 };
const WALK_WOMEN = { height: 2.11, age: -5.78, weight: -2.29, constant: 667, lowerLimit: 139 };

const CAT_OPTIONS: [string, number][] = [["0 (no problem)", 0], ["1", 1], ["2", 2], ["3", 3], ["4", 4], ["5 (worst)", 5]];
const catItem = (id: string, label: string, hint?: string) => pick(id, label, CAT_OPTIONS, { initial: 0, hint });

const calcs: Calc[] = [
  {
    slug: "6-minute-walk-distance",
    name: "6-Minute Walk Distance, Expected Value",
    description: "Expected distance and lower limit of normal for a healthy adult in the 6-minute walk test, from sex, height, age and weight.",
    category: "pulmonology",
    alsoIn: ["physiology", "cardiology", "medicine"],
    keywords: ["6mwd", "6-minute walk", "six minute walk test", "exercise capacity", "functional status", "enright"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("ht", "Height", "height", 100, 230),
      num("age", "Age", "years", 40, 80, { hint: "The reference group was aged 40 to 80" }),
      num("wt", "Weight", "weight", 30, 250),
      num("distance_walked", "Distance actually walked", "metres", 0, 1000, { optional: true, hint: "Optional: gives the percentage of expected" }),
    ],
    compute: ({ sex, ht, age, wt, distance_walked }) => {
      const k = sex === 0 ? WALK_MEN : WALK_WOMEN;
      const expected = k.height * ht + k.age * age + k.weight * wt + k.constant;
      const lower = expected - k.lowerLimit;
      if (expected <= 0) return { value: round(expected), unit: "m", tone: "caution", verdict: "Not valid: check the height, age and weight", detail: "The equation gives an impossible distance for these values." };
      const rows: [string, string][] = [["Lower limit of normal", `${round(lower)} m`]];
      if (distance_walked === undefined) return { value: round(expected), unit: "m", tone: "info", verdict: "Expected distance for a healthy adult of this size", rows };
      rows.push(["Percent of expected", `${round((100 * distance_walked) / expected)}%`]);
      return distance_walked >= lower
        ? { value: round(expected), unit: "m", tone: "ok", verdict: "Within the normal range", detail: "The distance walked is at or above the lower limit of normal.", rows }
        : { value: round(expected), unit: "m", tone: "elevated", verdict: "Below the lower limit of normal", detail: "Reduced exercise capacity. Look for heart, lung, muscle or joint causes.", rows };
    },
    guide: {
      use: "Use it to put a measured 6-minute walk distance in context, and to follow change with illness or treatment.",
      method: [
        "Men: 7.57 × height (cm) − 5.02 × age − 1.76 × weight (kg) − 309. Lower limit = result − 153.",
        "Women: 2.11 × height (cm) − 5.78 × age − 2.29 × weight (kg) + 667. Lower limit = result − 139.",
        "Percent of expected = distance walked ÷ expected × 100.",
      ],
      cautions: [
        "Built from healthy white adults aged 40 to 80. Use with care outside that group.",
        "The test needs a flat, straight, 30 m corridor. Treadmills are not recommended.",
        "Do not test after unstable angina or a heart attack in the past month. Stop for chest pain, severe breathlessness, leg cramps, staggering or pallor.",
      ],
    },
    references: [
      { text: "Enright PL, Sherrill DL. Am J Respir Crit Care Med. 1998;158(5 Pt 1):1384-1387.", url: "https://pubmed.ncbi.nlm.nih.gov/9817683/" },
      { text: "ATS Committee on Proficiency Standards. ATS statement: guidelines for the six-minute walk test. Am J Respir Crit Care Med. 2002;166(1):111-117.", url: "https://pubmed.ncbi.nlm.nih.gov/12091180/" },
    ],
  },
  {
    slug: "airq",
    name: "Asthma Impairment and Risk Questionnaire (AIRQ)",
    description: "Ten yes/no items that grade asthma control from recent symptoms and past-year events, for people aged 12 and over.",
    category: "pulmonology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["airq", "asthma control", "asthma questionnaire", "impairment", "exacerbation risk"],
    kind: "questionnaire",
    fields: [
      heading("Past 2 weeks: coughing, wheezing, breathlessness or chest tightness"),
      yes("q1", "Daytime symptoms on more than 4 days"),
      yes("q2", "Woken from sleep more than once"),
      yes("q3", "Daily activities limited"),
      yes("q4", "Rescue inhaler or nebuliser used every day"),
      heading("Past 2 weeks"),
      yes("q5", "Social activities limited"),
      yes("q6", "Exercise limited"),
      yes("q7", "Asthma felt hard to control"),
      heading("Past 12 months"),
      yes("q8", "Needed steroid tablets or injections"),
      yes("q9", "Emergency or unplanned care visit"),
      yes("q10", "Overnight hospital stay"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Well controlled" },
      { upTo: 4, tone: "caution", verdict: "Not well controlled", detail: "Review technique, adherence and triggers, and consider stepping up treatment." },
      { upTo: Infinity, tone: "alarm", verdict: "Very poorly controlled", detail: "High impairment and risk. Reassess the diagnosis, treatment and adherence soon." },
    ],
    guide: {
      use: "Use it in people aged 12 and over with diagnosed asthma to judge control and the risk of future attacks in one short form.",
      method: ["Each yes adds 1 point, so the total runs from 0 to 10.", "0 to 1 is well controlled, 2 to 4 not well controlled, 5 to 10 very poorly controlled."],
      cautions: ["It does not diagnose asthma.", ITEM_NOTE],
    },
    references: [
      { text: "Murphy KR, Chipps B, Beuther DA, et al. J Allergy Clin Immunol Pract. 2020;8(7):2263-2274.e5.", url: "https://pubmed.ncbi.nlm.nih.gov/32387166/" },
      { text: "Chipps BE, Murphy KR, Wise RA, et al. Ann Allergy Asthma Immunol. 2022;128(5):544-552.e3.", url: "https://pubmed.ncbi.nlm.nih.gov/35123077/" },
    ],
  },
  {
    slug: "asthma-predictive-index",
    name: "Asthma Predictive Index (API)",
    description: "Tells whether a wheezing child aged 3 or under meets the strict or loose index for later school-age asthma.",
    category: "pediatrics",
    alsoIn: ["pulmonology", "medicine", "community-medicine"],
    keywords: ["api", "asthma predictive index", "wheeze", "childhood asthma", "tucson"],
    kind: "criteria",
    fields: [
      pick("wheezing", "Wheezing episodes in a year", [["3 or more", 2], ["Fewer than 3", 1]]),
      heading("Major criteria"),
      yes("asthma", "A parent has asthma", 1, { initial: undefined }),
      yes("eczema", "Child has eczema", 1, { initial: undefined }),
      heading("Minor criteria"),
      yes("rhin", "Child has allergic rhinitis", 1, { initial: undefined }),
      yes("cold", "Wheezing apart from colds", 1, { initial: undefined }),
      yes("eos", "Blood eosinophils 4% or more", 1, { initial: undefined }),
    ],
    compute: ({ wheezing, asthma, eczema, rhin, cold, eos }) => {
      const major = asthma + eczema;
      const minor = rhin + cold + eos;
      const positive = major >= 1 || minor >= 2;
      const rows: [string, string][] = [["Major criteria", String(major)], ["Minor criteria", String(minor)]];
      if (!positive) return { value: "Negative", tone: "ok", verdict: "Index negative: criteria not met", detail: "A negative index lowers the chance of school-age asthma but does not exclude it.", rows };
      return wheezing === 2
        ? { value: "Strict positive", tone: "elevated", verdict: "Strict index positive", detail: "In the original cohort about 76% of children with a positive strict index had active asthma at some survey from age 6 to 13.", rows }
        : { value: "Loose positive", tone: "caution", verdict: "Loose index positive", detail: "In the original cohort about 59% of children with a positive loose index had active asthma at some survey from age 6 to 13.", rows };
    },
    guide: {
      use: "Use it in children aged 3 or under who wheeze, to judge the chance of asthma at school age.",
      method: ["Strict: 3 or more wheezing episodes a year, plus 1 major or 2 minor criteria.", "Loose: fewer than 3 episodes a year, plus 1 major or 2 minor criteria.", "Major: parental asthma, eczema. Minor: allergic rhinitis, wheezing apart from colds, eosinophils 4% or more."],
      cautions: ["Good at ruling in, poor at screening: many children who later get asthma are missed.", "Only relevant in young children who already wheeze."],
    },
    references: [{ text: "Castro-Rodriguez JA, Holberg CJ, Wright AL, Martinez FD. Am J Respir Crit Care Med. 2000;162(4 Pt 1):1403-1406.", url: "https://pubmed.ncbi.nlm.nih.gov/11029352/" }],
  },
  {
    slug: "bap-65-score",
    name: "BAP-65 Score for COPD Exacerbation",
    description: "Risk class for in-hospital death and need for ventilation in an emergency patient over 40 with an acute COPD exacerbation.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["bap-65", "copd exacerbation", "mortality", "mechanical ventilation", "emergency"],
    kind: "score",
    fields: [
      yes("bun", "Blood urea nitrogen 25 mg/dL or more", 1, { hint: "8.9 mmol/L or more" }),
      yes("ams", "Altered mental status", 1, { hint: "GCS below 14, or disorientation, stupor or coma" }),
      yes("pulse", "Pulse 109 beats/min or more"),
      pick("age", "Age", [["41 to 64 years", 0], ["65 years or older", 1]], { hint: "Not validated at 40 or under" }),
    ],
    compute: ({ bun, ams, pulse, age }) => {
      const points = bun + ams + pulse;
      const table = [
        { value: "Class I", tone: "ok", verdict: "Low risk: routine care", mortality: "0.3%", ventilation: "0.3%" },
        { value: "Class II", tone: "ok", verdict: "Low risk: routine care", mortality: "1.0%", ventilation: "0.2%" },
        { value: "Class III", tone: "caution", verdict: "Intermediate risk: consider early non-invasive ventilation or ICU care", mortality: "2.2%", ventilation: "1.2%" },
        { value: "Class IV", tone: "elevated", verdict: "High risk: consider early non-invasive ventilation or ICU care", mortality: "6.4%", ventilation: "5.5%" },
        { value: "Class V", tone: "alarm", verdict: "Very high risk: consider early non-invasive ventilation or ICU care", mortality: "14.1%", ventilation: "12.4%" },
      ] as const;
      const index = points === 0 ? age : points + 1;
      const { mortality, ventilation, ...result } = table[index];
      return {
        ...result,
        detail: "Figures are from the validation cohort of the original study.",
        rows: [["BAP points", String(points)], ["In-hospital mortality", mortality], ["Ventilation within 48 hours", ventilation]],
      };
    },
    guide: {
      use: "Use it at presentation to the emergency department in adults over 40 with an acute COPD exacerbation, using the worst values of the day.",
      method: ["Add 1 point each for urea nitrogen 25 mg/dL or more, altered mental status and pulse 109 or more.", "0 points: class I under 65 years, class II at 65 or over.", "1 point: class III. 2 points: class IV. 3 points: class V."],
      cautions: ["Not validated at age 40 or under, where asthma confuses the picture.", "Built from coded hospital records, so coding bias is possible.", "It was not tested as a guide to treatment. Clinical judgement comes first."],
    },
    references: [
      { text: "Tabak YP, Sun X, Johannes RS, Gupta V, Shorr AF. Arch Intern Med. 2009;169(17):1595-1602." },
      { text: "Shorr AF, Sun X, Johannes RS, Yaitanes A, Tabak YP. Chest. 2011;140(5):1177-1183.", url: "https://pubmed.ncbi.nlm.nih.gov/21527510/" },
    ],
  },
  {
    slug: "bode-index",
    name: "BODE Index for COPD Survival",
    description: "Four-factor score from BMI, airflow obstruction, dyspnoea and walk distance that estimates 4-year survival in stable COPD.",
    category: "pulmonology",
    alsoIn: ["medicine", "physiology", "community-medicine"],
    keywords: ["bode", "copd survival", "fev1", "6-minute walk", "mmrc", "prognosis"],
    kind: "score",
    fields: [
      pick("fev", "FEV₁, percent of predicted", [["65% or more", 0], ["50 to 64%", 1], ["36 to 49%", 2], ["35% or less", 3]], { initial: 0 }),
      pick("walking", "6-minute walk distance", [["350 m or more", 0], ["250 to 349 m", 1], ["150 to 249 m", 2], ["149 m or less", 3]], { initial: 0 }),
      pick(
        "dyspnea",
        "Breathlessness (mMRC scale)",
        [
          ["Grade 0: only on strenuous exercise", 0],
          ["Grade 1: when hurrying or on a slight hill", 0],
          ["Grade 2: slower than peers, or stops to rest at own pace", 1],
          ["Grade 3: stops after about 100 yards or a few minutes", 2],
          ["Grade 4: too breathless to leave home, or to dress", 3],
        ],
        { initial: 0 },
      ),
      pick("bmi", "Body mass index", [["Above 21 kg/m²", 0], ["21 kg/m² or below", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Lowest risk group", detail: "About 80% alive at 4 years." },
      { upTo: 4, tone: "caution", verdict: "Second risk group", detail: "About 67% alive at 4 years." },
      { upTo: 6, tone: "elevated", verdict: "Third risk group", detail: "About 57% alive at 4 years." },
      { upTo: Infinity, tone: "alarm", verdict: "Highest risk group", detail: "About 18% alive at 4 years." },
    ],
    guide: {
      use: "Use it in stable COPD to estimate prognosis and to decide how soon to discuss transplant or palliative planning.",
      method: ["Add the points for FEV₁, walk distance, mMRC grade and BMI (0 to 10).", "Groups: 0 to 2, 3 to 4, 5 to 6 and 7 to 10 points."],
      cautions: ["Not for acute exacerbations. Use DECAF there.", "Not for people with asthma, a recent heart attack, unstable angina or severe heart failure.", "It predicts survival and was not designed to choose treatment."],
    },
    references: [{ text: "Celli BR, Cote CG, Marin JM, et al. N Engl J Med. 2004;350(10):1005-1012.", url: "https://www.nejm.org/doi/full/10.1056/NEJMoa021322" }],
  },
  {
    slug: "copd-assessment-test",
    name: "COPD Assessment Test (CAT)",
    description: "Eight-item 0 to 40 score of how much COPD affects daily life, used to gauge symptom burden and follow change.",
    category: "pulmonology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["cat", "copd assessment test", "copd symptoms", "health status", "gold"],
    kind: "questionnaire",
    fields: [
      catItem("cough", "Cough"),
      catItem("ph", "Phlegm"),
      catItem("chest", "Chest tightness"),
      catItem("breath", "Breathlessness on hills or stairs"),
      catItem("activities", "Limits to activity at home"),
      catItem("confidence", "Confidence leaving home"),
      catItem("sleep", "Sleep"),
      catItem("energy", "Energy"),
    ],
    bands: [
      { upTo: 10, tone: "ok", verdict: "Low impact", detail: "Bronchodilator treatment, stopping smoking, vaccination and avoiding triggers. GOLD counts a score of 10 or more as a high symptom burden." },
      { upTo: 20, tone: "caution", verdict: "Medium impact", detail: "As above, with dual bronchodilators. Consider pulmonary rehabilitation." },
      { upTo: 30, tone: "elevated", verdict: "High impact", detail: "Dual bronchodilators, rehabilitation, and a check for the need for oxygen or transplant referral." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high impact", detail: "Needs full review of treatment, rehabilitation, oxygen and referral." },
    ],
    guide: {
      use: "Use it at each visit in diagnosed COPD to measure symptom burden and to see whether treatment is helping.",
      method: ["Rate each of 8 items from 0 (no problem) to 5 (worst) and add them up.", "0 to 10 low, 11 to 20 medium, 21 to 30 high, 31 to 40 very high."],
      cautions: ["It does not diagnose COPD.", "Use it with exacerbation history and spirometry, not alone.", ITEM_NOTE],
    },
    references: [
      { text: "Jones PW, Harding G, Berry P, Wiklund I, Chen WH, Kline Leidy N. Eur Respir J. 2009;34(3):648-654.", url: "https://pubmed.ncbi.nlm.nih.gov/19720809/" },
      { text: "Global Initiative for Chronic Obstructive Lung Disease. Global Strategy for the Diagnosis, Management and Prevention of COPD. 2024 report.", url: "https://goldcopd.org/2024-gold-report/" },
    ],
  },
  {
    slug: "decaf-score",
    name: "DECAF Score for COPD Exacerbation",
    description: "In-hospital death risk for an adult admitted with an acute COPD exacerbation, from five bedside and routine test findings.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["decaf", "copd exacerbation", "hospital mortality", "emrcd", "eosinopenia"],
    kind: "score",
    fields: [
      pick(
        "emrcd",
        "Breathlessness on a good day (extended MRC scale)",
        [
          ["Able to leave the house (eMRCD 1 to 4)", 0],
          ["Cannot leave house, washes and dresses unaided (eMRCD 5a)", 1],
          ["Cannot leave house, needs help to wash or dress (eMRCD 5b)", 2],
        ],
        { initial: 0, hint: "Over the last 3 months" },
      ),
      yes("eos", "Eosinopenia", 1, { hint: "Eosinophils below 0.05 × 10⁹/L" }),
      yes("cons", "Consolidation on chest x-ray"),
      yes("aci", "Acidaemia", 1, { hint: "pH below 7.30" }),
      yes("afib", "Atrial fibrillation", 1, { hint: "On the admission ECG, or paroxysmal AF in the history" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "In-hospital mortality 0% in the validation cohort. Routine management." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "In-hospital mortality about 1.5%. Routine management." },
      { upTo: 2, tone: "caution", verdict: "Intermediate risk", detail: "In-hospital mortality about 5.4%. Decide on ward level by clinical judgement." },
      { upTo: 3, tone: "elevated", verdict: "High risk", detail: "In-hospital mortality about 15.3%. Consider escalation of care, or palliative care where fitting." },
      { upTo: 4, tone: "alarm", verdict: "High risk", detail: "In-hospital mortality about 31%. Consider escalation of care, or palliative care where fitting." },
      { upTo: 5, tone: "alarm", verdict: "High risk", detail: "In-hospital mortality about 40.5%. Consider escalation of care, or palliative care where fitting." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "In-hospital mortality about 50%. Consider escalation of care, or palliative care where fitting." },
    ],
    guide: {
      use: "Use it on admission for an exacerbation of COPD, including when pneumonia is also present, to plan the level of care.",
      method: ["eMRCD: 0, 1 or 2 points. Eosinopenia, consolidation, acidaemia and atrial fibrillation: 1 point each.", "Total 0 to 6. Risk is low at 0 to 1, intermediate at 2, high at 3 to 6."],
      cautions: [
        "Meant for age 35 and over with spirometry-proven obstruction and a smoking history of 10 pack-years or more.",
        "Not for people with a life expectancy under 12 months or on home oxygen.",
        "The eMRCD can be hard to get in confused or intubated patients. Validated in UK hospitals.",
      ],
    },
    references: [
      { text: "Steer J, Gibson J, Bourke SC. Thorax. 2012;67(11):970-976.", url: "https://pubmed.ncbi.nlm.nih.gov/22895999/" },
      { text: "Echevarria C, Steer J, Heslop-Marshall K, et al. Thorax. 2016;71(2):133-140.", url: "https://pubmed.ncbi.nlm.nih.gov/26769015/" },
    ],
  },
  {
    slug: "du-bois-ipf-score",
    name: "du Bois Score for IPF 1-Year Mortality",
    description: "One-year risk of death in idiopathic pulmonary fibrosis from age, recent admission, baseline FVC and 24-week FVC change.",
    category: "pulmonology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["du bois", "idiopathic pulmonary fibrosis", "ipf", "fvc", "mortality", "transplant"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 60 years", 0], ["60 to 69 years", 4], ["70 years or older", 8]]),
      yes("hosp", "Admitted for a respiratory problem in the past 6 months", 14),
      pick("fvc", "Baseline FVC, percent of predicted", [["80% or more", 0], ["66 to 79%", 8], ["51 to 65%", 13], ["50% or less", 18]], { initial: 0 }),
      pick("fvc24", "Change in predicted FVC over 24 weeks", [["Fall of 10 points or more", 21], ["Fall of 5 to 9.9 points", 10], ["Fall under 5 points, or a rise", 0]], { initial: 2 }),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "1-year risk of death under 2%" },
      { upTo: 14, tone: "ok", verdict: "1-year risk of death 2 to 5%" },
      { upTo: 21, tone: "caution", verdict: "1-year risk of death 5 to 10%" },
      { upTo: 29, tone: "caution", verdict: "1-year risk of death 10 to 20%" },
      { upTo: 33, tone: "elevated", verdict: "1-year risk of death 20 to 30%" },
      { upTo: 37, tone: "elevated", verdict: "1-year risk of death 30 to 40%" },
      { upTo: 40, tone: "alarm", verdict: "1-year risk of death 40 to 50%" },
      { upTo: 43, tone: "alarm", verdict: "1-year risk of death 50 to 60%" },
      { upTo: 45, tone: "alarm", verdict: "1-year risk of death 60 to 70%" },
      { upTo: 46, tone: "alarm", verdict: "1-year risk of death about 70%", detail: "A score of 46 lies between the published 60 to 70% and 70 to 80% rows." },
      { upTo: 49, tone: "alarm", verdict: "1-year risk of death 70 to 80%" },
      { upTo: 50, tone: "alarm", verdict: "1-year risk of death about 80%", detail: "A score of 50 lies between the published 70 to 80% and over 80% rows." },
      { upTo: Infinity, tone: "alarm", verdict: "1-year risk of death above 80%" },
    ],
    guide: {
      use: "Use it in idiopathic pulmonary fibrosis to estimate 1-year mortality, for example when timing a transplant referral.",
      method: ["Age: under 60 = 0, 60 to 69 = 4, 70 or over = 8.", "Respiratory admission in 6 months: 14. Baseline FVC: 0, 8, 13 or 18 points.", "FVC change over 24 weeks: fall of 10 or more = 21, fall of 5 to 9.9 = 10, otherwise 0."],
      cautions: ["Needs two FVC readings 24 weeks apart, so it suits patients already under follow-up.", "More specific but less sensitive than the GAP index.", "Built from two clinical trial cohorts, with limited outside validation."],
    },
    references: [
      { text: "du Bois RM, Weycker D, Albera C, et al. Am J Respir Crit Care Med. 2011;184(4):459-466.", url: "https://pubmed.ncbi.nlm.nih.gov/21616999/" },
      { text: "du Bois RM, Weycker D, Albera C, et al. Am J Respir Crit Care Med. 2011;184(12):1382-1389.", url: "https://pubmed.ncbi.nlm.nih.gov/21940789/" },
    ],
  },
  {
    slug: "gap-index-ipf",
    name: "GAP Index for IPF Mortality",
    description: "Stage and 1, 2 and 3-year mortality in idiopathic pulmonary fibrosis from sex, age, FVC and DLCO.",
    category: "pulmonology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["gap index", "idiopathic pulmonary fibrosis", "ipf", "dlco", "fvc", "staging"],
    kind: "score",
    fields: [
      pick("gender", "Sex", [["Female", 0], ["Male", 1]]),
      pick("age", "Age", [["60 years or under", 0], ["61 to 65 years", 1], ["Over 65 years", 2]]),
      pick("fvc", "FVC, percent of predicted", [["Over 75%", 0], ["50 to 75%", 1], ["Under 50%", 2]]),
      pick("dlco", "DLCO, percent of predicted", [["Over 55%", 0], ["36 to 55%", 1], ["35% or less", 2], ["Could not be measured", 3]]),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "GAP stage I", detail: "Mortality about 5.6% at 1 year, 10.9% at 2 years and 16.3% at 3 years." },
      { upTo: 5, tone: "elevated", verdict: "GAP stage II", detail: "Mortality about 16.2% at 1 year, 29.9% at 2 years and 42.1% at 3 years." },
      { upTo: Infinity, tone: "alarm", verdict: "GAP stage III", detail: "Mortality about 39.2% at 1 year, 62.1% at 2 years and 76.8% at 3 years." },
    ],
    guide: {
      use: "Use it in idiopathic pulmonary fibrosis to stage the disease and give a rough 1 to 3 year outlook.",
      method: ["Add the points for sex, age, FVC and DLCO (0 to 8).", "Stage I is 0 to 3, stage II is 4 to 5, stage III is 6 to 8."],
      cautions: ["Outside validation fits 1-year mortality better than 3-year mortality.", "More sensitive but less specific than the du Bois score."],
    },
    references: [
      { text: "Ley B, Ryerson CJ, Vittinghoff E, et al. Ann Intern Med. 2012;156(10):684-691.", url: "https://pubmed.ncbi.nlm.nih.gov/22586007/" },
      { text: "Kim ES, Choi SM, Lee J, et al. Chest. 2015;147(2):430-437." },
    ],
  },
  {
    slug: "gold-copd-classification",
    name: "GOLD Classification of COPD (Group A, B, E)",
    description: "Places a patient with spirometry-proven COPD in GOLD group A, B or E and grades airflow limitation 1 to 4.",
    category: "pulmonology",
    alsoIn: ["medicine", "pharmacology", "physiology"],
    keywords: ["gold", "copd", "group a b e", "airflow limitation", "exacerbation history", "fev1"],
    kind: "criteria",
    fields: [
      pick("sx", "Symptom burden", [["Lower: mMRC under 2, or CAT under 10", 0], ["Higher: mMRC 2 or more, or CAT 10 or more", 1]], {
        hint: "mMRC 2: walks slower than peers, or stops for breath at own pace",
      }),
      pick("ex", "Exacerbations in the past year", [["None", 0], ["One, no hospital admission", 1], ["At least one needing admission", 2], ["Two or more", 3]]),
      pick("fev", "FEV₁, percent of predicted", [["80% or more", 0], ["50 to 79%", 1], ["30 to 49%", 2], ["Under 30%", 3]]),
    ],
    compute: ({ sx, ex, fev }) => {
      const grade = ["GOLD 1 (mild)", "GOLD 2 (moderate)", "GOLD 3 (severe)", "GOLD 4 (very severe)"][fev];
      const rows: [string, string][] = [["Airflow limitation", grade]];
      if (ex >= 2) {
        return {
          value: "Group E",
          tone: "alarm",
          verdict: "High exacerbation risk",
          detail: "Long-acting beta agonist plus long-acting antimuscarinic. Consider adding an inhaled steroid if blood eosinophils are 300 cells/µL or more.",
          rows,
        };
      }
      return sx === 1
        ? { value: "Group B", tone: "caution", verdict: "Low exacerbation risk, higher symptoms", detail: "Long-acting beta agonist plus long-acting antimuscarinic.", rows }
        : { value: "Group A", tone: "ok", verdict: "Low exacerbation risk, lower symptoms", detail: "A bronchodilator.", rows };
    },
    guide: {
      use: "Use it in a stable patient whose COPD is already confirmed by spirometry, to choose a drug group and note the severity of airflow limitation.",
      method: ["Group E: two or more exacerbations, or one needing admission.", "Otherwise group B if symptoms are higher (mMRC 2 or more, CAT 10 or more), else group A.", "Airflow grade: FEV₁ 80% or more is 1, 50 to 79% is 2, 30 to 49% is 3, under 30% is 4."],
      cautions: ["Do not use it to diagnose COPD, which needs post-bronchodilator FEV₁/FVC under 0.7.", "Not for use during an exacerbation.", "The grade describes airflow only. In current GOLD reports it does not set the group."],
    },
    references: [{ text: "Global Initiative for Chronic Obstructive Lung Disease. Global Strategy for the Diagnosis, Management and Prevention of COPD. 2024 report.", url: "https://goldcopd.org/2024-gold-report/" }],
  },
  {
    slug: "stop-bang-score",
    name: "STOP-Bang Score for Obstructive Sleep Apnoea",
    description: "Eight-item screen for obstructive sleep apnoea, used before surgery or in clinic for people with sleep symptoms.",
    category: "pulmonology",
    alsoIn: ["anesthesia", "medicine", "community-medicine"],
    keywords: ["stop-bang", "sleep apnea", "sleep apnoea", "osa", "snoring", "preoperative"],
    kind: "questionnaire",
    fields: [
      heading("Ask the patient"),
      yes("snore", "Loud snoring", 1, { hint: "Louder than talking, or heard through a closed door" }),
      yes("tired", "Often tired or sleepy in the daytime"),
      yes("observed", "Breathing pauses seen during sleep"),
      yes("pressure", "High blood pressure, or on treatment for it"),
      heading("Measure"),
      yes("bmi", "BMI above 35 kg/m²"),
      yes("age", "Age over 50"),
      yes("neck", "Neck circumference over 40 cm"),
      yes("gender", "Male sex"),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk of obstructive sleep apnoea" },
      { upTo: 4, tone: "caution", verdict: "Intermediate risk of obstructive sleep apnoea", detail: "A score of 3 or more is a positive screen. Consider a sleep study." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of obstructive sleep apnoea", detail: "A sleep study is advised. Take care with sedatives and opioids." },
    ],
    guide: {
      use: "Use it before surgery or in clinic to pick out people who should have a sleep study.",
      method: ["Each yes scores 1 point, 0 to 8 in all.", "0 to 2 is low risk, 3 to 4 intermediate and 5 to 8 high."],
      cautions: ["Screens for obstructive, not central, sleep apnoea.", "Not well validated in pregnancy.", "Not needed if sleep apnoea is already known or treated with CPAP.", ITEM_NOTE],
    },
    references: [
      { text: "Chung F, Yegneswaran B, Liao P, et al. Anesthesiology. 2008;108(5):812-821.", url: "https://pubmed.ncbi.nlm.nih.gov/18431116/" },
      { text: "Chung F, Subramanyam R, Liao P, Sasaki E, Shapiro C, Sun Y. Br J Anaesth. 2012;108(5):768-775.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3325050/" },
    ],
  },
];

export default calcs;
