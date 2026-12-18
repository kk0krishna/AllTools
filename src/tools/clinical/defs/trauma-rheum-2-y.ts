import { clamp, heading, num, pick, round, logistic, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

const LEARN_FORM = "Item wording is shortened here. Use the official form for formal scoring.";

// TRISS coefficients (Boyd 1987, MTOS-derived): intercept, RTS, ISS, age over 54.
const TRISS_BLUNT = [-1.247, 0.9544, -0.0768, -1.9052] as const;
const TRISS_PENETRATING = [-0.6029, 1.143, -0.1516, -2.6676] as const;

const SNELLEN_DENOMINATORS = [200, 100, 70, 50, 40, 30, 25, 20, 15, 13, 10] as const;
const SNELLEN_METRIC = ["6/60", "6/30", "6/21", "6/15", "6/12", "6/9", "6/7.5", "6/6", "6/4.5", "6/4", "6/3"] as const;

// VACS 2.0 coefficients that are confirmed (Tate 2019, per unit, centred values).
const VACS2_ALBUMIN = { coef: -0.443, centre: 4, low: 2, high: 5 } as const;
const VACS2_WBC = { coef: 0.126, centre: 5.5, low: 2.5, high: 11 } as const;
const VACS2_BMI = { coef: -0.055, centre: 25, low: 15, high: 35 } as const;

const SDAI_BANDS: Band[] = [
  { upTo: 3.3, tone: "ok", verdict: "Remission" },
  { upTo: 11, tone: "caution", verdict: "Low disease activity" },
  { upTo: 26, tone: "elevated", verdict: "Moderate disease activity" },
  { upTo: Infinity, tone: "alarm", verdict: "High disease activity" },
];

const globalRating = (id: string, label: string, hint: string) =>
  pick(
    id,
    label,
    Array.from({ length: 21 }, (_, step): [string, number] => {
      const value = step / 2;
      const text = value === 0 ? "0 (very well)" : value === 10 ? "10 (very poor)" : value.toFixed(1);
      return [text, value];
    }),
    { initial: 0, hint },
  );

const wound = (value: string, tone: Outcome["tone"], verdict: string, detail: string): Outcome => ({ value, tone, verdict, detail });

const katzGrade = (dependent: number[]): { grade: string; text: string } => {
  const count = dependent.length;
  const prefix = (n: number) => [0, 1, 2, 3].slice(0, n).every((i) => dependent.includes(i));
  if (count === 0) return { grade: "A", text: "Independent in all six functions" };
  if (count === 1) return { grade: "B", text: "Dependent in one function only" };
  if (count === 6) return { grade: "G", text: "Dependent in all six functions" };
  const letters = ["", "", "C", "D", "E", "F"];
  if (count <= 5 && prefix(count - 1)) return { grade: letters[count], text: `Dependent in the first ${count - 1} listed functions and one other` };
  return { grade: "Other", text: "Dependent in at least two functions, not fitting grades C to F" };
};

const calcs: Calc[] = [
  {
    slug: "revised-urinary-incontinence-scale",
    name: "Revised Urinary Incontinence Scale (RUIS)",
    description: "Five-question symptom score for urinary incontinence, used to gauge severity and to follow change with treatment.",
    category: "surgery",
    alsoIn: ["obstetrics", "community-medicine", "medicine"],
    keywords: ["ruis", "urinary incontinence", "leakage", "urgency", "stress incontinence"],
    kind: "questionnaire",
    fields: [
      pick("urgency", "Leakage with urgency", [["Not at all", 0], ["Slightly", 1], ["Moderately", 2], ["Greatly", 3]], { initial: 0, hint: "How much it bothers the patient" }),
      pick("activity", "Leakage with exertion, cough or sneeze", [["Not at all", 0], ["Slightly", 1], ["Moderately", 2], ["Greatly", 3]], { initial: 0, hint: "How much it bothers the patient" }),
      pick("drops", "Leakage of small drops", [["Not at all", 0], ["Slightly", 1], ["Moderately", 2], ["Greatly", 3]], { initial: 0, hint: "How much it bothers the patient" }),
      pick("leakfreq", "How often leakage happens", [["Never", 0], ["Less than monthly", 1], ["A few times a month", 2], ["A few times a week", 3], ["Daily or nightly", 4]], { initial: 0 }),
      pick("lose", "Amount lost each time", [["None", 0], ["Drops", 1], ["Small splashes", 2], ["More", 3]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No incontinence symptoms reported" },
      { upTo: Infinity, tone: "info", verdict: "Symptoms present: higher totals mean more bothersome incontinence", detail: "The scale has no published severity cut-offs. Compare totals over time, before and after treatment." },
    ],
    guide: {
      use: "Use it to screen for how bad urinary leakage is, and to compare scores before and after treatment.",
      method: ["Three bother items score 0 to 3 each.", "Frequency scores 0 to 4 and amount scores 0 to 3.", "Add all five answers. The total runs from 0 to 16."],
      cautions: [LEARN_FORM, "No severity bands have been published for the total, so use it for change over time rather than for a label."],
    },
    references: [
      {
        text: "Sansoni J, Hawthorne G, Marosszeky N, et al. The Technical Manual for the Revised Incontinence and Patient Satisfaction Tools. University of Wollongong; 2011.",
        url: "https://www.bladderbowel.gov.au/assets/doc/ncms/Phase3InformationAndEvidence/ContinenceToolsValidationReport.pdf",
      },
    ],
  },
  {
    slug: "rule-of-7s-lyme-meningitis",
    name: "Rule of 7s for Lyme Meningitis",
    description: "Separates Lyme meningitis from aseptic meningitis in children from Lyme-endemic areas with a raised CSF cell count.",
    category: "pediatrics",
    alsoIn: ["microbiology", "neurology", "community-medicine"],
    keywords: ["lyme meningitis", "rule of 7s", "borrelia", "aseptic meningitis", "csf pleocytosis"],
    kind: "score",
    fields: [
      pick("headache", "Days of headache", [["Fewer than 7", 0], ["7 or more", 1]], { initial: 0 }),
      pick("csf", "Mononuclear cells in CSF", [["Under 70%", 0], ["70% or more", 1]], { initial: 0, hint: "Lymphocytes plus monocytes" }),
      yes("palsy", "Cranial nerve palsy", 1, { hint: "Facial (7th) or any other cranial nerve" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk for Lyme meningitis", detail: "Discharge can be considered if follow-up with a clinician is assured." },
      { upTo: Infinity, tone: "elevated", verdict: "Not low risk for Lyme meningitis", detail: "Consider antibiotics that cover Borrelia burgdorferi, chosen for the child's age." },
    ],
    guide: {
      use: "Use it for children aged 2 to 18 years in an area where Lyme disease is common, after a lumbar puncture shows CSF white cells of 10 per mm³ or more.",
      method: ["Headache for 7 days or more: 1 point.", "CSF mononuclear cells 70% or more: 1 point.", "Cranial nerve palsy: 1 point.", "0 points is low risk; 1 to 3 points is not low risk."],
      cautions: [
        "If CSF red cells exceed 500 per mm³, correct the white count by taking off 1 white cell for every 500 red cells before applying the rule.",
        "Do not rely on it when close follow-up is not available.",
        "It applies only to ages 2 to 18 years.",
      ],
    },
    references: [
      { text: "Garro AC, Rutman M, Simonsen K, et al. Pediatrics. 2009;123(5):e829-e834.", url: "https://pubmed.ncbi.nlm.nih.gov/19403476/" },
      { text: "Cohn KA, Thompson AD, Shah SS, et al. Pediatrics. 2012;129(1):e46-e53." },
    ],
  },
  {
    slug: "rule-of-nines-burns",
    name: "Rule of Nines (Burn Surface Area)",
    description: "Quick estimate of the percentage of body surface burned in an adult, from the regions involved.",
    category: "surgery",
    alsoIn: ["dermatology", "critical-care", "forensic-medicine", "anatomy"],
    keywords: ["rule of nines", "burns", "tbsa", "body surface area", "burn size", "ten"],
    kind: "score",
    unit: "% TBSA",
    fields: [
      pick("q1", "Head and face", [["None", 0], ["Half (4.5%)", 4.5], ["All (9%)", 9]], { initial: 0 }),
      pick("q2", "Chest and abdomen", [["None", 0], ["Half (9%)", 9], ["All (18%)", 18]], { initial: 0 }),
      pick("q3", "Back", [["None", 0], ["Half (9%)", 9], ["All (18%)", 18]], { initial: 0 }),
      pick("q4", "Right arm", [["None", 0], ["Half (4.5%)", 4.5], ["All (9%)", 9]], { initial: 0 }),
      pick("q5", "Left arm", [["None", 0], ["Half (4.5%)", 4.5], ["All (9%)", 9]], { initial: 0 }),
      pick("q6", "Genital area", [["None", 0], ["Burned (1%)", 1]], { initial: 0 }),
      pick("q7", "Right leg", [["None", 0], ["Half (9%)", 9], ["All (18%)", 18]], { initial: 0 }),
      pick("q8", "Left leg", [["None", 0], ["Half (9%)", 9], ["All (18%)", 18]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No burned area entered" },
      { upTo: 10, tone: "caution", verdict: "Smaller burn", detail: "Estimate again with a finer chart once the patient is stable." },
      { upTo: 20, tone: "elevated", verdict: "Over 10% of body surface", detail: "Partial-thickness burns above 10% are a usual trigger for burn-centre referral." },
      { upTo: Infinity, tone: "alarm", verdict: "Large burn: formal fluid resuscitation is usually needed", detail: "Adult resuscitation formulas such as Parkland are generally started at about 20% or more." },
    ],
    guide: {
      use: "Use it in the emergency setting to size a burn in an adult, as a guide to fluids, pain control and transfer.",
      method: ["Head and face 9%, each arm 9%, each leg 18%.", "Chest and abdomen 18%, back 18%, genital area 1%.", "Add the burned fraction of each region."],
      cautions: [
        "Count only partial and full thickness burns. Leave out simple redness.",
        "It is less accurate in children, in obesity and for very large or very small burns. Use a Lund and Browder chart once stable.",
      ],
    },
    references: [
      { text: "Wallace AB. The exposure treatment of burns. Lancet. 1951;257(6653):501-504." },
      { text: "Wachtel TL, Berry CC, Wachtel EE, Frank HA. Burns. 2000;26(2):156-170.", url: "https://pubmed.ncbi.nlm.nih.gov/10716359/" },
    ],
  },
  {
    slug: "sdai-rheumatoid-arthritis",
    name: "Simple Disease Activity Index (SDAI) for Rheumatoid Arthritis",
    description: "Disease activity in rheumatoid arthritis from joint counts, CRP and patient and clinician global ratings.",
    category: "rheumatology",
    alsoIn: ["orthopedics", "medicine", "pathology"],
    keywords: ["sdai", "rheumatoid arthritis", "disease activity", "remission", "joint count", "crp"],
    kind: "equation",
    fields: [
      num("tender", "Tender joints", "none", 0, 28, { hint: "Count of 28 joints" }),
      num("swollen", "Swollen joints", "none", 0, 28, { hint: "Count of 28 joints" }),
      num("crp", "C-reactive protein", "crp", 0, 500),
      globalRating("pt", "Patient global assessment", "How well the patient feels the arthritis lets them do, 0 to 10"),
      globalRating("md", "Clinician global assessment", "The clinician's view of the patient's arthritis activity, 0 to 10"),
    ],
    compute: ({ tender, swollen, crp, pt, md }) => {
      const crpDl = crp / 10;
      const sdai = round(tender + swollen + crpDl + pt + md, 1);
      const band = SDAI_BANDS.find((entry) => sdai <= entry.upTo) ?? SDAI_BANDS[SDAI_BANDS.length - 1];
      return {
        value: sdai,
        unit: "points",
        tone: band.tone,
        verdict: band.verdict,
        rows: [["CRP used", `${round(crpDl, 2)} mg/dL`]],
      };
    },
    guide: {
      use: "Use it at each visit to place a patient with rheumatoid arthritis in remission or in low, moderate or high activity, and to judge response to a change of drug.",
      method: ["SDAI = tender joints + swollen joints + CRP (mg/dL) + patient global + clinician global.", "Both global ratings run 0 to 10.", "Remission 3.3 or less; low above 3.3 to 11; moderate above 11 to 26; high above 26."],
      cautions: ["Enter CRP in mg/L or mg/dL; the sum always uses mg/dL.", "The Clinical Disease Activity Index leaves out CRP and is an option when no laboratory result is at hand."],
    },
    references: [
      { text: "Smolen JS, Breedveld FC, Schiff MH, et al. Rheumatology (Oxford). 2003;42(2):244-257.", url: "https://doi.org/10.1093/rheumatology/keg072" },
      { text: "Aletaha D, Smolen JS. Clin Exp Rheumatol. 2005;23(5 Suppl 39):S100-S108.", url: "https://pubmed.ncbi.nlm.nih.gov/16273793/" },
    ],
  },
  {
    slug: "simplified-motor-score",
    name: "Simplified Motor Score (SMS)",
    description: "Three-level motor response score used in place of the Glasgow Coma Scale to judge head injury in trauma.",
    category: "neurology",
    alsoIn: ["critical-care", "anesthesia", "surgery", "forensic-medicine"],
    keywords: ["simplified motor score", "sms", "head injury", "gcs", "traumatic brain injury", "motor response"],
    kind: "score",
    fields: [pick("patient_response", "Best motor response", [["Obeys commands", 2], ["Localises pain", 1], ["Withdraws from pain, or worse", 0]], { hint: "Score the best response seen" })],
    bands: [
      { upTo: 0, tone: "alarm", verdict: "Withdraws from pain or worse", detail: "Scores below 2 go with worse outcomes. Keep the threshold for a head CT low." },
      { upTo: 1, tone: "elevated", verdict: "Localises pain", detail: "Scores below 2 go with worse outcomes. Keep the threshold for a head CT low." },
      { upTo: Infinity, tone: "ok", verdict: "Obeys commands" },
    ],
    guide: {
      use: "Use it before hospital or in the emergency department to grade possible traumatic brain injury quickly.",
      method: ["Obeys commands: 2.", "Localises pain: 1.", "Withdraws from pain or worse: 0."],
      cautions: ["Studies found it about as good as the GCS for brain injury, neurosurgery and intubation, but these were retrospective.", "Do not base management on this score alone."],
    },
    references: [
      { text: "Gill M, Windemuth R, Steele R, Green SM. Ann Emerg Med. 2005;45(1):37-42.", url: "https://pubmed.ncbi.nlm.nih.gov/15635308/" },
      { text: "Haukoos JS, Gill MR, Rabon RE, et al. Ann Emerg Med. 2007;50(1):18-24.", url: "https://pubmed.ncbi.nlm.nih.gov/17113193/" },
    ],
  },
  {
    slug: "slics-subaxial-injury",
    name: "Subaxial Injury Classification and Severity Scale (SLICS)",
    description: "Scores injuries of the lower cervical spine to suggest whether to treat with or without surgery.",
    category: "orthopedics",
    alsoIn: ["surgery", "neurology", "radiology", "critical-care"],
    keywords: ["slics", "slic", "subaxial", "cervical spine injury", "spine trauma", "discoligamentous complex"],
    kind: "score",
    fields: [
      pick("morph", "Injury shape on imaging", [["No abnormality", 0], ["Compression", 1], ["Burst", 2], ["Distraction, such as facet perch or hyperextension", 3], ["Rotation or translation, such as facet dislocation", 4]], { initial: 0 }),
      pick("dis", "Discoligamentous complex", [["Intact", 0], ["Indeterminate, such as isolated interspinous widening or MRI signal change only", 1], ["Disrupted, such as disc space widening, facet perch or dislocation, kyphosis", 2]], { initial: 0, hint: "Seen on X-ray or MRI" }),
      pick("neuro", "Neurological status", [["Intact", 0], ["Nerve root injury", 1], ["Complete cord injury", 2], ["Incomplete cord injury", 3]], { initial: 0, hint: "From examination" }),
      yes("cord", "Continuous cord compression with a deficit", 1, { hint: "Signal change in the cord on MRI", initial: undefined, when: (v) => v.neuro > 0 }),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Non-operative treatment" },
      { upTo: 4, tone: "caution", verdict: "Non-operative or operative treatment", detail: "Decide by clinical judgement and shared decision making." },
      { upTo: Infinity, tone: "alarm", verdict: "Operative treatment", detail: "May include realignment, decompression where needed, and stabilisation." },
    ],
    guide: {
      use: "Use it for a fracture or ligament injury of the cervical spine below C2, using X-ray, CT or MRI.",
      method: ["Add points for shape (0 to 4), disc and ligament complex (0 to 2) and nerve status (0 to 3).", "Add 1 if there is continuous cord compression and a deficit.", "Under 4 non-operative, 4 either, 5 or more operative."],
      cautions: ["MRI can pick up cord or ligament signal in minor injuries, which inflates the total.", "A total of 4 is a judgement call."],
    },
    references: [{ text: "Patel AA, Dailey A, Brodke DS, et al. Neurosurg Focus. 2008;25(5):E8.", url: "https://doi.org/10.3171/FOC.2008.25.11.E8" }],
  },
  {
    slug: "tlics-thoracolumbar-injury",
    name: "Thoracolumbar Injury Classification and Severity Scale (TLICS)",
    description: "Scores thoracolumbar spine fractures from injury shape, nerve status and ligament injury to guide surgery decisions.",
    category: "orthopedics",
    alsoIn: ["surgery", "neurology", "radiology", "critical-care"],
    keywords: ["tlics", "tlicss", "thoracolumbar fracture", "spine trauma", "burst fracture", "posterior ligamentous complex"],
    kind: "score",
    fields: [
      pick("morph", "Injury shape", [["Compression fracture", 1], ["Burst fracture", 2], ["Translation or rotation", 3], ["Distraction", 4], ["None of these", 0]], { initial: 4 }),
      pick("neuro", "Neurological involvement", [["Intact", 0], ["Nerve root", 2], ["Complete cord", 2], ["Incomplete cord", 3], ["Cauda equina", 3]], { initial: 0 }),
      pick("pos", "Posterior ligamentous complex", [["Intact", 0], ["Injury suspected or uncertain", 2], ["Injured", 3]], { initial: 0, hint: "Needs at least CT; MRI if the posterior elements are not seen" }),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Non-operative treatment", detail: "Bracing is usual. A neurological deficit may still call for decompression." },
      { upTo: 4, tone: "caution", verdict: "Non-operative or operative treatment", detail: "Surgeon's choice. A bracing trial with upright films can test stability." },
      { upTo: Infinity, tone: "alarm", verdict: "Operative treatment", detail: "Stabilisation, with or without reduction of the fracture." },
    ],
    guide: {
      use: "Use it for fractures of the thoracolumbar vertebral body, pars or pedicle, and for significant ligament injury.",
      method: ["Shape: compression 1, burst 2, translation or rotation 3, distraction 4.", "Nerve status: none 0, root or complete cord 2, incomplete cord or cauda equina 3.", "Posterior ligaments: intact 0, uncertain 2, injured 3.", "0 to 3 non-operative, 4 either, 5 or more operative."],
      cautions: ["Look for widened facets and interspinous spaces on CT. Get MRI if the posterior elements cannot be seen.", "Allow for bone disease such as osteoporosis, infection or tumour."],
    },
    references: [
      { text: "Lee JY, Vaccaro AR, Lim MR, et al. J Orthop Sci. 2005;10(6):671-675.", url: "https://doi.org/10.1007/s00776-005-0956-y" },
      { text: "Bono CM, Vaccaro AR, Hurlbert RJ, et al. J Orthop Trauma. 2006;20(8):567-572.", url: "https://pubmed.ncbi.nlm.nih.gov/16990729/" },
    ],
  },
  {
    slug: "triss-trauma-survival",
    name: "Trauma and Injury Severity Score (TRISS)",
    description: "Chance of survival after blunt or penetrating trauma from the Revised Trauma Score, Injury Severity Score and age.",
    category: "surgery",
    alsoIn: ["critical-care", "forensic-medicine", "community-medicine"],
    keywords: ["triss", "trauma survival", "rts", "iss", "probability of survival", "injury severity"],
    kind: "equation",
    fields: [
      pick("traumatype", "Type of injury", [["Blunt", 0], ["Penetrating", 1]]),
      num("rts", "Revised Trauma Score", "none", 0, 7.8408, { hint: "0 to 7.8408" }),
      num("iss", "Injury Severity Score", "none", 1, 75, { hint: "1 to 75" }),
      pick("a", "Age", [["54 years or younger", 0], ["Over 54 years", 1]]),
    ],
    compute: ({ traumatype, rts, iss, a }) => {
      const [b0, b1, b2, b3] = traumatype === 1 ? TRISS_PENETRATING : TRISS_BLUNT;
      const survival = round(logistic(b0 + b1 * rts + b2 * iss + b3 * a), 1);
      return survival >= 50
        ? { value: survival, unit: "%", tone: "caution", verdict: "Survival more likely than not", detail: "Used to compare observed with expected outcomes in a trauma system." }
        : { value: survival, unit: "%", tone: "alarm", verdict: "Survival less likely than not", detail: "Used to compare observed with expected outcomes in a trauma system." };
    },
    guide: {
      use: "Use it for audit and research on trauma care. It sets the expected survival for a patient against what happened.",
      method: ["b = b0 + b1 × RTS + b2 × ISS + b3 × age group.", "Blunt: b0 -1.2470, b1 0.9544, b2 -0.0768, b3 -1.9052.", "Penetrating: b0 -0.6029, b1 1.1430, b2 -0.1516, b3 -2.6676.", "Survival = 1 ÷ (1 + e^-b)."],
      cautions: ["No treatment decisions rest on it.", "The coefficients come from the 1980s MTOS data. Newer registries use updated ones.", "RTS and ISS must be worked out first."],
    },
    references: [{ text: "Boyd CR, Tolson MA, Copes WS. J Trauma. 1987;27(4):370-378.", url: "https://pubmed.ncbi.nlm.nih.gov/3106646/" }],
  },
  {
    slug: "urine-output-fluid-balance",
    name: "Urine Output and Fluid Balance",
    description: "Urine output per kilogram per hour, with net fluid balance when intake is entered, for adults and children.",
    category: "nephrology",
    alsoIn: ["physiology", "critical-care", "pediatrics", "medicine"],
    keywords: ["urine output", "oliguria", "fluid balance", "ml/kg/hr", "intake output", "aki"],
    kind: "equation",
    fields: [
      num("wt", "Weight", "weight", 0.3, 400),
      num("uop", "Total urine output", "mL", 0, 20000),
      num("hrs", "Collection time", "hours", 0.5, 72, { initial: 24 }),
      num("ins", "Fluid intake", "mL", 0, 30000, { optional: true, hint: "Gives the net balance" }),
    ],
    compute: ({ wt, uop, hrs, ins }) => {
      if (!(wt > 0 && hrs > 0)) return { value: "Check values", tone: "caution", verdict: "Weight and hours must be above zero" };
      const rate = round(uop / (wt * hrs), 2);
      const perDay = round((uop * 24) / hrs);
      const rows: [string, string][] = [["Per 24 hours", `${perDay} mL`], ["Usual adult range", "800 to 2000 mL a day"]];
      if (ins !== undefined) {
        const balance = round(ins - uop);
        rows.push(["Net balance (intake minus urine)", `${balance > 0 ? "+" : ""}${balance} mL`]);
      }
      const common = { value: rate, unit: "mL/kg/h", rows };
      if (rate < 0.5) return { ...common, tone: "alarm", verdict: "Oliguria", detail: "Below 0.5 mL/kg/h, the adult threshold. Children are oliguric below 1 mL/kg/h." };
      if (rate < 1) return { ...common, tone: "caution", verdict: "Normal for an adult, low for a child", detail: "A child is oliguric below 1 mL/kg/h." };
      return { ...common, tone: "ok", verdict: "Above the oliguria limits for adults and children" };
    },
    guide: {
      use: "Use it to judge kidney injury and fluid status from a timed urine collection.",
      method: ["Rate = urine volume ÷ (weight × hours).", "Net balance = intake − urine output.", "Oliguria: under 0.5 mL/kg/h in adults, under 1 mL/kg/h in children."],
      cautions: ["The net balance ignores insensible losses (about 400 mL a day in adults), stool, drains and metabolic water.", "Judge a low rate over several hours, not one reading."],
    },
    references: [
      { text: "Israni AK, Kasiske BL. Laboratory assessment of kidney disease. In: Brenner and Rector's The Kidney. Elsevier." },
      { text: "Landry DW, Bazari H. Approach to the patient with renal disease. In: Goldman L, Schafer AI, eds. Cecil Medicine. Elsevier." },
    ],
  },
  {
    slug: "vacs-index-1",
    name: "VACS Index 1.0 (Veterans Aging Cohort Study)",
    description: "Points score from age, blood tests and hepatitis C that tracks five-year mortality in people with HIV or hepatitis C.",
    category: "medicine",
    alsoIn: ["microbiology", "community-medicine", "gastroenterology"],
    keywords: ["vacs", "vacs index", "hiv mortality", "hepatitis c", "fib-4", "veterans aging cohort"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 50", 0], ["50 to 64", 12], ["65 or older", 27]], { initial: 0 }),
      pick("cd4", "CD4 count (cells/mm³)", [["500 or more", 0], ["350 to 499", 6], ["200 to 349", 6], ["100 to 199", 10], ["50 to 99", 28], ["Under 50", 29]], { initial: 0 }),
      pick("rna", "HIV-1 RNA (copies/mL)", [["Under 500", 0], ["500 to 99,999", 7], ["100,000 or more", 14]], { initial: 0 }),
      pick("hgb", "Haemoglobin (g/dL)", [["14 or more", 0], ["12 to 13.9", 10], ["10 to 11.9", 22], ["Under 10", 38]], { initial: 0 }),
      pick("fib4", "FIB-4 index", [["Under 1.45", 0], ["1.45 to 3.25", 6], ["Over 3.25", 25]], { initial: 0 }),
      pick("egfr", "eGFR (mL/min)", [["60 or more", 0], ["45 to 59.9", 6], ["30 to 44.9", 8], ["Under 30", 26]], { initial: 0 }),
      yes("hepc", "Hepatitis C co-infection", 5),
    ],
    bands: [
      { upTo: Infinity, tone: "info", verdict: "Higher totals mean higher five-year mortality", detail: "The total runs from 0 to 164. The reference gives no cut-offs, so use it to rank and to follow change." },
    ],
    guide: {
      use: "Use it to help judge prognosis in people with HIV or hepatitis C, for example when planning goals of care.",
      method: ["Add the points from each row: age, CD4, HIV RNA, haemoglobin, FIB-4, eGFR and hepatitis C.", "FIB-4 = age × AST ÷ (platelets × √ALT), with platelets in ×10⁹/L."],
      cautions: [
        "Built mostly on men in a US veteran cohort, with few people aged 65 or more and few with serious kidney disease.",
        "About half of the patients began antiretrovirals before 2004, so effects of newer drugs are not captured.",
        "A percentage mortality is not given here because the supplied reference had no risk table. VACS 2.0 is the newer version.",
      ],
    },
    references: [
      { text: "Tate JP, Justice AC, Hughes MD, et al. AIDS. 2013;27(4):563-572.", url: "https://pubmed.ncbi.nlm.nih.gov/23095314/" },
      { text: "Bebu I, Tate J, Rimland D, et al. J Acquir Immune Defic Syndr. 2014;65(2):226-230." },
    ],
  },
  {
    slug: "vacs-index-2",
    name: "VACS Index 2.0 (partial: albumin, WBC, BMI)",
    description: "FIB-4 and the relative mortality hazard from albumin, white cell count and BMI in HIV; the full index is not computed.",
    category: "medicine",
    alsoIn: ["microbiology", "community-medicine", "gastroenterology"],
    keywords: ["vacs 2.0", "vacs index", "hiv mortality", "fib-4", "albumin", "veterans aging cohort"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 100),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]], { optional: true }),
      num("bmi", "BMI", "bmi", 10, 70),
      num("cd4", "CD4 count", "cellsPerUl", 0, 3000, { optional: true }),
      num("egfr", "Estimated GFR", "gfr", 3, 200, { optional: true }),
      num("hiv", "HIV-1 RNA (copies/mL)", "none", 0, 10000000, { optional: true }),
      num("hemoglobin", "Haemoglobin", "haemoglobin", 3, 20, { optional: true }),
      num("alt", "ALT", "enzyme", 1, 5000),
      num("ast", "AST", "enzyme", 1, 5000),
      num("platelet", "Platelet count", "cells", 5, 2000),
      num("wbc", "White cell count", "cells", 0.1, 500),
      num("alb", "Albumin", "albumin", 0.5, 6.5),
      pick("hcv", "Hepatitis C co-infection", [["No", 0], ["Yes", 1]], { optional: true }),
    ],
    compute: ({ age, bmi, alt, ast, platelet, wbc, alb }) => {
      const fib4 = (age * ast) / (platelet * Math.sqrt(alt));
      const term = (m: { coef: number; centre: number; low: number; high: number }, x: number) => m.coef * (clamp(x, m.low, m.high) - m.centre);
      const logHazard = term(VACS2_ALBUMIN, alb) + term(VACS2_WBC, wbc) + term(VACS2_BMI, bmi);
      const hazard = round(Math.exp(logHazard), 2);
      return {
        value: hazard,
        unit: "× relative hazard",
        tone: "info",
        verdict: "Partial result only: albumin, white cells and BMI",
        detail: "This is not the VACS 2.0 score. The age, CD4, viral load, haemoglobin, FIB-4, kidney and hepatitis C terms are not included.",
        rows: [
          ["FIB-4", String(round(fib4, 2))],
          ["Albumin term (reference 4 g/dL)", String(round(term(VACS2_ALBUMIN, alb), 3))],
          ["White cell term (reference 5.5)", String(round(term(VACS2_WBC, wbc), 3))],
          ["BMI term (reference 25)", String(round(term(VACS2_BMI, bmi), 3))],
        ],
      };
    },
    guide: {
      use: "Use it to compute FIB-4 and to see how far albumin, white cell count and BMI shift mortality risk in a person with HIV.",
      method: [
        "Log hazard = -0.443 × (albumin − 4) + 0.126 × (WBC − 5.5) − 0.055 × (BMI − 25).",
        "Albumin is held to 2 to 5 g/dL, WBC to 2.5 to 11 ×10⁹/L, BMI to 15 to 35.",
        "Relative hazard = e^(log hazard), against a person at 4 g/dL, 5.5 and 25.",
        "FIB-4 = age × AST ÷ (platelets × √ALT).",
      ],
      cautions: [
        "The full VACS 2.0 model was not confirmed from a primary source, so the index and the five-year risk are not computed.",
        "Only the albumin, white cell and BMI coefficients are published in the open appendix of the 2019 paper.",
        "Sex, CD4, kidney function, viral load, haemoglobin and hepatitis C are optional here because they do not change this result.",
      ],
    },
    references: [
      { text: "Tate JP, Sterne JAC, Justice AC. AIDS. 2019;33(5):903-912.", url: "https://pubmed.ncbi.nlm.nih.gov/30649058/" },
      { text: "McGinnis KA, Justice AC, Moore RD, et al. Clin Infect Dis. 2021;ciab883.", url: "https://pubmed.ncbi.nlm.nih.gov/34609485/" },
    ],
  },
  {
    slug: "snellen-visual-acuity",
    name: "Snellen Visual Acuity Conversion",
    description: "Turns the lowest line read on a Snellen chart into a fraction, metric, decimal and logMAR value.",
    category: "ophthalmology",
    alsoIn: ["physiology", "community-medicine", "anatomy"],
    keywords: ["snellen", "visual acuity", "20/20", "logmar", "eye chart", "vision screening"],
    kind: "scale",
    fields: [pick("line", "Smallest line read correctly", SNELLEN_DENOMINATORS.map((d, i): [string, number] => [`Line ${i + 1} (20/${d})`, i]), { hint: "Test each eye alone, then both together" })],
    compute: ({ line }) => {
      const denominator = SNELLEN_DENOMINATORS[line];
      const rows: [string, string][] = [
        ["Metric", SNELLEN_METRIC[line]],
        ["Decimal", (20 / denominator).toFixed(2)],
        ["logMAR", Math.log10(denominator / 20).toFixed(2)],
      ];
      const value = `20/${denominator}`;
      if (line <= 1) return { value, tone: "alarm", verdict: "Markedly reduced vision", rows };
      if (line <= 3) return { value, tone: "elevated", verdict: "Moderately reduced vision", rows };
      if (line <= 6) return { value, tone: "caution", verdict: "Slightly below normal", rows };
      return { value, tone: "ok", verdict: "Normal or better", rows };
    },
    guide: {
      use: "Use it to record and convert distance acuity from a chart read at 20 feet (6 m), or a screen set up to match.",
      method: ["Find the smallest line read correctly.", "Fraction is 20 over the line's denominator; decimal is 20 ÷ denominator.", "logMAR = log10(denominator ÷ 20)."],
      cautions: [
        "A screen-based test is a screen only and does not replace formal testing.",
        "Sudden loss of vision, or new dark patches, needs urgent eye review.",
        "If no letters can be read, record counting fingers, hand movement or light perception instead.",
        "Presbyopia can spoil a near test in people over 40.",
      ],
    },
    references: [
      { text: "Snellen H. Probebuchstaben zur Bestimmung der Sehschärfe. Utrecht: Van de Weijer; 1862." },
      { text: "Perera C, Chakrabarti R, Islam FMA, Crowston J. Eye. 2015;29(7):888-894.", url: "https://pubmed.ncbi.nlm.nih.gov/25931168/" },
    ],
  },
  {
    slug: "wound-closure-classification",
    name: "Wound Closure Classification",
    description: "Chooses primary, secondary or tertiary closure for an open wound, with the usual timing and care.",
    category: "surgery",
    alsoIn: ["pathology", "orthopedics", "critical-care"],
    keywords: ["wound closure", "primary intention", "secondary intention", "delayed primary closure", "laceration", "trauma"],
    kind: "scale",
    fields: [
      pick("classification", "Wound features", [
        ["Clean, little tissue lost, such as surgical wound or clean laceration", 1],
        ["Tissue loss stops the edges meeting without tension, edges not viable, ulcer or abscess cavity", 2],
        ["Grossly contaminated, with or without tissue loss", 3],
      ]),
    ],
    compute: ({ classification }) =>
      classification === 1
        ? wound("Primary", "ok", "Close by primary (first) intention", "Bring the edges together. Best within 6 to 8 hours of injury, and up to 24 hours if well supplied with blood.")
        : classification === 2
          ? wound("Secondary", "caution", "Leave open to heal by secondary intention", "No surgical closure. Dress daily and consider negative pressure therapy.")
          : wound("Tertiary", "elevated", "Delayed primary closure (third intention)", "Explore, irrigate and debride well. Watch for 3 to 7 days, then close or graft. Negative pressure therapy may help."),
    guide: {
      use: "Use it for open wounds, most often after trauma, to pick the closure plan.",
      method: ["Clean wound with little loss: primary.", "Significant loss, non-viable edges, ulcer or abscess: secondary.", "Gross contamination such as soil, faeces, bites or projectiles: tertiary (delayed primary)."],
      cautions: [
        "Patient factors, nutrition and surgeon judgement alter the timing.",
        "Evidence is mixed for abdominal and open orthopaedic wounds. Trauma guidance advises closing skin over open fractures at first debridement where possible.",
      ],
    },
    references: [
      { text: "Kumar S, Leaper DJ. Classification and management of acute wounds. Surgery (Oxford). 2005;23(2):47-51." },
      { text: "American College of Surgeons TQIP. Best Practices in the Management of Orthopaedic Trauma.", url: "https://www.facs.org/media/mkbnhqtw/ortho_guidelines.pdf" },
    ],
  },
  {
    slug: "nrpe-natriuretic-response",
    name: "Natriuretic Response Prediction Equation (NRPE)",
    description: "Predicts six-hour sodium loss after an IV loop diuretic in acute heart failure from a spot urine sample.",
    category: "cardiology",
    alsoIn: ["nephrology", "pharmacology", "physiology"],
    keywords: ["nrpe", "natriuresis", "loop diuretic", "diuretic response", "acute heart failure", "spot urine sodium"],
    kind: "equation",
    fields: [
      num("egfr", "eGFR", "gfr", 5, 200),
      num("height", "Height", "height", 100, 230),
      num("weight", "Weight", "weight", 30, 350),
      num("cr_serum", "Serum creatinine", "creatinine", 0.1, 30),
      num("cr_urine", "Urine creatinine", "urineCreatinine", 1, 600, { hint: "From the same spot sample as the sodium" }),
      num("na_urine", "Urine sodium", "electrolyte", 0, 300, { hint: "Spot sample 1 to 2 hours after the dose" }),
    ],
    compute: ({ egfr, height, weight, cr_serum, cr_urine, na_urine }) => {
      const bsa = 0.007184 * height ** 0.725 * weight ** 0.425;
      const urineMl = egfr * (bsa / 1.73) * (cr_serum / cr_urine) * 60 * 3.25;
      const sodium = round((urineMl * na_urine) / 1000, 1);
      const rows: [string, string][] = [["Body surface area (DuBois)", `${round(bsa, 2)} m²`], ["Predicted urine volume", `${round(urineMl)} mL`]];
      if (sodium <= 50) return { value: sodium, unit: "mmol Na", tone: "alarm", verdict: "Poor response", detail: "Raise the loop diuretic dose, add a second diuretic class, or consider acetazolamide or ultrafiltration if it persists.", rows };
      if (sodium <= 100) return { value: sodium, unit: "mmol Na", tone: "caution", verdict: "Suboptimal response", detail: "Adjust dose or frequency, add a synergistic diuretic and recheck salt and fluid intake.", rows };
      return { value: sodium, unit: "mmol Na", tone: "ok", verdict: "Excellent response", detail: "Continue the regimen and watch for over-diuresis and kidney function.", rows };
    },
    guide: {
      use: "Use it in adults admitted with acute decompensated heart failure on IV loop diuretics, to see early whether the response is adequate.",
      method: [
        "DuBois body surface area: 0.007184 × height (cm) to the power 0.725 × weight (kg) to the power 0.425.",
        "Estimated urine volume in mL: eGFR, scaled by BSA over 1.73, times the serum to urine creatinine ratio, times 60 × 3.25.",
        "Sodium in mmol: that volume times urine sodium (mmol/L), divided by 1000.",
        "Over 6 hours: 50 mmol or less poor, above 50 to 100 suboptimal, above 100 excellent.",
      ],
      cautions: ["Collect the spot urine 1 to 2 hours after the dose. Wrong timing reduces accuracy.", "Serum and urine creatinine must be in the same unit.", "Derived with the 2009 CKD-EPI eGFR; checked for IV loop diuretics in inpatients only."],
    },
    references: [
      { text: "Testani JM, Hanberg JS, Cheng S, et al. Circ Heart Fail. 2016;9(1):e002370.", url: "https://pubmed.ncbi.nlm.nih.gov/26721915/" },
      { text: "Rao VS, Ivey-Miranda JB, Cox ZL, et al. J Am Coll Cardiol. 2021;77(6):695-708.", url: "https://pubmed.ncbi.nlm.nih.gov/33573739/" },
    ],
  },
  {
    slug: "katz-adl-index",
    name: "Katz Index of Independence in Activities of Daily Living",
    description: "Grades basic daily function from bathing to feeding, to show disability and care needs in older or ill adults.",
    category: "medicine",
    alsoIn: ["community-medicine", "orthopedics", "neurology"],
    keywords: ["katz adl", "activities of daily living", "functional status", "disability", "geriatric assessment"],
    kind: "scale",
    fields: [
      heading("A person who refuses a task counts as dependent in it, even if able."),
      pick("a", "Bathing", [["Independent: bathes alone or needs help with one part only", 1], ["Dependent: help with more than one part, with getting in or out, or not bathing self", 0]], { initial: 0 }),
      pick("b", "Dressing", [["Independent: gets clothes and dresses, fasteners included (shoelaces excluded)", 1], ["Dependent: does not dress self or stays partly undressed", 0]], { initial: 0 }),
      pick("c", "Toileting", [["Independent: reaches and uses the toilet and cleans self", 1], ["Dependent: uses bedpan or commode, or needs help to get to or use the toilet", 0]], { initial: 0 }),
      pick("d", "Transferring", [["Independent: moves in and out of bed and chair alone", 1], ["Dependent: needs help, or does not manage a transfer", 0]], { initial: 0 }),
      pick("e", "Continence", [["Independent: full control of bladder and bowel", 1], ["Dependent: partial or total incontinence, enemas, catheter or regulated use of urinal or bedpan", 0]], { initial: 0 }),
      pick("f", "Feeding", [["Independent: gets food from plate to mouth (cutting and buttering excluded)", 1], ["Dependent: needs help to eat, does not eat, or is fed parenterally", 0]], { initial: 0 }),
    ],
    compute: (values) => {
      const order = ["a", "b", "c", "d", "e", "f"];
      const dependent = order.flatMap((id, index) => (values[id] === 0 ? [index] : []));
      const { grade, text } = katzGrade(dependent);
      const independentCount = 6 - dependent.length;
      const tone = grade === "A" ? "ok" : grade === "B" ? "caution" : grade === "Other" ? "elevated" : "alarm";
      return {
        value: grade === "Other" ? "Other" : `Grade ${grade}`,
        tone: grade === "C" ? "elevated" : tone,
        verdict: text,
        detail: "Use the deficits to plan therapy, home safety, long-term care and carer support.",
        rows: [["Independent functions", `${independentCount} of 6`]],
      };
    },
    guide: {
      use: "Use it to record basic self-care in older adults and people with chronic illness, and to follow decline or recovery.",
      method: ["Mark each of six functions independent or dependent: bathing, dressing, toileting, transferring, continence, feeding.", "A: none dependent. B: one dependent.", "C to F: dependent in bathing plus one more (C), bathing, dressing plus one (D), adding toileting (E), adding transferring (F).", "G: all six dependent. Other: two or more dependent, fitting none of C to F."],
      cautions: ["It has a floor effect and misses small changes at low function.", "It leaves out instrumental activities such as shopping and managing money."],
    },
    references: [
      { text: "Katz S, Ford AB, Moskowitz RW, et al. JAMA. 1963;185:914-919.", url: "https://pubmed.ncbi.nlm.nih.gov/14044222/" },
      { text: "Katz S, Downs TD, Cash HR, Grotz RC. Gerontologist. 1970;10(1):20-30.", url: "https://pubmed.ncbi.nlm.nih.gov/5420677/" },
    ],
  },
];

export default calcs;
