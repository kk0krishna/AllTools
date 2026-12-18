"use client";

/**
 * The only place that imports tool components. Each is its own download, fetched when its page is opened,
 * so `registry.ts` stays light enough to use anywhere on the server.
 */
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ToolComponentProps, ToolMetadata } from "./types";

const loading = () => <div aria-busy className="h-64 w-full animate-pulse rounded-[var(--radius)] bg-muted" />;

const tool = (load: () => Promise<ComponentType<ToolComponentProps>>) => dynamic(load, { loading });

/** Editors that need the browser from the first line. */
const editor = (load: () => Promise<ComponentType<ToolComponentProps>>) => dynamic(load, { ssr: false, loading });

const TOOLS: Record<string, ComponentType<ToolComponentProps>> = {
  "age-calculator": tool(() => import("./calculators/age-calculator").then((file) => file.AgeCalculator)),
  "bmi-calculator": tool(() => import("./calculators/bmi-calculator").then((file) => file.BmiCalculator)),
  "calorie-protein-tracker": tool(() => import("./calculators/calorie-protein-tracker").then((file) => file.CalorieProteinTracker)),
  "json-formatter": tool(() => import("./developer/json-formatter").then((file) => file.JsonFormatter)),
  "favicon-generator": tool(() => import("./developer/favicon-generator").then((file) => file.FaviconGenerator)),
  "youtube-transcript": tool(() => import("./developer/youtube-transcript").then((file) => file.YoutubeTranscriptTool)),
  "instagram-post-inspector": tool(() => import("./everyday/instagram-post-inspector").then((file) => file.InstagramPostInspector)),
  "qr-code-generator": tool(() => import("./everyday/qr-code-generator").then((file) => file.QRCodeGenerator)),
  "barcode-generator": tool(() => import("./everyday/barcode-generator").then((file) => file.BarcodeGenerator)),
  "image-converter": tool(() => import("./everyday/image-converter").then((file) => file.ImageConverterTool)),
  "pdf-toolkit": tool(() => import("./everyday/pdf-toolkit").then((file) => file.PdfToolkitTool)),
  "tempo-routine": tool(() => import("./everyday/tempo-routine").then((file) => file.TempoRoutine)),
  "send-to-pc": tool(() => import("./everyday/send-to-pc").then((file) => file.SendToPcTool)),
  "audio-spectrum-analyzer": tool(() => import("./audio/audio-spectrum-analyzer").then((file) => file.AudioSpectrumAnalyzer)),
  "text-to-speech": tool(() => import("./audio/text-to-speech").then((file) => file.TextToSpeechStudio)),
  "pregnancy-calculator": tool(() => import("./obstetrics/pregnancy-calculator").then((file) => file.PregnancyCalculator)),
  "pregnancy-timeline": tool(() => import("./obstetrics/pregnancy-timeline").then((file) => file.PregnancyTimeline)),
  "edd-reverse-calculator": tool(() => import("./obstetrics/edd-reverse-calculator").then((file) => file.EDDReverseCalculator)),
  "gestational-age-calculator": tool(() => import("./obstetrics/gestational-age-calculator").then((file) => file.GestationalAgeCalculator)),
  "bishop-score": tool(() => import("./obstetrics/bishop-score").then((file) => file.BishopScoreCalculator)),
  "preeclampsia-risk": tool(() => import("./obstetrics/preeclampsia-risk").then((file) => file.PreeclampsiaRiskCalculator)),
  "who-mec-wheel": tool(() => import("./obstetrics/who-mec-wheel").then((file) => file.WhoMecWheelTool)),
  "india-mec-wheel": tool(() => import("./obstetrics/india-mec-wheel").then((file) => file.IndiaMecWheelTool)),
  "emotion-compass": tool(() => import("./psychology/emotion-compass").then((file) => file.EmotionCompassTool)),
  "pack-years-calculator": tool(() => import("./pulmonology/pack-years-calculator").then((file) => file.PackYearsCalculator)),
  "mmrc-dyspnea-scale": tool(() => import("./pulmonology/mmrc-dyspnea-scale").then((file) => file.MmrcDyspneaScale)),
  "lights-criteria": tool(() => import("./pulmonology/lights-criteria").then((file) => file.LightsCriteria)),
  "abg-analyzer": tool(() => import("./pulmonology/abg-analyzer").then((file) => file.AbgAnalyzer)),
  "glasgow-coma-scale": tool(() => import("./neurology/glasgow-coma-scale").then((file) => file.GlasgowComaScale)),
  "nyha-heart-failure": tool(() => import("./cardiology/nyha-heart-failure").then((file) => file.NyhaHeartFailure)),
  "jones-criteria": tool(() => import("./cardiology/jones-criteria").then((file) => file.JonesCriteria)),
  "gleason-score": tool(() => import("./oncology/gleason-score").then((file) => file.GleasonScore)),
  "immunization-schedule": tool(() => import("./pediatrics/immunization-schedule").then((file) => file.ImmunizationSchedule)),
  "ishihara-test": tool(() => import("./ophthalmology/ishihara-test").then((file) => file.IshiharaTest)),
  "movieverse": tool(() => import("./entertainment/movieverse").then((file) => file.default)),
  "project-reality-matrix": tool(() => import("./freelancing/project-reality-matrix").then((file) => file.ProjectRealityMatrixTool)),
  "docs-editor": editor(() => import("./office/docs-editor").then((file) => file.DocsEditor)),
  "spreadsheet": editor(() => import("./office/spreadsheet").then((file) => file.Spreadsheet)),
  "slides": editor(() => import("./office/slides").then((file) => file.SlidesEditor)),
  "notes": editor(() => import("./office/notes").then((file) => file.NotesApp)),
};

const Game = tool(() => import("./games/GamePlayer").then((file) => file.GamePlayer));
const Clinical = tool(() => import("./clinical/ClinicalTool").then((file) => file.ClinicalTool));

export function ToolRunner({ metadata }: { metadata: ToolMetadata }) {
  const Tool = metadata.clinicalFile ? Clinical : metadata.category === "games" ? Game : TOOLS[metadata.slug];
  return Tool ? <Tool metadata={metadata} /> : null;
}
