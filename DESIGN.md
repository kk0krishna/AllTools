# Clinikkit design system

The rules every page follows. Tokens live in `src/app/globals.css` and are
mirrored in `design-tokens.json`. Change a value there and the whole site,
including all 34 tools, follows.

## Brief

- **Subject:** Clinikkit, a free shelf of clinical calculators, eligibility
  wheels, scores and everyday utilities by Krishna KK.
- **Audience:** clinicians, students and trainees on a ward or in a clinic,
  often on a phone; plus everyday visitors who came for a QR code or a PDF.
- **Job:** get someone to the right tool in seconds, and make them trust the
  result.
- **Scale of theatre:** product site. Craft goes into type, layout and one
  signature interaction. No loader, no WebGL, no smooth-scroll hijacking: the
  tools themselves need native scrolling and instant interaction.

## Concept

Three candidates were scored (originality / fit / feasibility / portability,
where lower portability is better):

| Concept | Anchor | O | F | Fe | P |
|---|---|---|---|---|---|
| **Rhythm strip**: the site is a monitor trace on ECG chart paper; the trace is the clock | Clinical tools; ECG paper is the most recognisable clinical surface | 4 | 5 | 5 | 2 |
| Pocket formulary: a numbered index like the BNF | The tools are reference entries | 3 | 4 | 5 | 3 |
| Instrument tray: tools laid out as instruments in compartments | "kit" in the name | 3 | 3 | 3 | 3 |

Picked: **rhythm strip**, folding the formulary's numbered index into it.

```
Idea:        A clinical reference that feels alive: a live lead II trace runs across chart paper and answers you.
Metaphor:    A cardiac monitor printing onto ECG paper, with a formulary index beside it.
Signature:   The hero rhythm strip (src/components/home/RhythmStrip.tsx). It beats on its own at
             64 bpm; every keystroke in search and every filter change adds a beat. The 404 is a flatline
             that only beats while you type.
Emotion:     Calm competence. A quiet ward at 3 a.m.: nothing is loud, everything is precise.
Motion verb: Beat. A short, sharp systolic move, then settle (cubic-bezier(.16,1,.3,1), 180 to 640 ms).
Screenshot:  The hero: "Clinical tools that open instantly." over the red trace sweeping across chart paper.
```

## Palette

| Role | Light | Dark | Use |
|---|---|---|---|
| ground (`--paper`) | `#f3f4f1` | `#0b0e0d` | page background, a cool paper white |
| ink (`--ink`) | `#111614` | `#e5e9e6` | text, primary buttons, row floods |
| muted (`--muted-ink`) | `#59625d` | `#9aa39e` | secondary text; AA on ground in both themes |
| line (`--line`) | `#d9dcd6` | `#232a27` | hairlines, borders |
| signal (`--signal`) | `#d21f2b` | `#ff4a54` | the trace, focus rings, the current-page marker, one word in the hero. Used rarely. |
| grid (`--grid-minor/major`) | signal at 7% / 15% | 6% / 12% | the 1 mm / 5 mm chart-paper grid |

Clinical status (`--ok`, `--caution`, `--elevated`, `--alarm`; Tailwind
`text-ok`, `bg-caution/10`, `border-alarm/30` …) carries result meaning only:
normal, borderline, moderate, severe. Light `#166239 / #7a4c00 / #9a360c /
#b0131a`, dark `#4cc38a / #e3a33b / #f58a4b / #ff5a5f`. Each is AA as text on
card, paper and muted, and on its own 10% tint. Never use them as decoration.
Standardised clinical colour codes (WHO MEC categories 1 to 4) keep their
own published hues; BMI adds blue for underweight below the status ramp.

`--primary` maps to ink, so tool buttons are ink-filled, not coloured. Red never
fills a button at rest: in a clinical UI red means "alarm".

## Type

| Role | Family | Why |
|---|---|---|
| Display | Bricolage Grotesque (opsz 72 to 96, 600 to 700) | Expressive optical sizes; tight negative tracking reads like a printed heading on a chart. |
| Text and UI | Instrument Sans | Slightly condensed, very legible at 15 to 17 px on phones. |
| Data | JetBrains Mono | Entry numbers, counts, labels on the strip. Always tabular figures. |

Scale (fluid, defined once in `:root`): `--t-mega` (52 to 168 px), `--t-xl`,
`--t-l`, `--t-m`, `--t-body` (16 to 17 px). Display tracking −0.035 to −0.045em,
leading 0.9 to 0.95. Body leading 1.55 to 1.6, measure under 70ch.

## Grid and rhythm

- 12 columns on desktop, single column on phones; outer margin = gutter
  (`--gutter`, 16 to 36 px); max width 88rem.
- Strong verticals: column 1, column 6/7 and column 8. Text blocks start on them.
- Section spacing varies on purpose: hero tight (56 to 96 px), index and
  specialties airy (80 to 112 px), strip edge-to-edge with no padding.

## Shape

One radius: `--radius` = 8 px for controls and surfaces; pills only for filter
chips. Lists and grids use hairlines, not cards with shadows.

## Motion language

One treatment per role, all on the same ease:

| Role | Treatment | Class |
|---|---|---|
| Nav links | label rolls up, its twin rolls in | `.link-roll` |
| Primary actions | ink floods in from the left, arrow travels 4 px | `.btn-flood` |
| Index rows | ink floods the row, entry number steps right and turns red, a tiny QRS draws itself | `.index-row` |
| Specialty cells | red baseline grows under the cell, count lifts 4 px | `SpecialtyGrid` |
| Utility links | colour and underline only | footer, legal |
| Intro | hero lines rise once, 70 ms stagger | `.intro` |

All animation runs on one clock (`src/lib/motion/clock.ts`); the strip only
subscribes while on screen. Under `prefers-reduced-motion` every transition
collapses to 1 ms and the strip draws one complete still trace.

**Idle state:** the rhythm strip keeps beating while the visitor does nothing.
Everything else is still at rest, by decision.

## Composition

```
HOME
┌──────────────────────────────────────────────────────────┐
│ Clinikkit                         Index Specialties … ◐ ☰│  header, hairline
├──────────────────────────────────────────────────────────┤
│ CLINICAL TOOLS                                             │  poster: mega display
│ THAT OPEN instantly.                                       │
│ lede + 3 facts (cols 1-5)        search combobox (7-12)    │
├══════════════ chart paper · live trace ═══════════════════┤  full-bleed strip
│ The index            [All][Most opened][Clinical][…]      │  index list family
│ 01  WHO MEC Wheel ……………………………… Obstetrics  ⌇           │
│ 02  …                                                      │
├──────────────────────────────────────────────────────────┤
│ By specialty                                               │  data/facts wall
│ ┌Obstetrics──nn┐┌Pulmonology─nn┐┌…┐┌…┐                    │
├──────────────────────────────────────────────────────────┤
│ Fast because it runs on your device…   │ term │ detail │   │  statement + dl
├──────────────────────────────────────────────────────────┤
│ tagline · specialties · site · legal                        │  footer finale
│ CLINIKKIT (giant)                                          │
└──────────────────────────────────────────────────────────┘

CATEGORY: breadcrumb → poster (name at mega + count + summary) → index rows → other specialties
TOOL:     breadcrumb → title (display-xl) + entry no. → tool → guide (prose-clinical) → more in specialty
404:      "Flatline." + search + flat strip that beats only while you type
```

## Genericness test

What a generic generator would have shipped, and what changed:

- Centered hero over a blue-violet gradient blob → left-aligned poster type
  on paper, colour reserved for one word and the trace.
- Three or four equal feature cards → a definition list on hairlines.
- Emoji and sparkle icons on every label → none; mono labels only where they
  carry data (entry numbers, counts, strip calibration).
- Rounded cards with soft shadows for every tool → a numbered index list.

## Audit before the redesign (Mode 2 scorecard, 0 to 10)

| Dimension | Before | Notes |
|---|---|---|
| Colour consistency | 4 | 14 category hues plus sky/indigo gradients; `--accent` misused as a strong blue |
| Typography hierarchy | 4 | Space Grotesk loaded but never applied (`--font-heading` pointed at the body font); 10 to 11 px body text |
| Spacing rhythm | 6 | Consistent Tailwind steps, but every section had the same padding |
| Component consistency | 5 | Three different card styles for listing tools |
| Responsive | 6 | Worked, but mobile nav had one link |
| Dark mode | 7 | Complete, but tokens duplicated in two blocks |
| Animation | 5 | `animate-in` on everything, nothing tied to an idea |
| Accessibility | 4 | No skip link, search dropdown had no keyboard support, 10 px text |
| Information density | 5 | Hero claims repeated across badges, pillars and SEO block |
| Polish | 4 | `prose` classes did nothing (typography plugin missing), so every tool guide rendered unstyled |

## Not yet carried into every tool

The shell (header, footer, home, category, tool frame, guides, legal, 404,
error states) is on the system. Individual tool interfaces inherit the tokens
(ink primary, new fonts, focus ring) but many still use their own Tailwind
colour accents (emerald, sky, violet). Bringing each tool's inner UI onto the
palette is follow-up work, tool by tool.
