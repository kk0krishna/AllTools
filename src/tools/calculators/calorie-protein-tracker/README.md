# Calorie, Protein & Daily Energy Tracker

A mobile-first, local-first metabolic planner and daily nutrition/activity tracker built for Clinikkit / ToolVerse.

## Architecture & File Layout

```
src/services/food-search.service.ts               # Open Food Facts CORS search & barcode lookup (Result<T>)

src/tools/calculators/calorie-protein-tracker/
├── types.ts                                      # Profiles, daily logs, quick foods, custom trackers, reminders, streaks
├── engine.ts                                     # Metabolic formulas, TDEE decomposition, streaks/motivation, adaptive calibration
├── food-database.ts                              # Offline-first IFCT 2017 / INDB / USDA everyday & Indian food database (~45+ staples)
├── storage.ts                                    # useSyncExternalStore localStorage persistence, PWA install hook & reminder scheduler
├── components/
│   ├── OnboardingWizard.tsx                      # 4-step intro wizard (Name, Sex/Age/Metrics, Goal/Diet, Movement, Install & Reminders)
│   ├── FoodLogSheet.tsx                          # Unified search across offline DB + Open Food Facts + portion scaler + custom meal
│   ├── InstallAndRemindersCard.tsx               # Sub-tool PWA install prompt (beforeinstallprompt + iOS guide) & 4-slot reminder controls
│   ├── TodayTracker.tsx                          # Decluttered mobile-first cockpit with progressive-disclosure check-ins
│   ├── ProfilePlanner.tsx                        # Multi-profile targets, questionnaire vs direct inputs, live formula trace
│   ├── HistoryView.tsx                           # 7d/14d/30d SVG charts, 2–3 week observed TDEE calibration, CSV/JSON export
│   └── EnergyGuidePanel.tsx                      # Interactive comparison vs generic 2,000/2,500 & 0.8 g/kg guidelines + burn simulator
├── index.tsx                                     # Main workspace with sticky mobile bottom dock & desktop segmented tabs
├── metadata.tsx                                  # ToolEntry metadata + comprehensive clinical guide & FAQs
└── README.md                                     # Developer documentation
```

## Core Logic & UX Highlights

1. **Mobile-First Decluttered MVP**:
   - First-run **4-Step Onboarding Wizard** gathers Name, Sex, Age, Height, Weight, Goal, Diet, Steps & Workouts, then lets the user enable Reminders or Install App before entering Today.
   - Sticky bottom navigation (`Today`, `Trends`, `Plan`, `Math`) on mobile (`md:hidden`) and compact segmented bar on desktop.
   - Secondary check-ins (Steps/Workouts, Weight & Custom Trackers) use progressive disclosure accordions so `Today` stays scannable on small phones.
2. **Offline + Online Food Search**:
   - Instant client-side search over `food-database.ts` (filtered by dietary preference, with 0.5×/1×/1.5×/2× and exact gram scaling).
   - Live packaged food & barcode lookup via `src/services/food-search.service.ts` (`search.openfoodfacts.org` + `world.openfoodfacts.org/api/v2/product`).
3. **Sub-Tool App Install & Notifications**:
   - Captures `beforeinstallprompt` for standalone `/tools/calculators/calorie-protein-tracker/` installation and provides iOS Add-to-Home-Screen instructions.
   - Schedules 4 customizable daily check-in reminders via Service Worker / Notification API.
