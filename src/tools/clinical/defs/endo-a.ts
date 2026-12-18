/** Endocrine and nutrition calculators, part A: body size, insulin secretion and simple screening scores. */
import { num, pick, round, yes } from "../kit";
import type { Calc, Outcome } from "../types";

const MOSTELLER_DIVISOR = 3600;
/** 1 ng/mL of C-peptide (molar mass 3020.3 g/mol) is 331.1 pmol/L. */
const PMOL_PER_NG_ML_C_PEPTIDE = 331.1;
const CM_PER_INCH = 2.54;

const BMI_CLASSES: readonly { below: number; tone: Outcome["tone"]; verdict: string }[] = [
  { below: 18.5, tone: "caution", verdict: "Underweight" },
  { below: 25, tone: "ok", verdict: "Normal weight" },
  { below: 30, tone: "caution", verdict: "Overweight" },
  { below: 35, tone: "elevated", verdict: "Obesity, class 1" },
  { below: 40, tone: "alarm", verdict: "Obesity, class 2" },
  { below: Infinity, tone: "alarm", verdict: "Obesity, class 3" },
];

/** Population mortality bands from the NHANES analysis, against the middle fifth. */
const BRI_BANDS: readonly { below: number; tone: Outcome["tone"]; verdict: string; detail: string }[] = [
  { below: 3.41, tone: "caution", verdict: "Lowest fifth of body roundness", detail: "Hazard ratio for death from any cause 1.25 (1.05 to 1.47) against the 4.45 to 5.45 group. Very lean build is not protective." },
  { below: 4.45, tone: "ok", verdict: "Second fifth of body roundness", detail: "Hazard ratio 1.13 (0.97 to 1.31), not clearly different from the reference group." },
  { below: 5.46, tone: "ok", verdict: "Middle fifth of body roundness (reference group)", detail: "Lowest observed mortality, hazard ratio 1.00 by definition." },
  { below: 6.91, tone: "elevated", verdict: "Fourth fifth of body roundness", detail: "Hazard ratio for death from any cause 1.25 (1.09 to 1.43) against the reference group." },
  { below: Infinity, tone: "alarm", verdict: "Highest fifth of body roundness", detail: "Hazard ratio for death from any cause 1.49 (1.31 to 1.70) against the reference group." },
];

const calcs: Calc[] = [
  {
    slug: "ada-diabetes-risk-score",
    name: "ADA Diabetes Risk Score",
    description: "Seven-question screen that tells adults without diabetes whether formal testing for diabetes or prediabetes is due.",
    category: "endocrinology",
    alsoIn: ["community-medicine", "medicine"],
    keywords: ["ada risk", "diabetes screening", "prediabetes", "type 2 diabetes", "risk test"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 40 years", 0], ["40 to 49 years", 1], ["50 to 59 years", 2], ["60 years or older", 3]], { initial: 0 }),
      pick("gender", "Sex", [["Female", 0], ["Male", 1]]),
      pick("gest", "Diabetes in a previous pregnancy", [["No", 0], ["Yes", 1]], { when: (v) => v.gender === 0 }),
      yes("famhx", "Parent, brother or sister with diabetes"),
      yes("htn", "High blood pressure", 1, { hint: "Told so before, takes treatment for it, or reads 140/90 mmHg or higher" }),
      pick("phys", "Physically active", [["Yes", 0], ["No", 1]], { initial: 0, hint: "As the patient reports it" }),
      pick("bmi", "Body mass index", [["Below 25 kg/m²", 0], ["25 to under 30 kg/m²", 1], ["30 to under 40 kg/m²", 2], ["40 kg/m² or more", 3]], { initial: 0 }),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "Lower risk", detail: "Below the screening threshold. Advise a healthy lifestyle and repeat the assessment from time to time." },
      { upTo: Infinity, tone: "elevated", verdict: "Higher risk: test for diabetes", detail: "A score of 5 or more calls for fasting glucose or HbA1c, lifestyle advice and, where offered, a diabetes prevention programme." },
    ],
    guide: {
      use: "Use it at a routine visit for an adult with no known diabetes, to decide who should have a blood test. It can be filled in by the patient.",
      method: [
        "Age: under 40 is 0, 40 to 49 is 1, 50 to 59 is 2, 60 and over is 3.",
        "Male sex adds 1. Diabetes in a past pregnancy adds 1 for women.",
        "Family history, high blood pressure and inactivity add 1 each.",
        "BMI: under 25 is 0, 25 to under 30 is 1, 30 to under 40 is 2, 40 and over is 3.",
        "Test when the total is 5 or more.",
      ],
      cautions: [
        "A low score does not exclude diabetes. Ethnicity is not counted, although several groups carry extra risk.",
        "Sensitivity was 79% and specificity 67% in the original study, so some people at risk are missed and some are tested needlessly.",
        "It selects who to test. It cannot diagnose.",
      ],
    },
    references: [
      { text: "Bang H, Edwards AM, Bomback AS, et al. Development and validation of a patient self-assessment score for diabetes risk. Ann Intern Med. 2009;151(11):775-783.", url: "https://pubmed.ncbi.nlm.nih.gov/19949143/" },
      { text: "American Diabetes Association Professional Practice Committee. Diagnosis and classification of diabetes: Standards of Care in Diabetes 2024. Diabetes Care. 2024;47(Suppl 1):S20-S42.", url: "https://pubmed.ncbi.nlm.nih.gov/38078589/" },
    ],
  },
  {
    slug: "bmi-and-bsa",
    name: "BMI and Body Surface Area (Mosteller)",
    description: "Body mass index with its weight class, body surface area by the Mosteller formula, and the weight that gives a chosen BMI.",
    category: "endocrinology",
    alsoIn: ["anatomy", "physiology", "pharmacology", "community-medicine"],
    keywords: ["bmi", "body mass index", "bsa", "body surface area", "mosteller", "obesity", "target weight"],
    kind: "equation",
    fields: [
      num("weight", "Weight", "weight", 2, 500),
      num("height", "Height", "height", 50, 250),
      num("target", "Target BMI", "bmi", 10, 60, { optional: true, hint: "Optional. Gives the weight that reaches it" }),
    ],
    compute: ({ weight, height, target }) => {
      const metres = height / 100;
      const bmi = round(weight / metres ** 2, 1);
      const bsa = round(Math.sqrt((height * weight) / MOSTELLER_DIVISOR), 2);
      const band = BMI_CLASSES.find((item) => bmi < item.below) ?? BMI_CLASSES[BMI_CLASSES.length - 1];
      const rows: [string, string][] = [["Body surface area (Mosteller)", `${bsa} m²`]];
      if (target !== undefined) {
        const goal = round(target * metres ** 2, 1);
        rows.push([`Weight at BMI ${target}`, `${goal} kg`], ["Difference from current weight", `${round(goal - weight, 1)} kg`]);
      }
      return {
        value: bmi,
        unit: "kg/m²",
        tone: band.tone,
        verdict: band.verdict,
        detail: "Standard WHO classes. For people of Asian descent, health risk starts at lower values: overweight from 23 and obesity from 25 kg/m².",
        rows,
      };
    },
    guide: {
      use: "Use it to classify weight for height, and to get the body surface area used for some drug doses and for cardiac index.",
      method: [
        "BMI = weight (kg) ÷ height (m) squared.",
        "BSA (m²) = square root of (height in cm × weight in kg ÷ 3600).",
        "Weight at a target BMI = target × height (m) squared.",
        "Classes: under 18.5, 18.5 to 24.9, 25 to 29.9, 30 to 34.9, 35 to 39.9, 40 or more.",
      ],
      cautions: [
        "BMI cannot tell fat from muscle. It overstates fat in muscular people and understates it in older adults who have lost muscle.",
        "Use it with waist size and the clinical picture. It should not decide treatment alone.",
        "For children use age and sex specific growth charts instead.",
      ],
    },
    references: [
      { text: "Gadzik J. 'How much should I weigh?' Quetelet's equation, upper weight limits, and BMI prime. Conn Med. 2006;70(2):81-88.", url: "https://pubmed.ncbi.nlm.nih.gov/16768059/" },
      { text: "Mosteller RD. Simplified calculation of body-surface area. N Engl J Med. 1987;317(17):1098.", url: "https://pubmed.ncbi.nlm.nih.gov/3657876/" },
      { text: "Rubino F, Cummings DE, Eckel RH, et al. Definition and diagnostic criteria of clinical obesity. Lancet Diabetes Endocrinol. 2025;13(3):221-262.", url: "https://pubmed.ncbi.nlm.nih.gov/39824205/" },
    ],
  },
  {
    slug: "body-roundness-index",
    name: "Body Roundness Index (BRI)",
    description: "Body shape index from waist and height that tracks visceral fat, with the mortality group it falls in.",
    category: "endocrinology",
    alsoIn: ["anatomy", "community-medicine", "medicine"],
    keywords: ["bri", "body roundness", "waist", "visceral fat", "obesity", "body shape"],
    kind: "equation",
    fields: [num("wc", "Waist circumference", "cm", 30, 250), num("ht", "Height", "height", 80, 250)],
    compute: ({ wc, ht }) => {
      const ratio = wc / (2 * Math.PI) / (0.5 * ht);
      if (ratio >= 1) return { value: "Check", tone: "caution", verdict: "Not possible: waist is too large for this height", detail: "The model needs the waist circle to fit inside the height. Recheck both measurements." };
      const bri = round(364.2 - 365.5 * Math.sqrt(1 - ratio ** 2), 2);
      const band = BRI_BANDS.find((item) => bri < item.below) ?? BRI_BANDS[BRI_BANDS.length - 1];
      return { value: bri, tone: band.tone, verdict: band.verdict, detail: band.detail };
    },
    guide: {
      use: "Use it at a health check as a shape-based measure of fat, especially around the abdomen, beside or instead of BMI.",
      method: [
        "Waist and height are in the same unit.",
        "Ratio = (waist ÷ 2π) ÷ (0.5 × height).",
        "BRI = 364.2 − 365.5 × square root of (1 − ratio squared).",
        "Groups: under 3.41, 3.41 to 4.44, 4.45 to 5.45, 5.46 to 6.90, 6.91 and over.",
      ],
      cautions: [
        "Mortality groups come from one US survey with a U-shaped link. Both very low and high values carried extra risk, so lower is not always better.",
        "Use the corrected formula given here. An early printing of the formula in the mortality paper contained an error.",
        "Population data do not predict the course of one person.",
      ],
    },
    references: [
      { text: "Thomas DM, Bredlau C, Bosy-Westphal A, et al. Relationships between body roundness with body fat and visceral adipose tissue emerging from a new geometrical model. Obesity. 2013;21(11):2264-2271.", url: "https://pubmed.ncbi.nlm.nih.gov/23519954/" },
      { text: "Zhang X, Ma N, Lin Q, et al. Body roundness index and all-cause mortality among US adults. JAMA Netw Open. 2024;7(6):e2415051.", url: "https://pubmed.ncbi.nlm.nih.gov/38837158/" },
    ],
  },
  {
    slug: "c-peptide-glucose-ratio",
    name: "C-Peptide to Glucose Ratio (CPR)",
    description: "Ratio of C-peptide to glucose after a meal or fasting, to judge remaining beta-cell insulin secretion in diabetes.",
    category: "endocrinology",
    alsoIn: ["biochemistry", "physiology", "pathology"],
    keywords: ["c-peptide", "cpr", "beta cell function", "insulin secretion", "type 1 diabetes", "insulin deficiency"],
    kind: "equation",
    fields: [
      pick("picker", "When the samples were taken", [["About 2 hours after a meal", 0], ["Fasting (8 to 12 hours)", 1]]),
      num("cpr", "Serum C-peptide", "ngPerMl", 0.01, 30, { hint: "If the lab reports pmol/L, divide by 331.1 to get ng/mL" }),
      num("glu", "Plasma glucose", "glucose", 20, 1500),
    ],
    compute: ({ picker, cpr, glu }) => {
      if (picker === 0) {
        const ratio = round((cpr / glu) * 100, 2);
        return ratio < 2
          ? { value: ratio, tone: "elevated", verdict: "Loss of beta-cell function", detail: "Insulin therapy is generally needed." }
          : { value: ratio, tone: "ok", verdict: "Beta-cell function preserved", detail: "Insulin is usually not needed for glycaemic control." };
      }
      const ratio = round((cpr * PMOL_PER_NG_ML_C_PEPTIDE) / glu, 2);
      const rows: [string, string][] = [["C-peptide", `${round(cpr * PMOL_PER_NG_ML_C_PEPTIDE, 0)} pmol/L`]];
      if (ratio < 2) return { value: ratio, tone: "alarm", verdict: "Insulin secretion deficit", detail: "Insulin therapy is generally needed.", rows };
      if (ratio <= 5) return { value: ratio, tone: "caution", verdict: "Impaired insulin secretion", detail: "Basal insulin together with other agents may be appropriate.", rows };
      return { value: ratio, tone: "ok", verdict: "Insulin secretion preserved", detail: "Insulin is usually not needed.", rows };
    },
    guide: {
      use: "Use it to separate insulin-deficient from insulin-producing diabetes and to help decide whether insulin is needed.",
      method: [
        "After a meal: C-peptide (ng/mL) ÷ glucose (mg/dL) × 100. Below 2 means loss of function.",
        "Fasting: C-peptide (pmol/L) ÷ glucose (mg/dL). Below 2 is a deficit, 2 to 5 impaired, above 5 preserved.",
        "Here the C-peptide is typed in ng/mL and changed to pmol/L for the fasting formula (× 331.1).",
      ],
      cautions: [
        "Avoid it when eGFR is below 60 mL/min/1.73 m². The kidney clears C-peptide, so levels read falsely high.",
        "Use the matching measurement state. The two cut-offs are not interchangeable.",
        "Treat the ratio as one input. It does not replace clinical judgement.",
      ],
    },
    references: [
      { text: "Saisho Y. Postprandial C-peptide to glucose ratio as a marker of β cell function: implication for the management of type 2 diabetes. Int J Mol Sci. 2016;17(5):744.", url: "https://pubmed.ncbi.nlm.nih.gov/27196896/" },
      { text: "Fritsche A. Insulin secretion capacity as a crucial feature to distinguish type 1 from type 2 diabetes. Exp Clin Endocrinol Diabetes. 2023;131(9):500-503.", url: "https://pubmed.ncbi.nlm.nih.gov/37308105/" },
    ],
  },
  {
    slug: "edmonton-obesity-staging-system",
    name: "Edmonton Obesity Staging System (EOSS)",
    description: "Stages obesity from 0 to 4 by health risk, symptoms and psychological effects instead of by weight alone.",
    category: "endocrinology",
    alsoIn: ["medicine", "surgery", "community-medicine"],
    keywords: ["eoss", "obesity staging", "edmonton", "bariatric", "obesity", "comorbidity"],
    kind: "scale",
    fields: [
      pick("q1", "Obesity-related risk factors", [
        ["None", 0],
        ["Borderline, such as borderline blood pressure or impaired fasting glucose", 1],
        ["Present and needing treatment, such as hypertension, type 2 diabetes or sleep apnoea", 2],
        ["Causing organ damage, such as heart attack, heart failure or diabetic complications", 3],
        ["Possibly end-stage disease", 4],
      ], { initial: 0 }),
      pick("q2", "Physical symptoms or limits", [
        ["None", 0],
        ["Mild, such as breathlessness on effort, aches or tiredness", 1],
        ["Moderate, some limit on daily activity", 2],
        ["Marked, unable to work or do routine tasks", 3],
        ["Severe, disabling", 4],
      ], { initial: 0 }),
      pick("q3", "Psychological symptoms", [
        ["None", 0],
        ["Mild, reduced well-being without effect on quality of life", 1],
        ["Moderate, such as depression, anxiety or an eating disorder, with early effect on quality of life", 2],
        ["Marked, such as major depression or suicidal thoughts", 3],
        ["Severe, disabling", 4],
      ], { initial: 0 }),
    ],
    compute: ({ q1, q2, q3 }) => {
      const stage = Math.max(q1, q2, q3);
      const stages: Outcome[] = [
        { value: "Stage 0", tone: "ok", verdict: "No obesity-related risk factors, symptoms or limits", detail: "Look for causes of weight gain and give lifestyle advice on diet and activity." },
        { value: "Stage 1", tone: "caution", verdict: "Subclinical risk factors, mild symptoms or mild limits", detail: "Look for other causes of the risk factors, step up lifestyle measures and monitor." },
        { value: "Stage 2", tone: "elevated", verdict: "Established obesity-related disease or moderate limits", detail: "Start obesity treatment, including medication where suitable, and monitor closely." },
        { value: "Stage 3", tone: "alarm", verdict: "Organ damage, marked symptoms or marked limits", detail: "Intensive obesity treatment, with surgery considered, is usually warranted." },
        { value: "Stage 4", tone: "alarm", verdict: "Severe, possibly end-stage disease or disability", detail: "Aggressive treatment as feasible, with palliative measures where needed." },
      ];
      return stages[stage];
    },
    guide: {
      use: "Use it next to BMI and waist size to judge how much harm obesity is already doing, and how firmly to treat.",
      method: ["Grade each of the three areas from 0 to 4.", "The stage is the highest grade among them.", "Match the stage to the treatment intensity suggested by the authors."],
      cautions: [
        "Grading rests on clinical judgement, so two clinicians can differ.",
        "It describes health impact, not the amount of fat. Use it with other assessments.",
        "Treatment advice is a proposal from the derivation paper, not a rule.",
      ],
    },
    references: [
      { text: "Sharma AM, Kushner RF. A proposed clinical staging system for obesity. Int J Obes (Lond). 2009;33(3):289-295.", url: "https://pubmed.ncbi.nlm.nih.gov/19188927/" },
      { text: "Atlantis E, Sahebolamri M, Cheema BS, Williams K. Usefulness of the Edmonton Obesity Staging System for stratifying the presence and severity of weight-related health problems: a rapid review. Obes Rev. 2020;21(11):e13120.", url: "https://pubmed.ncbi.nlm.nih.gov/32812345/" },
    ],
  },
  {
    slug: "fat-free-mass-janmahasatian",
    name: "Fat-Free Mass (Janmahasatian)",
    description: "Predicted fat-free (lean) body mass from weight and BMI, used to size doses of drugs that distribute in lean tissue.",
    category: "pharmacology",
    alsoIn: ["anesthesia", "critical-care", "physiology", "endocrinology"],
    keywords: ["fat free mass", "ffm", "lean body mass", "lean body weight", "dosing weight", "anaesthesia"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("wt", "Body weight", "weight", 20, 500),
      num("bmi", "BMI", "bmi", 10, 80),
    ],
    compute: ({ sex, wt, bmi }) => {
      const ffm = sex === 0 ? (9270 * wt) / (6680 + 216 * bmi) : (9270 * wt) / (8780 + 244 * bmi);
      return {
        value: round(ffm, 1),
        unit: "kg",
        tone: "info",
        verdict: "Predicted fat-free mass",
        detail: "Used as a dosing weight for some anaesthetic drugs.",
        rows: [["Share of body weight", `${round((ffm / wt) * 100, 0)}%`]],
      };
    },
    guide: {
      use: "Use it where a drug dose should follow lean tissue, as with some anaesthetic agents in people with obesity.",
      method: ["Men: FFM = 9270 × weight ÷ (6680 + 216 × BMI).", "Women: FFM = 9270 × weight ÷ (8780 + 244 × BMI).", "Weight in kg, BMI in kg/m²."],
      cautions: [
        "Lean body weight and fat-free mass are often used as if equal. They differ slightly, because lean weight keeps some essential lipid.",
        "Check that weight and BMI belong to the same measurement, as nothing here ties them together.",
        "Confirm the right dosing weight for each drug with pharmacy.",
      ],
    },
    references: [
      { text: "Janmahasatian S, Duffull SB, Ash S, Ward LC, Byrne NM, Green B. Quantification of lean bodyweight. Clin Pharmacokinet. 2005;44(10):1051-1065.", url: "https://pubmed.ncbi.nlm.nih.gov/16176118/" },
      { text: "La Colla L, Albertin A, La Colla G, et al. Predictive performance of the 'Minto' remifentanil pharmacokinetic parameter set in morbidly obese patients ensuing from a new method for calculating lean body mass. Clin Pharmacokinet. 2010;49(2):131-139.", url: "https://pubmed.ncbi.nlm.nih.gov/20067337/" },
    ],
  },
  {
    slug: "glucose-infusion-rate",
    name: "Glucose Infusion Rate (GIR)",
    description: "Glucose delivered by an intravenous dextrose infusion in mg/kg/min, mostly for newborns and infants.",
    category: "pediatrics",
    alsoIn: ["endocrinology", "pharmacology", "critical-care", "biochemistry"],
    keywords: ["gir", "glucose infusion rate", "dextrose", "neonatal hypoglycaemia", "hypoglycemia", "parenteral nutrition"],
    kind: "equation",
    fields: [
      num("dex_concentration", "Dextrose concentration", "percent", 1, 70, { hint: "Percent: D10 is 10" }),
      num("infusion_rate", "Infusion rate", "mLPerHour", 0.1, 1000),
      num("wt", "Weight", "weightG", 300, 200000, { hint: "In grams, or switch the unit to kg" }),
    ],
    compute: ({ dex_concentration, infusion_rate, wt }) => {
      const gir = round((dex_concentration * 10 * infusion_rate) / ((wt / 1000) * 60), 1);
      if (gir < 4) return { value: gir, unit: "mg/kg/min", tone: "caution", verdict: "Below the usual target for term infants", detail: "Low delivery can leave a newborn hypoglycaemic. Check the glucose." };
      if (gir <= 6) return { value: gir, unit: "mg/kg/min", tone: "ok", verdict: "Within the usual term infant target (4 to 6)" };
      if (gir <= 8) return { value: gir, unit: "mg/kg/min", tone: "ok", verdict: "Within the usual preterm infant target (6 to 8)", detail: "Above the usual term range, so check the glucose for excess." };
      return { value: gir, unit: "mg/kg/min", tone: "caution", verdict: "Above both usual targets", detail: "Avoid lasting hyperglycaemia. If low glucose persists at this rate, look for a cause." };
    },
    guide: {
      use: "Use it to check how much glucose a drip gives a baby or child who cannot feed, or who has a condition that makes glucose unstable.",
      method: ["Dextrose (g per 100 mL) × 10 gives mg per mL.", "GIR = mg per mL × rate (mL/h) ÷ (weight in kg × 60).", "Equivalent shortcut: percent × rate ÷ (6 × weight)."],
      cautions: [
        "Targets quoted are 4 to 6 mg/kg/min for term and 6 to 8 for preterm infants. Local protocols differ.",
        "Persistent low glucose needs a work-up for its cause, not just a higher rate.",
        "Count all dextrose sources, including flushes and drug diluents.",
      ],
    },
    references: [
      { text: "Guenst JM, Nelson LD. Predictors of total parenteral nutrition-induced lipogenesis. Chest. 1994;105(2):553-559.", url: "https://pubmed.ncbi.nlm.nih.gov/8306762/" },
    ],
  },
  {
    slug: "ideal-and-adjusted-body-weight",
    name: "Ideal and Adjusted Body Weight (Devine)",
    description: "Ideal body weight by the Devine formula and adjusted body weight for patients who weigh well above it.",
    category: "pharmacology",
    alsoIn: ["critical-care", "pulmonology", "endocrinology", "medicine"],
    keywords: ["ibw", "ideal body weight", "adjusted body weight", "devine", "dosing weight", "tidal volume"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      num("height", "Height", "height", 100, 250),
      num("weight", "Actual body weight", "weight", 2, 500, { optional: true, hint: "Optional, for the adjusted weight" }),
    ],
    compute: ({ sex, height, weight }) => {
      const inches = height / CM_PER_INCH;
      const base = sex === 1 ? 45.5 : 50;
      const ibw = round(base + 2.3 * (inches - 60), 1);
      const short = inches < 60 ? "This formula is meant for people 5 feet (152 cm) or taller, so treat the figure with care. " : "";
      if (weight === undefined) return { value: ibw, unit: "kg", tone: "info", verdict: "Ideal body weight", detail: `${short}Add the actual weight to get the adjusted weight.` };
      if (weight <= ibw) return { value: ibw, unit: "kg", tone: "info", verdict: "Ideal body weight", detail: `${short}Actual weight is at or below ideal, so no adjustment applies.`, rows: [["Actual weight as share of ideal", `${round((weight / ibw) * 100, 0)}%`]] };
      const adjusted = round(ibw + 0.4 * (weight - ibw), 1);
      return {
        value: ibw,
        unit: "kg",
        tone: "info",
        verdict: "Ideal body weight, with adjusted weight below",
        detail: `${short}Adjusted body weight is used for some drugs in obesity.`,
        rows: [["Adjusted body weight", `${adjusted} kg`], ["Actual weight as share of ideal", `${round((weight / ibw) * 100, 0)}%`]],
      };
    },
    guide: {
      use: "Use it for weight-based doses, ventilator tidal volumes and nutrition targets, and for dosing in obesity.",
      method: [
        "Men: IBW (kg) = 50 + 2.3 × (height in inches − 60).",
        "Women: IBW (kg) = 45.5 + 2.3 × (height in inches − 60).",
        "Adjusted weight = IBW + 0.4 × (actual weight − IBW), when actual weight is above IBW.",
      ],
      cautions: [
        "Several ideal-weight formulas exist and none is exact. Your hospital may prefer another.",
        "Below 5 feet the formula runs low. Some centres subtract 2 to 5 lb per inch under 60 inches.",
        "Some drugs use ideal weight, some actual, some adjusted. Confirm with pharmacy.",
      ],
    },
    references: [
      { text: "Devine BJ. Gentamicin therapy. Drug Intell Clin Pharm. 1974;8:650-655.", url: "https://journals.sagepub.com/doi/10.1177/106002807400801104" },
      { text: "Pai MP, Paloucek FP. The origin of the 'ideal' body weight equations. Ann Pharmacother. 2000;34(9):1066-1069.", url: "https://pubmed.ncbi.nlm.nih.gov/10981254/" },
    ],
  },
  {
    slug: "must-malnutrition-screening",
    name: "Malnutrition Universal Screening Tool (MUST)",
    description: "Three-step adult screen for malnutrition risk from BMI, recent weight loss and acute illness, with the BAPEN care level.",
    category: "medicine",
    alsoIn: ["endocrinology", "community-medicine", "surgery", "gastroenterology"],
    keywords: ["must", "malnutrition", "bapen", "nutrition screening", "weight loss", "dietitian"],
    kind: "score",
    fields: [
      pick("bmi", "Body mass index", [["Above 20 kg/m²", 0], ["18.5 to 20 kg/m²", 1], ["Below 18.5 kg/m²", 2]], { initial: 0 }),
      pick("unplanned", "Unplanned weight loss in the past 3 to 6 months", [["Under 5%", 0], ["5 to 10%", 1], ["Over 10%", 2]], { initial: 0 }),
      yes("acute", "Acutely ill, with no food intake for over 5 days, or likely to have none", 2),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "Routine care. Screen again at the usual interval: weekly in hospital, monthly in care homes, yearly in well outpatients." },
      { upTo: 1, tone: "caution", verdict: "Medium risk", detail: "Observe and record intake for 3 days. If intake is poor, improve it and screen again." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "Treat unless it brings no benefit, such as near the end of life. Refer to a dietitian, increase intake and monitor more often." },
    ],
    guide: {
      use: "Use it to screen adults in hospital, care homes or the community, and to choose how closely to act.",
      method: ["BMI: above 20 is 0, 18.5 to 20 is 1, below 18.5 is 2.", "Weight loss: under 5% is 0, 5 to 10% is 1, over 10% is 2.", "Acute illness with no intake over 5 days adds 2.", "Total 0 low, 1 medium, 2 or more high."],
      cautions: [
        "If height cannot be measured, use a reliable recent or reported height, or estimate it from ulna length, knee height or demispan.",
        "Where neither height nor weight is available, use mid-upper arm circumference in place of BMI.",
        "Staff need training to score it and to act on the result.",
      ],
    },
    references: [
      { text: "Elia M. Screening for malnutrition: a multidisciplinary responsibility. Development and use of the Malnutrition Universal Screening Tool (MUST) for adults. Redditch: BAPEN; 2003.", url: "https://www.bapen.org.uk/pdfs/must/must-report.pdf" },
      { text: "Stratton RJ, Hackston A, Longmore D, et al. Malnutrition in hospital outpatients and inpatients: prevalence, concurrent validity and ease of use of the MUST for adults. Br J Nutr. 2004;92(5):799-808.", url: "https://pubmed.ncbi.nlm.nih.gov/15533269/" },
    ],
  },
  {
    slug: "mets-ir",
    name: "Metabolic Score for Insulin Resistance (METS-IR)",
    description: "Insulin resistance index from fasting glucose, triglycerides, HDL and BMI, flagging higher risk of future type 2 diabetes.",
    category: "endocrinology",
    alsoIn: ["biochemistry", "cardiology", "community-medicine", "medicine"],
    keywords: ["mets-ir", "insulin resistance", "type 2 diabetes", "metabolic score", "triglycerides", "hdl"],
    kind: "equation",
    fields: [
      num("fglu", "Fasting glucose", "glucose", 40, 600),
      num("tg", "Triglycerides", "triglycerides", 20, 3000),
      num("bmi", "BMI", "bmi", 10, 80),
      num("hdlc", "HDL cholesterol", "cholesterol", 5, 150),
    ],
    compute: ({ fglu, tg, bmi, hdlc }) => {
      const score = round((Math.log(2 * fglu + tg) * bmi) / Math.log(hdlc), 2);
      return score > 50.39
        ? { value: score, tone: "elevated", verdict: "Higher risk of developing type 2 diabetes", detail: "Above the 50.39 cut-off from the derivation study. Prevention through diet and activity is worthwhile." }
        : { value: score, tone: "ok", verdict: "Lower risk of developing type 2 diabetes", detail: "At or below the 50.39 cut-off from the derivation study." };
    },
    guide: {
      use: "Use it in primary care to estimate insulin resistance from routine tests, when clamp or insulin assays are not available.",
      method: ["Glucose, triglycerides and HDL in mg/dL, BMI in kg/m².", "METS-IR = ln(2 × glucose + triglycerides) × BMI ÷ ln(HDL).", "Above 50.39 marks higher risk of type 2 diabetes."],
      cautions: [
        "The cut-off came from Mexican adults. Other studies use different cut-offs, and other ethnic groups need more data.",
        "It estimates risk and does not diagnose diabetes. Use HbA1c or glucose to diagnose.",
        "Fasting samples are needed for glucose and triglycerides.",
      ],
    },
    references: [
      { text: "Bello-Chavolla OY, Almeda-Valdes P, Gomez-Velasco D, et al. METS-IR, a novel score to evaluate insulin sensitivity, is predictive of visceral adiposity and incident type 2 diabetes. Eur J Endocrinol. 2018;178(5):533-544.", url: "https://pubmed.ncbi.nlm.nih.gov/29535168/" },
      { text: "Bello-Chavolla OY, Antonio-Villa NE, Vargas-Vazquez A, et al. Prediction of incident hypertension and arterial stiffness using METS-IR. J Clin Hypertens. 2019;21(8):1063-1070.", url: "https://pubmed.ncbi.nlm.nih.gov/31318156/" },
    ],
  },
];

export default calcs;
