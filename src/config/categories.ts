/**
 * Specialty catalogue: the single source of truth for category labels,
 * ordering and descriptions. Pages, navigation, the footer and the sitemap
 * all read from here; the registry only stores the category `id` per tool.
 */

export const CATEGORY_IDS = [
  // The nineteen MBBS subjects, in the order they are taught
  "anatomy",
  "physiology",
  "biochemistry",
  "pathology",
  "microbiology",
  "pharmacology",
  "forensic-medicine",
  "community-medicine",
  "ent",
  "ophthalmology",
  "medicine",
  "surgery",
  "obstetrics",
  "pediatrics",
  "orthopedics",
  "anesthesia",
  "radiology",
  "psychiatry",
  "dermatology",
  // Specialties that would make Medicine too long to read
  "cardiology",
  "pulmonology",
  "gastroenterology",
  "nephrology",
  "endocrinology",
  "neurology",
  "hematology",
  "oncology",
  "rheumatology",
  "critical-care",
  "psychology",
  "calculators",
  "office",
  "everyday",
  "developer",
  "audio",
  "freelancing",
  "entertainment",
  "games",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

/** `subject` is an MBBS subject, `specialty` a branch of one. Both are clinical. */
export type CategoryGroup = "subject" | "specialty" | "utility" | "games";

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  group: CategoryGroup;
  /** One sentence shown on category pages and in meta descriptions. */
  summary: string;
}

const CLINICAL: [id: CategoryId, label: string, group: "subject" | "specialty", summary: string][] = [
  ["anatomy", "Anatomy", "subject", "Body size, surface area and the landmarks that clinical grading is built on."],
  ["physiology", "Physiology", "subject", "Cardiac output, gas exchange, filtration and fluid balance, worked from the measurements you have."],
  ["biochemistry", "Biochemistry", "subject", "Acid-base, electrolytes, lipids and glucose: corrected, converted and interpreted."],
  ["pathology", "Pathology", "subject", "Tumour grades, stages and tissue activity scores."],
  ["microbiology", "Microbiology", "subject", "Infection likelihood, severity and who can safely wait for cultures."],
  ["pharmacology", "Pharmacology", "subject", "Dose conversions, weight-based doses, corrected drug levels and drug safety scores."],
  ["forensic-medicine", "Forensic Medicine", "subject", "Injury scales, intoxication and screening for violence and abuse."],
  ["community-medicine", "Community Medicine", "subject", "Screening questionnaires, risk prediction for prevention, and immunisation."],
  ["ent", "ENT", "subject", "Sore throat, vertigo, sleep apnoea and the difficult airway."],
  ["ophthalmology", "Ophthalmology", "subject", "Visual acuity and colour vision."],
  ["medicine", "Medicine", "subject", "General medicine: frailty, function, nutrition, syncope and comorbidity. Organ systems have their own pages."],
  ["surgery", "Surgery", "subject", "Operative risk, trauma, the acute abdomen, burns and urology."],
  ["obstetrics", "Obstetrics & Gynaecology", "subject", "Pregnancy dating, contraceptive eligibility, labour, fetal wellbeing and gynaecological risk."],
  ["pediatrics", "Pediatrics", "subject", "Scores and doses that are only valid in children, from the newborn to the teenager."],
  ["orthopedics", "Orthopedics", "subject", "Fracture rules, spinal stability, bone health and the septic joint."],
  ["anesthesia", "Anesthesia", "subject", "Pre-operative risk, airway, local anaesthetic limits, pain and sedation."],
  ["radiology", "Radiology", "subject", "Who needs imaging, and how to grade what it shows."],
  ["psychiatry", "Psychiatry", "subject", "Depression, anxiety, psychosis risk, cognition, substance use and withdrawal."],
  ["dermatology", "Dermatology", "subject", "Skin involvement, burns, wounds and soft tissue infection."],
  ["cardiology", "Cardiology", "specialty", "Chest pain, heart failure, atrial fibrillation, cardiovascular risk and the ECG."],
  ["pulmonology", "Pulmonology", "specialty", "Blood gases, asthma, COPD, pneumonia, pleural fluid and pulmonary embolism."],
  ["gastroenterology", "Gastroenterology", "specialty", "Liver disease, GI bleeding, inflammatory bowel disease and functional gut disorders."],
  ["nephrology", "Nephrology", "specialty", "Filtration rate, kidney injury, electrolytes and kidney outcome."],
  ["endocrinology", "Endocrinology", "specialty", "Diabetes, thyroid, lipids, weight and bone."],
  ["neurology", "Neurology", "specialty", "Stroke, haemorrhage, coma, seizures, headache and head injury."],
  ["hematology", "Hematology", "specialty", "Clotting and bleeding risk, anticoagulation, leukaemia, lymphoma and myeloma."],
  ["oncology", "Oncology", "specialty", "Performance status, staging, prognosis and the harms of treatment."],
  ["rheumatology", "Rheumatology", "specialty", "Classification criteria and disease activity for arthritis, gout and vasculitis."],
  ["critical-care", "Critical Care", "specialty", "Sepsis, organ failure, shock, ventilation and emergency deterioration."],
  ["psychology", "Psychology", "specialty", "A feelings wheel for naming emotions precisely, with an optional private mood log."],
];

export const CATEGORIES = {
  ...Object.fromEntries(CLINICAL.map(([id, label, group, summary]) => [id, { id, label, group, summary }])),
  calculators: {
    id: "calculators",
    label: "Calculators",
    group: "utility",
    summary: "Body mass index, daily calorie and protein targets, and exact age between dates.",
  },
  office: {
    id: "office",
    label: "Office",
    group: "utility",
    summary: "Documents, spreadsheets, slides and notes that open and export Word, Excel and PowerPoint files, saved only in your browser.",
  },
  everyday: {
    id: "everyday",
    label: "Everyday",
    group: "utility",
    summary: "File transfer between devices, QR and barcodes, image and PDF compression, routine timers.",
  },
  developer: {
    id: "developer",
    label: "Developer",
    group: "utility",
    summary: "JSON formatting, favicon packs and video transcripts.",
  },
  audio: {
    id: "audio",
    label: "Audio",
    group: "utility",
    summary: "Text to speech with exportable audio, and a live spectrum analyser.",
  },
  freelancing: {
    id: "freelancing",
    label: "Freelancing",
    group: "utility",
    summary: "Scope, budget and deadline trade-offs you can show a client.",
  },
  entertainment: {
    id: "entertainment",
    label: "Entertainment",
    group: "utility",
    summary: "Film and series recommendations, now on a dedicated site.",
  },
  games: {
    id: "games",
    label: "Games",
    group: "games",
    summary: "Board, puzzle, arcade, card and word games for one player or two on the same device. No adverts, and they work offline once opened.",
  },
} as Record<CategoryId, CategoryDefinition>;

export function isClinical(category: CategoryDefinition | undefined): boolean {
  return category?.group === "subject" || category?.group === "specialty";
}

export function isCategoryId(value: string): value is CategoryId {
  return (CATEGORY_IDS as readonly string[]).includes(value);
}

export function getCategory(id: string): CategoryDefinition | undefined {
  return isCategoryId(id) ? CATEGORIES[id] : undefined;
}

/** Human label for any category id, falling back to a capitalised id. */
export function getCategoryLabel(id: string): string {
  return getCategory(id)?.label ?? id.charAt(0).toUpperCase() + id.slice(1);
}
