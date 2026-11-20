# Project Reality Matrix (Free · Fast · Cheap · Quality)

An interactive 4-circle Venn diagram, client scope trade-off explorer, and browser-native PNG/SVG shareable card studio located at `src/tools/freelancing/project-reality-matrix/`.

---

## Architecture & File Layout

```
src/tools/freelancing/project-reality-matrix/
├── index.tsx                      # Main interactive explorer, presets, outcome inspector & URL sync
├── metadata.tsx                   # ToolEntry SEO metadata & 4-part editorial articles + FAQs
├── types.ts                       # Shared TypeScript interfaces for pillars, outcomes, themes & cards
├── data.ts                        # Venn coordinates, 7 intersection outcomes, scripts, themes & URL codec
├── README.md                      # Developer documentation
├── components/
│   ├── VennDiagram.tsx            # Interactive SVG Venn diagram using nested clipPaths & exclude masks
│   └── ShareStudioPanel.tsx       # Live PNG/SVG/Link/Caption customization & export studio
└── utils/
    └── cardExporter.ts            # Offscreen HTML5 Canvas 2D renderer (16:9 & 1:1 PNG + SVG download)
```

---

## Core Logic & Design

- **4-Set Venn Topology (`data.ts`)**: Models the four constraints (`free`, `fast`, `cheap`, `quality`) where `free` ($0) and `cheap` (low paid rate) are positioned on opposite corners without overlapping, yielding 7 exact intersection zones (`DREAM ON`, `EXPENSIVE`, `SLOW`, `SLOPPY`, `CRAPPY`, `DIY`, `NOT A THING`).
- **Exact Boolean Highlighting (`VennDiagram.tsx` & `cardExporter.ts`)**:
  - SVG uses React `useId()` scoped nested `<clipPath>` elements combined with an exclusion `<mask>` for unselected circles so `∩(active) \ ∪(inactive)` illuminates accurately.
  - Canvas export mirrors this exact boolean geometry via a `640×480` scratch canvas using `destination-in` and `destination-out` compositing.
- **Zero-Backend URL Sharing**: Query parameters (`p`, `t`, `n`, `th`, `ar`) encode active pillars, custom title, custom note, visual theme, and card aspect ratio purely client-side via `window.location.search` and `window.history.replaceState`.

---

## Maintenance & Extension Ideas

- Add localized translations for client reply scripts or regional currency notes.
- Add an optional interactive Scope Estimator tab calculating rough phase timelines from feature counts.
- Run `npm run lint` and `npm run build` after modifying any files to verify Next.js static export compatibility.

