/**
 * Tool registry: the ordered list of every tool on the site.
 *
 * To add a tool, create `src/tools/<category>/<slug>/{index.tsx,metadata.tsx}`
 * and append its entry below. Routing, search, category pages, the sitemap
 * and PWA manifests all derive from this array. Query helpers live in
 * `./catalog.ts`; keep this file a plain list.
 */
import type { ToolEntry } from "./types";

export type { ToolComponentProps, ToolEntry, ToolMetadata } from "./types";

import { ageCalculatorEntry } from "./calculators/age-calculator/metadata";
import { bmiCalculatorEntry } from "./calculators/bmi-calculator/metadata";
import { calorieProteinTrackerEntry } from "./calculators/calorie-protein-tracker/metadata";
import { jsonFormatterEntry } from "./developer/json-formatter/metadata";
import { faviconGeneratorEntry } from "./developer/favicon-generator/metadata";
import { youtubeTranscriptToolEntry } from "./developer/youtube-transcript/metadata";
import { instagramPostInspectorEntry } from "./everyday/instagram-post-inspector/metadata";
import { qrCodeGeneratorEntry } from "./everyday/qr-code-generator/metadata";
import { barcodeGeneratorEntry } from "./everyday/barcode-generator/metadata";
import { imageConverterEntry } from "./everyday/image-converter/metadata";
import { pdfToolkitEntry } from "./everyday/pdf-toolkit/metadata";
import { tempoRoutineEntry } from "./everyday/tempo-routine/metadata";
import { sendToPcEntry } from "./everyday/send-to-pc/metadata";
import { audioSpectrumAnalyzerEntry } from "./audio/audio-spectrum-analyzer/metadata";
import { textToSpeechEntry } from "./audio/text-to-speech/metadata";
import { pregnancyCalculatorEntry } from "./obstetrics/pregnancy-calculator/metadata";
import { pregnancyTimelineEntry } from "./obstetrics/pregnancy-timeline/metadata";
import { eddReverseCalculatorEntry } from "./obstetrics/edd-reverse-calculator/metadata";
import { gestationalAgeCalculatorEntry } from "./obstetrics/gestational-age-calculator/metadata";
import { bishopScoreEntry } from "./obstetrics/bishop-score/metadata";
import { preeclampsiaRiskEntry } from "./obstetrics/preeclampsia-risk/metadata";
import { whoMecWheelEntry } from "./obstetrics/who-mec-wheel/metadata";
import { indiaMecWheelEntry } from "./obstetrics/india-mec-wheel/metadata";

// Psychology
import { emotionCompassEntry } from "./psychology/emotion-compass/metadata";

// Pulmonology
import { packYearsCalculatorEntry } from "./pulmonology/pack-years-calculator/metadata";
import { mmrcDyspneaScaleEntry } from "./pulmonology/mmrc-dyspnea-scale/metadata";
import { lightsCriteriaEntry } from "./pulmonology/lights-criteria/metadata";
import { abgAnalyzerEntry } from "./pulmonology/abg-analyzer/metadata";

// Neurology
import { glasgowComaScaleEntry } from "./neurology/glasgow-coma-scale/metadata";

// Cardiology
import { nyhaHeartFailureEntry } from "./cardiology/nyha-heart-failure/metadata";
import { jonesCriteriaEntry } from "./cardiology/jones-criteria/metadata";

// Oncology
import { gleasonScoreEntry } from "./oncology/gleason-score/metadata";

// Pediatrics
import { immunizationScheduleEntry } from "./pediatrics/immunization-schedule/metadata";

// Ophthalmology
import { ishiharaTestEntry } from "./ophthalmology/ishihara-test/metadata";

// Entertainment
import { movieverseEntry } from "./entertainment/movieverse/metadata";

// Office
import { docsEditorEntry } from "./office/docs-editor/metadata";
import { spreadsheetEntry } from "./office/spreadsheet/metadata";
import { slidesEntry } from "./office/slides/metadata";
import { notesEntry } from "./office/notes/metadata";

// Freelancing
import { projectRealityMatrixEntry } from "./freelancing/project-reality-matrix/metadata";

// Clinical calculators
import { clinicalEntries } from "./clinical/entries";

// Games
import { gameEntries } from "./games/entries";

export const toolsRegistry: ToolEntry[] = [
  ageCalculatorEntry,
  bmiCalculatorEntry,
  calorieProteinTrackerEntry,
  jsonFormatterEntry,
  faviconGeneratorEntry,
  youtubeTranscriptToolEntry,
  instagramPostInspectorEntry,
  qrCodeGeneratorEntry,
  barcodeGeneratorEntry,
  imageConverterEntry,
  pdfToolkitEntry,
  tempoRoutineEntry,
  sendToPcEntry,
  audioSpectrumAnalyzerEntry,
  textToSpeechEntry,
  whoMecWheelEntry,
  indiaMecWheelEntry,
  gestationalAgeCalculatorEntry,
  pregnancyCalculatorEntry,
  eddReverseCalculatorEntry,
  pregnancyTimelineEntry,
  bishopScoreEntry,
  preeclampsiaRiskEntry,
  emotionCompassEntry,
  packYearsCalculatorEntry,
  mmrcDyspneaScaleEntry,
  lightsCriteriaEntry,
  abgAnalyzerEntry,
  glasgowComaScaleEntry,
  nyhaHeartFailureEntry,
  jonesCriteriaEntry,
  gleasonScoreEntry,
  immunizationScheduleEntry,
  ishiharaTestEntry,
  movieverseEntry,
  projectRealityMatrixEntry,
  docsEditorEntry,
  spreadsheetEntry,
  slidesEntry,
  notesEntry,
  ...clinicalEntries,
  ...gameEntries,
];

export function getToolBySlug(category: string, slug: string): ToolEntry | undefined {
  return toolsRegistry.find(
    (tool) => tool.metadata.category === category && tool.metadata.slug === slug
  );
}

export function getAllTools(): ToolEntry[] {
  return toolsRegistry;
}
