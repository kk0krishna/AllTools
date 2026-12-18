// Self-check for the clinical calculators. Run: node scripts/check-clinical.mjs [file ...]
// (Node 23.6+ strips TypeScript types natively.) With file names it checks only those, e.g. "cardio-1".
//
// Every calculator needs worked cases in scripts/clinical-cases/<file>.ts. Where the reference export is on
// this machine (CLINICAL_REFERENCE=path/to/calcs.json) points and wording are also compared with it.
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve: (specifier, context, next) => {
    const base = specifier.startsWith("@/") ? new URL(`../src/${specifier.slice(2)}`, import.meta.url).href : specifier;
    return next(/^(\.\.?\/|file:)[^.]*(\.\.?\/[^.]*)*$/.test(base) && !/\.\w+$/.test(base) ? `${base}.ts` : base, context);
  },
});

const DEFS = new URL("../src/tools/clinical/defs/", import.meta.url);
const { evaluate, initialValues, isVisible } = await import("../src/tools/clinical/kit.ts");
const { QUANTITIES } = await import("../src/tools/clinical/units.ts");
const { CATEGORIES } = await import("../src/config/categories.ts");

const wanted = process.argv.slice(2);
const files = fs.readdirSync(DEFS).map((name) => name.replace(/\.ts$/, "")).filter((name) => !wanted.length || wanted.includes(name));
const reference = process.env.CLINICAL_REFERENCE
  ? new Map(Object.values(JSON.parse(fs.readFileSync(process.env.CLINICAL_REFERENCE, "utf8"))).map((item) => [item.slug, item]))
  : null;

const problems = [];
const notes = [];
const slugs = new Map();
const covered = new Set();
let caseCount = 0;

const plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&\w+;/g, " ");
const words = (text) => plain(text).toLowerCase().match(/[a-z0-9]+/g) ?? [];
const grams = (text, size) => {
  const list = words(text);
  return list.slice(size - 1).map((_, i) => list.slice(i, i + size).join(" "));
};

function checkShape(calc, report) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(calc.slug)) report("slug must be kebab-case");
  if (calc.slug.length > 60) report("slug is over 60 characters");
  if (calc.name.length > 80) report("name is over 80 characters");
  if (calc.description.length < 40 || calc.description.length > 170) report(`description is ${calc.description.length} characters, wants 40 to 170`);
  for (const id of [calc.category, ...(calc.alsoIn ?? [])]) if (!["subject", "specialty"].includes(CATEGORIES[id]?.group)) report(`unknown clinical category ${id}`);
  if (calc.alsoIn?.includes(calc.category)) report("alsoIn repeats the category");
  if (calc.keywords.length < 3) report("wants 3 or more keywords");
  if (!calc.guide.use || !calc.guide.method.length || !calc.guide.cautions.length) report("guide is incomplete");
  if (!calc.references.length) report("has no reference");
  for (const { url } of calc.references) if (url && !/^https:\/\//.test(url)) report(`reference url ${url}`);
  if (/mdcalc/i.test(JSON.stringify(calc))) report("mentions the source site");
  if (/[—]/.test(JSON.stringify(calc))) report("uses an em dash");

  const ids = new Set();
  for (const field of calc.fields) {
    if (field.type === "heading") continue;
    if (ids.has(field.id)) report(`duplicate field ${field.id}`);
    ids.add(field.id);
    if (field.type === "choice") {
      if (field.options.length < 2) report(`${field.id} has fewer than 2 options`);
      if (new Set(field.options.map((option) => option.label)).size !== field.options.length) report(`${field.id} repeats an option label`);
      if (field.options.some((option) => !Number.isFinite(option.value))) report(`${field.id} has a value that is not a number`);
      if (field.initial !== undefined && !field.options[field.initial]) report(`${field.id} starts on a missing option`);
    } else {
      if (!QUANTITIES[field.quantity]) report(`${field.id} has unknown quantity ${field.quantity}`);
      if (!(field.min < field.max)) report(`${field.id} range is empty`);
    }
  }
  if (calc.bands) {
    const tops = calc.bands.map((band) => band.upTo);
    if (tops.at(-1) !== Infinity) report("last band must end at Infinity");
    if (tops.some((top, i) => i && top <= tops[i - 1])) report("bands are out of order");
  }
}

/** Random complete answers must always give a finite, described result. */
function fuzz(calc, report) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 300; run++) {
    const values = {};
    for (const field of calc.fields) {
      if (field.type === "heading") continue;
      if (field.optional && random() < 0.4) continue;
      if (field.type === "choice") values[field.id] = field.options[Math.floor(random() * field.options.length)].value;
      else {
        const edge = random();
        const raw = edge < 0.1 ? field.min : edge > 0.9 ? field.max : field.min + random() * (field.max - field.min);
        values[field.id] = Number(raw.toFixed(field.max - field.min > 50 ? 0 : 2));
      }
    }
    let result;
    try {
      result = evaluate(calc, values);
    } catch (error) {
      return report(`throws ${error.message} for ${JSON.stringify(values)}`);
    }
    if (!result) return report(`gives no result for ${JSON.stringify(values)}`);
    const text = JSON.stringify(result);
    if (/NaN|undefined|Infinity/.test(text) || Object.values(result).some((v) => typeof v === "number" && !Number.isFinite(v))) return report(`gives ${text} (value ${result.value}) for ${JSON.stringify(values)}`);
    if (!result.verdict || !["ok", "caution", "elevated", "alarm", "info"].includes(result.tone)) return report(`gives an incomplete result ${text}`);
    if (typeof result.value === "number" && /\.\d{4,}/.test(String(result.value))) return report(`value ${result.value} is not rounded`);
  }
}

/** A reading between two whole steps (129.5, 5.35) must never fall through a gap between bands. */
function checkGaps(calc, report) {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const numbers = calc.fields.filter((field) => field.type === "number");
  for (const field of numbers) {
    for (let run = 0; run < 3; run++) {
      const values = {};
      for (const other of calc.fields) {
        if (other.type === "choice") values[other.id] = other.options[run === 0 ? (other.initial ?? 0) : Math.floor(random() * other.options.length)].value;
        if (other.type === "number") values[other.id] = Math.round(other.min + (0.2 + 0.4 * random()) * (other.max - other.min));
      }
      for (const step of field.max - field.min >= 20 ? [1, 0.1] : [0.1]) {
        const count = Math.min(600, Math.floor((field.max - field.min) / step));
        const at = (x) => evaluate(calc, { ...values, [field.id]: x })?.value;
        for (let i = 0; i < count; i++) {
          const low = Number((Math.ceil(field.min / step) * step + i * step).toFixed(2));
          if (low + step > field.max) break;
          const [a, between, b] = [at(low), at(low + step / 2), at(Number((low + step).toFixed(2)))];
          if (![a, between, b].every((value) => typeof value === "number")) continue;
          const slack = 0.02 * Math.max(1, Math.abs(a), Math.abs(b)) + Math.abs(a - b) * 0.5;
          if (between < Math.min(a, b) - slack || between > Math.max(a, b) + slack) return report(`${field.id}: ${low + step / 2} gives ${between}, but ${low} gives ${a} and ${low + step} gives ${b}`);
        }
      }
    }
  }
}

function checkCases(calc, entry, report) {
  if (!entry) return report("has no entry in the cases file");
  const least = calc.compute ? 3 : 2;
  if (entry.cases.length < least) report(`has ${entry.cases.length} worked cases, wants ${least}`);
  const known = new Map(calc.fields.filter((field) => field.type !== "heading").map((field) => [field.id, field]));
  const start = initialValues(calc);
  for (const [index, { given, value, verdict, rows }] of entry.cases.entries()) {
    caseCount++;
    const where = `case ${index + 1}`;
    for (const [id, answer] of Object.entries(given)) {
      const field = known.get(id);
      if (!field) report(`${where}: no field ${id}`);
      else if (field.type === "choice" && !field.options.some((option) => option.value === answer)) report(`${where}: ${id} has no option worth ${answer}`);
      else if (!isVisible(field, { ...start, ...given })) report(`${where}: ${id} is hidden`);
    }
    const result = evaluate(calc, { ...start, ...given });
    if (!result) {
      report(`${where}: some answers are missing`);
      continue;
    }
    if (value !== undefined && result.value !== value) report(`${where}: expected ${value}, got ${result.value}`);
    if (verdict && !result.verdict.toLowerCase().includes(verdict.toLowerCase())) report(`${where}: expected "${verdict}" in "${result.verdict}"`);
    for (const [label, expected] of rows ?? []) {
      const row = result.rows?.find(([name]) => name === label);
      if (row?.[1] !== expected) report(`${where}: row "${label}" expected ${expected}, got ${row?.[1]}`);
    }
    if (value === undefined && !verdict) report(`${where}: expects nothing`);
  }
}

function checkReference(calc, entry, report) {
  const source = reference.get(entry.source);
  if (!source) return report(`unknown source ${entry.source}`);
  covered.add(entry.source);
  if (!entry.deviates) {
    const own = new Map(calc.fields.filter((field) => field.type === "choice").map((field) => [field.id, field]));
    for (const input of source.input_schema) {
      if (!input.options?.length) continue;
      const field = own.get(input.name);
      const theirs = input.options.map((option) => Number(option.value));
      if (!field) report(`reference question ${input.name} is missing (keep its id, or explain in "deviates")`);
      else if (field.options.length !== theirs.length) report(`${input.name}: ${field.options.length} options but the reference has ${theirs.length}`);
      // A rule or a single grade may code its answers as it likes; points and coefficients may not differ.
      else if (!["criteria", "scale"].includes(calc.kind) && JSON.stringify(field.options.map((option) => option.value)) !== JSON.stringify(theirs)) report(`${input.name}: points ${field.options.map((option) => option.value)} but the reference has ${theirs}`);
    }
  }
  // Wording has to be our own: no run of nine words shared with the reference text.
  const { references_list, ...about } = source.content?.about ?? {};
  const theirs = new Set(grams(JSON.stringify([about, source.content?.how_to_use, source.content?.next_steps, source.input_schema, source.medium_description_en]).replace(/\\[nrt"]/g, " "), 9));
  const { references, slug, keywords, name, ...ours } = calc;
  const texts = JSON.stringify(ours, (key, v) => (typeof v === "function" ? undefined : v));
  const copied = texts.match(/"(?:[^"\\]|\\.)*"/g).flatMap((text) => grams(text, 9).filter((gram) => theirs.has(gram)));
  if (copied.length) report(`wording is copied: "${copied[0]}"${copied.length > 1 ? ` and ${copied.length - 1} more` : ""}`);
}

for (const file of files) {
  const { default: calcs } = await import(new URL(`${file}.ts`, DEFS));
  const casesUrl = new URL(`./clinical-cases/${file}.ts`, import.meta.url);
  const { default: cases } = fs.existsSync(casesUrl) ? await import(casesUrl) : { default: {} };
  for (const slug of Object.keys(cases)) if (!calcs.some((calc) => calc.slug === slug)) problems.push(`${file}: cases for unknown ${slug}`);
  for (const calc of calcs) {
    const report = (message) => problems.push(`${file}/${calc.slug}: ${message}`);
    if (slugs.has(calc.slug)) report(`slug is also in ${slugs.get(calc.slug)}`);
    slugs.set(calc.slug, file);
    checkShape(calc, report);
    fuzz(calc, report);
    checkGaps(calc, report);
    checkCases(calc, cases[calc.slug], report);
    if (reference && cases[calc.slug]) {
      checkReference(calc, cases[calc.slug], report);
      if (cases[calc.slug].deviates) notes.push(`${calc.slug}: ${cases[calc.slug].deviates}`);
    }
  }
}

if (process.env.CLINICAL_NOTES) console.log(notes.join("\n"));
if (process.env.CLINICAL_COVERED) fs.writeFileSync(process.env.CLINICAL_COVERED, [...covered].join("\n"));
if (problems.length) console.error(problems.join("\n"));
assert.equal(problems.length, 0, `${problems.length} problems`);
console.log(`${slugs.size} calculators and ${caseCount} worked cases pass${reference ? ", compared with the reference" : ""}`);
