import { num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "levothyroxine-weight-dose",
    name: "Weight-Based Levothyroxine Dose",
    description: "Estimates the full oral levothyroxine replacement dose at 1.6 µg/kg/day for primary hypothyroidism in adults.",
    category: "endocrinology",
    alsoIn: ["pharmacology", "medicine"],
    keywords: ["levothyroxine", "thyroid", "hypothyroidism", "t4", "dose", "synthroid"],
    kind: "equation",
    fields: [num("weight", "Body weight", "weight", 30, 250, { hint: "Consider ideal body weight in obesity" })],
    compute: ({ weight }) => {
      const oralDose = round(1.6 * weight, 0);
      const ivDose = round(1.6 * weight * 0.7, 0);
      return {
        value: oralDose,
        unit: "µg/day",
        tone: "info",
        verdict: `Full oral replacement estimate: ${oralDose} µg once daily`,
        detail: "Select the nearest commercial tablet strength, or combine tablets across days, and recheck TSH in 4 to 8 weeks.",
        rows: [["Approximate IV dose (~70%)", `${ivDose} µg/day`]],
      };
    },
    guide: {
      use: "Use for non-pregnant adults under 65 without ischaemic heart disease who have overt primary hypothyroidism (typically TSH > 20 mIU/L and low free T4).",
      method: [
        "Oral replacement dose (µg/day) = 1.6 × body weight (kg).",
        "If intravenous therapy is required, reduce the oral dose by roughly 30% to reflect complete parenteral bioavailability.",
      ],
      cautions: [
        "Avoid starting at full weight-based doses in adults over 65 or those with ischaemic heart disease; begin at 12.5 to 25 µg/day and titrate slowly.",
        "Patients with mild or subclinical hypothyroidism retain residual thyroid function and usually require lower doses.",
        "In pregnancy, thyroid hormone needs often rise (pre-existing hypothyroidism typically requires a 20% to 30% increase) with trimester-specific TSH goals.",
      ],
    },
    references: [
      {
        text: "Fish LH, Schwartz HL, Cavanaugh J, et al. N Engl J Med. 1987;316(13):764-770.",
        url: "https://pubmed.ncbi.nlm.nih.gov/3821822/",
      },
      {
        text: "Roos A, Linn-Rasker SP, van Domburg RT, et al. Arch Intern Med. 2005;165(15):1714-1720.",
        url: "https://pubmed.ncbi.nlm.nih.gov/16087818/",
      },
    ],
  },
  {
    slug: "sofa-2-score",
    name: "SOFA-2 Score",
    description: "Grades acute dysfunction across six organ systems in critically ill adults using the 2025 SOFA-2 update.",
    category: "critical-care",
    alsoIn: ["medicine", "physiology", "nephrology"],
    keywords: ["sofa-2", "sofa 2", "sequential organ failure", "organ dysfunction", "sepsis", "icu"],
    kind: "score",
    fields: [
      pick(
        "a",
        "Brain (Glasgow Coma Scale)",
        [
          ["15, or follows commands (thumbs-up, fist, peace)", 0],
          ["13 to 14, localises pain, or receives delirium medication", 1],
          ["9 to 12, or withdraws from pain", 2],
          ["6 to 8, or abnormal flexion to pain", 3],
          ["3 to 5, extends, unresponsive, or generalised myoclonus", 4],
        ],
        { initial: 0, hint: "For sedated patients, record pre-sedation GCS (0 if unknown); give 1 point for delirium drug therapy even at GCS 15" },
      ),
      pick(
        "b",
        "Respiratory (PaO₂/FiO₂ ratio)",
        [
          ["Over 300 mmHg (> 40 kPa)", 0],
          ["Up to 300 mmHg (<= 40 kPa)", 1],
          ["Up to 225 mmHg (<= 30 kPa)", 2],
          ["Up to 150 mmHg (<= 20 kPa) with advanced respiratory support", 3],
          ["Up to 75 mmHg (<= 10 kPa) with advanced support, or ECMO", 4],
        ],
        { initial: 0, hint: "Advanced support includes HFNC, NIV/CPAP, invasive or home ventilation; if PaO₂ is unavailable and SpO₂ < 98%, use SpO₂/FiO₂ (>300, <=300, <=250, <=200, <=120)" },
      ),
      pick(
        "c",
        "Cardiovascular (MAP and vasoactive support)",
        [
          ["MAP at least 70 mmHg without vasoactive drugs", 0],
          ["MAP under 70 mmHg without vasoactive drugs", 1],
          ["Low-dose NE + Epi (up to 0.2 mcg/kg/min) or single other agent", 2],
          ["Medium-dose NE + Epi (above 0.2, up to 0.4 mcg/kg/min) or low-dose + other agent", 3],
          ["High-dose NE + Epi (above 0.4 mcg/kg/min), medium-dose + other agent, or MCS", 4],
        ],
        { initial: 0, hint: "NE = norepinephrine (as base), Epi = epinephrine, MCS = mechanical circulatory support. Count infusions >= 1 h. Dopamine alone: <= 20 = 2, > 20 to 40 = 3, > 40 mcg/kg/min = 4." },
      ),
      pick(
        "d",
        "Liver (total bilirubin)",
        [
          ["1.20 mg/dL or less (<= 20.6 µmol/L)", 0],
          ["1.21 to 3.0 mg/dL (20.7 to 51.3 µmol/L)", 1],
          ["3.1 to 6.0 mg/dL (51.4 to 102.6 µmol/L)", 2],
          ["6.1 to 12.0 mg/dL (102.7 to 205 µmol/L)", 3],
          ["Above 12.0 mg/dL (> 205 µmol/L)", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "e",
        "Kidney (creatinine, urine output or RRT)",
        [
          ["1.20 mg/dL or less (<= 110 µmol/L)", 0],
          ["1.21 to 2.0 mg/dL (111 to 170 µmol/L), or oliguria < 0.5 mL/kg/h (6 to 12 h)", 1],
          ["2.1 to 3.50 mg/dL (171 to 300 µmol/L), or oliguria < 0.5 mL/kg/h (>= 12 h)", 2],
          ["Above 3.50 mg/dL (> 300 µmol/L), oliguria < 0.3 mL/kg/h (>= 24 h), or anuria >= 12 h", 3],
          ["On dialysis (RRT) or meeting RRT criteria", 4],
        ],
        { initial: 0, hint: "Excludes RRT for non-renal toxin clearance; score 4 when RRT criteria are met (Cr > 1.2 mg/dL or urine < 0.3 mL/kg/h for > 6 h, with K+ >= 6.0 or pH <= 7.20 and HCO₃ <= 12) even if withheld" },
      ),
      pick(
        "f",
        "Haemostasis (platelets)",
        [
          ["> 150 ×10³/µL", 0],
          ["<= 150 ×10³/µL", 1],
          ["<= 100 ×10³/µL", 2],
          ["<= 80 ×10³/µL", 3],
          ["<= 50 ×10³/µL", 4],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      {
        upTo: 0,
        tone: "ok",
        verdict: "No acute organ dysfunction scored",
        detail: "All six organ systems score 0 points.",
      },
      {
        upTo: Infinity,
        tone: "elevated",
        verdict: "Organ dysfunction present",
        detail: "Rising SOFA-2 totals correlate with greater ICU mortality (AUROC 0.79 on day 1 in the 2025 validation study). Track daily trends alongside clinical review.",
      },
    ],
    guide: {
      use: "Use in critically ill adults in the ICU to standardise severity grading across six organ systems.",
      method: [
        "Assign 0 to 4 points for the worst finding in each of the six domains: brain, respiratory, cardiovascular, liver, kidney and haemostasis.",
        "Sum the six subscores for a total between 0 and 24 points.",
      ],
      cautions: [
        "Respiratory ECMO scores 4 in the respiratory domain only; cardiovascular ECMO scores 4 in both cardiovascular and respiratory domains.",
        "Not validated in children or outside the ICU (such as emergency triage), and does not separate chronic baseline dysfunction from acute injury.",
        "Published in 2025 as an update to the 1996 SOFA score; formal Sepsis-3 diagnostic integration still awaits guideline updates.",
      ],
    },
    references: [
      {
        text: "Ranzani OT, Singer M, Salluh JIF, et al. JAMA. 2025;doi:10.1001/jama.2025.20516.",
        url: "https://pubmed.ncbi.nlm.nih.gov/41159833/",
      },
    ],
  },
  {
    slug: "cpes-score",
    name: "Composite Pulmonary Embolism Shock (CPES) Score",
    description: "Stratifies normotensive shock and early decompensation risk in adults with intermediate-risk pulmonary embolism.",
    category: "cardiology",
    alsoIn: ["pulmonology", "critical-care", "hematology"],
    keywords: ["cpes", "pulmonary embolism", "normotensive shock", "submassive pe", "rv strain", "flash"],
    kind: "score",
    fields: [
      yes("a", "Elevated cardiac troponin"),
      yes("b", "Elevated BNP or NT-proBNP"),
      yes("c", "Moderate or severe right ventricular dysfunction", 1, { hint: "On CT pulmonary angiography or echocardiography" }),
      yes("d", "Saddle pulmonary embolism"),
      yes("e", "Concomitant deep vein thrombosis"),
      yes("f", "Heart rate >= 100 beats/min"),
    ],
    bands: [
      {
        upTo: 2,
        tone: "ok",
        verdict: "Low risk for normotensive shock",
        detail: "In the FLASH derivation study, a score of 0 carried 0% prevalence of normotensive shock. Treat with anticoagulation and routine observation.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "High risk for normotensive shock",
        detail: "Scores of 3 to 6 carry higher rates of haemodynamic collapse, cardiac arrest or death (reaching 58.3% normotensive shock at score 6). Consider step-down/ICU care and PERT review.",
      },
    ],
    guide: {
      use: "Apply in haemodynamically stable adults with confirmed intermediate-risk pulmonary embolism to flag occult low-output shock.",
      method: [
        "Assign 1 point for each of the six clinical, biomarker and imaging predictors, for a total of 0 to 6 points.",
        "Scores 0 to 2 indicate low risk; scores 3 to 6 indicate high risk.",
      ],
      cautions: [
        "Derived in patients undergoing mechanical thrombectomy in the FLASH registry, where normotensive shock was defined as SBP >= 90 mmHg with cardiac index <= 2.2 L/min/m².",
        "Troponin and BNP assays were not standardised across centres and were interpreted by local thresholds.",
        "Requires imaging and laboratory results that may delay initial risk stratification at presentation.",
      ],
    },
    references: [
      {
        text: "Bangalore S, Horowitz JM, Beam D, et al. JACC Cardiovasc Interv. 2023;16(8):958-972.",
        url: "https://pubmed.ncbi.nlm.nih.gov/37100559/",
      },
      {
        text: "Najarro M, Briceño W, Rodríguez C, et al. Thromb Res. 2024;233:18-24.",
        url: "https://pubmed.ncbi.nlm.nih.gov/37988846/",
      },
    ],
  },
  {
    slug: "diastolic-shock-index",
    name: "Diastolic Shock Index (DSI)",
    description: "Divides heart rate by diastolic blood pressure to assess vasoplegia and septic shock risk in adults.",
    category: "critical-care",
    alsoIn: ["medicine", "cardiology", "physiology"],
    keywords: ["diastolic shock index", "dsi", "septic shock", "vasoplegia", "diastolic pressure", "shock index"],
    kind: "equation",
    fields: [
      num("hr", "Heart rate", "bpm", 20, 260),
      num("dbp", "Diastolic blood pressure", "mmHg", 10, 180),
    ],
    compute: ({ hr, dbp }) => {
      const dsi = round(hr / dbp, 2);
      if (dsi >= 2.0) {
        return {
          value: dsi,
          tone: "alarm",
          verdict: "Markedly elevated (>= 2.0)",
          detail: "Values of 2.0 or above reflect pronounced loss of vascular tone with tachycardia and higher risk of septic shock progression; evaluate early resuscitation and vasopressors.",
        };
      }
      return {
        value: dsi,
        tone: "info",
        verdict: "Below the 2.0 high-concern threshold",
        detail: "No single normal cut-off is universally established; mortality rises progressively across higher quantiles, so trend serially alongside lactate and clinical signs.",
      };
    },
    guide: {
      use: "Use at triage or early sepsis evaluation, ideally before fluids or vasopressors, and trend over time to gauge vascular tone response.",
      method: ["Diastolic Shock Index = heart rate (beats/min) ÷ diastolic blood pressure (mmHg)."],
      cautions: [
        "No universal cut-off separates normal from abnormal, though values >= 2.0 are commonly treated as a high-risk warning threshold.",
        "Original studies excluded children, pregnant patients, atrial fibrillation and liver cirrhosis.",
        "Heart rate and diastolic pressure in isolation predicted outcomes poorly compared with their ratio.",
      ],
    },
    references: [
      {
        text: "Ospina-Tascón GA, Teboul JL, Hernandez G, et al. Ann Intensive Care. 2020;10(1):41.",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7160223/",
      },
      {
        text: "Kim DS, Park JE, Hwang SY, et al. Clin Exp Emerg Med. 2022;9(3):176-186.",
        url: "https://pubmed.ncbi.nlm.nih.gov/36164800/",
      },
    ],
  },
  {
    slug: "heaven-criteria",
    name: "HEAVEN Difficult Airway Criteria",
    description: "Screens for six anatomical and physiological factors linked to difficult emergency rapid sequence intubation.",
    category: "anesthesia",
    alsoIn: ["critical-care", "pediatrics", "pulmonology"],
    keywords: ["heaven", "difficult airway", "intubation", "rsi", "laryngoscopy", "airway"],
    kind: "score",
    fields: [
      yes("a", "Hypoxaemia (SpO₂ <= 93% at initial laryngoscopy)"),
      yes("b", "Extremes of size (age <= 8 years or clinical obesity)"),
      yes("c", "Anatomical challenge obscuring laryngoscopic view", 1, { hint: "Trauma, mass, swelling, foreign body or structural abnormality" }),
      yes("d", "Vomit, blood or fluid in the pharynx"),
      yes("e", "Exsanguination (suspected severe anaemia speeding desaturation)"),
      yes("f", "Neck mobility restriction (collar immobilisation or arthritis)"),
    ],
    bands: [
      {
        upTo: 0,
        tone: "ok",
        verdict: "No HEAVEN predictors present",
        detail: "First-attempt RSI success was roughly 94% with zero criteria in the 2018 air medical validation cohort.",
      },
      {
        upTo: 2,
        tone: "caution",
        verdict: "One or two difficult-airway predictors",
        detail: "First-pass success falls as criteria accumulate; prepare video laryngoscopy, bougie and pre-oxygenation optimisation.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "Multiple difficult-airway predictors",
        detail: "Three or more criteria carry higher laryngoscopy difficulty (first-pass success fell to about 43% at 5 or more criteria). Plan backup and surgical airway access early.",
      },
    ],
    guide: {
      use: "Use before emergency rapid sequence intubation to anticipate both anatomical obstruction and physiological desaturation risk.",
      method: ["Add 1 point for each of the six HEAVEN items present (total 0 to 6); higher totals correspond to lower first-attempt intubation success."],
      cautions: [
        "Derived and mainly validated retrospectively in air medical crews, with only one smaller prospective emergency department validation.",
        "Limited head-to-head comparison exists against LEMON or other bedside airway rules.",
        "A low score never guarantees an easy airway when an unexpected subglottic lesion or oedema is present.",
      ],
    },
    references: [
      {
        text: "Davis DP, Olvera DJ. Air Med J. 2017;36(4):195-197.",
        url: "https://pubmed.ncbi.nlm.nih.gov/28739243/",
      },
      {
        text: "Kuzmack E, Inglis T, Olvera D, et al. J Emerg Med. 2018;54(4):395-401.",
        url: "https://pubmed.ncbi.nlm.nih.gov/29331494/",
      },
    ],
  },
  {
    slug: "vexus-score",
    name: "Venous Excess Ultrasound (VExUS) Score",
    description: "Grades systemic venous congestion from IVC diameter and hepatic, portal and intrarenal venous Doppler.",
    category: "critical-care",
    alsoIn: ["cardiology", "nephrology", "radiology"],
    keywords: ["vexus", "venous congestion", "pocus", "ultrasound", "cardiorenal", "aki", "ivc"],
    kind: "scale",
    fields: [
      pick("a", "Inferior vena cava (IVC) diameter", [
        ["< 2 cm", 1],
        [">= 2 cm", 2],
      ]),
      pick(
        "hep",
        "Hepatic vein Doppler",
        [
          ["S > D (normal)", 1],
          ["S < D, antegrade flow (mildly abnormal)", 2],
          ["Systolic flow reversal (severely abnormal)", 3],
        ],
        { when: (v) => v.a === 2 },
      ),
      pick(
        "por",
        "Portal vein pulsatility fraction",
        [
          ["< 30% (normal)", 1],
          ["30% to < 50% (mildly abnormal)", 2],
          [">= 50% (severely abnormal)", 3],
        ],
        { when: (v) => v.a === 2 },
      ),
      pick(
        "ren",
        "Intrarenal venous Doppler",
        [
          ["Continuous monophasic flow (normal)", 1],
          ["Discontinuous biphasic: S and D waves (mildly abnormal)", 2],
          ["Discontinuous monophasic: D-only wave (severely abnormal)", 3],
        ],
        { when: (v) => v.a === 2 },
      ),
    ],
    compute: ({ a, hep, por, ren }) => {
      if (a === 1) {
        return {
          value: "Grade 0",
          tone: "ok",
          verdict: "No apparent venous congestion",
          detail: "IVC diameter is under 2 cm; Doppler interrogation of hepatic, portal and renal veins is not required.",
        };
      }
      const severeCount = [hep, por, ren].filter((v) => v === 3).length;
      const rows: [string, string][] = [["Severely abnormal Doppler sites", `${severeCount} of 3`]];
      if (severeCount === 0) {
        return {
          value: "Grade 1",
          tone: "caution",
          verdict: "Mild venous congestion",
          detail: "IVC is >= 2 cm with only normal or mildly abnormal Doppler patterns across all three venous beds.",
          rows,
        };
      }
      if (severeCount === 1) {
        return {
          value: "Grade 2",
          tone: "elevated",
          verdict: "Moderate venous congestion",
          detail: "IVC is >= 2 cm with one severely abnormal venous Doppler waveform; consider decongestive therapy if clinically supported.",
          rows,
        };
      }
      return {
        value: "Grade 3",
        tone: "alarm",
        verdict: "Severe venous congestion",
        detail: "IVC is >= 2 cm with two or more severely abnormal venous Doppler waveforms, strongly linked to elevated right atrial pressure and congestive AKI.",
        rows,
      };
    },
    guide: {
      use: "Use in adults with suspected volume overload or cardiorenal venous congestion, and repeat serially to monitor decongestion.",
      method: [
        "Measure maximal IVC diameter 2 cm caudal to the hepatic vein confluence: < 2 cm scores Grade 0.",
        "If IVC >= 2 cm, count severely abnormal Doppler beds (hepatic S reversal, portal pulsatility >= 50%, renal D-only flow): 0 gives Grade 1 (mild), 1 gives Grade 2 (moderate), and 2 or 3 gives Grade 3 (severe).",
      ],
      cautions: [
        "Concurrent ECG tracing is needed to distinguish systolic from diastolic waves accurately.",
        "Not validated where baseline waveforms are altered by severe tricuspid regurgitation, pulmonary hypertension, mechanical ventilation, VADs, cirrhosis or eGFR < 15 mL/min/1.73 m².",
        "Operator-dependent: published studies failed to obtain complete Doppler windows in 10% to 20% of patients.",
      ],
    },
    references: [
      {
        text: "Beaubien-Souligny W, Rola P, Haycock K, et al. Ultrasound J. 2020;12(1):16.",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7142196/",
      },
      {
        text: "Klompmaker P, Mousa A, Allard DJ, et al. J Crit Care. 2025;88:155097.",
        url: "https://pubmed.ncbi.nlm.nih.gov/40286489/",
      },
    ],
  },
];

export default calcs;
