import { logistic, num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "pediatric-trauma-score",
    name: "Paediatric Trauma Score (PTS)",
    description: "Grades injury severity and triage priority in injured children across six clinical findings.",
    category: "pediatrics",
    alsoIn: ["surgery", "critical-care", "forensic-medicine"],
    keywords: ["pediatric trauma score", "pts", "trauma triage", "child injury", "paediatric trauma"],
    kind: "score",
    fields: [
      pick("weight", "Child weight", [
        ["Over 20 kg (>44 lb)", 2],
        ["10 to 20 kg (22 to 44 lb)", 1],
        ["Under 10 kg (<22 lb)", -1],
      ], { initial: 0 }),
      pick("airway", "Airway status", [
        ["Normal", 2],
        ["Maintainable", 1],
        ["Unmaintainable", -1],
      ], { initial: 0 }),
      pick("bp", "Systolic blood pressure", [
        [">90 mmHg (or radial pulse palpable)", 2],
        ["50 to 90 mmHg (or femoral pulse palpable)", 1],
        ["<50 mmHg (or no pulse palpable)", -1],
      ], { initial: 0, hint: "Use pulse palpation if an appropriately sized cuff is unavailable" }),
      pick("cns", "Central nervous system", [
        ["Awake", 2],
        ["Obtunded or any loss of consciousness", 1],
        ["Comatose or decerebrate", -1],
      ], { initial: 0 }),
      pick("skeletal", "Skeletal injury", [
        ["None", 2],
        ["Closed fracture", 1],
        ["Open or multiple fractures", -1],
      ], { initial: 0 }),
      pick("wounds", "Open or cutaneous wounds", [
        ["None", 2],
        ["Minor", 1],
        ["Major or penetrating", -1],
      ], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "alarm", verdict: "Critical trauma with high mortality risk", detail: "Immediate resuscitation and urgent paediatric trauma centre transfer." },
      { upTo: 8, tone: "elevated", verdict: "Significant trauma (PTS <=8)", detail: "Triage to a paediatric trauma centre for full evaluation and resuscitation." },
      { upTo: Infinity, tone: "ok", verdict: "Minor trauma (PTS >8)", detail: "No deaths occurred above 8 in the derivation and validation cohorts, though ongoing reassessment remains necessary." },
    ],
    guide: {
      use: "Use at the scene or emergency department arrival to triage injured children under 18 years old.",
      method: [
        "Score each of the six categories as +2, +1 or −1, giving a total from −6 to 12.",
        "Scores of 8 or lower warrant trauma centre triage.",
      ],
      cautions: [
        "Poorly validated for detecting isolated solid-organ injury in blunt abdominal trauma.",
        "Reassess repeatedly as airway, perfusion or mental state evolves.",
      ],
    },
    references: [
      { text: "Tepas JJ 3rd, Mollitt DL, Talbert JL, Bryant M. J Pediatr Surg. 1987;22(1):14-18.", url: "https://pubmed.ncbi.nlm.nih.gov/3102714/" },
      { text: "Tepas JJ 3rd, Ramenofsky ML, Mollitt DL, Gans BM, DiScala C. J Trauma. 1988;28(4):425-429.", url: "https://pubmed.ncbi.nlm.nih.gov/3352003/" },
    ],
  },
  {
    slug: "rochester-criteria",
    name: "Rochester Criteria for Febrile Infants",
    description: "Identifies well-appearing febrile infants aged 60 days or younger at low risk of serious bacterial infection.",
    category: "pediatrics",
    alsoIn: ["microbiology", "critical-care", "community-medicine"],
    keywords: ["rochester criteria", "febrile infant", "serious bacterial infection", "sepsis", "neonate"],
    kind: "criteria",
    fields: [
      yes("general", "Appears well and non-toxic"),
      yes("infection", "No focal infection on exam (skin, soft tissue, bone, joint or ear)"),
      yes("gestation", "Born at term (37 weeks gestation or more)", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("antibiotics", "No perinatal antibiotic exposure", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("hyperbilirubinemia", "No unexplained neonatal hyperbilirubinaemia", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("hospitalization", "No prior hospital admissions", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("illness", "No chronic or underlying disease", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("mother", "Not kept in hospital longer than mother after birth", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("wbc", "Blood WBC 5,000 to 15,000/mm³ (5 to 15 × 10⁹/L)", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("neutrophils", "Absolute band count <=1,500/mm³ (<=1.5 × 10⁹/L)", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("urinewbc", "Urine microscopy <=10 WBC/hpf", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
      yes("diarrhea", "No diarrhoea, or faecal leukocytes <=5 WBC/hpf", 1, { when: (v) => v.general === 1 && v.infection === 1 }),
    ],
    compute: (v) => {
      const met =
        v.general === 1 &&
        v.infection === 1 &&
        v.gestation === 1 &&
        v.antibiotics === 1 &&
        v.hyperbilirubinemia === 1 &&
        v.hospitalization === 1 &&
        v.illness === 1 &&
        v.mother === 1 &&
        v.wbc === 1 &&
        v.neutrophils === 1 &&
        v.urinewbc === 1 &&
        v.diarrhea === 1;
      return met
        ? {
            value: "Low risk",
            tone: "ok",
            verdict: "Low risk for serious bacterial infection (~1% SBI rate)",
            detail: "Limited workup (CBC, blood and urine cultures) without empiric antibiotics; outpatient care may be considered if follow-up is reliable.",
          }
        : {
            value: "Not low risk",
            tone: "alarm",
            verdict: "Not low risk for serious bacterial infection (~12.3% SBI rate)",
            detail: "Perform full sepsis evaluation including CSF, give empiric parenteral antibiotics and admit pending cultures.",
          };
    },
    guide: {
      use: "Use in febrile infants aged 60 days or younger with a rectal temperature of 38.0°C (100.4°F) or higher.",
      method: [
        "All 12 clinical, birth-history and laboratory criteria must be satisfied to classify the infant as low risk.",
      ],
      cautions: [
        "In practice, neonates under 28 days are often managed conservatively regardless of low-risk status.",
        "Jaskiewicz et al. 1994 specified <=10 urine WBC/hpf and <=5 stool WBC/hpf (some summaries state <10 and <5).",
        "Ill-appearing infants require immediate sepsis resuscitation.",
      ],
    },
    references: [
      { text: "Dagan R, Powell KR, Hall CB, Menegus MA. J Pediatr. 1985;107(6):855-860.", url: "https://pubmed.ncbi.nlm.nih.gov/4067741/" },
      { text: "Jaskiewicz JA, McCarthy CA, Richardson AC, et al. Pediatrics. 1994;94(3):390-396.", url: "https://pubmed.ncbi.nlm.nih.gov/8065869/" },
    ],
  },
  {
    slug: "step-by-step-febrile-infant",
    name: "Step-by-Step Approach to Febrile Infants",
    description: "Stratifies young febrile infants up to 90 days old into low, intermediate and high risk of invasive bacterial infection.",
    category: "pediatrics",
    alsoIn: ["microbiology", "critical-care", "community-medicine"],
    keywords: ["step-by-step", "febrile infant", "invasive bacterial infection", "procalcitonin", "crp"],
    kind: "criteria",
    fields: [
      yes("ill", "Ill-appearing (any abnormal Pediatric Assessment Triangle domain)", 1, {
        initial: undefined,
        hint: "Appearance, work of breathing or skin circulation",
      }),
      yes("age", "Age 21 days or younger", 1, { initial: undefined, when: (v) => v.ill === 0 }),
      yes("leuk", "Leukocyturia present", 1, { initial: undefined, when: (v) => v.ill === 0 && v.age === 0 }),
      yes("pct", "Procalcitonin >=0.5 ng/mL", 1, { initial: undefined, when: (v) => v.ill === 0 && v.age === 0 && v.leuk === 0 }),
      yes("crp", "Elevated ANC (>10,000/mm³) or CRP (>20 mg/L)", 1, {
        initial: undefined,
        when: (v) => v.ill === 0 && v.age === 0 && v.leuk === 0 && v.pct === 0,
      }),
    ],
    compute: (v) => {
      if (v.ill === 1 || v.age === 1) {
        return {
          value: "High risk",
          tone: "alarm",
          verdict: "High risk (8.1% IBI risk in 2016 validation)",
          detail: "Full sepsis workup (blood, urine and CSF cultures), empiric IV antibiotics and hospital admission are recommended.",
        };
      }
      if (v.leuk === 1 || v.pct === 1 || v.crp === 1) {
        return {
          value: "Intermediate",
          tone: "elevated",
          verdict: "Intermediate risk (3.4% IBI risk in 2016 validation)",
          detail: "Consider full sepsis cultures, admission and empiric antibiotics, particularly in infants aged 21 to 28 days.",
        };
      }
      return {
        value: "Low risk",
        tone: "ok",
        verdict: "Low risk (0.7% IBI risk in 2016 validation)",
        detail: "Full sepsis workup is usually unnecessary; observe if fever lasted <2 hours and ensure reliable paediatric follow-up.",
      };
    },
    guide: {
      use: "Use in previously healthy infants aged 90 days or younger with documented fever (>=38.0°C) and no clear source on exam.",
      method: [
        "Step 1 and 2: ill appearance or age <=21 days puts the infant in High risk.",
        "Steps 3 to 5: leukocyturia, procalcitonin >=0.5 ng/mL, ANC >10,000/mm³ or CRP >20 mg/L puts infants older than 21 days in Intermediate risk.",
        "Absence of all five defines Low risk (92.0% sensitivity and 99.3% NPV for IBI).",
      ],
      cautions: [
        "Not validated in infants with chronic medical problems or clear viral syndromes such as bronchiolitis.",
        "Inflammatory markers can still be normal within the first 2 hours of fever; observe and re-evaluate early presenters.",
        "Performance is less reliable in infants aged 21 to 28 days.",
      ],
    },
    references: [
      { text: "Mintegi S, Bressan S, Gomez B, et al. Emerg Med J. 2014;31(e1):e19-e24.", url: "https://pubmed.ncbi.nlm.nih.gov/23851127/" },
      { text: "Gomez B, Mintegi S, Bressan S, et al. Pediatrics. 2016;138(2):e20154381.", url: "https://pubmed.ncbi.nlm.nih.gov/27382134/" },
    ],
  },
  {
    slug: "surgical-apgar-score",
    name: "Surgical Apgar Score (SAS)",
    description: "Scores three intraoperative measures at the end of major surgery to estimate 30-day complication and death risk.",
    category: "surgery",
    alsoIn: ["anesthesia", "critical-care", "medicine"],
    keywords: ["surgical apgar", "sas", "postoperative risk", "major surgery", "complications"],
    kind: "score",
    fields: [
      pick("estimated_blood_loss", "Estimated blood loss", [
        [">1,000 mL", 0],
        ["601 to 1,000 mL", 1],
        ["101 to 600 mL", 2],
        ["<=100 mL", 3],
      ], { initial: 3 }),
      pick("lowest_mean_arterial_pressure", "Lowest mean arterial pressure", [
        ["<40 mmHg", 0],
        ["40 to 54 mmHg", 1],
        ["55 to 69 mmHg", 2],
        [">=70 mmHg", 3],
      ], { initial: 3 }),
      pick("lowest_heart_rate", "Lowest heart rate", [
        [">85 beats/min", 0],
        ["76 to 85 beats/min", 1],
        ["66 to 75 beats/min", 2],
        ["56 to 65 beats/min", 3],
        ["<=55 beats/min", 4],
        ["Pathologic bradyarrhythmia or asystole", 0],
      ], { initial: 4, hint: "Pathologic bradyarrhythmia covers sinus arrest, AV block or dissociation, and escape rhythms" }),
    ],
    bands: [
      { upTo: 4, tone: "alarm", verdict: "High postoperative risk (0 to 4 points)", detail: "Roughly 59% rate of major 30-day complication or death in the 2007 validation cohort; monitor closely." },
      { upTo: 6, tone: "elevated", verdict: "Moderate-to-high postoperative risk (5 to 6 points)", detail: "Elevated complication risk; maintain close postoperative surveillance and alert ward staff." },
      { upTo: 8, tone: "caution", verdict: "Low-to-moderate postoperative risk (7 to 8 points)", detail: "Lower complication risk (~11% or less); standard postoperative care applies." },
      { upTo: Infinity, tone: "ok", verdict: "Minimal postoperative risk (9 to 10 points)", detail: "About 3.6% major complication rate and 0% 30-day death in the 2007 validation cohort." },
    ],
    guide: {
      use: "Calculate at wound closure after major general or vascular operations to flag patients needing closer postoperative monitoring.",
      method: [
        "Sum points from blood loss (0 to 3), lowest MAP (0 to 3) and lowest heart rate (0 to 4) for a total of 0 to 10.",
        "Any pathologic bradyarrhythmia or asystole scores 0 on heart rate.",
      ],
      cautions: [
        "Developed using manual anaesthesia records; electronic records capture brief artefactual drops that may lower the score.",
        "Higher scores mean better intraoperative physiology, the opposite of risk-point scores.",
      ],
    },
    references: [
      { text: "Gawande AA, Kwaan MR, Regenbogen SE, Lipsitz SA, Zinner MJ. J Am Coll Surg. 2007;204(2):201-208.", url: "https://pubmed.ncbi.nlm.nih.gov/17254923/" },
      { text: "Sobol JB, Gershengorn HB, Wunsch H, Li G. Anesth Analg. 2013;117(2):438-446.", url: "https://pubmed.ncbi.nlm.nih.gov/23744956/" },
    ],
  },
  {
    slug: "mfmu-vbac-calculator",
    name: "MFMU VBAC Success Calculator (2021)",
    description: "Predicts the percentage chance of successful vaginal birth after caesarean at term without race or ethnicity.",
    category: "obstetrics",
    alsoIn: ["community-medicine", "medicine"],
    keywords: ["vbac", "mfmu", "tolac", "vaginal birth after cesarean", "caesarean"],
    kind: "equation",
    fields: [
      num("age", "Maternal age", "years", 15, 55),
      num("weight", "Pre-pregnancy weight", "weight", 35, 220),
      num("height", "Height", "height", 120, 210),
      pick("arrest", "Prior caesarean for labour arrest", [
        ["No", 0],
        ["Yes", 1],
      ]),
      pick("history", "Previous vaginal births", [
        ["None", 0],
        ["Vaginal birth only before prior caesarean", 1],
        ["Prior successful VBAC", 2],
      ]),
      pick("hypertension", "Treated chronic hypertension", [
        ["No", 0],
        ["Yes", 1],
      ]),
    ],
    compute: ({ age, weight, height, arrest, history, hypertension }) => {
      const historyTerm = history === 1 ? 0.868 : history === 2 ? 1.869 : 0;
      const w = -5.952 - 0.023 * age - 0.024 * weight + 0.056 * height - 0.597 * arrest + historyTerm - 0.966 * hypertension;
      const prob = round(logistic(w), 1);
      return {
        value: prob,
        unit: "%",
        tone: "info",
        verdict: `${prob}% predicted chance of successful VBAC`,
        detail: "Use to support shared counselling on trial of labour after caesarean alongside clinical contraindications.",
      };
    },
    guide: {
      use: "Counsel pregnant patients at term with one prior low-transverse caesarean considering a trial of labour.",
      method: [
        "Start at −5.952; subtract 0.023 per year of age and 0.024 per kg of pre-pregnancy weight; add 0.056 per cm of height.",
        "Subtract 0.597 for labour arrest and 0.966 for treated chronic hypertension; add 0.868 for prior vaginal birth before caesarean or 1.869 for prior VBAC.",
        "Convert w to percentage chance with 100 ÷ [1 + exp(−w)].",
      ],
      cautions: [
        "Developed for singleton term gestations eligible for trial of labour; does not predict uterine rupture risk.",
        "Not for patients with classical uterine incisions, placenta praevia or other contraindications to vaginal birth.",
      ],
    },
    references: [
      { text: "Grobman WA, Sandoval G, Rice MM, et al. Am J Obstet Gynecol. 2021;225(6):664.e1-664.e7.", url: "https://pubmed.ncbi.nlm.nih.gov/34043983/" },
      { text: "Costantine MM, Fox K, Byers BD, et al. Obstet Gynecol. 2009;114(5):1029-1033.", url: "https://pubmed.ncbi.nlm.nih.gov/20168103/" },
    ],
  },
];

export default calcs;
