/**
 * Specialty catalogue: the single source of truth for category labels,
 * ordering and descriptions. Pages, navigation, the footer and the sitemap
 * all read from here; the registry only stores the category `id` per tool.
 */

export const CATEGORY_IDS = [
  "obstetrics",
  "pulmonology",
  "cardiology",
  "neurology",
  "oncology",
  "pediatrics",
  "ophthalmology",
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

export type CategoryGroup = "clinical" | "utility" | "games";

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  group: CategoryGroup;
  /** One sentence shown on category pages and in meta descriptions. */
  summary: string;
}

export const CATEGORIES: Record<CategoryId, CategoryDefinition> = {
  obstetrics: {
    id: "obstetrics",
    label: "Obstetrics",
    group: "clinical",
    summary: "Pregnancy dating, contraceptive eligibility wheels and labour scoring, built to WHO and MoHFW references.",
  },
  pulmonology: {
    id: "pulmonology",
    label: "Pulmonology",
    group: "clinical",
    summary: "Arterial blood gas interpretation, pleural fluid criteria, dyspnoea grading and smoking exposure.",
  },
  cardiology: {
    id: "cardiology",
    label: "Cardiology",
    group: "clinical",
    summary: "Heart failure classification and rheumatic fever criteria for the ward round.",
  },
  neurology: {
    id: "neurology",
    label: "Neurology",
    group: "clinical",
    summary: "Consciousness scoring with each component explained.",
  },
  oncology: {
    id: "oncology",
    label: "Oncology",
    group: "clinical",
    summary: "Histological grading for prostate cancer.",
  },
  pediatrics: {
    id: "pediatrics",
    label: "Pediatrics",
    group: "clinical",
    summary: "Immunisation schedules worked out from a date of birth.",
  },
  ophthalmology: {
    id: "ophthalmology",
    label: "Ophthalmology",
    group: "clinical",
    summary: "Colour vision screening with Ishihara plates.",
  },
  psychology: {
    id: "psychology",
    label: "Psychology",
    group: "clinical",
    summary: "A feelings wheel for naming emotions precisely, with an optional private mood log.",
  },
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
};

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
