/** Rheumatology, throat, HIV-risk, trauma and bowel scores. */
import { heading, num, pick, round, yes } from "../kit";
import type { Calc, Field, Tone } from "../types";

/** Global health on a 0 to 10 scale in half steps, as a patient or doctor marks it on a line. */
const GLOBAL_STEPS: [string, number][] = Array.from({ length: 21 }, (_, i): [string, number] => {
  const value = i / 2;
  const text = value.toFixed(1);
  return [value === 0 ? `${text} (very well)` : value === 10 ? `${text} (very poor)` : text, value];
});

const DAS28_NOTE = "Joint counts cover 28 joints only: shoulders, elbows, wrists, hand joints and knees. Feet and ankles are not counted.";
const DAS28_METHOD_TAIL = "Remission is under 2.6. Low runs from 2.6 up to 3.2, moderate from 3.2 to 5.1, and high is anything above 5.1.";
const DAS28_ORIGIN = "van der Heijde DM, van 't Hof MA, van Riel PL, et al. Ann Rheum Dis. 1990;49(11):916-920.";
const DAS28_ORIGIN_URL = "https://pubmed.ncbi.nlm.nih.gov/2256738/";

function das28Outcome(score: number): { tone: Tone; verdict: string } {
  if (score < 2.6) return { tone: "ok", verdict: "Remission" };
  if (score < 3.2) return { tone: "caution", verdict: "Low disease activity" };
  if (score <= 5.1) return { tone: "elevated", verdict: "Moderate disease activity" };
  return { tone: "alarm", verdict: "High disease activity" };
}

// 5-year CKD rate by score 0 to 8, then 9 or more.
const CKD_TDF_USERS = ["1.4", "2.2", "3.6", "5.3", "7.6", "8.6", "10.9", "13.1", "19.4", "21.4"] as const;
const CKD_TDF_NON_USERS = ["0.5", "0.3", "1.5", "1.9", "2.7", "4.1", "5.1", "8.7", "11.0", "16.4"] as const;

const ITAS_SITES: { parent: string; title: string; items: [id: string, label: string][] }[] = [
  {
    parent: "bruits",
    title: "Where are the bruits?",
    items: [
      ["carotidright", "Carotid bruit, right"],
      ["carotidleft", "Carotid bruit, left"],
      ["subright", "Subclavian bruit, right"],
      ["subleft", "Subclavian bruit, left"],
      ["renalright", "Renal bruit, right"],
      ["renalleft", "Renal bruit, left"],
    ],
  },
  { parent: "pulse", title: "Pulse difference confirmed", items: [["ineq", "Blood pressure also differs by more than 10 mmHg"]] },
  {
    parent: "nlop",
    title: "Which pulses are newly lost?",
    items: [
      ["cpr", "Carotid, right"],
      ["cpl", "Carotid, left"],
      ["spr", "Subclavian, right"],
      ["spl", "Subclavian, left"],
      ["bpr", "Brachial, right"],
      ["bpl", "Brachial, left"],
      ["rpr", "Radial, right"],
      ["rpl", "Radial, left"],
      ["fpr", "Femoral, right"],
      ["fpl", "Femoral, left"],
      ["ppr", "Popliteal, right"],
      ["ppl", "Popliteal, left"],
      ["ptpr", "Posterior tibial, right"],
      ["ptpl", "Posterior tibial, left"],
      ["dppr", "Dorsalis pedis, right"],
      ["dppl", "Dorsalis pedis, left"],
    ],
  },
  {
    parent: "claud",
    title: "Where is the claudication?",
    items: [
      ["arm", "Arm"],
      ["leg", "Leg"],
    ],
  },
];

/** Sub-questions that appear once their parent finding is ticked (a parent that scores 2). */
function itasSubFields(): Field[] {
  return ITAS_SITES.flatMap(({ parent, title, items }) => [
    heading(title, { when: (v) => v[parent] === 2 }),
    ...items.map(([id, label]) => yes(id, label, 1, { when: (v) => v[parent] === 2 })),
  ]);
}

const calcs: Calc[] = [
  {
    slug: "caspar-criteria",
    name: "CASPAR Criteria for Psoriatic Arthritis",
    description: "Classifies psoriatic arthritis in a patient who already has joint, spine or enthesis inflammation, using the CASPAR points.",
    category: "rheumatology",
    alsoIn: ["medicine", "dermatology", "orthopedics"],
    keywords: ["caspar", "psoriatic arthritis", "psa", "psoriasis", "dactylitis", "classification"],
    kind: "criteria",
    fields: [
      yes("articulardisease", "Inflammatory disease of joints, spine or entheses", 1, {
        initial: undefined,
        hint: "Must be present before the points below are counted",
      }),
      pick(
        "one",
        "Psoriasis",
        [
          ["None", 0],
          ["Past psoriasis, or a first- or second-degree relative with it", 1],
          ["Psoriasis today, as judged by a rheumatologist or dermatologist", 2],
        ],
        { initial: 0, hint: "Choose the option with the most points", when: (v) => v.articulardisease === 1 },
      ),
      yes("two", "Typical psoriatic nail changes", 1, { hint: "Onycholysis, pitting or thickening under the nail", when: (v) => v.articulardisease === 1 }),
      yes("three", "Rheumatoid factor negative", 1, { hint: "Any method except latex; ELISA or nephelometry preferred", when: (v) => v.articulardisease === 1 }),
      yes("four", "Dactylitis, now or recorded in the past by a rheumatologist", 1, { hint: "Whole finger or toe swollen", when: (v) => v.articulardisease === 1 }),
      yes("five", "New bone formation near a joint on hand or foot x-ray", 1, {
        hint: "Fluffy ossification at joint margins, not osteophytes",
        when: (v) => v.articulardisease === 1,
      }),
    ],
    compute: ({ articulardisease, one, two, three, four, five }) => {
      if (articulardisease === 0) {
        return { value: "Not classifiable", tone: "info", verdict: "The criteria apply only when inflammatory joint, spine or entheseal disease is present" };
      }
      const points = one + two + three + four + five;
      const rows: [string, string][] = [["Points", `${points} (3 needed)`]];
      return points >= 3
        ? { value: "Meets criteria", tone: "alarm", verdict: "Classified as psoriatic arthritis", detail: "Three or more points with inflammatory articular disease.", rows }
        : { value: "Does not meet criteria", tone: "ok", verdict: "Fewer than 3 points", detail: "Psoriatic arthritis is not classified, but it is not excluded in an individual patient.", rows };
    },
    guide: {
      use: "Use it for a patient with inflammatory arthritis, enthesitis or spondylitis when psoriatic arthritis is one of the options.",
      method: [
        "Inflammatory articular disease must be present.",
        "Psoriasis: 2 points if current, 1 if past or in the family.",
        "1 point each: nail changes, negative rheumatoid factor, dactylitis, juxta-articular new bone.",
        "3 or more points: classified as psoriatic arthritis.",
      ],
      cautions: [
        "These are classification criteria for studies. They support, but do not replace, clinical diagnosis.",
        "Psoriatic arthritis can be classified without any skin psoriasis.",
        "Do not apply them when there is no sign of inflammatory musculoskeletal disease.",
      ],
    },
    references: [
      { text: "Taylor W, Gladman D, Helliwell P, et al. Arthritis Rheum. 2006;54(8):2665-2673.", url: "https://pubmed.ncbi.nlm.nih.gov/16871531/" },
      { text: "Helliwell PS, Taylor WJ. Ann Rheum Dis. 2005;64(Suppl 2):ii3-ii8." },
    ],
  },
  {
    slug: "centor-score",
    name: "Centor Score (McIsaac Modified) for Sore Throat",
    description: "Estimates the chance that a recent sore throat is streptococcal and suggests whether to test, using age and four findings.",
    category: "ent",
    alsoIn: ["microbiology", "pediatrics", "medicine", "community-medicine"],
    keywords: ["centor", "mcisaac", "strep throat", "pharyngitis", "group a streptococcus", "sore throat"],
    kind: "score",
    fields: [
      pick("age_range", "Age", [["3 to 14 years", 1], ["15 to 44 years", 0], ["45 years or older", -1]]),
      yes("exudate_swelling", "Tonsillar exudate or swelling"),
      yes("lymph_nodes", "Tender or swollen front neck glands"),
      yes("fever", "Temperature above 38 °C (100.4 °F)"),
      pick("cough", "Cough", [["Cough present", 0], ["Cough absent", 1]]),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Strep unlikely: about 1 to 2.5%", detail: "No testing or antibiotics needed." },
      { upTo: 1, tone: "ok", verdict: "Strep unlikely: about 5 to 10%", detail: "No testing or antibiotics needed." },
      { upTo: 2, tone: "caution", verdict: "About 11 to 17% chance of strep", detail: "Rapid antigen test or culture is optional." },
      { upTo: 3, tone: "elevated", verdict: "About 28 to 35% chance of strep", detail: "Consider a rapid antigen test or culture." },
      { upTo: Infinity, tone: "alarm", verdict: "About 51 to 53% chance of strep", detail: "Test with rapid antigen or culture. Empiric antibiotics may be reasonable in some settings." },
    ],
    guide: {
      use: "Use it for a sore throat of three days or less to decide who needs a strep test.",
      method: [
        "Age 3 to 14: +1. Age 15 to 44: 0. Age 45 or more: -1.",
        "+1 each for tonsillar exudate or swelling, tender front neck nodes, and fever above 38 °C.",
        "+1 when there is no cough.",
        "Total ranges from -1 to 5.",
      ],
      cautions: [
        "Most sore throats are viral. Current guidance advises treating only after a positive test.",
        "Group A strep is rare under 3 years, so the score does not suit infants and toddlers.",
        "Percentages are from clinic populations and vary with local strep prevalence.",
      ],
    },
    references: [
      { text: "McIsaac WJ, White D, Tannenbaum D, Low DE. CMAJ. 1998;158(1):75-83.", url: "https://pubmed.ncbi.nlm.nih.gov/9475915/" },
      { text: "Centor RM, Witherspoon JM, Dalton HP, Brody CE, Link K. Med Decis Making. 1981;1(3):239-246.", url: "https://pubmed.ncbi.nlm.nih.gov/6763125/" },
      { text: "McIsaac WJ, Kellner JD, Aufricht P, Vanjaka A, Low DE. JAMA. 2004;291(13):1587-1595." },
    ],
  },
  {
    slug: "hiv-ckd-risk-score",
    name: "CKD Risk Score in HIV-positive Patients (Tenofovir)",
    description: "Five-year chance of chronic kidney disease in a man living with HIV, shown for tenofovir users and non-users.",
    category: "nephrology",
    alsoIn: ["medicine", "pharmacology", "microbiology"],
    keywords: ["hiv", "ckd", "tenofovir", "tdf", "kidney risk", "chronic kidney disease"],
    kind: "score",
    fields: [
      pick("age", "Age", [["19 to 39 years", 0], ["40 to 49 years", 2], ["50 to 59 years", 4], ["60 to 90 years", 6]]),
      yes("gluc", "Glucose above 140 mg/dL (7.77 mmol/L)", 2),
      yes("sbp", "Systolic blood pressure above 140 mmHg", 1),
      yes("htn", "Hypertension", 2),
      yes("tg", "Triglycerides above 200 mg/dL (2.26 mmol/L)", 1),
      yes("proturia", "Proteinuria", 2),
      yes("cd4", "CD4 count below 200 cells/µL", 1),
      heading("Tenofovir (TDF)"),
      yes("tenofovir", "Takes or has taken tenofovir", 1, { optional: true, initial: undefined, hint: "Leave unanswered to see both columns" }),
    ],
    compute: ({ age, gluc, sbp, htn, tg, proturia, cd4, tenofovir }) => {
      const score = age + gluc + sbp + htn + tg + proturia + cd4;
      const index = Math.min(score, 9);
      const users = CKD_TDF_USERS[index];
      const nonUsers = CKD_TDF_NON_USERS[index];
      const label = score >= 9 ? "9 or more" : String(score);
      const rows: [string, string][] = [
        [`Tenofovir users, score ${label}`, `${users}% in 5 years`],
        [`Tenofovir non-users, score ${label}`, `${nonUsers}% in 5 years`],
      ];
      const chosen = tenofovir === undefined ? "Both columns are shown below." : tenofovir === 1 ? `With tenofovir: ${users}% over 5 years.` : `Without tenofovir: ${nonUsers}% over 5 years.`;
      const [tone, verdict]: [Tone, string] = score === 0 ? ["ok", "Low risk"] : score >= 9 ? ["alarm", "High risk"] : ["caution", "Between low and high risk"];
      return { value: score, unit: "points", tone, verdict, detail: chosen, rows };
    },
    guide: {
      use: "Use it before choosing or continuing tenofovir in a man with HIV, to see whether his baseline kidney risk is low or high.",
      method: [
        "Age: 0 (19 to 39), 2 (40 to 49), 4 (50 to 59), 6 (60 to 90).",
        "Glucose, proteinuria, hypertension: 2 points each. Systolic BP, triglycerides, low CD4: 1 point each.",
        "Add the points, then read the 5-year rate for users or non-users.",
      ],
      cautions: [
        "Built in a US cohort of male veterans only. Women were not studied.",
        "The cohort was healthier than average, with little diabetes or hypertension, so high-risk groups are under-represented.",
        "Rates are population averages with wide confidence intervals.",
      ],
    },
    references: [{ text: "Scherzer R, Gandhi M, Estrella MM, et al. AIDS. 2014;28(9):1289-1295.", url: "https://journals.lww.com/aidsonline/Abstract/2014/06010/A_chronic_kidney_disease_risk_score_to_determine.6.aspx" }],
  },
  {
    slug: "cdai-score",
    name: "Clinical Disease Activity Index (CDAI) for Rheumatoid Arthritis",
    description: "Rheumatoid arthritis activity from joint counts and two global ratings, with no blood test needed.",
    category: "rheumatology",
    alsoIn: ["medicine", "orthopedics"],
    keywords: ["cdai", "rheumatoid arthritis", "disease activity", "remission", "joint count", "treat to target"],
    kind: "equation",
    fields: [
      num("tender", "Tender joint count", "none", 0, 28, { hint: "Out of 28 joints" }),
      num("swollen", "Swollen joint count", "none", 0, 28, { hint: "Out of 28 joints" }),
      pick("pt", "Patient global assessment of disease activity", GLOBAL_STEPS, { hint: "0 is very well, 10 is very poor" }),
      pick("md", "Clinician global assessment of disease activity", GLOBAL_STEPS, { hint: "0 is very well, 10 is very poor" }),
    ],
    compute: ({ tender, swollen, pt, md }) => {
      const score = round(tender + swollen + pt + md, 1);
      if (score <= 2.8) return { value: score, tone: "ok", verdict: "Remission" };
      if (score <= 10) return { value: score, tone: "caution", verdict: "Low disease activity" };
      if (score <= 22) return { value: score, tone: "elevated", verdict: "Moderate disease activity" };
      return { value: score, tone: "alarm", verdict: "High disease activity" };
    },
    guide: {
      use: "Use it at every visit of a patient with rheumatoid arthritis, including after a change of treatment.",
      method: [
        "CDAI = tender joints + swollen joints + patient global + clinician global.",
        "Joint counts are out of 28. Each global rating is 0 to 10.",
        "2.8 or less is remission, above 2.8 to 10 low, above 10 to 22 moderate, above 22 high.",
      ],
      cautions: ["Joint counts differ between examiners, so trend the score with the same assessor where possible.", "It has no blood markers, so it will not reflect inflammation that the joints do not show."],
    },
    references: [
      { text: "Aletaha D, Nell VPK, Stamm T, et al. Arthritis Res Ther. 2005;7(4):R796-R806.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1175030/" },
      { text: "Smolen JS, Breedveld FC, Schiff MH, et al. Rheumatology (Oxford). 2003;42(2):244-257." },
    ],
  },
  {
    slug: "denver-hiv-risk-score",
    name: "Denver HIV Risk Score",
    description: "Estimates the chance of an undiagnosed HIV infection in a patient aged 13 or more, to target screening.",
    category: "medicine",
    alsoIn: ["community-medicine", "microbiology"],
    keywords: ["denver hiv", "hiv screening", "undiagnosed hiv", "risk score", "emergency department"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 22", 0], ["22 to 25", 4], ["26 to 32", 10], ["33 to 46", 12], ["47 to 54", 10], ["55 to 60", 4], ["Over 60", 0]]),
      pick("gender", "Sex", [["Female", 0], ["Male", 21]]),
      heading("Sexual practices", { hint: "Tick every one that applies" }),
      yes("sex_with_male", "Sex with a male partner", 22),
      yes("receptive_anal", "Receptive anal intercourse", 8),
      yes("vaginal", "Vaginal intercourse", -10),
      heading("Other history"),
      yes("injection_drug_use", "Injection drug use", 9),
      yes("past_hiv_test", "Has had an HIV test before", -4),
      pick("race", "Race or ethnicity (optional)", [["Black", 9], ["Hispanic", 3], ["White", 0], ["Another group", 0]], {
        optional: true,
        hint: "May or may not improve the estimate. Leave blank to skip",
      }),
    ],
    bands: [
      { upTo: 19, tone: "ok", verdict: "Very low risk", detail: "About 0.31% of similar patients had undiagnosed HIV." },
      { upTo: 29, tone: "ok", verdict: "Low risk", detail: "About 0.41% of similar patients had undiagnosed HIV." },
      { upTo: 39, tone: "caution", verdict: "Moderate risk", detail: "About 0.99% of similar patients had undiagnosed HIV. Offer an HIV test." },
      { upTo: 49, tone: "elevated", verdict: "High risk", detail: "About 1.59% of similar patients had undiagnosed HIV. Offer an HIV test." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "About 3.59% of similar patients had undiagnosed HIV. Offer an HIV test." },
    ],
    guide: {
      use: "Use it to decide who to offer an HIV test in clinics and emergency departments, where universal screening is not done.",
      method: [
        "Add points for age, sex, each sexual practice, injection drug use and earlier testing.",
        "Past testing and vaginal intercourse lower the score. Race is optional.",
        "Under 20 is very low, 20 to 29 low, 30 to 39 moderate, 40 to 49 high, 50 or more very high.",
      ],
      cautions: [
        "A low score does not rule out HIV. Many guidelines advise testing everyone.",
        "Built in US health care settings. Prevalence elsewhere may differ.",
        "The original model counts each practice separately, so tick all that apply.",
      ],
    },
    references: [
      { text: "Haukoos JS, Lyons MS, Lindsell CJ, et al. Am J Epidemiol. 2012;175(8):838-846.", url: "https://academic.oup.com/aje/article/175/8/838/202955" },
      { text: "Haukoos JS, Hopkins E, Bender B, et al. Ann Emerg Med. 2013;61(3):353-361." },
    ],
  },
  {
    slug: "das28-crp",
    name: "DAS28-CRP for Rheumatoid Arthritis",
    description: "Rheumatoid arthritis activity score from joint counts, C-reactive protein and a global health rating.",
    category: "rheumatology",
    alsoIn: ["medicine", "orthopedics", "biochemistry"],
    keywords: ["das28", "das28-crp", "rheumatoid arthritis", "crp", "disease activity", "remission"],
    kind: "equation",
    fields: [
      num("tender", "Tender joint count", "none", 0, 28, { hint: "Out of 28 joints" }),
      num("swollen", "Swollen joint count", "none", 0, 28, { hint: "Out of 28 joints" }),
      num("crp", "C-reactive protein", "crp", 0, 500),
      pick("pga", "Patient global health", GLOBAL_STEPS, { hint: "Mark on a 0 to 10 cm line: 0 very well, 10 very poor" }),
    ],
    compute: ({ tender, swollen, crp, pga }) => {
      const score = round(0.56 * Math.sqrt(tender) + 0.28 * Math.sqrt(swollen) + 0.36 * Math.log(crp + 1) + 0.014 * (pga * 10) + 0.96, 2);
      return { value: score, ...das28Outcome(score) };
    },
    guide: {
      use: "Use it to follow rheumatoid arthritis activity and to aim treatment at remission.",
      method: [
        "DAS28-CRP = 0.56 × √tender + 0.28 × √swollen + 0.36 × ln(CRP in mg/L + 1) + 0.014 × global health (0 to 100) + 0.96",
        "Global health is the 0 to 10 cm mark multiplied by 10.",
        DAS28_METHOD_TAIL,
      ],
      cautions: [
        DAS28_NOTE,
        "Some groups suggest lower cut-offs for the CRP version. The thresholds here are the classic ones.",
        "Change in score is read with EULAR response: an improvement over 1.2 is good if the new score is 3.2 or less, otherwise moderate.",
      ],
    },
    references: [
      { text: DAS28_ORIGIN, url: DAS28_ORIGIN_URL },
      { text: "Wells G, Becker JC, Teng J, et al. Ann Rheum Dis. 2009;68(6):954-960." },
    ],
  },
  {
    slug: "das28-esr",
    name: "DAS28-ESR for Rheumatoid Arthritis",
    description: "Rheumatoid arthritis activity score from joint counts, ESR and a global health rating.",
    category: "rheumatology",
    alsoIn: ["medicine", "orthopedics", "pathology"],
    keywords: ["das28", "das28-esr", "rheumatoid arthritis", "esr", "disease activity", "remission"],
    kind: "equation",
    fields: [
      num("tender", "Tender joint count", "none", 0, 28, { hint: "Out of 28 joints" }),
      num("swollen", "Swollen joint count", "none", 0, 28, { hint: "Out of 28 joints" }),
      num("esr", "Erythrocyte sedimentation rate", "esr", 1, 150),
      pick("pga", "Patient global health", GLOBAL_STEPS, { hint: "Mark on a 0 to 10 cm line: 0 very well, 10 very poor" }),
    ],
    compute: ({ tender, swollen, esr, pga }) => {
      const score = round(0.56 * Math.sqrt(tender) + 0.28 * Math.sqrt(swollen) + 0.7 * Math.log(esr) + 0.014 * (pga * 10), 2);
      return { value: score, ...das28Outcome(score) };
    },
    guide: {
      use: "Use it to follow rheumatoid arthritis activity and to aim treatment at remission.",
      method: [
        "DAS28-ESR = 0.56 × √tender + 0.28 × √swollen + 0.70 × ln(ESR) + 0.014 × global health (0 to 100)",
        "Global health is the 0 to 10 cm mark multiplied by 10.",
        DAS28_METHOD_TAIL,
      ],
      cautions: [
        DAS28_NOTE,
        "ESR rises with age, anaemia and renal disease, which can push the score up without more joint activity.",
        "Change in score is read with EULAR response: an improvement over 1.2 is good if the new score is 3.2 or less, otherwise moderate.",
      ],
    },
    references: [
      { text: DAS28_ORIGIN, url: DAS28_ORIGIN_URL },
      { text: "Prevoo ML, van 't Hof MA, Kuper HH, et al. Arthritis Rheum. 1995;38(1):44-48." },
    ],
  },
  {
    slug: "euromacs-rhf-score",
    name: "EUROMACS-RHF Score",
    description: "Before LVAD implantation, estimates the risk of early right heart failure from five bedside and haemodynamic factors.",
    category: "cardiology",
    alsoIn: ["critical-care", "surgery", "physiology"],
    keywords: ["euromacs", "lvad", "right heart failure", "rhf", "intermacs", "mechanical circulatory support"],
    kind: "score",
    fields: [
      yes("ra", "Right atrial to wedge pressure ratio above 0.54", 2),
      yes("hem", "Haemoglobin 10 g/dL or lower", 1),
      yes("iv", "More than one intravenous inotrope", 2.5),
      yes("iclass", "INTERMACS profile 1 to 3", 2, { hint: "1 critical shock, 2 declining on inotropes, 3 stable but dependent on inotropes" }),
      yes("rv", "Severe right ventricular dysfunction", 2, { hint: "Semi-quantitative echo assessment" }),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk of right heart failure" },
      { upTo: 4, tone: "elevated", verdict: "Intermediate risk of right heart failure" },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of right heart failure", detail: "Plan closer monitoring and right ventricular support options, and discuss a biventricular device." },
    ],
    guide: {
      use: "Use it in the work-up for a continuous-flow LVAD to flag patients who may need right ventricular support.",
      method: ["Right atrial to wedge ratio above 0.54: 2. Haemoglobin 10 g/dL or less: 1.", "Multiple IV inotropes: 2.5. INTERMACS 1 to 3: 2. Severe RV dysfunction: 2.", "0 to 2 is low, 2.5 to 4 intermediate, 4.5 to 9.5 high."],
      cautions: [
        "Built on a European registry that was mostly white and male.",
        "Early right heart failure meant right-sided support, 14 or more days of inotropes or 48 or more hours of nitric oxide.",
        "Use with the clinical assessment and the heart team, never alone.",
      ],
    },
    references: [
      { text: "Soliman OII, Akin S, Muslem R, et al. Circulation. 2018;137(9):891-906.", url: "https://pubmed.ncbi.nlm.nih.gov/28847897/" },
      { text: "Shah H, Murray T, Schultz J, et al. Sci Rep. 2021;11(1):16064.", url: "https://pubmed.ncbi.nlm.nih.gov/34373475/" },
    ],
  },
  {
    slug: "feverpain-score",
    name: "FeverPAIN Score for Sore Throat",
    description: "Likelihood of streptococcal infection in an adult or child with acute sore throat, to guide antibiotic prescribing in primary care.",
    category: "ent",
    alsoIn: ["microbiology", "medicine", "community-medicine", "pediatrics"],
    keywords: ["feverpain", "strep throat", "pharyngitis", "sore throat", "streptococcus", "antibiotics"],
    kind: "score",
    fields: [
      yes("fev", "Fever in the last 24 hours"),
      yes("cough", "No cough or coryza"),
      yes("symp", "Symptoms began 3 days ago or less"),
      yes("pur", "Pus on the tonsils"),
      yes("inf", "Severely inflamed tonsils"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Strep unlikely: 13 to 18% grew streptococci", detail: "Close to the carriage rate in healthy people. No antibiotic advised." },
      { upTo: 2, tone: "caution", verdict: "30 to 35% grew streptococci", detail: "A delayed antibiotic prescription may be suitable." },
      { upTo: 3, tone: "elevated", verdict: "39 to 48% grew streptococci", detail: "A delayed antibiotic prescription may be suitable." },
      { upTo: Infinity, tone: "alarm", verdict: "62 to 65% grew streptococci", detail: "Consider an antibiotic if the illness is severe, or a short delayed prescription of 48 hours." },
    ],
    guide: {
      use: "Use it in primary care for acute sore throat to separate those who can avoid antibiotics.",
      method: ["Score 1 point each: fever, no cough or coryza, onset within 3 days, tonsillar pus, severe tonsil inflammation.", "Total ranges from 0 to 5."],
      cautions: [
        "Not for children under 3, who more often have viral or atypical illness.",
        "If symptoms are worsening after 3 days, think of a more serious or invasive infection.",
        "The percentages are throat swab isolation of group A, C or G streptococci, not proof of disease.",
      ],
    },
    references: [
      { text: "Little P, Stuart B, Hobbs FDR, et al. Br J Gen Pract. 2012;62(604):e787-e794.", url: "https://pubmed.ncbi.nlm.nih.gov/23211183/" },
      { text: "Little P, Hobbs FDR, Moore M, et al. BMJ. 2013;347:f5806.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3805475/" },
      { text: "Little P, Moore M, Hobbs FDR, et al. BMJ Open. 2013;3(10):e003943.", url: "https://pubmed.ncbi.nlm.nih.gov/24163209/" },
    ],
  },
  {
    slug: "fast-exam",
    name: "FAST Exam Interpretation (Trauma Ultrasound)",
    description: "Turns four FAST views into a positive, equivocal or negative result with the usual next step in trauma.",
    category: "surgery",
    alsoIn: ["radiology", "critical-care", "forensic-medicine"],
    keywords: ["fast", "trauma ultrasound", "hemoperitoneum", "hemopericardium", "efast", "abdominal trauma"],
    kind: "criteria",
    fields: [
      pick("pericardial", "Fluid around the heart", [["Absent", 0], ["Present", 1], ["Equivocal", 2]]),
      pick("ruq", "Fluid at right upper quadrant (Morison pouch)", [["Absent", 0], ["Present", 1], ["Equivocal", 2]]),
      pick("luq", "Fluid at left upper quadrant (splenorenal recess)", [["Absent", 0], ["Present", 1], ["Equivocal", 2]]),
      pick("suprapubic", "Fluid above the pubis", [["Absent", 0], ["Present", 1], ["Equivocal", 2]]),
    ],
    compute: ({ pericardial, ruq, luq, suprapubic }) => {
      const state = (v: number) => (v === 1 ? "Fluid seen" : v === 2 ? "Equivocal" : "No fluid");
      const rows: [string, string][] = [
        ["Pericardium", state(pericardial)],
        ["Right upper quadrant", state(ruq)],
        ["Left upper quadrant", state(luq)],
        ["Suprapubic", state(suprapubic)],
      ];
      const abdomen = [ruq, luq, suprapubic];
      if (pericardial === 1) {
        return {
          value: "Positive",
          tone: "alarm",
          verdict: "Pericardial fluid: surgical intervention is warranted",
          detail: abdomen.includes(1) ? "Abdominal fluid is also present: unstable patients need laparotomy, stable ones cross-sectional imaging." : undefined,
          rows,
        };
      }
      if (abdomen.includes(1)) {
        return { value: "Positive", tone: "alarm", verdict: "Free abdominal fluid", detail: "Unstable patients need emergency laparotomy. Stable patients should go on to cross-sectional imaging.", rows };
      }
      if (pericardial === 2 || abdomen.includes(2)) {
        return { value: "Equivocal", tone: "elevated", verdict: "Unclear view", detail: "For the heart, a pericardial window or formal echocardiography is advised. For the abdomen, repeat the scan or image further.", rows };
      }
      return { value: "Negative", tone: "ok", verdict: "No fluid seen", detail: "A negative scan does not exclude injury. Repeat it or investigate further if suspicion remains.", rows };
    },
    guide: {
      use: "Use it at the bedside in blunt or penetrating trauma, especially for an unstable patient or a chest wound.",
      method: ["Look at four windows: heart, right upper quadrant, left upper quadrant, pelvis.", "Pericardial fluid: surgery. Abdominal fluid: laparotomy if unstable, CT if stable.", "Any equivocal view with none positive: repeat or image further."],
      cautions: [
        "It depends on the operator. Abdominal sensitivity reported in studies varies widely.",
        "Negative FAST never excludes injury, including solid organ or retroperitoneal injury.",
        "In chest wounds, a decompressed pericardium can hide cardiac injury.",
      ],
    },
    references: [
      { text: "Rozycki GS, Ochsner MG, Jaffin JH, Champion HR. J Trauma. 1993;34(4):516-526.", url: "https://pubmed.ncbi.nlm.nih.gov/8487337/" },
      { text: "Rozycki GS, Ballard RB, Feliciano DV, Schmidt JA, Pennington SD. Ann Surg. 1998;228(4):557-567.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC1191535/" },
    ],
  },
  {
    slug: "hiri-msm",
    name: "HIV Incidence Risk Index for MSM (HIRI-MSM)",
    description: "Seven questions that rate a man's risk of acquiring HIV, for counselling about PrEP in men who have sex with men.",
    category: "medicine",
    alsoIn: ["community-medicine", "microbiology"],
    keywords: ["hiri-msm", "hiv risk", "prep", "men who have sex with men", "msm", "screening"],
    kind: "score",
    fields: [
      pick("q1", "Age", [["Under 18", 0], ["18 to 28", 8], ["29 to 40", 5], ["41 to 48", 2], ["49 or older", 0]]),
      pick("q2", "Male sex partners in the last 6 months", [["0 to 5", 0], ["6 to 10", 4], ["More than 10", 7]]),
      pick("q3", "Receptive anal sex without a condom in the last 6 months", [["None", 0], ["One or more times", 10]]),
      pick("q4", "Male partners who were HIV positive", [["None", 0], ["One", 4], ["More than one", 8]]),
      pick("q5", "Insertive anal sex without a condom with an HIV-positive man, last 6 months", [["0 to 4 times", 0], ["5 or more times", 6]]),
      pick("q6", "Methamphetamine use in the last 6 months", [["No", 0], ["Yes", 5]]),
      pick("q7", "Poppers (amyl nitrite) use in the last 6 months", [["No", 0], ["Yes", 3]]),
    ],
    bands: [
      { upTo: 9, tone: "ok", verdict: "Lower risk of HIV", detail: "PrEP may still suit some patients below this cut-off." },
      { upTo: Infinity, tone: "alarm", verdict: "Higher risk of HIV", detail: "Counsel about PrEP and prevention." },
    ],
    guide: {
      use: "Use it within a sexual history to open the PrEP conversation with men who have sex with men.",
      method: ["Add the points from the seven answers.", "Under 10 is lower risk. 10 or more is higher risk."],
      cautions: [
        "Only for men who have sex with men.",
        "Do not use it alone to decide PrEP eligibility. Follow local guidelines.",
        "Item wording is shortened here. Use the official form for formal scoring.",
      ],
    },
    references: [
      { text: "Smith DK, Pals SL, Herbst JH, Shinde S, Carey JW. J Acquir Immune Defic Syndr. 2012;60(4):421-427.", url: "https://pubmed.ncbi.nlm.nih.gov/22487585/" },
      { text: "Wilton J, Kain T, Fowler S, et al. J Int AIDS Soc. 2016;19(1):20777.", url: "https://pubmed.ncbi.nlm.nih.gov/27265490/" },
    ],
  },
  {
    slug: "ho-index",
    name: "Ho Index for Acute Severe Ulcerative Colitis",
    description: "On day 3 of admission, estimates the chance that intravenous steroids will fail in acute severe ulcerative colitis.",
    category: "gastroenterology",
    alsoIn: ["medicine", "surgery"],
    keywords: ["ho index", "ulcerative colitis", "acute severe colitis", "steroid failure", "colectomy", "travis"],
    kind: "score",
    fields: [
      pick("msf", "Average stools per 24 hours", [["4 or fewer", 0], ["More than 4 up to 6", 1], ["More than 6 up to 9", 2], ["More than 9", 4]], { initial: 0 }),
      pick("cd", "Colonic dilatation on x-ray", [["Absent", 0], ["Present", 4]], { initial: 0 }),
      yes("ha", "Low albumin, 3 g/dL (30 g/L) or less", 1),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk: about 11% fail medical therapy" },
      { upTo: 3, tone: "elevated", verdict: "Intermediate risk: about 45% fail medical therapy" },
      { upTo: Infinity, tone: "alarm", verdict: "High risk: about 85% fail medical therapy", detail: "Consider second-line therapy or surgery early and involve the surgical team." },
    ],
    guide: {
      use: "Use it on day 3 of intravenous steroids for acute severe ulcerative colitis to decide on escalation.",
      method: ["Stools per day: 0 (4 or fewer), 1 (over 4 to 6), 2 (over 6 to 9), 4 (over 9).", "Colonic dilatation: 4. Low albumin: 1.", "0 to 1 is low, 2 to 3 intermediate, 4 to 9 high."],
      cautions: [
        "It comes from a retrospective review and needs the stool chart, an abdominal film and albumin on the same day.",
        "The Travis criteria are an alternative at day 3 and have different inputs.",
      ],
    },
    references: [
      { text: "Ho GT, Mowat C, Goddard CJR, et al. Aliment Pharmacol Ther. 2004;19(10):1079-1087.", url: "https://pubmed.ncbi.nlm.nih.gov/15142197/" },
      { text: "Lynch RW, Churchhouse AMD, Protheroe A, Arnott IDR. Aliment Pharmacol Ther. 2016;43(11):1132-1141.", url: "https://pubmed.ncbi.nlm.nih.gov/27060985/" },
    ],
  },
  {
    slug: "itas2010",
    name: "ITAS2010 Takayasu Arteritis Activity Score",
    description: "Separates active from inactive Takayasu arteritis by scoring new or worsening features over the past 3 months.",
    category: "rheumatology",
    alsoIn: ["cardiology", "medicine", "pathology"],
    keywords: ["itas2010", "takayasu arteritis", "vasculitis", "disease activity", "large vessel vasculitis"],
    kind: "score",
    fields: [
      heading("Tick only features that are new or worse within 3 months and due to active vasculitis"),
      heading("Systemic"),
      yes("malaise", "Malaise, or weight loss over 2 kg"),
      yes("arthritis", "Muscle pain, joint pain or arthritis"),
      yes("headache", "Headache"),
      heading("Abdominal"),
      yes("pain", "Severe abdominal pain", 1, { hint: "Emergency presentation with signs of bowel ischaemia, ideally confirmed by imaging or surgery" }),
      heading("Genitourinary"),
      yes("abort", "Recent spontaneous abortion", 1, { hint: "Fetal loss within 12 weeks" }),
      heading("Blood pressure"),
      yes("sys", "Systolic pressure above 140"),
      yes("dias", "Diastolic pressure above 90", 2),
      heading("Neurological"),
      yes("stroke", "Stroke", 2),
      yes("seizure", "Seizures not caused by hypertension"),
      yes("syncope", "Fainting"),
      yes("vertigo", "Vertigo or dizziness"),
      heading("Cardiovascular"),
      yes("bruits", "Bruits", 2),
      yes("pulse", "Pulse inequality", 2, { hint: "Weak pulse on one side compared with the opposite limb" }),
      yes("nlop", "New loss of pulses", 2),
      yes("claud", "Claudication", 2),
      yes("carot", "Carotid tenderness (carotidynia)", 2),
      yes("aortic", "Aortic regurgitation", 1, { hint: "Clinical or by echo" }),
      yes("angina", "Myocardial infarction or angina"),
      yes("failure", "Cardiomyopathy or heart failure"),
      ...itasSubFields(),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Inactive disease", detail: "Cautious tapering of immunosuppression may be considered." },
      { upTo: Infinity, tone: "alarm", verdict: "Active disease", detail: "Consider intensifying treatment, check adherence and exclude mimics such as infection." },
    ],
    guide: {
      use: "Use it at diagnosis and at each visit in Takayasu arteritis to judge activity and the need to change treatment.",
      method: [
        "Count only new or worsening features, due to vasculitis.",
        "Stroke, diastolic BP, bruits, pulse inequality, pulse loss, claudication and carotidynia score 2. Other items score 1.",
        "Bruit, pulse loss and claudication sites each add 1 more. Blood pressure inequality adds 1.",
        "Under 2 is inactive, 2 or more is active.",
      ],
      cautions: [
        "It has no blood markers or imaging, which should be read alongside it.",
        "It may not separate active vasculitis from damage that is not inflammatory.",
        "Developed in Indian patients and tested in Brazilian and Turkish ones. Check infection before blaming vasculitis.",
      ],
    },
    references: [
      { text: "Misra R, Danda D, Rajappa SM, et al. Rheumatology (Oxford). 2013;52(10):1795-1801.", url: "https://academic.oup.com/rheumatology/article/52/10/1795/1791761" },
      { text: "Alibaz-Oner F, Aydin SZ, Akar S, et al. J Rheumatol. 2015;42(8):1443-1447.", url: "https://www.jrheum.org/content/42/8/1443" },
    ],
  },
];

export default calcs;
