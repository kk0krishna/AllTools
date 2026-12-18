# ToolVerse Tool Architecture & Development Guide

This directory (`src/tools/`) contains the modular registry and self-contained implementation packages for every online tool in **ToolVerse**.

---

## 📁 Standard Tool Directory Structure

Every tool in ToolVerse **MUST** be placed under a category subfolder (`src/tools/[category]/[slug]/`) and strictly follow this 3-file minimum architecture:

```
src/tools/
├── [category]/
│   └── [tool-slug]/
│       ├── index.tsx       # Main interactive UI component (client-side React)
│       ├── metadata.tsx    # ToolEntry metadata, SEO keywords, and user FAQ articles
│       └── README.md       # Developer documentation (architecture, state, maintenance)
└── registry.ts             # Central registry array exposing all tools to dynamic routes
```

### 1. `index.tsx` (Interactive UI & Logic)
* Must use `'use client';` at the top if using React hooks (`useState`, `useEffect`, etc.).
* Built using Shadcn UI primitives (`Card`, `Button`, `Input`, `Label`, etc.).
* All heavy computations (DSP, JSON parsing, date math) should execute client-side for privacy and speed.

### 2. `metadata.tsx` (SEO, FAQs & User Guides)
* Exports a `ToolEntry` object containing:
  * **`metadata`:** Name, description, category, slug, and SEO keywords.
  * **`content`:** (Optional but recommended) A rich JSX documentation component rendering detailed user instructions, usage guides, and interactive FAQ accordions (`<details>`).

### 3. `README.md` (Developer Documentation)
* Every tool **MUST** include a separate developer README explaining:
  * **Architecture & Overview:** What the tool does and file layout.
  * **Core Logic & Algorithms:** In-depth explanation of math, DSP, parsing, or state management.
  * **UI & UX Details:** Notable visual components or responsive features.
  * **Maintenance & Extension Ideas:** Actionable steps for future developers to add features or tweak configurations.

---

## 🧭 Where shared things live

- **Types**: `src/tools/types.ts` (`ToolMetadata`, `ToolEntry`, `ToolComponentProps`). `registry.ts` re-exports them, so `import { ToolEntry } from "@/tools/registry"` keeps working.
- **Listing, counts, hrefs**: `src/tools/catalog.ts`, for server components and build time only. It imports every tool.
- **Lists and search in the browser**: `src/tools/listing.ts` with `useToolListings()`, which fetches `/tool-index.json`. Never import the registry or catalog in a client component.
- **Clinical calculators**: all scores and formulas share one engine, see `src/tools/clinical/README.md`. Add new ones there, not as a folder.
- **Category labels and summaries**: `src/config/categories.ts`. A new `category` id must be added there.
- **Games**: all games share one package, see `src/tools/games/README.md`.
- **Moved tools**: set `metadata.externalUrl` and listings link straight to the new site.
- **Remote calls**: put them in `src/services/` and return `Result<T>` (see `docs/ARCHITECTURE.md`). Tools shouldn't call `fetch` or Firestore directly.
- **Styling**: use the tokens (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `text-signal`) rather than raw Tailwind colours. See `DESIGN.md`.

---

## ➕ How to Register a New Tool

Once you have created your tool folder with `index.tsx`, `metadata.tsx`, and `README.md`:

1. Open `src/tools/registry.ts`.
2. Import your tool entry:
   ```ts
   import { myNewToolEntry } from "./[category]/[tool-slug]/metadata";
   ```
3. Add it to the `toolsRegistry` array:
   ```ts
   export const toolsRegistry: ToolEntry[] = [
     ...
     myNewToolEntry,
   ];
   ```
4. Add its component to the map in `src/tools/ToolRunner.tsx`. Never import a tool component in `metadata.tsx` or the registry: every page would then download it.
5. Run lint and build checks:
   ```bash
   npm run lint
   npm run build
   ```
