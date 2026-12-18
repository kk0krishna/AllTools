/** Perioperative and pain scores, plus the blast lung and cardiac arrest triage scores. */
import { pick, yes } from "../kit";
import type { Calc } from "../types";

const CHECK_FORM = "Item wording is shortened here. Use the official form for formal scoring.";

const calcs: Calc[] = [
  {
    slug: "apfel-score",
    name: "Apfel Score for Postoperative Nausea and Vomiting (PONV)",
    description: "Four-factor estimate of the chance of nausea and vomiting in the first day after general anaesthesia, to guide prophylaxis.",
    category: "anesthesia",
    alsoIn: ["surgery", "pharmacology"],
    keywords: ["apfel", "ponv", "postoperative nausea", "vomiting", "antiemetic prophylaxis"],
    kind: "score",
    fields: [
      pick("gender", "Sex", [["Male", 0], ["Female", 1]]),
      pick("smoking", "Smoking status", [["Current smoker", 0], ["Non-smoker", 1]]),
      yes("history", "Earlier postoperative nausea or motion sickness"),
      yes("opiods", "Opioids expected after surgery"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "About 10% chance of nausea or vomiting within 24 hours." },
      { upTo: 1, tone: "ok", verdict: "Lowish risk", detail: "About 21% chance within 24 hours." },
      { upTo: 2, tone: "caution", verdict: "Moderate risk", detail: "About 39% chance within 24 hours. Prophylaxis is reasonable." },
      { upTo: 3, tone: "elevated", verdict: "High risk", detail: "About 61% chance within 24 hours. Consider more than one antiemetic." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "About 79% chance within 24 hours. Combine antiemetics and think about a lower-risk anaesthetic plan." },
    ],
    guide: {
      use: "Use it before general anaesthesia to decide who should get antiemetic prophylaxis.",
      method: ["One point each for female sex, non-smoker, earlier PONV or motion sickness, and postoperative opioids.", "The total (0 to 4) maps to a 24-hour risk."],
      cautions: ["Built for adults having inhalational general anaesthesia. It does not cover children.", "Surgery type and anaesthetic technique also change risk and are not in the score."],
    },
    references: [{ text: "Apfel CC, Läärä E, Koivuranta M, Greim CA, Roewer N. Anesthesiology. 1999;91(3):693-700.", url: "https://pubmed.ncbi.nlm.nih.gov/10485781/" }],
  },
  {
    slug: "ariscat-score",
    name: "ARISCAT Score for Postoperative Pulmonary Complications",
    description: "Seven-factor risk of lung complications after non-cardiothoracic surgery in adults, with three risk groups.",
    category: "anesthesia",
    alsoIn: ["pulmonology", "surgery", "critical-care"],
    keywords: ["ariscat", "postoperative pulmonary complications", "respiratory failure", "atelectasis", "preoperative risk"],
    kind: "score",
    fields: [
      pick("age", "Age", [["50 years or younger", 0], ["51 to 80 years", 3], ["Over 80 years", 16]]),
      pick("oxygen", "Oxygen saturation before surgery", [["96% or higher", 0], ["91 to 95%", 8], ["90% or lower", 24]], { initial: 0 }),
      yes("infection", "Chest infection in the past month", 17, { hint: "Upper or lower tract, with fever and antibiotic treatment" }),
      yes("anemia", "Anaemia before surgery", 11, { hint: "Haemoglobin 10 g/dL or less" }),
      pick("incision", "Site of incision", [["Peripheral", 0], ["Upper abdomen", 15], ["Chest (intrathoracic)", 24]], { initial: 0 }),
      pick("duration", "Length of surgery", [["Under 2 hours", 0], ["2 to 3 hours", 16], ["Over 3 hours", 23]], { initial: 0 }),
      yes("emergency", "Emergency operation", 8),
    ],
    bands: [
      { upTo: 25, tone: "ok", verdict: "Low risk", detail: "About 1.6% had a pulmonary complication in hospital." },
      { upTo: 44, tone: "elevated", verdict: "Intermediate risk", detail: "About 13.3% had a pulmonary complication in hospital." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 42.1% had a pulmonary complication in hospital." },
    ],
    guide: {
      use: "Use it before major non-cardiac surgery to find patients who need lung protection measures and closer follow-up.",
      method: ["Add the points of the seven factors (0 to 123).", "Under 26 low, 26 to 44 intermediate, 45 or more high."],
      cautions: [
        "Complications means a composite: respiratory failure, infection, effusion, atelectasis, pneumothorax, bronchospasm and aspiration.",
        "Not for cardiac or lung surgery, where it performs poorly. It may overestimate risk in some recent cohorts.",
      ],
    },
    references: [
      { text: "Canet J, Gallart L, Gomar C, et al. Anesthesiology. 2010;113(6):1338-1350.", url: "https://pubmed.ncbi.nlm.nih.gov/21045639/" },
      { text: "Mazo V, Sabaté S, Canet J, et al. Anesthesiology. 2014;121(2):219-231.", url: "https://pubmed.ncbi.nlm.nih.gov/24901240/" },
    ],
  },
  {
    slug: "asa-physical-status",
    name: "ASA Physical Status Classification",
    description: "Grades a patient's fitness before anaesthesia from ASA 1 to 6, with an E suffix for emergency surgery.",
    category: "anesthesia",
    alsoIn: ["surgery", "medicine"],
    keywords: ["asa", "physical status", "preoperative", "anesthesia risk", "asa class"],
    kind: "scale",
    fields: [
      pick("asa", "Overall health of the patient", [
        ["Healthy, no systemic disease", 1],
        ["Mild systemic disease, no functional limit", 2],
        ["Severe systemic disease with functional limits", 3],
        ["Severe disease that is a constant threat to life", 4],
        ["Moribund, not expected to survive without the operation", 5],
        ["Brain-dead organ donor", 6],
      ]),
      yes("emergency", "Emergency surgery", 1, { hint: "Delay would greatly raise the threat to life or a body part" }),
    ],
    compute: ({ asa, emergency }) => {
      const suffix = emergency === 1 ? "E" : "";
      const classes = [
        { tone: "ok", verdict: "Healthy. Non-smoker, little or no alcohol." },
        { tone: "ok", verdict: "Mild disease without limits, for example smoking, social alcohol, pregnancy, obesity (BMI 30 to 40), well-controlled diabetes or hypertension, mild lung disease." },
        { tone: "caution", verdict: "Severe disease with limits, for example poorly controlled diabetes or hypertension, COPD, BMI 40 or more, active hepatitis, alcohol dependence, pacemaker, dialysis, MI, stroke or stent more than 3 months ago." },
        { tone: "elevated", verdict: "Constant threat to life, for example recent MI, stroke or stent (under 3 months), ongoing ischaemia, severe valve disease, sepsis, DIC, ARDS." },
        { tone: "alarm", verdict: "Moribund, for example ruptured aneurysm, massive trauma, intracranial bleed with mass effect, ischaemic bowel, multiple organ failure." },
        { tone: "info", verdict: "Declared brain-dead, organs being removed for donation." },
      ] as const;
      const { tone, verdict } = classes[asa - 1];
      return { value: `ASA ${asa}${suffix}`, tone, verdict, detail: suffix ? "E marks an emergency." : undefined };
    },
    guide: {
      use: "Use it in the preoperative assessment and for anaesthesia records. It describes fitness, not the risk of a particular operation.",
      method: ["Pick the class that matches the patient's systemic health.", "Add E for an emergency."],
      cautions: ["The examples are guides, not a full list. Clinicians often differ by one class.", "Do not use it alone to decide whether surgery is appropriate."],
    },
    references: [
      { text: "Saklad M. Anesthesiology. 1941;2(3):281-284." },
      { text: "American Society of Anesthesiologists. ASA Physical Status Classification System. Last approved 2014.", url: "https://www.asahq.org/standards-and-practice-parameters/statement-on-asa-physical-status-classification-system" },
    ],
  },
  {
    slug: "bops-pediatric-pain-scale",
    name: "Behavioural Observational Pain Scale (BOPS), Postoperative Children",
    description: "Three-item observed pain score for children aged 1 to 7 years after surgery.",
    category: "pediatrics",
    alsoIn: ["anesthesia", "surgery"],
    keywords: ["bops", "paediatric pain", "pediatric pain", "postoperative pain", "behavioural pain scale"],
    kind: "score",
    fields: [
      pick("face", "Face", [["Neutral or happy, calm", 0], ["Worried look", 1], ["Grimace, distorted face", 2]], { initial: 0 }),
      pick("verbal", "Sounds", [["Talks normally, laughs, babbles", 0], ["Silent, or sobbing or complaining about something other than pain", 1], ["Crying, screaming or complaining of pain", 2]], { initial: 0 }),
      pick("body", "Body position", [["Relaxed or active: lying, sitting or walking", 0], ["Restless, shifting, touching the wound", 1], ["Rigid or curled up", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Little or no pain observed", detail: "Repeat about every 3 hours." },
      { upTo: Infinity, tone: "elevated", verdict: "Pain likely: consider analgesia", detail: "Reassess 15 to 20 minutes after IV analgesia and 30 to 45 minutes after oral or rectal doses." },
    ],
    guide: {
      use: "Use it for children aged 1 to 7 years after an operation, by watching them rather than asking.",
      method: ["Score face, sounds and body position, 0 to 2 each.", "The total runs from 0 to 6. A score of 3 or more suggests analgesia is needed."],
      cautions: ["Not validated outside the 1 to 7 age range.", "Distress from fear or hunger can look like pain. Use judgement.", CHECK_FORM],
    },
    references: [{ text: "Hesselgard K, Larsson S, Romner B, Strömblad LG, Reinstrup P. Pediatr Crit Care Med. 2007;8(2):102-108.", url: "https://pubmed.ncbi.nlm.nih.gov/17273124/" }],
  },
];

export default calcs;
