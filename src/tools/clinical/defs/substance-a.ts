/** Substance use and violence screens, part 1: alcohol and drug screens, withdrawal scales, benzodiazepine conversion. */
import { banded, num, pick, round, sum, yes } from "../kit";
import type { Calc } from "../types";

const LEVELS: [string, number][] = [
  ["Not at all", 0],
  ["Slightly", 1],
  ["Moderately", 2],
  ["Considerably", 3],
  ["Extremely", 4],
];

const DAY_BANDS: [string, number][] = [
  ["None", 0],
  ["1 to 3 days", 1],
  ["4 to 8 days", 2],
  ["9 to 15 days", 3],
  ["16 to 30 days", 4],
];

const SHORTENED = "Item wording is shortened here. Use the official form for formal scoring.";

/** Diazepam 10 mg is the common anchor of published oral equivalence tables. Index = option value. */
const BENZO_NAMES = ["Alprazolam", "Chlordiazepoxide", "Diazepam", "Clonazepam", "Lorazepam", "Oxazepam", "Temazepam", "Triazolam"];
const BENZO_EQUIVALENT_MG = [0.5, 25, 10, 0.5, 1, 20, 20, 0.5];
const BENZO_DURATION = ["short", "long", "long", "long", "intermediate", "short", "intermediate", "short"];
const BENZO_OPTIONS: [string, number][] = BENZO_NAMES.map((name, index) => [name, index]);

const BAM_USE = ["q4", "q5", "q6"];
const BAM_RISK = ["q1", "q2", "q3", "q8", "q11", "q15"];
const BAM_PROTECTIVE = ["q9", "q10", "q12", "q13", "q14", "q16"];

const anyDrugUse = (v: Record<string, number>) => (v.q6 ?? 0) > 0;
const anyPartA = (v: Record<string, number>) => (v.aq1 ?? 0) + (v.aq2 ?? 0) + (v.aq3 ?? 0) > 0;

const calcs: Calc[] = [
  {
    slug: "abuse-assessment-screen",
    name: "Abuse Assessment Screen (AAS)",
    description: "Five questions that screen women, pregnant or not, for abuse by a partner or someone close to them.",
    category: "forensic-medicine",
    alsoIn: ["obstetrics", "community-medicine", "psychiatry"],
    keywords: ["aas", "intimate partner violence", "domestic abuse", "pregnancy", "screening", "ipv"],
    kind: "questionnaire",
    fields: [
      yes("one", "Ever emotionally or physically abused"),
      yes("two", "Physically hurt in the past year"),
      yes("three", "Forced into sex in the past year"),
      yes("four", "Afraid of a partner or others"),
      yes("five", "Physically hurt during pregnancy", 1, { hint: "Answer No if the woman is not pregnant" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Negative screen", detail: "No abuse was reported today. Ask again at later visits if you remain concerned." },
      { upTo: Infinity, tone: "alarm", verdict: "Positive screen: abuse may be present", detail: "Any Yes counts. Check immediate safety, ask who is responsible, document, and offer support and referral." },
    ],
    guide: {
      use: "Use it in private, with the woman alone, at prenatal, emergency or primary care visits, or when injuries or symptoms raise concern.",
      method: ["Each Yes scores 1.", "One or more Yes is a positive screen."],
      cautions: [SHORTENED, "Never ask with a partner or relative in the room.", "A negative screen does not rule out abuse."],
    },
    references: [
      { text: "McFarlane J, Parker B, Soeken K, Bullock L. Assessing for abuse during pregnancy. JAMA. 1992;267(23):3176-3178.", url: "https://pubmed.ncbi.nlm.nih.gov/1593739/" },
      { text: "Norton LB, Peipert JF, Zierler S, Lima B, Hume L. Battering in pregnancy: an assessment of two screening methods. Obstet Gynecol. 1995;85(3):321-325.", url: "https://pubmed.ncbi.nlm.nih.gov/7862365/" },
    ],
  },
  {
    slug: "audit-c",
    name: "AUDIT-C Alcohol Use Screen",
    description: "Three-question screen for unhealthy alcohol use in adults, with the cut-off set by sex.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine", "gastroenterology"],
    keywords: ["audit-c", "alcohol", "hazardous drinking", "screening", "alcohol use disorder"],
    kind: "questionnaire",
    fields: [
      pick("often", "How often you drink", [["Never", 0], ["Monthly or less", 1], ["2 to 4 times a month", 2], ["2 to 3 times a week", 3], ["4 or more times a week", 4]], { initial: 0 }),
      pick("count", "Drinks on a typical drinking day", [["1 or 2", 0], ["3 or 4", 1], ["5 or 6", 2], ["7 to 9", 3], ["10 or more", 4]], { initial: 0 }),
      pick("more", "How often 6 or more drinks at once", [["Never", 0], ["Less than monthly", 1], ["Monthly", 2], ["Weekly", 3], ["Daily or almost daily", 4]], { initial: 0 }),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]], { hint: "Women use a lower cut-off" }),
    ],
    compute: ({ often, count, more, sex }) => {
      const score = often + count + more;
      const cutoff = sex === 1 ? 4 : 3;
      const rows: [string, string][] = [["Positive from", `${cutoff} points`]];
      return score >= cutoff
        ? { value: score, unit: "points", tone: "elevated", verdict: "Positive screen for unhealthy alcohol use", detail: "A higher score means heavier or riskier drinking. Follow with a full assessment.", rows }
        : { value: score, unit: "points", tone: "ok", verdict: "Negative screen", detail: "Unhealthy use is less likely at this score, though a screen is not a diagnosis.", rows };
    },
    guide: {
      use: "Use it as a quick first look at drinking in primary care, hospital, emergency and mental health settings.",
      method: ["Add the three answers, 0 to 4 each, for a total of 0 to 12.", "Positive from 4 in men and from 3 in women."],
      cautions: ["A screen only raises suspicion. It does not diagnose alcohol use disorder.", "Cut-offs differ between studies and services, so follow local policy."],
    },
    references: [
      { text: "Bush K, Kivlahan DR, McDonell MB, Fihn SD, Bradley KA. The AUDIT alcohol consumption questions (AUDIT-C). Arch Intern Med. 1998;158(16):1789-1795.", url: "https://pubmed.ncbi.nlm.nih.gov/9738608/" },
      { text: "Bradley KA, DeBenedetti AF, Volk RJ, et al. AUDIT-C as a brief screen for alcohol misuse in primary care. Alcohol Clin Exp Res. 2007;31(7):1208-1217.", url: "https://pubmed.ncbi.nlm.nih.gov/17451397/" },
    ],
  },
  {
    slug: "benzodiazepine-conversion",
    name: "Benzodiazepine Dose Conversion",
    description: "Approximate equal daily dose when switching between common oral benzodiazepines in someone already taking one.",
    category: "pharmacology",
    alsoIn: ["psychiatry", "medicine", "critical-care"],
    keywords: ["benzodiazepine", "equivalent dose", "diazepam", "lorazepam", "switch", "conversion"],
    kind: "equation",
    fields: [
      pick("from", "Converting from", BENZO_OPTIONS),
      num("dose", "Total daily dose", "mgPerDay", 0.01, 2000),
      pick("to", "Converting to", BENZO_OPTIONS),
    ],
    compute: ({ from, dose, to }) => {
      const converted = round((dose * BENZO_EQUIVALENT_MG[to]) / BENZO_EQUIVALENT_MG[from], converted2Places(dose));
      return {
        value: converted,
        unit: "mg/day",
        tone: "info",
        verdict: `About ${converted} mg a day of ${BENZO_NAMES[to].toLowerCase()}`,
        detail: "Only a starting estimate. Published tables differ, so lean to the lower end and review the response.",
        rows: [
          ["Taking now", `${BENZO_NAMES[from]}, ${BENZO_DURATION[from]} acting`],
          ["Changing to", `${BENZO_NAMES[to]}, ${BENZO_DURATION[to]} acting`],
          ["Oral dose matching diazepam 10 mg", `${BENZO_EQUIVALENT_MG[from]} mg and ${BENZO_EQUIVALENT_MG[to]} mg`],
        ],
      };
    },
    guide: {
      use: "Use it to plan a switch or a taper between oral benzodiazepines for someone already dependent. It is a reference to check against, not an order.",
      method: [
        "Each drug has a dose that matches diazepam 10 mg: alprazolam 0.5, chlordiazepoxide 25, clonazepam 0.5, lorazepam 1, oxazepam 20, temazepam 20, triazolam 0.5 mg.",
        "New dose = current dose × (matching dose of new drug ÷ matching dose of current drug).",
      ],
      cautions: [
        "Never use it to pick a first dose for someone who has not taken benzodiazepines.",
        "Equivalences are expert estimates and published tables disagree, most of all for alprazolam, clonazepam, oxazepam and triazolam.",
        "Age, kidney and liver disease and other sedatives change the right dose. Stopping suddenly can cause seizures.",
      ],
    },
    references: [
      { text: "Ashton CH. Benzodiazepines: how they work and how to withdraw (The Ashton Manual). 2002.", url: "https://www.benzo.org.uk/manual/index.htm" },
      { text: "Specialist Pharmacy Service (NHS). Choosing an equivalent dose of oral benzodiazepine.", url: "https://www.sps.nhs.uk/articles/choosing-an-equivalent-dose-of-oral-benzodiazepine/" },
    ],
  },
  {
    slug: "brief-addiction-monitor",
    name: "Brief Addiction Monitor (BAM)",
    description: "Seventeen-item monitor of substance use, relapse risks and recovery supports over the past 30 days.",
    category: "psychiatry",
    alsoIn: ["community-medicine", "medicine", "pharmacology"],
    keywords: ["bam", "addiction", "substance use", "recovery", "relapse", "monitoring"],
    kind: "questionnaire",
    fields: [
      pick("q1", "Physical health", [["Excellent", 0], ["Very good", 1], ["Good", 2], ["Fair", 3], ["Poor", 4]], { initial: 0 }),
      pick("q2", "Nights with sleep trouble", DAY_BANDS, { initial: 0 }),
      pick("q3", "Days low, anxious or angry", DAY_BANDS, { initial: 0 }),
      pick("q4", "Days drinking any alcohol", DAY_BANDS, { initial: 0 }),
      pick("q5", "Days of heavy drinking", DAY_BANDS, { initial: 0, hint: "5 or more drinks for men, 4 or more for women", when: (v) => v.q4 > 0 }),
      pick("q6", "Days using illicit or misused drugs", DAY_BANDS, { initial: 0 }),
      pick("q7a", "Days using cannabis", DAY_BANDS, { initial: 0, when: anyDrugUse }),
      pick("q7b", "Days using sedatives", DAY_BANDS, { initial: 0, when: anyDrugUse }),
      pick("q7c", "Days using cocaine or crack", DAY_BANDS, { initial: 0, when: anyDrugUse }),
      pick("q7d", "Days using other stimulants", DAY_BANDS, { initial: 0, when: anyDrugUse }),
      pick("q7e", "Days using opioids", DAY_BANDS, { initial: 0, when: anyDrugUse }),
      pick("q7f", "Days using inhalants", DAY_BANDS, { initial: 0, when: anyDrugUse }),
      pick("q7g", "Days using other drugs", DAY_BANDS, { initial: 0, when: anyDrugUse }),
      pick("q8", "Bother from cravings", LEVELS, { initial: 0 }),
      pick("q9", "Confidence to stay abstinent", LEVELS, { hint: "Over the next 30 days" }),
      pick("q10", "Days at self-help meetings", DAY_BANDS),
      pick("q11", "Days in risky situations", DAY_BANDS, { initial: 0 }),
      pick("q12", "Faith helps recovery", LEVELS),
      pick("q13", "Days at work, school or volunteering", DAY_BANDS),
      yes("q14", "Enough legal income for needs", 4, { initial: undefined }),
      pick("q15", "Bother from conflict with others", LEVELS, { initial: 0 }),
      pick("q16", "Days with supportive people", DAY_BANDS),
      pick("q17", "Satisfaction with recovery progress", LEVELS, { initial: 0 }),
    ],
    compute: (values) => {
      const total = sum(values);
      return {
        value: total,
        unit: "points",
        tone: "info",
        verdict: "Read the three groups of items, not the total",
        detail: "Use factors and risk factors rise as things worsen. Protective factors rise as recovery supports strengthen. Compare each group with the last visit.",
        rows: [
          ["Use factors (alcohol and drugs)", `${sum(values, BAM_USE)}`],
          ["Risk factors", `${sum(values, BAM_RISK)}`],
          ["Protective factors", `${sum(values, BAM_PROTECTIVE)}`],
        ],
      };
    },
    guide: {
      use: "Use it at intake and on later visits to follow substance use, relapse risks and supports over time. It can be answered by the patient or with a clinician.",
      method: [
        "Each answer scores 0 to 4. The single yes/no income item scores 0 or 4.",
        "Use factors: items 4, 5 and 6. Risk factors: items 1, 2, 3, 8, 11 and 15. Protective factors: items 9, 10, 12, 13, 14 and 16.",
        "Questions 5 and 7 appear only when the answer to question 4 or 6 is above none.",
      ],
      cautions: [
        SHORTENED,
        "It tracks change and does not diagnose a substance use disorder.",
        "The protective questions start unanswered on purpose, so a missing answer is never read as a good one.",
        "Item scores often matter more than group totals. Answers reflect recent events.",
      ],
    },
    references: [
      { text: "Cacciola JS, Alterman AI, Dephilippis D, et al. Development and initial evaluation of the Brief Addiction Monitor (BAM). J Subst Abuse Treat. 2013;44(3):256-263.", url: "https://pubmed.ncbi.nlm.nih.gov/22898042/" },
      { text: "Nelson KG, Young K, Chapman H. Examining the performance of the Brief Addiction Monitor. J Subst Abuse Treat. 2014;46(4):472-481.", url: "https://pubmed.ncbi.nlm.nih.gov/24462246/" },
    ],
  },
  {
    slug: "baws-alcohol-withdrawal",
    name: "Brief Alcohol Withdrawal Scale (BAWS)",
    description: "Five-item bedside score of alcohol withdrawal that points to a diazepam schedule, for ward nurses and doctors.",
    category: "psychiatry",
    alsoIn: ["critical-care", "medicine", "gastroenterology", "pharmacology"],
    keywords: ["baws", "alcohol withdrawal", "diazepam", "delirium tremens", "symptom triggered"],
    kind: "score",
    fields: [
      pick("tremor", "Tremor", [["None", 0], ["Felt but not seen", 1], ["Moderate with arms held out", 2], ["Present at rest", 3]], { initial: 0 }),
      pick("sweats", "Sweating", [["None", 0], ["Faint, barely seen", 1], ["Beads of sweat", 2], ["Drenching", 3]], { initial: 0 }),
      pick(
        "agitation",
        "Agitation",
        [
          ["Calm and alert (RASS 0)", 0],
          ["Restless but not aggressive (RASS +1)", 1],
          ["Frequent purposeless movement (RASS +2)", 2],
          ["Combative or violent (RASS +3 or +4)", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "confusion",
        "Orientation",
        [
          ["Knows person, place and time", 0],
          ["Wrong about time or place, not both", 1],
          ["Wrong about time and place", 2],
          ["Does not know who they are", 3],
        ],
        { initial: 0, hint: "Time wrong by more than 2 days, month or year; place wrong for building, city or state" },
      ),
      pick(
        "hallucinations",
        "Hallucinations",
        [
          ["None", 0],
          ["Vague, reality testing intact", 1],
          ["Clearer hallucinations", 2],
          ["Clearly reacting to them, poor insight", 3],
        ],
        { initial: 0, hint: "Visual, auditory or tactile" },
      ),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Mild or no withdrawal", detail: "Protocol: diazepam 5 mg by mouth as needed for mild withdrawal or anxiety (up to 6 doses on day 1, 4 on day 2, 3 on day 3). Rescore every 4 hours for 24 hours, then every 6 hours." },
      { upTo: 5, tone: "caution", verdict: "Moderate withdrawal", detail: "Protocol: diazepam 10 mg by mouth every 4 hours until the score is below 3, up to 10 doses. Rescore every 4 hours." },
      { upTo: 8, tone: "elevated", verdict: "Severe withdrawal", detail: "Protocol: diazepam 20 mg by mouth every 2 hours until the score is below 6, up to 3 doses (10 mg first if no benzodiazepine yet). Rescore every 2 hours. Tell the physician if the score is still above 5 after 6 hours." },
      { upTo: Infinity, tone: "alarm", verdict: "Very severe withdrawal: call the physician", detail: "Protocol: diazepam 20 mg by mouth and notify the physician at once." },
    ],
    guide: {
      use: "Use it to grade alcohol withdrawal quickly at the bedside and to trigger a symptom-based benzodiazepine schedule.",
      method: ["Add the five items, 0 to 3 each (total 0 to 15).", "Below 3, 3 to 5, 6 to 8, above 8 are the four bands."],
      cautions: ["The doses shown come from one hospital protocol. Use your own unit's policy.", "Do not use it in patients who are sedated or cannot be assessed."],
    },
    references: [
      { text: "Rastegar DA, Applewhite D, Alvanzo AAH, Welsh C, Niessen T, Chen ES. Development and implementation of an alcohol withdrawal protocol using a 5-item scale, the Brief Alcohol Withdrawal Scale (BAWS). Subst Abus. 2017;38(4):394-400.", url: "https://pubmed.ncbi.nlm.nih.gov/28699845/" },
      { text: "Rastegar DA, Jarrell AS, Chen ES. Implementation of a protocol using the 5-item Brief Alcohol Withdrawal Scale for treatment of severe alcohol withdrawal in intensive care units. J Intensive Care Med. 2021;36(11):1361-1365.", url: "https://pubmed.ncbi.nlm.nih.gov/32851920/" },
    ],
  },
  {
    slug: "cage-questionnaire",
    name: "CAGE Questionnaire for Alcohol Use",
    description: "Four-question screen for problem drinking and alcohol dependence, quick enough for any clinic visit.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine", "gastroenterology"],
    keywords: ["cage", "alcoholism", "alcohol screening", "eye-opener", "problem drinking"],
    kind: "questionnaire",
    fields: [
      yes("cut_down", "Ever felt the need to cut down"),
      yes("annoyed", "Annoyed by criticism of drinking"),
      yes("guilty", "Ever felt guilty about drinking"),
      yes("eye_opener", "Morning drink to steady nerves"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Negative screen" },
      { upTo: 1, tone: "caution", verdict: "Below the usual cut-off", detail: "One Yes is not a positive screen, but ask more about drinking, especially recent use." },
      { upTo: Infinity, tone: "elevated", verdict: "Positive screen: likely alcohol problem", detail: "Two or more Yes answers is the usual cut-off, with sensitivity above 90% for alcohol problems. Arrange a full assessment." },
    ],
    guide: {
      use: "Use it in any adult or adolescent over 16 as part of the standard history, in primary care, emergency and inpatient settings.",
      method: ["Each Yes scores 1.", "A total of 2 or more is a positive screen."],
      cautions: [SHORTENED, "It targets lifetime problems and does not separate current from past drinking.", "It is weaker at finding heavy drinking without dependence. AUDIT-C does this better."],
    },
    references: [
      { text: "Ewing JA. Detecting alcoholism: the CAGE questionnaire. JAMA. 1984;252(14):1905-1907.", url: "https://pubmed.ncbi.nlm.nih.gov/6471323/" },
      { text: "Bernadt MW, Mumford J, Taylor C, Smith B, Murray RM. Comparison of questionnaire and laboratory tests in the detection of excessive drinking and alcoholism. Lancet. 1982;1(8267):325-328.", url: "https://pubmed.ncbi.nlm.nih.gov/6120322/" },
    ],
  },
  {
    slug: "crafft-screen",
    name: "CRAFFT 2.1 Adolescent Substance Use Screen",
    description: "Screens teenagers for substance use risk with a short days-of-use check and six questions.",
    category: "pediatrics",
    alsoIn: ["psychiatry", "community-medicine", "pharmacology"],
    keywords: ["crafft", "adolescent", "substance use", "alcohol", "cannabis", "screening"],
    kind: "questionnaire",
    fields: [
      pick("aq1", "Alcohol use, past 12 months", [["No days", 0], ["1 or more days", 1]], { initial: 0 }),
      pick("aq2", "Cannabis use, past 12 months", [["No days", 0], ["1 or more days", 1]], { initial: 0 }),
      pick("aq3", "Other drug use, past 12 months", [["No days", 0], ["1 or more days", 1]], { initial: 0, hint: "Includes misused medicines and inhaled or injected drugs" }),
      yes("q1", "Rode with an impaired driver (Car)"),
      yes("q2", "Uses to relax or fit in (Relax)", 1, { when: anyPartA }),
      yes("q3", "Uses while alone (Alone)", 1, { when: anyPartA }),
      yes("q4", "Forgets things while using (Forget)", 1, { when: anyPartA }),
      yes("q5", "Told to cut down (Friends)", 1, { when: anyPartA }),
      yes("q6", "Got into trouble while using (Trouble)", 1, { when: anyPartA }),
    ],
    compute: (values) => {
      const score = sum(values, ["q1", "q2", "q3", "q4", "q5", "q6"]);
      const result = banded(score, [
        { upTo: 0, tone: "ok", verdict: "Low risk", detail: "Reinforce healthy choices. Remind the patient never to ride with an impaired driver." },
        { upTo: 1, tone: "caution", verdict: "Medium risk", detail: "Give brief advice and talk through any Yes answer." },
        { upTo: Infinity, tone: "alarm", verdict: "High risk: further assessment needed", detail: "A score of 2 or more is a positive screen. Assess for a substance use disorder and plan counselling and follow-up." },
      ]);
      if (!anyPartA(values)) return { ...result, detail: `${result.detail ?? ""} No use was reported, so only the car question was asked.`.trim() };
      // Any use in the past year with a score of 0 is not low risk; it still earns brief advice.
      return score === 0 ? { ...result, tone: "caution", verdict: "Medium risk: use reported", detail: "Use in the past year with no Part B items. Give brief advice on the reported substance and remind the patient never to ride with an impaired driver." } : result;
    },
    guide: {
      use: "Use it for adolescents at routine visits. Always ask the car question, even when no use is reported.",
      method: [
        "Part A: any alcohol, cannabis or other drug use in the past year. If none, ask only the car question.",
        "Part B: each Yes scores 1. 0 is low risk, 1 medium and 2 or more high. A 0 with any past-year use is read as medium.",
      ],
      cautions: [SHORTENED, "CRAFFT belongs to Boston Children's Hospital. Check the official form and any usage terms.", "It screens only. A positive result does not make a diagnosis."],
    },
    references: [
      { text: "Knight JR, Shrier LA, Bravender TD, Farrell M, Vander Bilt J, Shaffer HJ. A new brief screen for adolescent substance abuse. Arch Pediatr Adolesc Med. 1999;153(6):591-596.", url: "https://pubmed.ncbi.nlm.nih.gov/10357299/" },
      { text: "Levy SJL, Williams JF, Committee on Substance Use and Prevention. Substance use screening, brief intervention, and referral to treatment. Pediatrics. 2016;138(1):e20161211.", url: "https://pubmed.ncbi.nlm.nih.gov/27325634/" },
    ],
  },
  {
    slug: "ciwa-ar",
    name: "CIWA-Ar Alcohol Withdrawal Scale",
    description: "Ten-item clinician score that grades alcohol withdrawal severity and guides symptom-triggered treatment.",
    category: "psychiatry",
    alsoIn: ["medicine", "critical-care", "pharmacology", "gastroenterology"],
    keywords: ["ciwa-ar", "ciwa", "alcohol withdrawal", "delirium tremens", "benzodiazepine", "detox"],
    kind: "score",
    fields: [
      pick("nausea", "Nausea and vomiting", [["None", 0], ["Mild nausea, no vomiting", 1], ["2, between mild and intermittent", 2], ["3, between mild and intermittent", 3], ["Intermittent nausea with dry heaves", 4], ["5, between intermittent and constant", 5], ["6, between intermittent and constant", 6], ["Constant nausea, frequent heaves and vomiting", 7]], { initial: 0 }),
      pick("tremor", "Tremor", [["None", 0], ["Not seen, felt fingertip to fingertip", 1], ["2, between faint and moderate", 2], ["3, between faint and moderate", 3], ["Moderate with arms out", 4], ["5, between moderate and severe", 5], ["6, between moderate and severe", 6], ["Severe even with arms down", 7]], { initial: 0, hint: "Arms out, fingers spread" }),
      pick("sweats", "Paroxysmal sweats", [["None visible", 0], ["Barely noticeable, palms damp", 1], ["2, between damp and beads", 2], ["3, between damp and beads", 3], ["Obvious beads on forehead", 4], ["5, between beads and drenching", 5], ["6, between beads and drenching", 6], ["Drenching", 7]], { initial: 0 }),
      pick("anxiety", "Anxiety", [["At ease", 0], ["Mildly anxious", 1], ["2, between mild and moderate", 2], ["3, between mild and moderate", 3], ["Moderately anxious or guarded", 4], ["5, between moderate and panic", 5], ["6, between moderate and panic", 6], ["Acute panic, as in severe delirium", 7]], { initial: 0 }),
      pick("agitation", "Agitation", [["Normal activity", 0], ["Slightly more active than usual", 1], ["2, between slight and moderate", 2], ["3, between slight and moderate", 3], ["Moderately fidgety and restless", 4], ["5, between moderate and pacing", 5], ["6, between moderate and pacing", 6], ["Paces or thrashes through most of the interview", 7]], { initial: 0 }),
      pick("tactile", "Tactile disturbances", [["None", 0], ["Very mild itching, tingling, burning or numbness", 1], ["Mild", 2], ["Moderate", 3], ["Moderately severe hallucinations", 4], ["Severe hallucinations", 5], ["Extremely severe hallucinations", 6], ["Continuous hallucinations", 7]], { initial: 0, hint: "Itching, pins and needles, burning, numbness, bugs on or under the skin" }),
      pick("auditory", "Auditory disturbances", [["Not present", 0], ["Very mild harshness or fright", 1], ["Mild harshness or fright", 2], ["Moderate harshness or fright", 3], ["Moderately severe hallucinations", 4], ["Severe hallucinations", 5], ["Extremely severe hallucinations", 6], ["Continuous hallucinations", 7]], { initial: 0, hint: "Sounds harsh, frightening, or heard when nothing is there" }),
      pick("visual_input", "Visual disturbances", [["Not present", 0], ["Very mild sensitivity", 1], ["Mild sensitivity", 2], ["Moderate sensitivity", 3], ["Moderately severe hallucinations", 4], ["Severe hallucinations", 5], ["Extremely severe hallucinations", 6], ["Continuous hallucinations", 7]], { initial: 0, hint: "Light too bright, colours changed, or things seen that are not there" }),
      pick("headache", "Headache or fullness in the head", [["Not present", 0], ["Very mild", 1], ["Mild", 2], ["Moderate", 3], ["Moderately severe", 4], ["Severe", 5], ["Very severe", 6], ["Extremely severe", 7]], { initial: 0, hint: "Do not score dizziness or light-headedness" }),
      pick("orientation", "Orientation and clouding", [["Oriented, can add numbers in series", 0], ["Cannot do serial sums or unsure of the date", 1], ["Date wrong by no more than 2 days", 2], ["Date wrong by more than 2 days", 3], ["Does not know place or person", 4]], { initial: 0 }),
    ],
    bands: [
      { upTo: 8, tone: "ok", verdict: "Absent or minimal withdrawal" },
      { upTo: 19, tone: "caution", verdict: "Mild to moderate withdrawal", detail: "Medication thresholds vary by protocol. Many start treatment in this range." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe withdrawal", detail: "At high risk of seizures and delirium tremens. Treat promptly and monitor closely." },
    ],
    guide: {
      use: "Use it to grade withdrawal in alert patients where alcohol withdrawal is suspected, and to repeat scoring through the course.",
      method: ["Score each of ten items. Nine items run 0 to 7 and orientation runs 0 to 4, so the total is 0 to 67.", "0 to 8 minimal, 9 to 19 mild to moderate, 20 or more severe."],
      cautions: ["Needs a patient who can talk and cooperate. In sedated or ventilated patients use a sedation scale such as RASS.", "Any daily drinking for weeks raises the risk of withdrawal, whatever the amount.", "Older age, liver disease, other drugs and a low seizure threshold add risk that the score does not capture."],
    },
    references: [
      { text: "Sullivan JT, Sykora K, Schneiderman J, Naranjo CA, Sellers EM. Assessment of alcohol withdrawal: the revised Clinical Institute Withdrawal Assessment for Alcohol scale (CIWA-Ar). Br J Addict. 1989;84(11):1353-1357.", url: "https://pubmed.ncbi.nlm.nih.gov/2597811/" },
      { text: "Reoux JP, Miller K. Routine hospital alcohol detoxification practice compared to symptom triggered management with an Objective Withdrawal Scale (CIWA-Ar). Am J Addict. 2000;9(2):135-144.", url: "https://pubmed.ncbi.nlm.nih.gov/10934575/" },
    ],
  },
  {
    slug: "cows-opioid-withdrawal",
    name: "Clinical Opiate Withdrawal Scale (COWS)",
    description: "Eleven-sign clinician score of opioid withdrawal, used to time buprenorphine induction and follow detox.",
    category: "psychiatry",
    alsoIn: ["medicine", "pharmacology", "critical-care", "forensic-medicine"],
    keywords: ["cows", "opioid withdrawal", "opiate withdrawal", "buprenorphine induction", "detox"],
    kind: "score",
    fields: [
      pick("pulse", "Resting pulse", [["80 or below", 0], ["81 to 100", 1], ["101 to 120", 2], ["Over 120", 4]], { initial: 0, hint: "After sitting or lying for a minute" }),
      pick("sweat", "Sweating", [["No chills or flushing", 0], ["Reports chills or flushing", 1], ["Flushed or damp face", 2], ["Beads of sweat on brow or face", 3], ["Sweat streaming down the face", 4]], { initial: 0, hint: "Not explained by room heat or activity in the last half hour" }),
      pick("restless", "Restlessness", [["Sits still", 0], ["Reports difficulty sitting still, but manages", 1], ["Frequent shifting of arms or legs", 3], ["Cannot sit still for more than seconds", 5]], { initial: 0 }),
      pick("pupil", "Pupil size", [["Pinned, or normal for the light", 0], ["Possibly larger than normal", 1], ["Moderately dilated", 2], ["Only a rim of iris visible", 5]], { initial: 0 }),
      pick("bone", "Bone or joint aches", [["Absent", 0], ["Mild diffuse discomfort", 1], ["Severe aching of joints or muscles", 2], ["Rubbing joints or muscles, cannot sit still", 4]], { initial: 0, hint: "Score only the part due to withdrawal if pain was there before" }),
      pick("noise", "Runny nose or tearing", [["Absent", 0], ["Stuffy nose or moist eyes", 1], ["Running nose or tears", 2], ["Constant running nose or streaming tears", 4]], { initial: 0, hint: "Not from a cold or allergy" }),
      pick("gi", "Gastrointestinal upset", [["None", 0], ["Stomach cramps", 1], ["Nausea or loose stool", 2], ["Vomiting or diarrhoea", 3], ["Repeated vomiting or diarrhoea", 5]], { initial: 0, hint: "Over the last half hour" }),
      pick("tremor", "Tremor of outstretched hands", [["None", 0], ["Felt, not seen", 1], ["Slight, visible", 2], ["Gross tremor or muscle twitching", 4]], { initial: 0 }),
      pick("yawn", "Yawning", [["None", 0], ["Once or twice", 1], ["Three or more times", 2], ["Several times a minute", 4]], { initial: 0 }),
      pick("anxiety", "Anxiety or irritability", [["None", 0], ["Reports more irritable or anxious", 1], ["Clearly irritable or anxious", 2], ["So much that the assessment is hard", 4]], { initial: 0 }),
      pick("skin", "Gooseflesh", [["Smooth skin", 0], ["Can be felt, or arm hairs standing", 3], ["Prominent", 5]], { initial: 0 }),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "No active withdrawal" },
      { upTo: 12, tone: "caution", verdict: "Mild withdrawal" },
      { upTo: 24, tone: "elevated", verdict: "Moderate withdrawal" },
      { upTo: 36, tone: "elevated", verdict: "Moderately severe withdrawal" },
      { upTo: Infinity, tone: "alarm", verdict: "Severe withdrawal" },
    ],
    guide: {
      use: "Use it before and during buprenorphine induction, in detox, and for patients on opioid therapy who may be going into withdrawal.",
      method: ["Score each of the eleven items and add them (maximum 48).", "Under 5 none, 5 to 12 mild, 13 to 24 moderate, 25 to 36 moderately severe, above 36 severe."],
      cautions: ["Pain or illness not caused by withdrawal should not be scored.", "Withdrawal severity is not the same as the risk of harm. Buprenorphine induction needs a plan whatever the score."],
    },
    references: [
      { text: "Wesson DR, Ling W. The Clinical Opiate Withdrawal Scale (COWS). J Psychoactive Drugs. 2003;35(2):253-259.", url: "https://pubmed.ncbi.nlm.nih.gov/12924748/" },
      { text: "Tompkins DA, Bigelow GE, Harrison JA, Johnson RE, Fudala PJ, Strain EC. Concurrent validation of the Clinical Opiate Withdrawal Scale (COWS) and single-item indices against the CINA opioid withdrawal instrument. Drug Alcohol Depend. 2009;105(1-2):154-159.", url: "https://pubmed.ncbi.nlm.nih.gov/19678919/" },
    ],
  },
  {
    slug: "danger-assessment-5",
    name: "Danger Assessment, 5-item (DA-5)",
    description: "Five questions that flag a woman at high risk of a potentially lethal assault by a current or former partner.",
    category: "forensic-medicine",
    alsoIn: ["medicine", "community-medicine", "psychiatry"],
    keywords: ["danger assessment", "da-5", "intimate partner violence", "domestic violence", "lethality", "emergency department"],
    kind: "questionnaire",
    fields: [
      yes("increase", "Violence worsening in past 6 months"),
      yes("weapon", "Weapon used or threatened"),
      yes("capability", "Believes partner could kill her"),
      yes("pregnancy", "Beaten while pregnant"),
      yes("jealousy", "Violent, constant jealousy"),
    ],
    bands: [
      { upTo: 2, tone: "caution", verdict: "Lower risk of a potentially lethal assault", detail: "Still share the risk of repeat violence and give hotline and support information." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of a potentially lethal assault", detail: "A score of 3 or more caught 83% of lethal or near-lethal assaults. Make a safety plan and involve advocacy or social services." },
    ],
    guide: {
      use: "Use it for women seen in the emergency department after an assault by a current or former partner.",
      method: ["Each Yes scores 1 (maximum 5).", "3 or more is high risk."],
      cautions: [SHORTENED, "Meant for women seen after partner violence. It is not validated for men or for screening in general.", "A lower score is not safety. Safety planning is still needed."],
    },
    references: [{ text: "Snider C, Webster D, O'Sullivan CS, Campbell J. Intimate partner violence: development of a brief risk assessment for the emergency department. Acad Emerg Med. 2009;16(11):1208-1216.", url: "https://pubmed.ncbi.nlm.nih.gov/20053241/" }],
  },
  {
    slug: "dire-score",
    name: "DIRE Score for Long-Term Opioid Therapy",
    description: "Seven-factor score of how suitable a patient with chronic non-cancer pain is for long-term opioid treatment.",
    category: "anesthesia",
    alsoIn: ["psychiatry", "pharmacology", "medicine"],
    keywords: ["dire", "chronic pain", "opioid", "long-term opioid therapy", "pain clinic", "compliance"],
    kind: "score",
    fields: [
      pick("diagnosis", "Diagnosis", [["Benign chronic condition, few findings, or no clear diagnosis", 1], ["Slowly progressive, or fixed with moderate findings", 2], ["Advanced condition with severe pain and clear findings", 3]]),
      pick("intractability", "Intractability", [["Few treatments tried, passive role", 1], ["Most usual treatments tried, but limited engagement or barriers in the way", 2], ["Fully engaged with suitable treatments, response still poor", 3]]),
      pick("psychological", "Psychological risk", [["Serious personality or mental illness that interferes with care", 1], ["Moderate interference, such as depression or anxiety", 2], ["Communicates well, no significant disorder", 3]]),
      pick("chemical", "Chemical health risk", [["Current or recent illicit drug, excess alcohol or prescription misuse", 1], ["Uses medicines to cope, or dependence in remission", 2], ["No dependence history, not drug-focused", 3]]),
      pick("reliability", "Reliability", [["Many problems: misuse, missed visits, poor follow-through", 1], ["Occasional lapses but generally reliable", 2], ["Highly reliable with medicines, visits and treatment", 3]]),
      pick("social", "Social support", [["Chaotic life, little support, lost most roles", 1], ["Some relationships and roles reduced", 2], ["Supportive relationships, active in work or school", 3]]),
      pick("efficacy", "Efficacy of opioids", [["Poor function or little relief on moderate to high doses", 1], ["Moderate benefit, or too little information to judge", 2], ["Clear gains in pain and function on stable doses", 3]]),
    ],
    bands: [
      { upTo: 13, tone: "alarm", verdict: "Not a suitable candidate for long-term opioids", detail: "Favour non-opioid or multimodal care and specialist pain advice." },
      { upTo: Infinity, tone: "ok", verdict: "Good candidate for long-term opioids", detail: "Still use the lowest effective dose with monitoring and an agreed treatment plan." },
    ],
    guide: {
      use: "Use it when deciding whether to start or continue long-term opioids for chronic pain that is not from cancer.",
      method: ["Grade each of seven factors from 1 (least favourable) to 3 (most favourable).", "Add them (7 to 21). 7 to 13 is not suitable, 14 to 21 is a good candidate."],
      cautions: ["Evidence on long-term opioids for chronic non-cancer pain is limited. Weigh the score with clinical judgement.", "Judgements such as reliability and psychological risk are subjective and can carry bias."],
    },
    references: [
      { text: "Belgrade MJ, Schamber CD, Lindgren BR. The DIRE score: predicting outcomes of opioid prescribing for chronic pain. J Pain. 2006;7(9):671-681.", url: "https://pubmed.ncbi.nlm.nih.gov/16942954/" },
      { text: "Chou R, Fanciullo GJ, Fine PG, et al. Clinical guidelines for the use of chronic opioid therapy in chronic noncancer pain. J Pain. 2009;10(2):113-130.", url: "https://pubmed.ncbi.nlm.nih.gov/19187889/" },
    ],
  },
  {
    slug: "dast-10",
    name: "Drug Abuse Screening Test (DAST-10)",
    description: "Ten yes/no questions that rate drug-related problems over the last year, leaving out alcohol and tobacco.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine", "pharmacology"],
    keywords: ["dast-10", "drug abuse", "substance use", "screening", "illicit drugs"],
    kind: "questionnaire",
    fields: [
      yes("q1", "Nonmedical drug use"),
      yes("q2", "More than one drug at a time"),
      pick("q3", "Always able to stop", [["Yes", 0], ["No", 1]], { initial: 0, hint: "If the person never uses drugs, answer Yes" }),
      yes("q4", "Blackouts or flashbacks"),
      yes("q5", "Guilt about drug use", 1, { hint: "If the person never uses drugs, answer No" }),
      yes("q6", "Family complaints about drugs"),
      yes("q7", "Neglected family because of drugs"),
      yes("q8", "Illegal acts to get drugs"),
      yes("q9", "Withdrawal symptoms"),
      yes("q10", "Medical problems from drugs"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No drug-related problems reported" },
      { upTo: 2, tone: "ok", verdict: "Low level of problems", detail: "Brief advice and monitoring." },
      { upTo: 5, tone: "caution", verdict: "Moderate level of problems", detail: "Look further into drug use and its effects." },
      { upTo: 8, tone: "elevated", verdict: "Substantial level of problems", detail: "A full assessment and treatment planning are usually needed." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe level of problems", detail: "Intensive assessment and treatment are usually needed." },
    ],
    guide: {
      use: "Use it in general medical care to gauge how far drugs have caused problems in the last year, and to follow progress.",
      method: ["Each problem answer scores 1. For question 3 the answer No scores 1.", "0 none, 1 to 2 low, 3 to 5 moderate, 6 to 8 substantial, 9 to 10 severe."],
      cautions: [SHORTENED, "Self-report tends to under-report use. It is not a diagnosis of a substance use disorder.", "Screening cut-offs from 1 to 4 have been studied. Follow local advice."],
    },
    references: [
      { text: "Skinner HA. The drug abuse screening test. Addict Behav. 1982;7(4):363-371.", url: "https://pubmed.ncbi.nlm.nih.gov/7183189/" },
      { text: "Lam LP, Leung WC, Ip P, et al. Validation of the Drug Abuse Screening Test (DAST-10): a study on illicit drug use among Chinese pregnant women. Sci Rep. 2015;5:11420.", url: "https://pubmed.ncbi.nlm.nih.gov/26091290/" },
    ],
  },
  {
    slug: "embed-ed-buprenorphine",
    name: "ED-Initiated Buprenorphine Pathway (EMBED)",
    description: "Walks an emergency clinician through readiness, withdrawal severity and pregnancy to decide on starting buprenorphine in the ED.",
    category: "medicine",
    alsoIn: ["psychiatry", "pharmacology", "critical-care"],
    keywords: ["embed", "buprenorphine", "opioid use disorder", "emergency department", "cows", "induction"],
    kind: "criteria",
    fields: [
      yes("oud", "Opioid use disorder present", 1, { initial: undefined }),
      pick("treatment", "Ready to start buprenorphine today", [["Yes, ready", 0], ["Not ready", 1]], { hint: "From a brief negotiation interview", when: (v) => v.oud === 1 }),
      pick("withdrawal", "Withdrawal severity (COWS)", [["Under 8, none to mild", 0], ["8 to 12, mild to moderate", 1], ["Over 12, moderate to severe", 2]], { when: (v) => v.oud === 1 && v.treatment === 0 }),
      yes("pregnant", "Pregnant", 1, { initial: undefined, when: (v) => v.oud === 1 && v.treatment === 0 && v.withdrawal !== undefined }),
      yes("waiver", "Has a prescribing waiver", 1, { initial: undefined, hint: "No longer required for buprenorphine in the US since 2023", when: (v) => v.oud === 1 && v.treatment === 0 && v.withdrawal !== undefined }),
    ],
    compute: ({ oud, treatment, withdrawal, pregnant, waiver }) => {
      if (oud === 0) return { value: "Not applicable", tone: "info", verdict: "No opioid use disorder: this pathway does not apply" };
      if (treatment === 1) {
        return { value: "Not ready", tone: "caution", verdict: "Not ready to start: keep the offer open", detail: "Give brief counselling, offer naloxone and a route back to treatment, and arrange follow-up." };
      }
      const rows: [string, string][] = [["Withdrawal", ["None to mild", "Mild to moderate", "Moderate to severe"][withdrawal]]];
      if (pregnant === 1) rows.push(["Pregnancy", "Involve obstetric care and follow local guidance"]);
      if (waiver === 0) rows.push(["Prescribing", "Check local rules. The US federal waiver ended in 2023"]);
      if (withdrawal === 0) {
        return { value: "Wait", tone: "caution", verdict: "Withdrawal not yet enough: delay the first dose", detail: "Giving buprenorphine too early can bring on worse withdrawal. Offer home induction advice or return when symptoms build, with follow-up arranged.", rows };
      }
      return {
        value: "Start",
        tone: "ok",
        verdict: withdrawal === 1 ? "Ready and in withdrawal: buprenorphine can be started in the ED" : "Ready and in clear withdrawal: start buprenorphine in the ED",
        detail: "Reassess after the dose, then give a supply or a prompt appointment and link to ongoing care. Doses follow your local protocol.",
        rows,
      };
    },
    guide: {
      use: "Use it as a prompt for the usual steps when an ED patient has opioid use disorder and might begin buprenorphine before leaving.",
      method: ["No opioid use disorder: the pathway ends.", "Not ready: counselling, naloxone and follow-up.", "Ready: withdrawal under 8 on COWS means wait, 8 or more means start; note pregnancy."],
      cautions: [
        "No scoring formula was available, so this follows the general ED-initiated pathway and does not compute doses.",
        "Doses, timing and pregnancy care come from your local protocol and national guidance.",
        "The prescribing waiver question is kept for completeness. The US waiver requirement has ended.",
      ],
    },
    references: [
      { text: "D'Onofrio G, O'Connor PG, Pantalon MV, et al. Emergency department-initiated buprenorphine/naloxone treatment for opioid dependence: a randomized clinical trial. JAMA. 2015;313(16):1636-1644.", url: "https://pubmed.ncbi.nlm.nih.gov/25919527/" },
    ],
  },
];

/** Decimal places that keep small doses readable. */
function converted2Places(dose: number): number {
  return dose < 1 ? 3 : 2;
}

export default calcs;
