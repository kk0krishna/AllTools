import { logistic, num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "infant-scalp-score",
    name: "Infant Scalp Score",
    description: "Stratifies risk of skull fracture and intracranial injury in well-appearing infants with isolated scalp trauma.",
    category: "pediatrics",
    alsoIn: ["neurology", "radiology", "critical-care"],
    keywords: ["infant scalp score", "head injury", "scalp haematoma", "skull fracture", "citbi"],
    kind: "score",
    fields: [
      pick("age", "Infant age", [
        ["Over 12 months", 0],
        ["6 to 11 months", 1],
        ["3 to 5 months", 2],
        ["0 to 2 months", 3],
      ]),
      pick("size", "Scalp haematoma size", [
        ["None", 0],
        ["Small (barely palpable)", 1],
        ["Medium (easily palpable)", 2],
        ["Large (boggy)", 3],
      ], { initial: 0 }),
      pick("location", "Haematoma site", [
        ["Frontal", 0],
        ["Occipital", 1],
        ["Temporal or parietal", 2],
      ], { initial: 0 }),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low risk of skull fracture or brain injury", detail: "Head CT can usually be deferred when the infant remains well with reliable observation." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of skull fracture or brain injury", detail: "Strongly consider cranial CT imaging." },
    ],
    guide: {
      use: "Apply only to asymptomatic infants with isolated blunt scalp injury and a normal neurological exam.",
      method: [
        "Add points for age (0 to 3), haematoma size (0 to 3) and site (0 to 2) for a total of 0 to 8.",
        "Scores of 4 or higher indicate high risk.",
      ],
      cautions: [
        "Do not use if there was loss of consciousness, vomiting three or more times, seizures, lethargy, irritability, bulging fontanelle, abnormal vital signs or suspected abuse.",
        "Haematoma sizing is somewhat subjective; later studies also examined a threshold of 5 or more for clinically important traumatic brain injury.",
      ],
    },
    references: [
      { text: "Greenes DS, Schutzman SA. Pediatr Emerg Care. 2001;17(2):88-92.", url: "https://pubmed.ncbi.nlm.nih.gov/11334100/" },
      { text: "Bin SS, Schutzman SA, Greenes DS. Pediatr Emerg Care. 2010;26(9):633-639.", url: "https://pubmed.ncbi.nlm.nih.gov/20805783/" },
    ],
  },
  {
    slug: "maintenance-fluids",
    name: "Paediatric Maintenance Fluids (4-2-1 Rule)",
    description: "Calculates hourly and 24-hour intravenous maintenance fluid rates by weight using the 4-2-1 rule.",
    category: "pediatrics",
    alsoIn: ["physiology", "pharmacology", "critical-care"],
    keywords: ["maintenance fluids", "4-2-1 rule", "holliday segar", "iv fluids", "pediatric fluids"],
    kind: "equation",
    fields: [num("weight", "Body weight", "weight", 0.5, 250, { hint: "Consider ideal body weight in obesity" })],
    compute: ({ weight }) => {
      const hourly =
        weight <= 10
          ? 4 * weight
          : weight <= 20
            ? 40 + 2 * (weight - 10)
            : 60 + (weight - 20);
      const roundedHourly = round(hourly, 1);
      const daily = round(hourly * 24);
      return {
        value: roundedHourly,
        unit: "mL/h",
        tone: "info",
        verdict: `${roundedHourly} mL/h maintenance infusion rate`,
        detail: `Equals ${daily} mL over 24 hours before adjusting for deficits or ongoing losses.`,
        rows: [
          ["Hourly rate", `${roundedHourly} mL/h`],
          ["24-hour total", `${daily} mL/day`],
        ],
      };
    },
    guide: {
      use: "Estimate baseline parenteral fluid needs when a child or adult cannot take fluids orally.",
      method: [
        "First 10 kg: 4 mL/kg/h.",
        "Next 10 kg (10 to 20 kg): add 2 mL/kg/h.",
        "Above 20 kg: add 1 mL/kg/h.",
      ],
      cautions: [
        "Derived in children by Holliday and Segar (100/50/20 mL/kg/day) and simplified to 4-2-1 mL/kg/h by Oh.",
        "Adjust for dehydration, third-spacing, SIADH, heart failure, renal impairment and obesity (using ideal body weight).",
      ],
    },
    references: [
      { text: "Holliday MA, Segar WE. Pediatrics. 1957;19(5):823-832.", url: "https://pubmed.ncbi.nlm.nih.gov/13431307/" },
      { text: "Oh TH. Anesthesiology. 1980;53(4):351.", url: "https://pubmed.ncbi.nlm.nih.gov/7425366/" },
    ],
  },
  {
    slug: "pecarn-c-spine-rule",
    name: "PECARN Cervical Spine Injury Rule",
    description: "Stratifies blunt trauma cervical spine risk in children to guide CT, plain X-ray or clinical clearance.",
    category: "pediatrics",
    alsoIn: ["orthopedics", "radiology", "critical-care"],
    keywords: ["pecarn c-spine", "cervical spine", "pediatric trauma", "neck imaging", "blunt trauma"],
    kind: "criteria",
    fields: [
      pick("gcs", "Glasgow Coma Scale (GCS)", [
        ["3 to 8", 0],
        ["9 to 14", 1],
        ["15", 2],
      ]),
      pick("avpu", "AVPU responsiveness", [
        ["Alert", 0],
        ["Responds to voice", 1],
        ["Responds to pain", 2],
        ["Unresponsive", 3],
      ]),
      yes("airway", "Abnormal airway, breathing or circulation", 1, { initial: undefined }),
      yes("neuro_deficit", "Focal neurological deficit", 1, { initial: undefined }),
      yes("ams", "Other signs of altered mental state", 1, {
        initial: undefined,
        when: (v) => v.gcs === 2 && v.avpu === 0 && v.airway === 0 && v.neuro_deficit === 0,
      }),
      yes("neck_pain", "Self-reported neck pain or midline neck tenderness", 1, {
        initial: undefined,
        when: (v) => v.gcs === 2 && v.avpu === 0 && v.airway === 0 && v.neuro_deficit === 0,
      }),
      yes("hd_inj", "Substantial head or torso injury", 1, {
        initial: undefined,
        hint: "Injury needing hospital admission for observation or surgery",
        when: (v) => v.gcs === 2 && v.avpu === 0 && v.airway === 0 && v.neuro_deficit === 0,
      }),
    ],
    compute: (v) => {
      if (v.gcs === 0 || v.avpu === 3 || v.airway === 1 || v.neuro_deficit === 1) {
        return {
          value: "High risk",
          tone: "alarm",
          verdict: "High risk (~12% cervical spine injury risk): consider CT",
          detail: "Keep spinal precautions in place and obtain targeted cervical spine CT imaging.",
        };
      }
      if (v.gcs === 1 || v.avpu === 1 || v.avpu === 2 || v.ams === 1 || v.neck_pain === 1 || v.hd_inj === 1) {
        return {
          value: "Intermediate",
          tone: "elevated",
          verdict: "Not-negligible risk (~3% cervical spine injury risk): consider plain X-rays",
          detail: "Obtain cervical spine radiographs rather than immediate CT unless clinical concern dictates otherwise.",
        };
      }
      return {
        value: "Low risk",
        tone: "ok",
        verdict: "Low risk (~0.2% cervical spine injury risk): consider clinical clearance",
        detail: "Imaging can usually be avoided when clinical reassessment remains reassuring.",
      };
    },
    guide: {
      use: "Use in children under 18 years presenting after blunt trauma when deciding whether and how to image the cervical spine.",
      method: [
        "Any high-risk feature (GCS 3 to 8, unresponsive on AVPU, abnormal ABCs or focal neurological deficit) directs toward CT.",
        "Otherwise, altered mental state (GCS 9 to 14, verbal/pain AVPU or other signs), neck pain/tenderness or substantial head/torso injury directs toward plain X-rays.",
        "If none of those features are present, consider clinical clearance without imaging.",
      ],
      cautions: [
        "Excluded isolated penetrating trauma in the derivation study.",
        "Sensitivity was 94.3% in validation; clinical judgement still overrides the rule when suspicion persists, and analgesia should not be withheld.",
      ],
    },
    references: [{ text: "Leonard JC, Harding M, Cook LJ, et al. Lancet Child Adolesc Health. 2024;8(7):482-490.", url: "https://pubmed.ncbi.nlm.nih.gov/38843852/" }],
  },
  {
    slug: "pecarn-iai-rule",
    name: "PECARN Paediatric Intra-Abdominal Injury Rule",
    description: "Identifies children after blunt torso trauma who sit at very low risk of abdominal injury needing acute intervention.",
    category: "pediatrics",
    alsoIn: ["surgery", "radiology", "critical-care"],
    keywords: ["pecarn iai", "blunt abdominal trauma", "pediatric trauma", "abdominal ct", "seatbelt sign"],
    kind: "criteria",
    fields: [
      yes("evidence", "Abdominal wall trauma or seatbelt sign", 1, { initial: undefined }),
      yes("gcs", "GCS below 14", 1, { initial: undefined, when: (v) => v.evidence === 0 }),
      yes("abd", "Abdominal tenderness on exam", 1, { initial: undefined, when: (v) => v.evidence === 0 && v.gcs === 0 }),
      yes("thora", "Thoracic trauma, abdominal pain, reduced breath sounds or vomiting", 1, {
        initial: undefined,
        when: (v) => v.evidence === 0 && v.gcs === 0 && v.abd === 0,
      }),
    ],
    compute: (v) => {
      if (v.evidence === 1 || v.gcs === 1) {
        return {
          value: "Not low risk",
          tone: "alarm",
          verdict: "Higher risk (~5.4% risk of IAI needing acute intervention)",
          detail: "Further investigation, observation or abdominal CT is warranted.",
        };
      }
      if (v.abd === 1) {
        return {
          value: "Not low risk",
          tone: "elevated",
          verdict: "Elevated risk (~1.4% risk of IAI needing acute intervention)",
          detail: "Consider observation, laboratory testing, ultrasound or abdominal CT.",
        };
      }
      if (v.thora === 1) {
        return {
          value: "Not low risk",
          tone: "caution",
          verdict: "Low-moderate risk (~0.7% risk of IAI needing acute intervention)",
          detail: "Consider serial exams, lab screening or targeted imaging rather than automatic CT.",
        };
      }
      return {
        value: "Very low risk",
        tone: "ok",
        verdict: "Very low risk (~0.1% risk of IAI needing acute intervention)",
        detail: "Abdominal CT can generally be avoided (NPV 99.9%) when clinical suspicion is low.",
      };
    },
    guide: {
      use: "Apply within 24 hours of blunt abdominal trauma in patients under 18 years old.",
      method: [
        "Screen sequentially for abdominal wall trauma/seatbelt sign, GCS <14, abdominal tenderness, and thoracic signs/pain/reduced breath sounds/vomiting.",
        "Absence of all predictors identifies very low risk (0.1%).",
      ],
      cautions: [
        "Do not use in penetrating trauma, pregnancy, pre-existing neurological disorders impairing the exam, or transfers who already had abdominal CT or DPL.",
        "History can be limited in preverbal children, and positive predictors do not automatically mandate CT.",
      ],
    },
    references: [
      { text: "Holmes JF, Lillis K, Monroe D, et al. Ann Emerg Med. 2013;62(2):107-116.e2.", url: "https://pubmed.ncbi.nlm.nih.gov/23375510/" },
      { text: "Springer E, Frazier SB, Arnold DH, Vukovic AA. Am J Emerg Med. 2019;37(9):1643-1648.", url: "https://pubmed.ncbi.nlm.nih.gov/30502218/" },
    ],
  },
  {
    slug: "pecarn-febrile-infant-rule",
    name: "PECARN Febrile Infant Low-Risk Rule",
    description: "Identifies well-appearing febrile infants aged 60 days or younger at low risk of serious bacterial infection.",
    category: "pediatrics",
    alsoIn: ["microbiology", "critical-care", "community-medicine"],
    keywords: ["pecarn febrile infant", "serious bacterial infection", "procalcitonin", "anc", "neonate fever"],
    kind: "criteria",
    fields: [
      yes("urine", "Positive urinalysis", 1, { initial: undefined, hint: "Positive leukocyte esterase, nitrite or >5 WBC/hpf" }),
      yes("anc", "Absolute neutrophil count (ANC) >4,000/µL", 1, { initial: undefined, when: (v) => v.urine === 0 }),
      yes("pct", "Serum procalcitonin >0.5 ng/mL", 1, { initial: undefined, when: (v) => v.urine === 0 && v.anc === 0 }),
    ],
    compute: (v) => {
      if (v.urine === 1 || v.anc === 1 || v.pct === 1) {
        return {
          value: "Not low risk",
          tone: "alarm",
          verdict: "Not low risk for serious bacterial infection",
          detail: "The rule is one-directional: not low risk does not confirm SBI, but further cultures, lumbar puncture or antibiotics should be considered.",
        };
      }
      return {
        value: "Low risk",
        tone: "ok",
        verdict: "Low risk for serious bacterial infection",
        detail: "In the 2019 validation cohort, NPV was 99.6% with zero missed cases of bacterial meningitis.",
      };
    },
    guide: {
      use: "Use in well-appearing febrile infants aged 8 to 60 days (originally derived for <=60 days) to identify those at low risk of UTI, bacteraemia or bacterial meningitis.",
      method: [
        "Negative urinalysis, ANC <=4,000/µL and procalcitonin <=0.5 ng/mL together classify the infant as low risk.",
      ],
      cautions: [
        "Never apply to ill-appearing or unstable infants.",
        "This tool uses the AAP-aligned rounded thresholds (ANC 4,000/µL and procalcitonin 0.5 ng/mL) rather than the unrounded 2019 derivation splits (4,090/µL and 1.71 ng/mL).",
        "Infants aged 28 days or younger carry higher risk of herpes simplex encephalitis and rapid deterioration.",
      ],
    },
    references: [
      { text: "Kuppermann N, Dayan PS, Levine DA, et al. JAMA Pediatr. 2019;173(4):342-351.", url: "https://pubmed.ncbi.nlm.nih.gov/30776077/" },
      { text: "Burstein B, Waterfield T, Umana E, Xie J, Kuppermann N. JAMA. 2025;e2521454.", url: "https://pubmed.ncbi.nlm.nih.gov/41359314/" },
    ],
  },
  {
    slug: "pediatric-ins-and-outs",
    name: "Paediatric Ins and Outs Calculator",
    description: "Converts fluid intake or urine output into weight-adjusted mL/kg and mL/kg/h for children.",
    category: "pediatrics",
    alsoIn: ["nephrology", "critical-care", "physiology"],
    keywords: ["ins and outs", "urine output", "fluid balance", "ml/kg/hr", "pediatrics"],
    kind: "equation",
    fields: [
      num("weight", "Body weight", "weight", 0.4, 200),
      num("volume", "Fluid volume", "mL", 0, 20000),
      num("hours", "Time period", "hours", 0.25, 168, { initial: 24 }),
    ],
    compute: ({ weight, volume, hours }) => {
      if (weight <= 0 || hours <= 0) {
        return { value: "Invalid", tone: "caution", verdict: "Weight and duration must be above zero" };
      }
      const mlPerKg = round(volume / weight, 1);
      const mlPerKgHr = round(volume / weight / hours, 2);
      return {
        value: mlPerKgHr,
        unit: "mL/kg/h",
        tone: "info",
        verdict: `${mlPerKgHr} mL/kg/h (${mlPerKg} mL/kg total)`,
        detail: "For urine output in children, 1 mL/kg/h or above is generally the minimum acceptable target.",
        rows: [
          ["Rate by weight", `${mlPerKgHr} mL/kg/h`],
          ["Volume per weight", `${mlPerKg} mL/kg`],
          ["Duration", `${round(hours, 2)} h`],
        ],
      };
    },
    guide: {
      use: "Use on paediatric wards and intensive care rounds to express fluid intake in mL/kg or urine and drain losses in mL/kg/h.",
      method: [
        "Volume per kg = volume (mL) ÷ weight (kg).",
        "Rate per kg per hour = volume (mL) ÷ weight (kg) ÷ duration (hours).",
      ],
      cautions: [
        "Does not distinguish intake from output; interpret 1 mL/kg/h only when measuring urine output.",
        "Neonates and older adolescents may have different minimum urine output targets depending on clinical state.",
      ],
    },
    references: [{ text: "Meyers RS. J Pediatr Pharmacol Ther. 2009;14(4):204-211.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3460795/" }],
  },
  {
    slug: "pediatric-trauma-big-score",
    name: "Paediatric Trauma BIG Score",
    description: "Combines admission base deficit, INR and GCS to predict in-hospital mortality after paediatric trauma.",
    category: "pediatrics",
    alsoIn: ["critical-care", "surgery", "hematology"],
    keywords: ["big score", "pediatric trauma", "base deficit", "inr", "trauma mortality"],
    kind: "equation",
    fields: [
      num("deficit", "Admission base deficit", "electrolyte", -15, 40, { hint: "Enter metabolic acidosis as positive (e.g. base excess −6 equals base deficit 6)" }),
      num("inr", "Admission INR", "none", 0.5, 15),
      num("gcs", "Admission GCS", "none", 3, 15),
    ],
    compute: ({ deficit, inr, gcs }) => {
      const big = deficit + 2.5 * inr + (15 - gcs);
      const roundedBig = round(big, 1);
      const mortality = round(logistic(0.2 * big - 5.208), 1);
      const rows: [string, string][] = [["Predicted in-hospital mortality", `${mortality}%`]];
      if (big >= 16) {
        return {
          value: roundedBig,
          unit: "points",
          tone: "alarm",
          verdict: `High mortality risk (BIG >=16; ${mortality}% predicted death)`,
          detail: "In blunt trauma validation, scores >=16 carried 38% observed mortality versus 0.6% below 16.",
          rows,
        };
      }
      return {
        value: roundedBig,
        unit: "points",
        tone: "ok",
        verdict: `Lower mortality risk (BIG <16; ${mortality}% predicted death)`,
        detail: "Scores below 16 showed <1% mortality in external blunt-trauma validation.",
        rows,
      };
    },
    guide: {
      use: "Use on admission in injured patients under 18 years after blunt, penetrating or blast trauma.",
      method: [
        "Add the base deficit, 2.5 times the INR, and 15 minus the Glasgow Coma Scale score.",
        "Predicted mortality (%) = 100 ÷ [1 + exp(−(0.2 × BIG − 5.208))].",
      ],
      cautions: [
        "Needs admission base deficit and INR; burns were excluded from the original derivation.",
        "Always sign base deficit positively for acidosis; entering a negative base excess value inverts the contribution.",
      ],
    },
    references: [
      { text: "Borgman MA, Maegele M, Wade CE, Blackbourne LH, Spinella PC. Pediatrics. 2011;127(4):e892-e897.", url: "https://pubmed.ncbi.nlm.nih.gov/21422095/" },
      { text: "Davis AL, Wales PW, Malik T, et al. J Pediatr. 2015;167(3):593-598.", url: "https://pubmed.ncbi.nlm.nih.gov/26118931/" },
    ],
  },
];

export default calcs;
