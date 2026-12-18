# Clinical calculators

Several hundred scores, equations, criteria and questionnaires on one engine. A calculator is plain data plus, where points alone
are not enough, one pure function. No server, no accounts, nothing typed leaves the device.

## Layout

| File | Job |
|---|---|
| `types.ts` | The shape of a calculator. |
| `kit.ts` | Builders (`yes`, `pick`, `num`, `heading`), helpers (`sum`, `banded`, `round`, `clamp`, `logistic`) and `evaluate`, the one function that runs a calculator. |
| `units.ts` | Units per quantity. The first unit is what `compute` receives. |
| `defs/*.ts` | The calculators, grouped by theme. Each file is one download, fetched only when one of its calculators is opened. |
| `index.generated.ts` | Names, descriptions and categories for lists and search. Written by `scripts/build-clinical-index.mjs`; do not edit. |
| `Calculator.tsx` | The page: questions, live result, copy and reset. |
| `ClinicalTool.tsx` | Loads the right file for a calculator. |
| `Guide.tsx` | The text under the calculator, written into the HTML at build time. |
| `entries.tsx` | Turns the index into registry entries. |

Calculators share this one README instead of one each, because the parts are shared.

## Writing a calculator

Copy the nearest one in `defs/samples.ts`. There is one of each kind.

1. **Points added up** (`kind: "score"` or `"questionnaire"`): give `fields` and `bands`. No `compute`.
2. **Anything else**: give `compute`. It receives canonical units and only the answers that are on screen.
3. Round the headline value the way the source does. Never return an unrounded number.
4. Return an honest message for impossible input instead of a wrong number.
5. Take coefficients from the original paper, at full precision.

Write every sentence yourself. Facts, cut-offs and formulas are free to use; other people's wording is not. For a patient
questionnaire, name the topic of each item in a few words and leave the validated wording to the official form.

Tone means: `ok` normal or low risk, `caution` borderline, `elevated` moderate, `alarm` high risk or act now, `info` no risk level.

## Checks

`node scripts/check-clinical.mjs` runs every worked case in `scripts/clinical-cases/`, then feeds each calculator 300 random
complete answers and fails on an empty, unrounded or non-finite result. Every calculator needs at least two worked cases, three if it has
`compute`, with the sum shown in a comment. Work them out by hand from the published formula, not by running the code.

After adding or renaming one: `node scripts/build-clinical-index.mjs`.

## Categories

`category` decides the address, so it does not change once published. `alsoIn` lists the other subjects whose page shows it.
Organ-system pages (cardiology, nephrology and so on) are branches of Medicine. Use the subject a student would look under first.
