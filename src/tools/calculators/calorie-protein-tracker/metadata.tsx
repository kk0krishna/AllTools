import { ToolEntry } from "@/tools/registry";
import { CalorieProteinTracker } from "./index";

export const calorieProteinTrackerEntry: ToolEntry = {
  metadata: {
    name: "Calorie, Protein & Daily Energy Tracker",
    description:
      "Calculate individualized BMR, TDEE, fat-loss or lean-bulk calories and optimal protein targets—and log daily food, custom habits, steps, workouts, and 2-week adaptive weight history locally.",
    category: "calculators",
    slug: "calorie-protein-tracker",
    keywords: [
      "bmr calculator",
      "tdee calculator",
      "calorie deficit calculator",
      "protein requirement calculator",
      "mifflin st jeor calculator",
      "daily calorie tracker",
      "protein tracker",
      "activity factor calculator",
      "neat eat tef",
      "weight loss calorie planner",
      "lean bulk calculator",
      "adaptive tdee tracker",
    ],
    hideHeader: true,
  },
  component: CalorieProteinTracker,
  content: () => (
    <>
      <h2>Why Standard Calorie &amp; Protein Guidelines Cause Confusion</h2>
      <p>
        Confusion around daily calorie and protein requirements usually comes from mixing up{" "}
        <strong>population minimums</strong> (designed to prevent clinical deficiency in sedentary adults) with{" "}
        <strong>individualized targets</strong> (designed for fat loss, muscle preservation, or athletic performance).
      </p>

      <h3>1. Core Definitions &amp; Energy Balance Terms</h3>
      <ul>
        <li>
          <strong>Calorie (kcal):</strong> Technically 1 food Calorie equals 1 kilocalorie (1,000 small calories)—the energy required to raise 1 kg of water by 1 °C.
        </li>
        <li>
          <strong>BMR (Basal Metabolic Rate):</strong> Minimum energy your body burns at complete rest in a fasting state to run vital organs (heart, brain, lungs, liver, kidneys). Typically accounts for 60–70% of daily burn.
        </li>
        <li>
          <strong>RMR (Resting Metabolic Rate):</strong> Measured under slightly less strict resting conditions (~10% higher than BMR); in everyday nutrition the terms are used interchangeably.
        </li>
        <li>
          <strong>NEAT (Non-Exercise Activity Thermogenesis):</strong> Energy burned from unplanned daily movement—walking, standing, chores, fidgeting, pacing. NEAT varies by 500–1,000+ kcal/day between people.
        </li>
        <li>
          <strong>EAT (Exercise Activity Thermogenesis):</strong> Calories burned during intentional workouts (lifting weights, running, cycling, sports), typically 5–15% of total daily burn.
        </li>
        <li>
          <strong>TEF (Thermic Effect of Food):</strong> Energy used to digest and process nutrients (~10% of intake). Protein has the highest TEF (20–30% burned during digestion) compared to carbs (5–10%) and fats (0–3%).
        </li>
        <li>
          <strong>TDEE (Total Daily Energy Expenditure):</strong> Total 24-hour energy burn: <code>TDEE = BMR + NEAT + EAT + TEF</code>.
        </li>
        <li>
          <strong>RDA (Recommended Dietary Allowance):</strong> Minimum daily nutrient intake preventing deficiency in 97–98% of healthy individuals—a clinical floor, not an athletic or fat-loss optimum.
        </li>
      </ul>

      <h3>2. The 2,000 / 2,500 kcal &amp; 0.8 g/kg Traps</h3>
      <p>
        Public health baselines (2,000 kcal/day for women, 2,500 kcal/day for men) are rough labeling averages. Height, muscle mass, age (BMR drops ~1–2% per decade after 20–30), and spontaneous NEAT move real expenditure by hundreds of calories: a 5&prime;2&Prime; sedentary woman may maintain at ~1,450 kcal and gain weight on 2,000 kcal.
      </p>
      <p>
        Similarly, the clinical protein RDA of <code>0.8–0.83 g/kg</code> (~46–56 g/day) prevents nitrogen deficiency in sedentary adults, whereas sports nutrition consensus (ISSN, ACSM) recommends <code>1.4–2.4 g/kg</code> when exercising, aging over 50, or dieting to spare lean muscle and increase satiety.
      </p>

      <table>
        <thead>
          <tr>
            <th>Goal / Lifestyle</th>
            <th>Protein (g/kg)</th>
            <th>Example (70 kg Adult)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Sedentary (Minimum RDA Floor)</td>
            <td>0.8 – 1.0 g/kg</td>
            <td>56 – 70 g/day</td>
          </tr>
          <tr>
            <td>General Fitness / Endurance</td>
            <td>1.2 – 1.6 g/kg</td>
            <td>84 – 112 g/day</td>
          </tr>
          <tr>
            <td>Muscle Gain (Hypertrophy)</td>
            <td>1.6 – 2.2 g/kg</td>
            <td>112 – 154 g/day</td>
          </tr>
          <tr>
            <td>Fat Loss (Calorie Deficit)</td>
            <td>1.8 – 2.4 g/kg</td>
            <td>126 – 168 g/day</td>
          </tr>
        </tbody>
      </table>
      <p>
        Note: For individuals with significant obesity (BMI &ge; 30), calculating protein from{" "}
        <strong>target body weight</strong> or <strong>ideal/lean weight</strong> avoids unrealistically high targets.
      </p>

      <h3>3. Step-by-Step Calorie Calculations</h3>
      <ol>
        <li>
          <strong>Calculate BMR (Mifflin-St Jeor):</strong><br />
          Men: <code>(10 × weight kg) + (6.25 × height cm) − (5 × age) + 5</code><br />
          Women: <code>(10 × weight kg) + (6.25 × height cm) − (5 × age) − 161</code>
        </li>
        <li>
          <strong>Multiply by Activity Factor (PAL):</strong><br />
          Sedentary <code>× 1.2</code> (&lt;4,000 steps) · Lightly Active <code>× 1.375</code> (5,000–7,500 steps or light exercise 1–3×/wk) · Moderately Active <code>× 1.55</code> (7,500–10,000 steps + moderate workouts 3–5×/wk) · Very Active <code>× 1.725</code> · Extra Active <code>× 1.9</code>.
        </li>
        <li>
          <strong>Adjust for Weight Loss or Gain (1 kg body fat &approx; 7,700 kcal):</strong><br />
          Maintenance: <code>TDEE ± 100 kcal</code> · Fat Loss: <code>−300 to −500 kcal/day</code> (~0.3–0.5 kg/week) · Lean Bulk: <code>+250 to +400 kcal/day</code> (~0.25–0.5 kg/week).
        </li>
      </ol>

      <h3>4. How Exercise, Extra Steps, EPOC &amp; Muscle Change Burn</h3>
      <ul>
        <li>
          <strong>Do not double-count baseline steps:</strong> If your target uses Lightly Active (<code>× 1.375</code>), your ~6,000–7,500 steps are already inside that multiplier—you only gain net burn from steps <em>above</em> your baseline.
        </li>
        <li>
          <strong>EPOC (Afterburn):</strong> Intense lifting or HIIT elevates post-exercise oxygen consumption for 12–48 hours, adding a modest 6–15% (~30–80 kcal) on top of the session.
        </li>
        <li>
          <strong>Muscle &amp; BMR:</strong> 1 kg of resting skeletal muscle burns ~13 kcal/day at rest (vs ~4.5 kcal/kg for fat). Building 4 kg of pure muscle raises baseline BMR by ~50 kcal/day and burns more during daily movement.
        </li>
        <li>
          <strong>Constrained Energy Compensation:</strong> Heavy cardio can trigger unconscious fatigue afterward (fewer steps, less fidgeting), reducing net TDEE gain by ~100–200 kcal.
        </li>
      </ul>

      <h3>Frequently Asked Questions</h3>
      <details>
        <summary>Why shouldn&apos;t a desk worker lifting 4×/week pick &ldquo;Very Active&rdquo; (1.725)?</summary>
        <p>
          Sitting 22 hours a day with under 5,000 steps keeps total non-exercise movement low. Choosing 1.725 often overestimates TDEE by 300–400 kcal; most desk lifters belong in the 1.375–1.55 range.
        </p>
      </details>
      <details>
        <summary>When should I adjust my calorie target based on history?</summary>
        <p>
          Track daily food intake and morning weight for 2–3 weeks so daily water fluctuations smooth out in the 7-day rolling average. If weight is not moving as expected, use the built-in <strong>History &amp; Calibration</strong> tab to adjust daily calories by 150–200 kcal.
        </p>
      </details>
      <details>
        <summary>Where is my daily log and custom tracker data stored?</summary>
        <p>
          All profiles, daily meals, steps, weigh-ins, quick foods, and custom daily trackers are stored 100% locally in your browser&apos;s <code>localStorage</code>. You can export CSV spreadsheets or full JSON backups anytime from the History tab.
        </p>
      </details>
    </>
  ),
};
