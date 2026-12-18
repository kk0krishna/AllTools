/** One calculator of each kind. Copy the nearest one when you add another. */
import { num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const WATER_VAPOUR = 47;
const RESPIRATORY_QUOTIENT = 0.8;

const calcs: Calc[] = [
  // Points added up: only data, no compute.
  {
    slug: "has-bled-score",
    name: "HAS-BLED Bleeding Risk Score",
    description: "Yearly chance of a major bleed when a patient with atrial fibrillation takes, or may start, an anticoagulant.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["has-bled", "bleeding risk", "atrial fibrillation", "anticoagulation", "warfarin"],
    kind: "score",
    fields: [
      yes("hypertension", "Uncontrolled hypertension", 1, { hint: "Systolic above 160 mmHg" }),
      yes("renal_disease", "Abnormal kidney function", 1, { hint: "Dialysis, kidney transplant, or creatinine above 2.26 mg/dL (200 µmol/L)" }),
      yes("liver_disease", "Abnormal liver function", 1, { hint: "Cirrhosis, or bilirubin over twice normal together with enzymes over three times normal" }),
      yes("stroke", "Previous stroke"),
      yes("bleeding_predisposition", "Previous major bleed, or a tendency to bleed", 1, { hint: "Includes anaemia and bleeding disorders" }),
      yes("labile_inr", "Unstable INR on warfarin", 1, { hint: "In range less than 60% of the time" }),
      yes("age_65", "Older than 65 years"),
      yes("medication_usage", "Takes an antiplatelet drug or NSAID"),
      yes("alcohol_drug_use", "Drinks 8 or more units of alcohol a week"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low bleeding risk", detail: "About 1 major bleed per 100 patients a year. Bleeding risk alone is no reason to withhold anticoagulation." },
      { upTo: 2, tone: "caution", verdict: "Moderate bleeding risk", detail: "About 2 major bleeds per 100 patients a year. Correct what can be corrected, then weigh against stroke risk." },
      { upTo: Infinity, tone: "alarm", verdict: "High bleeding risk", detail: "About 4 major bleeds per 100 patients a year at 3 points, 9 at 4 points and more beyond. Treat the reversible factors and review often." },
    ],
    guide: {
      use: "Use it beside CHA₂DS₂-VASc when you decide on anticoagulation for atrial fibrillation. Its main job is to point out bleeding risks you can fix.",
      method: ["Each factor present adds 1 point, to a maximum of 9.", "Kidney and liver disease count separately, and so do drugs and alcohol."],
      cautions: [
        "A high score calls for closer follow-up. It does not by itself mean that anticoagulation should be stopped.",
        "Scores above 5 were rare in the original cohort, so their risk is uncertain.",
      ],
    },
    references: [
      { text: "Pisters R, Lane DA, Nieuwlaat R, et al. Chest. 2010;138(5):1093-1100.", url: "https://pubmed.ncbi.nlm.nih.gov/20299623/" },
      { text: "Lip GYH, Frison L, Halperin JL, Lane DA. J Am Coll Cardiol. 2011;57(2):173-180.", url: "https://pubmed.ncbi.nlm.nih.gov/21111555/" },
    ],
  },
  // A formula on measurements.
  {
    slug: "a-a-gradient",
    name: "A-a Oxygen Gradient",
    description: "Alveolar-arterial oxygen difference from a blood gas, set against the value expected for the patient's age.",
    category: "physiology",
    alsoIn: ["pulmonology", "critical-care", "medicine"],
    keywords: ["a-a gradient", "alveolar arterial", "hypoxaemia", "hypoxemia", "v/q mismatch", "shunt"],
    kind: "equation",
    fields: [
      num("pao2", "Arterial PaO₂", "gasPressure", 10, 700),
      num("paco2", "Arterial PaCO₂", "gasPressure", 5, 200),
      num("fio2", "Inspired oxygen (FiO₂)", "percent", 21, 100, { initial: 21, hint: "21% on room air" }),
      num("atmospheric_pressure", "Atmospheric pressure", "gasPressure", 250, 800, { initial: 760, hint: "760 mmHg at sea level" }),
      num("age", "Age", "years", 0, 120, { optional: true, hint: "Gives the expected gradient" }),
    ],
    compute: ({ pao2, paco2, fio2, atmospheric_pressure, age }) => {
      const alveolar = (fio2 / 100) * (atmospheric_pressure - WATER_VAPOUR) - paco2 / RESPIRATORY_QUOTIENT;
      const gradient = round(alveolar - pao2, 1);
      const rows: [string, string][] = [["Alveolar PAO₂", `${round(alveolar)} mmHg`]];
      if (gradient < 0) return { value: gradient, unit: "mmHg", tone: "caution", verdict: "Not possible: check the values", detail: "Arterial oxygen cannot exceed alveolar oxygen. Recheck the FiO₂ and the sample.", rows };
      if (age === undefined) return { value: gradient, unit: "mmHg", tone: "info", verdict: "Add the age to compare with the expected value", rows };
      const expected = round(age / 4 + 4, 1);
      rows.push(["Expected for age", `${expected} mmHg or less`]);
      return gradient > expected
        ? { value: gradient, unit: "mmHg", tone: "elevated", verdict: "Raised for age", detail: "Points to V/Q mismatch, shunt or impaired diffusion.", rows }
        : { value: gradient, unit: "mmHg", tone: "ok", verdict: "Normal for age", detail: "If PaO₂ is low, think of hypoventilation or low inspired oxygen, such as altitude.", rows };
    },
    guide: {
      use: "Use it when oxygen is low and the cause is unclear, to separate a lung problem from simple hypoventilation.",
      method: [
        "PAO₂ = FiO₂ × (atmospheric pressure − 47) − PaCO₂ ÷ 0.8",
        "Gradient = PAO₂ − PaO₂",
        "Expected gradient = age ÷ 4 + 4",
      ],
      cautions: ["The expected value holds for room air. The gradient widens as FiO₂ rises, even in healthy lungs.", "FiO₂ is only an estimate with nasal prongs or a simple mask."],
    },
    references: [{ text: "Helmholz HF Jr. The abbreviated alveolar air equation. Chest. 1979;75(6):748.", url: "https://pubmed.ncbi.nlm.nih.gov/436542/" }],
  },
  // A rule whose next question depends on the last answer.
  {
    slug: "canadian-c-spine-rule",
    name: "Canadian C-Spine Rule",
    description: "Decides whether an alert, stable adult with neck trauma needs imaging of the cervical spine.",
    category: "orthopedics",
    alsoIn: ["radiology", "surgery", "neurology"],
    keywords: ["c-spine", "cervical spine", "neck injury", "trauma", "x-ray"],
    kind: "criteria",
    fields: [
      yes("age_65", "Any high-risk factor", 1, {
        hint: "Age 65 or over, tingling in the limbs, or a dangerous mechanism: a fall from 3 ft or 5 stairs, a blow along the axis of the head, a fast, rollover or ejection crash, or a bicycle or recreational vehicle crash",
        initial: undefined,
      }),
      yes("low_risk_factor", "Any low-risk factor that makes it safe to test movement", 1, {
        hint: "Simple rear-end collision, sitting up in the department, has walked since the injury, neck pain that began later, or no midline tenderness",
        initial: undefined,
        when: (v) => v.age_65 === 0,
      }),
      yes("rotate_neck_45", "Can turn the neck 45° to each side", 1, { initial: undefined, when: (v) => v.age_65 === 0 && v.low_risk_factor === 1 }),
    ],
    compute: ({ age_65, low_risk_factor, rotate_neck_45 }) => {
      if (age_65 === 1) return { value: "Image", tone: "alarm", verdict: "Imaging needed: high-risk factor present" };
      if (low_risk_factor === 0) return { value: "Image", tone: "alarm", verdict: "Imaging needed: movement cannot be tested safely" };
      return rotate_neck_45 === 1
        ? { value: "No imaging", tone: "ok", verdict: "Cervical spine can be cleared without imaging" }
        : { value: "Image", tone: "alarm", verdict: "Imaging needed: neck rotation is limited" };
    },
    guide: {
      use: "Use it for adults with a GCS of 15 and stable vital signs when a neck injury is a concern.",
      method: ["High-risk factor: image.", "No low-risk factor: image.", "Low-risk factor and full 45° rotation both ways: no imaging."],
      cautions: ["Not for patients under 16, with a GCS below 15, with paralysis, known spinal disease or earlier neck surgery.", "Never test movement before the first two questions are answered."],
    },
    references: [{ text: "Stiell IG, Wells GA, Vandemheen KL, et al. JAMA. 2001;286(15):1841-1848.", url: "https://pubmed.ncbi.nlm.nih.gov/11597285/" }],
  },
  // One choice, one grade.
  {
    slug: "killip-classification",
    name: "Killip Classification",
    description: "Grades heart failure at the bedside in acute coronary syndrome and gives the 30-day mortality of each class.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["killip", "heart failure", "myocardial infarction", "stemi", "cardiogenic shock"],
    kind: "scale",
    fields: [
      pick("killip", "Findings on examination", [
        ["No sign of heart failure", 1],
        ["Third heart sound, or crackles at the lung bases", 2],
        ["Frank pulmonary oedema", 3],
        ["Cardiogenic shock", 4],
      ]),
    ],
    compute: ({ killip }) =>
      ([
        { value: "Class I", tone: "ok", verdict: "About 2 to 3% die within 30 days" },
        { value: "Class II", tone: "caution", verdict: "About 5 to 12% die within 30 days" },
        { value: "Class III", tone: "elevated", verdict: "About 10 to 20% die within 30 days" },
        { value: "Class IV", tone: "alarm", verdict: "The highest mortality: 81% in the original 1967 series", detail: "Modern figures are lower with early reperfusion, but shock remains the leading cause of death." },
      ] as const)[killip - 1],
    guide: {
      use: "Use it at first contact in STEMI or NSTEMI. It is also an input to the GRACE and TIMI scores.",
      method: ["Pick the worst finding present."],
      cautions: ["The original figures come from 1967, before reperfusion. The 30-day figures for classes I to III come from a 2003 analysis that pooled classes III and IV."],
    },
    references: [
      { text: "Killip T, Kimball JT. Am J Cardiol. 1967;20(4):457-464.", url: "https://pubmed.ncbi.nlm.nih.gov/6059183/" },
      { text: "Khot UN, Jia G, Moliterno DJ, et al. JAMA. 2003;290(16):2174-2181.", url: "https://pubmed.ncbi.nlm.nih.gov/14570953/" },
    ],
  },
];

export default calcs;
