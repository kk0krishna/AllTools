<div align="center">
  <img src="./public/logo.svg" alt="CliniKKit Logo" width="80" height="80" style="border-radius: 12px; margin-bottom: 20px;" />
  
  # CliniKKit — Clinical Tools & Medical Utilities
  
  **A free, fast, privacy-conscious collection of browser-based clinical calculators, medical utilities and practical tools for students and healthcare professionals.**

  [![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
  [![Firebase](https://img.shields.io/badge/Firebase-Hosting-FFCA28?style=for-the-badge&logo=firebase)](https://firebase.google.com/)
  
  <img src="./public/images/opengraph-image.png" alt="CliniKKit Promo" style="border-radius: 12px; margin-top: 20px; max-width: 100%; box-shadow: 0 10px 30px rgba(0,0,0,0.1);" />
</div>

## ✨ Features

- ⚡ **Blazing Fast**: Uses Next.js `output: export` to compile the entire site into pure static HTML, CSS, and JS. Zero server delays.
- 📱 **Progressive Web App (PWA)**: Installable on iOS/Android. Every single tool features its own unique custom app icon and name when added to the home screen!
- 🔍 **Perfect SEO**: Dynamic routing automatically injects Metadata (Title, Description, Keywords, OpenGraph) generated dynamically at build time for every single tool.
- 🧩 **Modular Tool Architecture**: A highly scalable registry pattern. Adding a new tool takes only a few minutes and keeps the codebase incredibly organized.
- 🎨 **Beautiful UI**: Built with `shadcn/ui` and Tailwind CSS. Modern, dark-mode ready, premium styling out of the box.
- 🆓 **100% Free Hosting**: Designed from the ground up to be fully compatible with Firebase Hosting's Free Tier (Spark Plan).

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 16 (App Router, static export)](https://nextjs.org/)
- **Language**: [TypeScript](https://www.typescriptlang.org/) (strict)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) on a token system (see [DESIGN.md](DESIGN.md))
- **UI Components**: [shadcn/ui](https://ui.shadcn.com/) on Base UI
- **Server state**: [TanStack Query](https://tanstack.com/query)
- **Validation**: [zod](https://zod.dev/) (env config, forms)
- **Backend services**: Firebase (Auth, Firestore, Analytics), Web3Forms
- **Offline**: [Serwist](https://serwist.pages.dev/) service worker
- **Deployment**: [Firebase Hosting (Static Export)](https://firebase.google.com/docs/hosting)

---

## 🗂️ Project Structure

```
src/
├── app/          Routes only (pages, layouts, error boundaries, sitemap)
├── components/   Reusable UI: brand, feedback, home, layout, providers, search, tools, ui
├── config/       env.ts (validated env), site.ts (identity, nav), categories.ts
├── hooks/        useAnalytics, useTheme, useTrendingTools
├── lib/          http client, errors (Result/AppError), logger, firebase, motion
├── services/     Business logic and data access, no React (contact, tool stats)
├── stores/       Client state outside React (theme, rhythm-strip pulses)
└── tools/        One folder per tool + registry.ts, catalog.ts, types.ts
```

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**: layering rules, data flow, state ownership, error handling, how to add tools, specialties and API integrations.
- **[DESIGN.md](DESIGN.md)** and **[design-tokens.json](design-tokens.json)**: the design system (concept, palette, type, motion, composition).
- **[src/tools/README.md](src/tools/README.md)**: the tool authoring guide.

---

## 🚀 Getting Started

### Prerequisites

Ensure you have [Node.js](https://nodejs.org/) installed on your machine.

### Local Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/kk0krishna/AllTools.git
   cd AllTools
   ```

2. **Install the dependencies:**
   ```bash
   npm install --legacy-peer-deps
   ```
   *(`react-quill` still declares a React 18 peer range.)*

3. **Configure the environment:**
   ```bash
   cp .env.example .env.local
   ```
   Every key is optional. Without Firebase keys, sign-in, trending and mood history switch themselves off; without the Web3Forms key, the suggestion form explains that it isn't set up.

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser to see the app running locally.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Static export to `out/` with webpack, so the service worker is generated; `postbuild` flattens RSC payload files for Firebase Hosting |
| `npm start` | Serves `out/` on port 3000 to check the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

---

## ➕ Adding a New Tool

To ensure the codebase scales well to hundreds of tools, we use a modular registry pattern. Follow these simple steps to add a new tool:

1. **Create the Tool Folder**:
   Create a new folder in `src/tools/<category>/<tool-slug>/`. *(For example: `src/tools/finance/gst-calculator/`)*.

2. **Create the Component (`index.tsx`)**:
   Build your interactive React component here using `shadcn/ui` and standard React hooks.

3. **Create the Metadata (`metadata.tsx`)**:
   Define the tool's SEO metadata and documentation content:
   ```tsx
   import { ToolEntry } from "@/tools/registry";
   import { GSTCalculator } from "./index";

   export const gstCalculatorEntry: ToolEntry = {
     metadata: {
       name: "GST Calculator",
       description: "Calculate GST instantly...",
       category: "finance",
       slug: "gst-calculator",
       keywords: ["gst", "tax calculator"],
     },
     component: GSTCalculator,
     content: () => (
       <>
         <h2>How to calculate GST</h2>
         <p>Documentation goes here...</p>
       </>
     ),
   };
   ```

4. **Register the Tool**:
   Open `src/tools/registry.ts` and add your new `ToolEntry` to the `toolsRegistry` array. Next.js will automatically generate the static route, sitemap, and SEO tags on the next build!

5. **New specialty?** If `category` is new, add its id to `CATEGORY_IDS` and its label and summary to `CATEGORIES` in `src/config/categories.ts`. The index, specialty grid, footer and sitemap pick it up from there.

---

## ☁️ Deployment (Firebase Hosting)

Because this project uses Next.js Static Export, it is perfectly compatible with the **free tier (Spark Plan)** of Firebase Hosting.

1. **Install Firebase CLI and Login:**
   ```bash
   npm install -g firebase-tools
   firebase login
   ```

2. **Build the static site:**
   ```bash
   npm run build
   ```
   *(This compiles all pages and assets into the `out/` directory).*

3. **Deploy to Firebase:**
   ```bash
   firebase deploy --only hosting
   ```

## 🧰 Available Tools


### Audio
- [**Audio Spectrum Analyzer & Lossless Track Verifier**](https://clinikkit.web.app/tools/audio/audio-spectrum-analyzer): Verify if your audio tracks are truly lossless (FLAC/WAV) or fake transcoded 320 kbps MP3s. Full-track FFT spectrograms, dynamic range audits, and frequency cutoff analysis rendered 100% locally in your browser with zero file uploads.
- [**Instant Text to Natural Voice & Audio Studio**](https://clinikkit.web.app/tools/audio/text-to-speech): Transform written text into ultra-natural, lifelike human speech instantly. Preview with real-time waveform visualization, customize voice speed, pitch & accents, and record or download high-fidelity audio files directly in your browser.

### Calculators
- [**Advanced Clinical BMI Calculator**](https://clinikkit.web.app/tools/calculators/bmi-calculator): Calculate your Body Mass Index (BMI) with WHO classifications, discover your Ideal Body Weight, and explore personalized clinical insights.
- [**Age Calculator**](https://clinikkit.web.app/tools/calculators/age-calculator): Calculate your exact age in years, months, and days from your date of birth.
- [**Calorie, Protein & Daily Energy Tracker**](https://clinikkit.web.app/tools/calculators/calorie-protein-tracker): Calculate individualized BMR, TDEE, fat-loss or lean-bulk calories and optimal protein targets—and log daily food, custom habits, steps, workouts, and 2-week adaptive weight history locally.

### Cardiology
- [**Jones Criteria for ARF**](https://clinikkit.web.app/tools/cardiology/jones-criteria): Diagnose Acute Rheumatic Fever (ARF) based on major and minor criteria.
- [**NYHA Heart Failure Classification**](https://clinikkit.web.app/tools/cardiology/nyha-heart-failure): Stratify the severity of heart failure based on functional capacity.

### Developer
- [**Favicon Generator**](https://clinikkit.web.app/tools/developer/favicon-generator): Generate a complete favicon package for your website from an image, text, or emoji. Includes ICO, PNG, and web manifest.
- [**JSON Formatter**](https://clinikkit.web.app/tools/developer/json-formatter): Format, validate, beautify, and minify your JSON data instantly.
- [**YouTube Transcript Downloader**](https://clinikkit.web.app/tools/developer/youtube-transcript): Extract, search, read, and download full text transcripts from any accessible YouTube video in TXT, Markdown, JSON, CSV, SRT, and VTT formats.

### Entertainment
- [**MovieVerse (Now Filmiyaar)**](https://clinikkit.web.app/tools/entertainment/movieverse): MovieVerse has been moved to a separate platform: Filmiyaar.

### Everyday
- [**Barcode Generator**](https://clinikkit.web.app/tools/everyday/barcode-generator): Generate high-density, vector-crisp barcodes for products, retail, inventory, and packaging with instant mobile scanner preview.
- [**Instagram Post Inspector**](https://clinikkit.web.app/tools/everyday/instagram-post-inspector): Paste an Instagram post or reel link to preview it, see its exact posting date and media ID, and pull hashtags, mentions and counts from the caption.
- [**Instant QR Code Generator**](https://clinikkit.web.app/tools/everyday/qr-code-generator): Generate high-quality QR codes for URLs, text, or contacts instantly.
- [**OmniDrop: Universal Fast Cross-Device Transfer & Clipboard Bridge**](https://clinikkit.web.app/tools/everyday/send-to-pc): Ultra-fast P2P file transfer and cross-device clipboard bridge between any device (Phone, PC, Mac, Tablet). Zero data charge on local Wi-Fi, full drag & drop support, ToffeeShare-style streaming, and auto-download.
- [**PDF Toolkit**](https://clinikkit.web.app/tools/everyday/pdf-toolkit): Over 110 free PDF tools: edit, sign, merge, split, convert to and from Word, Excel and JPG, OCR, protect and redact. Private, in your browser.
- [**Tempo: Routine Engine**](https://clinikkit.web.app/tools/everyday/tempo-routine): A recurring routine engine to schedule and manage your repeating tasks without setting multiple alarms.
- [**Upload Ready: Image Requirements Solver**](https://clinikkit.web.app/tools/everyday/image-converter): Precise KB compression, dimension resizing, and format conversion.

### Freelancing
- [**Project Reality Matrix (Free · Fast · Cheap · Quality)**](https://clinikkit.web.app/tools/freelancing/project-reality-matrix): Interactive 4-circle freelancing Venn diagram exploring Free, Fast, Cheap, and Quality trade-offs—with client reply scripts, shareable PNG/SVG cards, and field guides.

### Games
- [**2048**](https://clinikkit.web.app/tools/games/2048): Slide numbered tiles, merge equal pairs and work up to 2048.
- [**Air Hockey**](https://clinikkit.web.app/tools/games/air-hockey): Fast table hockey against the computer or a friend across the screen. First to seven.
- [**Artillery Duel**](https://clinikkit.web.app/tools/games/artillery-duel): Two tanks, changing wind and hills that crumble. Find the right angle and power.
- [**Backgammon**](https://clinikkit.web.app/tools/games/backgammon): The full race and block game with the bar, doubles and bearing off.
- [**Blackjack**](https://clinikkit.web.app/tools/games/blackjack): Get closer to 21 than the dealer without going over. Pretend chips only, no money.
- [**Box Pusher**](https://clinikkit.web.app/tools/games/box-pusher): Push every crate onto a marked spot across ten warehouse levels.
- [**Brick Breaker**](https://clinikkit.web.app/tools/games/brick-breaker): Bounce the ball off your paddle and clear the wall of bricks.
- [**Bubble Shooter**](https://clinikkit.web.app/tools/games/bubble-shooter): Aim, match three of a colour and bring the rest crashing down.
- [**Castle Smash**](https://clinikkit.web.app/tools/games/castle-smash): Knock down wood and stone towers with a slingshot and real physics.
- [**Cave Flyer**](https://clinikkit.web.app/tools/games/cave-flyer): Hold to climb and let go to sink. How far into the cave can you fly?
- [**Checkers**](https://clinikkit.web.app/tools/games/checkers): Jump and capture on the dark squares. Also called draughts, with forced captures and kings.
- [**Chess**](https://clinikkit.web.app/tools/games/chess): Full chess with every rule, against a computer with three levels or a friend.
- [**Chinese Checkers**](https://clinikkit.web.app/tools/games/chinese-checkers): Race your marbles across the star, hopping over any piece in the way. For two players.
- [**Code Breaker**](https://clinikkit.web.app/tools/games/code-breaker): Work out the secret four-colour code in ten guesses using the clues.
- [**Crazy Eights**](https://clinikkit.web.app/tools/games/crazy-eights): Shed your hand by matching suit or rank. Eights are wild.
- [**Dominoes**](https://clinikkit.web.app/tools/games/dominoes): Match ends, block and draw against the computer. First to 50 points.
- [**Dots and Boxes**](https://clinikkit.web.app/tools/games/dots-and-boxes): Draw lines between dots and claim every box you close. Closing one earns another turn.
- [**Dungeon Crawl**](https://clinikkit.web.app/tools/games/dungeon): Explore eight random floors, fight monsters, gather gear and bring back the crown.
- [**Four in a Row**](https://clinikkit.web.app/tools/games/four-in-a-row): Drop discs into seven columns and line up four before your opponent does.
- [**FreeCell**](https://clinikkit.web.app/tools/games/freecell): Every card is face up and nearly every deal can be won. Pure planning.
- [**Fruit Drop**](https://clinikkit.web.app/tools/games/fruit-drop): Drop fruit into the jar. Two of a kind merge into something bigger.
- [**Gem Swap**](https://clinikkit.web.app/tools/games/gem-swap): Swap gems to line up three or more, set off chains and reach each goal.
- [**Go 9×9**](https://clinikkit.web.app/tools/games/go): Surround territory and capture stones on the quick nine-line board. For two players.
- [**Gomoku**](https://clinikkit.web.app/tools/games/gomoku): Five in a row: place stones on the crossings and be the first to line up five.
- [**Hangman**](https://clinikkit.web.app/tools/games/hangman): Guess the hidden word letter by letter, or set a secret word for a friend.
- [**Hearts**](https://clinikkit.web.app/tools/games/hearts): The trick-taking game for four. Duck the hearts and the queen of spades.
- [**Hex**](https://clinikkit.web.app/tools/games/hex): Build a chain across the board while blocking your opponent's. A draw is impossible.
- [**Highway Racer**](https://clinikkit.web.app/tools/games/highway-racer): A 3D road over hills and round bends. Pass the traffic and beat the clock.
- [**Klondike Solitaire**](https://clinikkit.web.app/tools/games/solitaire): The classic patience game. Draw one or three, with undo and automatic finish.
- [**Lights Off**](https://clinikkit.web.app/tools/games/lights-off): Each press flips a light and its neighbours. Turn the whole board dark.
- [**Ludo**](https://clinikkit.web.app/tools/games/ludo): Race four tokens home with one to three computers or a friend.
- [**Magic Cube 3D**](https://clinikkit.web.app/tools/games/magic-cube): A 3D twisty cube you turn with your finger, from an easy three-turn mix to a full one.
- [**Mahjong Solitaire**](https://clinikkit.web.app/tools/games/mahjong-solitaire): Clear a pyramid of 144 tiles by matching free pairs. Every board can be solved.
- [**Mancala**](https://clinikkit.web.app/tools/games/mancala): Sow stones around the board and collect the most in your store.
- [**Math Sprint**](https://clinikkit.web.app/tools/games/math-sprint): Solve as many sums as you can in sixty seconds.
- [**Maze Escape 3D**](https://clinikkit.web.app/tools/games/maze-3d): Walk a first-person maze, collect three crystals and find the way out.
- [**Memory Match**](https://clinikkit.web.app/tools/games/memory-match): Turn over two cards at a time and find all the pairs, alone or against a friend.
- [**Minesweeper**](https://clinikkit.web.app/tools/games/minesweeper): Clear the field using the number clues. The first square is always safe.
- [**Mini Golf**](https://clinikkit.web.app/tools/games/mini-golf): Nine holes with sand, water, slopes and moving blocks.
- [**Nine Men's Morris**](https://clinikkit.web.app/tools/games/nine-mens-morris): Form rows of three to remove enemy pieces in this strategy game known since Roman times.
- [**Nonogram**](https://clinikkit.web.app/tools/games/nonogram): Use the number clues to fill in squares and uncover a small picture.
- [**Paddle Duel**](https://clinikkit.web.app/tools/games/paddle-duel): Table tennis at its simplest, against the computer or a friend. First to seven.
- [**Pattern Echo**](https://clinikkit.web.app/tools/games/pattern-echo): Watch the pads light up, then repeat the growing sequence from memory.
- [**Pool**](https://clinikkit.web.app/tools/games/pool): Eight-ball for two players, or clear the table alone in the fewest shots.
- [**Reaction Time**](https://clinikkit.web.app/tools/games/reaction-time): How fast can you press when the panel changes? The average of five tries.
- [**Reversi**](https://clinikkit.web.app/tools/games/reversi): Trap your opponent's discs between yours to flip them. Most discs at the end wins.
- [**Road Hopper**](https://clinikkit.web.app/tools/games/road-hopper): Dodge the traffic, ride the logs and fill all five bays on the far bank.
- [**Sea Battle**](https://clinikkit.web.app/tools/games/sea-battle): Hunt down a hidden fleet of five ships before the computer finds yours.
- [**Sky Hopper**](https://clinikkit.web.app/tools/games/sky-hopper): Bounce from ledge to ledge and climb as high as you can.
- [**Sliding Puzzle**](https://clinikkit.web.app/tools/games/sliding-puzzle): Put the numbered tiles back in order using the one empty space.
- [**Snake**](https://clinikkit.web.app/tools/games/snake): Eat, grow and don't bite your own tail. The edges wrap around.
- [**Snakes and Ladders**](https://clinikkit.web.app/tools/games/snakes-and-ladders): The classic climb to 100, against the computer or a friend.
- [**Space Rocks**](https://clinikkit.web.app/tools/games/space-rocks): Turn, thrust and shoot your way through drifting rocks that split when hit.
- [**Spider Solitaire**](https://clinikkit.web.app/tools/games/spider-solitaire): Two packs, ten columns. Build eight runs from king to ace in one, two or four suits.
- [**Stack Tower 3D**](https://clinikkit.web.app/tools/games/stack-tower): Drop sliding slabs on a growing tower. Whatever hangs over is cut off.
- [**Star Defender**](https://clinikkit.web.app/tools/games/star-defender): Fly through growing waves, collect stronger guns and beat the boss every fifth wave.
- [**Sudoku**](https://clinikkit.web.app/tools/games/sudoku): Fresh number puzzles in three levels, each with exactly one solution.
- [**Tap Duel**](https://clinikkit.web.app/tools/games/tap-duel): Two players, one screen. First to press after the signal takes the point.
- [**Tic-Tac-Toe**](https://clinikkit.web.app/tools/games/tic-tac-toe): Noughts and crosses against the computer or a friend. Three in a row wins.
- [**Tower Defence**](https://clinikkit.web.app/tools/games/tower-defence): Build, upgrade and place four kinds of tower to hold a winding road through 25 waves.
- [**Whack-a-Mole**](https://clinikkit.web.app/tools/games/whack-a-mole): Hit the moles as they pop up for thirty seconds, but leave the bombs alone.
- [**Word Guess**](https://clinikkit.web.app/tools/games/word-guess): Find the five-letter word in six tries, with as many rounds as you like.
- [**Word Search**](https://clinikkit.web.app/tools/games/word-search): Find every hidden word, forwards, backwards and diagonally. Six themes.
- [**Yacht Dice**](https://clinikkit.web.app/tools/games/yacht-dice): Roll five dice, keep the best and fill thirteen scores, alone or against a friend.

### Neurology
- [**Glasgow Coma Scale (GCS)**](https://clinikkit.web.app/tools/neurology/glasgow-coma-scale): Assess level of consciousness in trauma and acute medical patients.

### Obstetrics
- [**India-Adapted WHO MEC Wheel**](https://clinikkit.web.app/tools/obstetrics/india-mec-wheel): Official India-adapted WHO Medical Eligibility Criteria (MEC) Wheel for Contraceptive Use (MoHFW & WHO India). Features Centchroman (Chhaya / Saheli), Antara (DMPA), Cu-IUCD 380A & 375, and sterilization guidance.
- [**Instant Gestational Age (GA) Calculator**](https://clinikkit.web.app/tools/obstetrics/gestational-age-calculator): Rapid clinical calculator to determine exact gestational age in weeks and days on today's date or any target clinic visit/surgery date from LMP, EDD, or ultrasound scan.
- [**Interactive Gestational Timeline & Protocol Guide**](https://clinikkit.web.app/tools/obstetrics/pregnancy-timeline): Week-by-week clinical milestone tracker detailing required ultrasound scans, laboratory screening tests, vaccinations, and patient counselling guidelines from Week 4 to 42.
- [**Modified Bishop Score**](https://clinikkit.web.app/tools/obstetrics/bishop-score): Assess cervical favorability and probability of successful induction of labor.
- [**Preeclampsia Risk Assessment**](https://clinikkit.web.app/tools/obstetrics/preeclampsia-risk): ACOG Practice Bulletin 222-based preeclampsia risk stratification with low-dose aspirin recommendation for high-risk patients.
- [**Pregnancy Dating & Due Date Engine**](https://clinikkit.web.app/tools/obstetrics/pregnancy-calculator): Advanced obstetric calculator for estimating due date (EDD), gestational age (GA), viability milestones, and trimester progress by LMP, ultrasound scan, IVF transfer, or conception date.
- [**Reverse Due Date & Conception Estimator**](https://clinikkit.web.app/tools/obstetrics/edd-reverse-calculator): Reverse obstetric calculator to determine exact conception window, ovulation date, LMP, and IVF embryo transfer schedule from any target Estimated Due Date (EDD).
- [**WHO MEC Wheel (Contraceptive Eligibility)**](https://clinikkit.web.app/tools/obstetrics/who-mec-wheel): Official interactive digital edition of the World Health Organization (WHO) Medical Eligibility Criteria Wheel for Contraceptive Use (5th Edition). Quickly assess clinical safety across 6 contraceptive tracks and 36 medical conditions.

### Office
- [**Docs – Word Processor**](https://clinikkit.web.app/tools/office/docs): Write and format documents in your browser, open .docx files and export to Word, HTML or PDF. Free, private, no sign-up.
- [**Notes**](https://clinikkit.web.app/tools/office/notes): Private rich-text notes with search, pinning and backup. Works offline and saves in your browser.
- [**Sheets – Spreadsheet**](https://clinikkit.web.app/tools/office/sheets): An Excel-style spreadsheet with formulas, formatting and multiple sheets. Open and export .xlsx or .csv, all in your browser.
- [**Slides – Presentation Maker**](https://clinikkit.web.app/tools/office/slides): Build a clean slide deck with themes and speaker notes, present full screen, and export to PowerPoint (.pptx).

### Oncology
- [**Gleason Score**](https://clinikkit.web.app/tools/oncology/gleason-score): Determine the histologic grade and prognostic group for prostate cancer.

### Ophthalmology
- [**Ishihara Color Blindness Test**](https://clinikkit.web.app/tools/ophthalmology/ishihara-test): Screen for red-green color deficiency.

### Pediatrics
- [**Immunization Schedule Calculator**](https://clinikkit.web.app/tools/pediatrics/immunization-schedule): View standard CDC childhood immunizations due based on age.

### Psychology
- [**Feelings Wheel**](https://clinikkit.web.app/tools/psychology/emotion-compass): Navigate your feelings with an interactive emotion wheel. Identify what you are really feeling and connect with yourself.

### Pulmonology
- [**ABG Analyzer**](https://clinikkit.web.app/tools/pulmonology/abg-analyzer): Interpret Arterial Blood Gas (ABG) results to determine primary acid-base disorders and compensation.
- [**Light's Criteria**](https://clinikkit.web.app/tools/pulmonology/lights-criteria): Differentiate between exudative and transudative pleural effusions using fluid and serum markers.
- [**mMRC Dyspnea Scale**](https://clinikkit.web.app/tools/pulmonology/mmrc-dyspnea-scale): Assess the baseline functional severity of breathlessness (dyspnea) in respiratory diseases like COPD.
- [**Pack Years Calculator**](https://clinikkit.web.app/tools/pulmonology/pack-years-calculator): Quantify cumulative smoking history to assess lung disease and cancer risk.

---

## 👨‍💻 Developer & Maintainer

**Krishna KK**
- **GitHub**: [@kk0krishna](https://github.com/kk0krishna)
- **Project Link**: [https://github.com/kk0krishna/AllTools](https://github.com/kk0krishna/AllTools)

CliniKKit was developed by Krishna KK with a passion for delivering fast, high-performance applications. Designed as a reliable alternative to online tools that often feature intrusive ads, paywalls, or slow server-side processing, this platform reflects a commitment to clean engineering and clinical precision.

Contributions, issues, and feature requests are always welcome! Feel free to check the [issues page](https://github.com/kk0krishna/AllTools/issues) if you want to contribute.

---

## 📝 License

This project is open-source and free to use.
