# Calorie, Protein & Daily Energy Tracker

A practically usable, local-first metabolic planner and daily nutrition/activity tracker built for Clinikkit / ToolVerse.

## Architecture & File Layout

```
src/tools/calculators/calorie-protein-tracker/
├── types.ts                        # Domain types for profiles, daily logs, quick foods, custom trackers, calibration
├── engine.ts                       # Pure metabolic formulas, TDEE decomposition, adaptive calibration, CSV & backup helpers
├── storage.ts                      # React hook (`useCalorieTracker`) persisting state in localStorage with multi-profile support
├── components/
│   ├── TodayTracker.tsx            # Daily meals, 1-tap quick foods, steps & extra work, weight check-in, custom trackers
│   ├── ProfilePlanner.tsx          # Guided 8-question setup & direct calculator with live equation trace and safety alerts
│   ├── HistoryView.tsx             # 7d/14d/30d SVG charts, 2–3 week observed TDEE calibration, editable log, CSV/JSON export
│   └── EnergyGuidePanel.tsx        # Interactive comparison vs generic 2,000/2,500 & 0.8 g/kg guidelines + burn physics simulator
├── index.tsx                       # Main 4-tab client workspace
├── metadata.tsx                    # ToolEntry metadata + comprehensive clinical guide & FAQs
└── README.md                       # Developer documentation
```

## Core Logic & Formulas

1. **BMR**:
   - **Mifflin-St Jeor (default)**: `(10 × kg) + (6.25 × cm) − (5 × age) + 5` (male) or `− 161` (female).
   - **Katch-McArdle (optional when Body Fat % entered)**: `370 + 21.6 × LBM_kg`.
2. **TDEE & Energy Components**:
   - `TDEE = BMR × PAL` (`1.2`, `1.375`, `1.55`, `1.725`, `1.9`, or custom).
   - Decomposed into `BMR`, macro-weighted `TEF` (Protein ~25%, Carbs ~7.5%, Fat ~1.5%), `NEAT`, and `EAT`.
3. **Burn Tracking Modes**:
   - **Fixed PAL Mode**: Baseline steps (`e.g. 7,000`) are already factored into the daily target so users don't double-count baseline walking.
   - **Dynamic Bonus Mode**: Starts from `BMR × 1.2` and layers logged steps (>3,000) and structured workouts with an optional 25% Constrained Energy compensation factor.
4. **2–3 Week Adaptive TDEE Calibration**:
   - Uses linear regression over logged weigh-ins (spanning ≥ 5 days) and average intake to estimate observed TDEE: `Observed TDEE = Avg Intake − (Daily Weight Slope kg × 7700)`. Suggests practical ±150–200 kcal adjustments when observed burn diverges from the formula.

## Maintenance & Extension Notes

- Verify pure math invariants with `node scripts/check-calorie-tracker.mjs`.
- Storage schema uses `version: 1` under `localStorage` key `clinikkit_calorie_protein_tracker_v1` and runs through `sanitizeTrackerState` on load and JSON restore.
