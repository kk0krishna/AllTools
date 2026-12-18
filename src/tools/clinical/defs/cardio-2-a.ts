/** Cardiology batch cardio-2, part a: syncope rules, peri-operative and ACS point scores, heart failure ED score. */
import { pick, yes } from "../kit";
import type { Band, Calc } from "../types";

/** Death rate by OESIL points, from the original study. */
const OESIL_BANDS: Band[] = [
  { upTo: 0, tone: "ok", verdict: "Lowest risk", detail: "About 0% died within 12 months in the original study." },
  { upTo: 1, tone: "ok", verdict: "Low risk", detail: "About 0.8% died within 12 months." },
  { upTo: 2, tone: "elevated", verdict: "Raised risk", detail: "About 19.6% died within 12 months. Consider admission for monitoring and tests." },
  { upTo: 3, tone: "alarm", verdict: "High risk", detail: "About 34.7% died within 12 months. Consider admission for monitoring and tests." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "About 57.1% died within 12 months. Consider admission for monitoring and tests." },
];

const TIMI_STEMI_MORTALITY: [score: number, percent: number][] = [
  [0, 0.8], [1, 1.6], [2, 2.2], [3, 4.4], [4, 7.3], [5, 12.4], [6, 16.1], [7, 23.4], [8, 26.8],
];

const timiStemiBands: Band[] = [
  ...TIMI_STEMI_MORTALITY.map(([score, percent]): Band => ({
    upTo: score,
    tone: percent < 4 ? "ok" : percent < 10 ? "caution" : percent < 20 ? "elevated" : "alarm",
    verdict: `About ${percent}% die within 30 days`,
    detail: "Figure from the fibrinolysis trial in which the score was built. Outcomes after primary PCI are usually better.",
  })),
  { upTo: Infinity, tone: "alarm", verdict: "About 35.9% die within 30 days", detail: "Score above 8. Figure from the fibrinolysis trial in which the score was built." },
];

const TIMI_NSTE_RISK: [upTo: number, percent: number, label: string][] = [
  [1, 4.7, "0 to 1 points"],
  [2, 8.3, "2 points"],
  [3, 13.2, "3 points"],
  [4, 19.9, "4 points"],
  [5, 26.2, "5 points"],
  [Infinity, 40.9, "6 to 7 points"],
];

const timiNsteBands: Band[] = TIMI_NSTE_RISK.map(([upTo, percent, label]): Band => ({
  upTo,
  tone: percent < 10 ? "caution" : percent < 20 ? "elevated" : "alarm",
  verdict: `About ${percent}% have an event within 14 days (${label})`,
  detail: "Event means death, new or recurrent MI, or severe ischaemia needing urgent revascularisation. A low score does not make discharge safe.",
}));

const OHFRS_RISK = [2.8, 5.1, 9.2, 15.9, 26.1, 39.8, 55.3, 69.8, 81.2, 89.0];

const ohfrsBands: Band[] = [
  ...OHFRS_RISK.map((percent, score): Band => ({
    upTo: score,
    tone: score === 0 ? "ok" : score < 3 ? "caution" : score < 5 ? "elevated" : "alarm",
    verdict: `${score === 0 ? "Low" : score < 3 ? "Medium" : score < 5 ? "High" : "Very high"} risk: about ${percent}% have a serious event`,
    detail: "Serious event means death within 30 days, or within 14 days admission to monitored care, intubation or non-invasive ventilation, MI, a major cardiac procedure or new dialysis, or a return visit ending in admission.",
  })),
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk: more than 89% have a serious event", detail: "Score above 9. Admit for monitoring and treatment." },
];

const calcs: Calc[] = [
  {
    slug: "oesil-score",
    name: "OESIL Score for Syncope",
    description: "Four-item score giving the one-year death rate after syncope, to help decide who needs admission from the emergency department.",
    category: "cardiology",
    alsoIn: ["medicine", "neurology", "critical-care"],
    keywords: ["oesil", "syncope", "faint", "mortality", "emergency department", "risk stratification"],
    kind: "score",
    fields: [
      yes("age", "Older than 65 years"),
      yes("hx", "Known cardiovascular disease", 1, { hint: "Structural heart disease, heart failure, peripheral artery disease, or earlier stroke or TIA" }),
      yes("wopro", "Fainted with no warning symptoms", 1, { hint: "No prodrome before the loss of consciousness" }),
      yes("aecg", "Abnormal ECG", 1, { hint: "Arrhythmia, AV block, bundle branch block, hypertrophy, left axis deviation, old infarct, or ischaemic ST-T change. Non-specific repolarisation change does not count." }),
    ],
    bands: OESIL_BANDS,
    guide: {
      use: "Use it for adults who come to the emergency department after a true faint with no clear cause after first assessment. It sorts patients by one-year mortality.",
      method: ["Each factor present adds 1 point, to a maximum of 4.", "Twelve-month death rate climbs with the total: about 0%, 0.8%, 19.6%, 34.7% and 57.1% for 0 to 4 points."],
      cautions: [
        "It predicts death, not the cause of the faint, and cannot tell cardiac from neurally mediated syncope.",
        "Built for patients aged 12 and over with true loss of consciousness. Presyncope, dizziness, vertigo and known seizure disorders were excluded.",
        "The percentages come from a small cohort, so treat them as rough.",
      ],
    },
    references: [
      { text: "Colivicchi F, Ammirati F, Melina D, et al. Eur Heart J. 2003;24(9):811-819.", url: "https://pubmed.ncbi.nlm.nih.gov/12727148/" },
      { text: "Ammirati F, Colivicchi F, Santini M. Eur Heart J. 2000;21(11):935-940.", url: "https://pubmed.ncbi.nlm.nih.gov/10806018/" },
    ],
  },
  {
    slug: "revised-cardiac-risk-index",
    name: "Revised Cardiac Risk Index (RCRI)",
    description: "Counts six risk factors to estimate the chance of a major cardiac complication after non-cardiac surgery, for pre-operative review.",
    category: "cardiology",
    alsoIn: ["anesthesia", "surgery", "medicine"],
    keywords: ["rcri", "lee index", "pre-operative", "perioperative", "cardiac risk", "noncardiac surgery"],
    kind: "score",
    fields: [
      yes("surgery", "High-risk surgery", 1, { hint: "Inside the abdomen or chest, or vascular surgery above the groin" }),
      yes("heart_disease", "Ischaemic heart disease", 1, { hint: "Past MI, positive stress test, ischaemic chest pain now, nitrate use, or pathological Q waves" }),
      yes("heart_failure", "Heart failure", 1, { hint: "History of pulmonary oedema, bilateral crackles, S3, night-time breathlessness, or redistribution on chest X-ray" }),
      yes("cerebrovasclar_disease", "Stroke or TIA", 1),
      yes("pre_op_insulin", "Insulin treatment before surgery"),
      yes("pre_op_creatinine", "Creatinine above 2 mg/dL", 1, { hint: "176.8 µmol/L" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Lowest risk", detail: "Major cardiac event about 0.5% in the original study. A later Canadian cohort found about 3.9% for any MI, cardiac arrest or death by 30 days." },
      { upTo: 1, tone: "caution", verdict: "Low to moderate risk", detail: "Major cardiac event about 1.1% in the original study. The Canadian cohort found about 6.0%." },
      { upTo: 2, tone: "elevated", verdict: "Elevated risk", detail: "Major cardiac event about 5% in the original study. The Canadian cohort found about 10.1%." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "Major cardiac event about 10% in the original study. The Canadian cohort found about 15%." },
    ],
    guide: {
      use: "Use it before elective or urgent non-cardiac surgery in adults to flag who needs closer cardiac review.",
      method: ["Each factor present adds 1 point, to a maximum of 6.", "Original study risk of a major cardiac event: 0 points 0.5%, 1 point 1.1%, 2 points 5%, 3 or more 10%."],
      cautions: [
        "Newer cohorts show higher event rates than the original study, partly because they count more outcomes.",
        "It performs poorly in vascular surgery and is less proven in emergency surgery.",
        "Valve disease and several other risks are not included.",
        "Recent guidelines no longer name one required tool, so follow local policy.",
      ],
    },
    references: [
      { text: "Lee TH, Marcantonio ER, Mangione CM, et al. Circulation. 1999;100(10):1043-1049.", url: "https://pubmed.ncbi.nlm.nih.gov/10477528/" },
      { text: "Ford MK, Beattie WS, Wijeysundera DN. Ann Intern Med. 2010;152(1):26-35.", url: "https://pubmed.ncbi.nlm.nih.gov/20048269/" },
      { text: "Duceppe E, Parlow J, MacDonald P, et al. Can J Cardiol. 2017;33(1):17-32." },
    ],
  },
  {
    slug: "rose-syncope-rule",
    name: "ROSE Rule for Syncope",
    description: "Seven-item rule showing which emergency department patients with syncope are at risk of a serious outcome within a month.",
    category: "cardiology",
    alsoIn: ["medicine", "neurology", "critical-care"],
    keywords: ["rose", "syncope", "bnp", "emergency department", "admission", "30-day outcome"],
    kind: "criteria",
    fields: [
      yes("bnp", "BNP 300 pg/mL or higher"),
      yes("brady", "Slow heart rate", 1, { hint: "50 beats/min or less in the department or before arrival" }),
      yes("rectal", "Blood in stool on rectal examination", 1, { hint: "Test it if a gut bleed is suspected" }),
      yes("ane", "Anaemia", 1, { hint: "Haemoglobin 90 g/L (9 g/dL) or less" }),
      yes("cxpn", "Chest pain with the faint"),
      yes("ecg", "Q wave on ECG", 1, { hint: "Not counting lead III" }),
      yes("sat", "Oxygen saturation 94% or less on room air"),
    ],
    compute: (values) =>
      Object.values(values).some((answer) => answer === 1)
        ? { value: "Admit", tone: "alarm", verdict: "At least one ROSE finding is present", detail: "Admit or observe on a monitor and direct the work-up by the finding." }
        : {
            value: "No findings",
            tone: "caution",
            verdict: "No ROSE finding present",
            detail: "If the picture is reassuring, discharge with prompt follow-up is reasonable. Sensitivity was about 87%, so a serious cause can still be present.",
          },
    guide: {
      use: "Use it for patients aged 16 and over with a genuine faint to find those who need admission or monitoring.",
      method: ["Check the seven findings.", "Any one present: admit or observe.", "None present: lower risk, but not zero."],
      cautions: [
        "Not for presyncope, ongoing neurological deficit, intoxication, low glucose, trauma or a long seizure with recovery.",
        "It has not been externally validated.",
        "BNP is needed, and it may not be on hand in every department.",
      ],
    },
    references: [{ text: "Reed MJ, Newby DE, Coull AJ, et al. J Am Coll Cardiol. 2010;55(8):713-721." }],
  },
  {
    slug: "san-francisco-syncope-rule",
    name: "San Francisco Syncope Rule (CHESS)",
    description: "Five-question rule that finds adults with syncope who can be treated as low risk for serious outcomes within a week.",
    category: "cardiology",
    alsoIn: ["medicine", "neurology", "critical-care"],
    keywords: ["san francisco syncope rule", "sfsr", "chess", "syncope", "near-syncope", "7-day outcome"],
    kind: "criteria",
    fields: [
      yes("heart_failure", "History of heart failure"),
      yes("hematocrit_30", "Haematocrit below 30%"),
      yes("ekg_abnormal", "Abnormal ECG", 1, { hint: "New change, or any rhythm other than sinus on the tracing or monitor" }),
      yes("shortness_of_breath", "Shortness of breath"),
      yes("systolic_bp_90", "Systolic pressure below 90 mmHg at triage"),
    ],
    compute: (values) =>
      Object.values(values).some((answer) => answer === 1)
        ? { value: "Not low risk", tone: "elevated", verdict: "At least one CHESS finding is present", detail: "Serious outcomes within 7 days were more frequent in this group. Consider monitored care and further tests." }
        : {
            value: "Low risk",
            tone: "ok",
            verdict: "No CHESS finding present",
            detail: "In the derivation study the negative predictive value was 99.2%, with sensitivity 96%. A later external validation found a sensitivity of 74%.",
          },
    guide: {
      use: "Use it for adults who reach the department after a faint or near-faint with no known cause and are mentally back to normal.",
      method: ["Check the five findings (CHESS: heart failure, haematocrit, ECG, shortness of breath, systolic pressure).", "Any one present: not low risk. None: low risk."],
      cautions: [
        "Leave out patients who are still confused, have a new neurological deficit, fainted after alcohol or drugs, clearly had a seizure, or lost consciousness from a head injury.",
        "Later studies did not reproduce the high sensitivity from the derivation study. Arrhythmia, stroke and intracranial bleeding were often missed.",
        "Serious outcome included death, MI, arrhythmia, pulmonary embolism, stroke, subarachnoid haemorrhage, significant bleeding, or a return admission for a related event.",
      ],
    },
    references: [
      { text: "Quinn JV, Stiell IG, McDermott DA, et al. Ann Emerg Med. 2004;43(2):224-232.", url: "https://pubmed.ncbi.nlm.nih.gov/14747812/" },
      { text: "Quinn JV, McDermott DA, Stiell IG, et al. Ann Emerg Med. 2006;47(5):448-454.", url: "https://pubmed.ncbi.nlm.nih.gov/16631985/" },
    ],
  },
  {
    slug: "shanghai-score-brugada",
    name: "Shanghai Score for Brugada Syndrome",
    description: "Adds ECG, history, family and genetic points to say whether Brugada syndrome is probable, possible or not supported.",
    category: "cardiology",
    alsoIn: ["medicine", "pathology"],
    keywords: ["shanghai score", "brugada", "brugada syndrome", "sudden cardiac death", "j-wave syndrome", "type 1 ecg"],
    kind: "score",
    fields: [
      pick(
        "q1",
        "ECG pattern (choose the highest that applies)",
        [
          ["Type 2 or 3 pattern that becomes type 1 on a drug challenge", 2],
          ["Type 1 pattern brought on by fever", 3],
          ["Type 1 pattern with no trigger", 3.5],
        ],
        { hint: "In standard or high precordial leads. One ECG item must apply." },
      ),
      pick(
        "q2",
        "Clinical history (choose the highest that applies)",
        [
          ["None of the listed features", 0],
          ["Atrial flutter or fibrillation under age 30, no other cause", 0.5],
          ["Syncope with no clear mechanism", 1],
          ["Syncope thought to be an arrhythmia", 2],
          ["Agonal breathing at night", 2],
          ["Unexplained cardiac arrest, or documented VF or polymorphic VT", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "q3",
        "Family history (choose the highest that applies)",
        [
          ["None of the listed features", 0],
          ["Unexplained sudden death under 45 in a close relative, normal autopsy", 0.5],
          ["Suspicious sudden death in a close relative (fever, at night, or after Brugada-provoking drugs)", 1],
          ["Close relative with definite Brugada syndrome", 2],
        ],
        { initial: 0, hint: "Close relative means first or second degree." },
      ),
      pick(
        "q4",
        "Genetic test",
        [
          ["No pathogenic variant in a Brugada gene", 0],
          ["Probably pathogenic variant in a Brugada gene", 0.5],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      { upTo: 1.5, tone: "ok", verdict: "Not diagnostic", detail: "Fewer than 2 points does not support Brugada syndrome." },
      { upTo: 3, tone: "caution", verdict: "Possible Brugada syndrome", detail: "2 to 3 points. Refer for specialist assessment, and avoid known triggers meanwhile." },
      { upTo: Infinity, tone: "alarm", verdict: "Probable or definite Brugada syndrome", detail: "3.5 points or more. Needs cardiology and electrophysiology review, fever control and trigger avoidance." },
    ],
    guide: {
      use: "Use it when the ECG already suggests a Brugada pattern. It combines the ECG with history, family history and genetics.",
      method: ["Pick one answer from each group, the highest that applies.", "Add the four values. 3.5 or more: probable or definite. 2 to 3: possible. Below 2: not diagnostic."],
      cautions: [
        "Do not use it when there is no Brugada-type ECG finding.",
        "You need to recognise type 1, 2 and 3 patterns reliably.",
        "Treat fever promptly in anyone with possible or confirmed Brugada syndrome.",
      ],
    },
    references: [
      { text: "Antzelevitch C, Yan GX, Ackerman MJ, et al. Heart Rhythm. 2016;13(10):e295-e324.", url: "https://pubmed.ncbi.nlm.nih.gov/27423412/" },
      { text: "Kawada S, Morita H, Antzelevitch C, et al. JACC Clin Electrophysiol. 2018;4(6):724-730." },
      { text: "Zeppenfeld K, Tfelt-Hansen J, de Riva M, et al. Eur Heart J. 2022;43(40):3997-4126.", url: "https://pubmed.ncbi.nlm.nih.gov/36017572/" },
    ],
  },
  {
    slug: "virsta-score",
    name: "VIRSTA Score for Endocarditis",
    description: "Ten-item score for Staphylococcus aureus bacteraemia that shows who needs urgent echocardiography to look for endocarditis.",
    category: "cardiology",
    alsoIn: ["microbiology", "medicine"],
    keywords: ["virsta", "infective endocarditis", "staphylococcus aureus", "bacteremia", "echocardiography", "tee"],
    kind: "score",
    fields: [
      yes("emboli", "Emboli in the brain or limbs", 5),
      yes("meningitis", "Meningitis", 5),
      yes("device", "Cardiac device in place, or earlier endocarditis", 4),
      yes("pre", "Known native valve disease", 3),
      yes("iv", "Injecting drug use", 4),
      yes("bact", "Positive blood cultures that persist", 3),
      yes("vert", "Vertebral osteomyelitis", 2),
      yes("hc", "Acquired in the community, or health-care related but not hospital acquired", 2),
      yes("shock", "Severe sepsis or shock", 1),
      yes("c", "CRP above 190 mg/L", 1),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk of endocarditis", detail: "Negative predictive value about 98.8 to 99.5%. Skipping transoesophageal echo may be reasonable. Recalculate if complications appear or repeat cultures stay positive." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of endocarditis", detail: "Arrange urgent echocardiography, usually transoesophageal. The score is not a diagnosis." },
    ],
    guide: {
      use: "Use it within 48 hours of a positive S. aureus blood culture to decide how urgently to image the heart.",
      method: ["Add the points of each item present: emboli 5, meningitis 5, device or past endocarditis 4, injecting drug use 4, native valve disease 3, persistent bacteraemia 3, vertebral osteomyelitis 2, community or non-hospital health-care acquisition 2, severe sepsis 1, CRP above 190 mg/L 1.", "Below 3: low risk. 3 or more: high risk."],
      cautions: [
        "Built for S. aureus only, not other organisms.",
        "A high score is not proof of endocarditis, and a low score does not remove the need for judgement.",
        "Derived in French university hospitals among adults.",
      ],
    },
    references: [
      { text: "Tubiana S, Duval X, Alla F, et al. J Infect. 2016;72(5):544-553.", url: "https://pubmed.ncbi.nlm.nih.gov/26916042/" },
      { text: "Peinado-Acevedo JS, Hurtado-Guerra JJ, Hincapie C, et al. Clin Infect Dis. 2021;73(5):e1151-e1157.", url: "https://pubmed.ncbi.nlm.nih.gov/34492692/" },
    ],
  },
  {
    slug: "aub-has2-index",
    name: "AUB-HAS2 Cardiovascular Risk Index",
    description: "Six-item pre-operative index for the risk of death, MI or stroke after non-cardiac surgery.",
    category: "cardiology",
    alsoIn: ["anesthesia", "surgery", "medicine"],
    keywords: ["aub-has2", "pre-operative", "perioperative risk", "noncardiac surgery", "rcri alternative"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 75 years", 0], ["75 years or more", 1]], { initial: 0 }),
      pick("hem", "Haemoglobin", [["12 g/dL or more", 0], ["Under 12 g/dL", 1]], { initial: 0 }),
      yes("heart", "Heart disease", 1, { hint: "Earlier infarct, stent, heart operation, heart failure, AF, or valve disease graded moderate or severe on echo" }),
      yes("angina", "Angina or breathlessness"),
      yes("vascular", "Vascular surgery"),
      pick("urgency", "Urgency of surgery", [["Elective", 0], ["Emergency", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "About 0.3% had death, MI or stroke." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "About 1.6% had death, MI or stroke." },
      { upTo: 2, tone: "elevated", verdict: "Intermediate risk", detail: "About 5.6% had death, MI or stroke. Consider an ECG and optimising heart treatment, with more tests if symptomatic." },
      { upTo: 3, tone: "elevated", verdict: "Intermediate risk", detail: "About 11% had death, MI or stroke. Consider an ECG and optimising heart treatment, with more tests if symptomatic." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 17.5% had death, MI or stroke (4 or more points)." },
    ],
    guide: {
      use: "Use it before non-cardiac surgery to sort patients by the risk of death, MI or stroke. It can be used beside, or in place of, the RCRI.",
      method: ["Each item present adds 1 point: age 75 or more, haemoglobin under 12 g/dL, heart disease, angina or breathlessness, vascular surgery, emergency surgery.", "Maximum 6 points."],
      cautions: [
        "It leaves out some pre-operative risks, so use it as part of a full assessment.",
        "Percentages come from the derivation study and may differ in your setting.",
      ],
    },
    references: [
      { text: "Dakik HA, Chehab O, Eldirani M, et al. J Am Coll Cardiol. 2019;73(24):3067-3078.", url: "https://pubmed.ncbi.nlm.nih.gov/31221255/" },
      { text: "Dakik HA, Sbaity E, Msheik A, et al. J Am Heart Assoc. 2020;9(10):e016228.", url: "https://pubmed.ncbi.nlm.nih.gov/32390481/" },
    ],
  },
  {
    slug: "tisdale-qt-risk-score",
    name: "Tisdale Risk Score for QT Prolongation",
    description: "Scores hospital inpatients for the risk of a QTc above 500 ms from patient factors and QT-prolonging drugs.",
    category: "cardiology",
    alsoIn: ["pharmacology", "medicine", "critical-care"],
    keywords: ["tisdale", "qt prolongation", "qtc", "torsades", "drug safety", "inpatient"],
    kind: "score",
    fields: [
      yes("age", "Age 68 or over"),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      yes("loop", "Takes a loop diuretic"),
      yes("potassium", "Potassium 3.5 mEq/L or lower", 2, { hint: "Use the value closest in time to the ECG" }),
      yes("qtc", "QTc on admission 450 ms or more", 2, { hint: "As reported by the ECG machine" }),
      yes("mi", "Admitted with acute MI", 2),
      yes("sepsis", "Admitted with sepsis", 3),
      yes("hf", "Admitted with heart failure", 3),
      pick("drugs", "QT-prolonging drugs given", [["None", 0], ["One drug", 3], ["Two or more drugs", 6]], { initial: 0, hint: "Two or more drugs score 6 in total" }),
    ],
    bands: [
      { upTo: 6, tone: "ok", verdict: "Low risk of QT prolongation", detail: "Risk can still rise with a change in condition, new drugs or interactions." },
      { upTo: 10, tone: "caution", verdict: "Moderate risk of QT prolongation", detail: "Correct risk factors where possible and ask a pharmacist. Repeat the ECG after five half-lives of the QT-prolonging drugs." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of QT prolongation", detail: "Correct risk factors, use alternative drugs where possible and involve a pharmacist. Repeat the ECG after five half-lives of the QT-prolonging drugs." },
    ],
    guide: {
      use: "Use it for hospital inpatients who are given, or may be given, drugs that lengthen the QT interval.",
      method: ["Add points: age 68 or over 1, female 1, loop diuretic 1, potassium 3.5 or lower 2, admission QTc 450 or more 2, acute MI 2, sepsis 3, heart failure 3.", "Drugs: one QT-prolonging drug 3, two or more 6.", "Up to 6 low, 7 to 10 moderate, 11 or more high."],
      cautions: [
        "It leaves out low magnesium or calcium, kidney dosing and drug interactions. Check them separately.",
        "Built for inpatients. It has not been studied in outpatients.",
        "Keep potassium above 4.0 mEq/L and magnesium above 2.0 mg/dL in patients on these drugs.",
      ],
    },
    references: [{ text: "Tisdale JE, Jaynes HA, Kingery JR, et al. Circ Cardiovasc Qual Outcomes. 2013;6(4):479-487.", url: "https://pubmed.ncbi.nlm.nih.gov/23716032/" }],
  },
  {
    slug: "ottawa-heart-failure-risk-scale",
    name: "Ottawa Heart Failure Risk Scale (OHFRS)",
    description: "Ten-item score giving the risk of a serious adverse event for emergency patients with acute heart failure after initial treatment.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["ohfrs", "ottawa heart failure", "acute heart failure", "emergency department", "disposition", "adverse event"],
    kind: "score",
    fields: [
      yes("stroke", "Stroke or TIA"),
      yes("resp", "Intubated for respiratory distress", 2),
      yes("heart", "Heart rate 110 or more on arrival", 2),
      yes("sao", "Oxygen saturation below 90% on arrival"),
      yes("min", "Heart rate 110 or more during a 3-minute walk", 1, { hint: "Also counts if too ill to walk" }),
      yes("ecg", "New ischaemic changes on ECG", 2),
      yes("urea", "Urea 12 mmol/L or more", 1, { hint: "About 33 mg/dL as BUN" }),
      yes("serum", "Serum CO₂ 35 mmol/L or more", 2),
      yes("troponin", "Troponin I or T raised to the level of MI", 2),
      yes("probnp", "NT-proBNP 5,000 ng/L or more", 1, { optional: true, hint: "Leave on No if not measured" }),
    ],
    bands: ohfrsBands,
    guide: {
      use: "Use it 2 to 8 hours after first treatment in the emergency department, in patients with acute breathlessness from new or known heart failure who have improved.",
      method: ["Add the points of each finding present: stroke or TIA 1, intubation 2, heart rate 110 or more on arrival 2, saturation under 90% 1, heart rate 110 or more on walking 1, new ischaemic ECG change 2, urea 12 or more 1, serum CO₂ 35 or more 2, raised troponin 2, NT-proBNP 5,000 or more 1.", "Read the risk from the score."],
      cautions: [
        "Not for unstable patients: heart rate above 120, systolic pressure under 85, saturation under 85%, ischaemic pain needing nitrates, ST elevation, confusion, dialysis or nursing home residents.",
        "Do not use it before treatment has been given.",
        "Only 38% of patients were admitted in the Canadian derivation study, so practice patterns matter.",
        "Scoring without NT-proBNP loses little accuracy.",
      ],
    },
    references: [
      { text: "Stiell IG, Clement CM, Brison RJ, et al. Acad Emerg Med. 2013;20(1):17-26.", url: "https://onlinelibrary.wiley.com/doi/10.1111/acem.12056/abstract" },
      { text: "Stiell IG, Perry JJ, Clement CM, et al. Acad Emerg Med. 2017;24(3):316-327.", url: "https://onlinelibrary.wiley.com/doi/10.1111/acem.13141/full" },
    ],
  },
  {
    slug: "timi-score-stemi",
    name: "TIMI Risk Score for STEMI",
    description: "Eight-item score giving 30-day mortality for patients with ST-elevation myocardial infarction at presentation.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["timi", "stemi", "myocardial infarction", "30-day mortality", "risk score"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 65 years", 0], ["65 to 74 years", 2], ["75 years or more", 3]], { initial: 0 }),
      yes("dm_hypertension_angina", "Diabetes, hypertension or angina", 1),
      yes("systolic_blood_pressure_100", "Systolic pressure below 100 mmHg", 3),
      yes("heart_rate_100", "Heart rate above 100 beats/min", 2),
      yes("killip_class", "Killip class II to IV", 2, { hint: "Raised JVP or any lung finding of heart failure" }),
      yes("weight_67kg", "Weight under 67 kg", 1, { hint: "147.7 lb" }),
      yes("anterior_st_elevation_lbbb", "Anterior ST elevation or LBBB", 1),
      yes("treatment_time_4hrs", "More than 4 hours from onset to treatment", 1),
    ],
    bands: timiStemiBands,
    guide: {
      use: "Use it in confirmed STEMI to estimate baseline risk. It does not replace urgent reperfusion.",
      method: ["Add points: age 65 to 74 2, age 75 or more 3, diabetes, hypertension or angina 1, systolic below 100 3, heart rate above 100 2, Killip II to IV 2, weight under 67 kg 1, anterior ST elevation or LBBB 1, treatment later than 4 hours 1.", "Maximum 14 points."],
      cautions: [
        "Built from a fibrinolysis trial, so absolute mortality after primary PCI is likely lower.",
        "For confirmed STEMI only, not for undifferentiated chest pain.",
      ],
    },
    references: [
      { text: "Morrow DA, Antman EM, Charlesworth A, et al. Circulation. 2000;102(17):2031-2037.", url: "https://pubmed.ncbi.nlm.nih.gov/11044416/" },
      { text: "Morrow DA, Antman EM, Parsons L, et al. JAMA. 2001;286(11):1356-1359.", url: "https://pubmed.ncbi.nlm.nih.gov/11560541/" },
    ],
  },
  {
    slug: "timi-score-ua-nstemi",
    name: "TIMI Risk Score for UA/NSTEMI",
    description: "Seven-item score giving the 14-day risk of death, MI or urgent revascularisation in unstable angina or non-ST-elevation MI.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["timi", "unstable angina", "nstemi", "acute coronary syndrome", "chest pain", "14-day risk"],
    kind: "score",
    fields: [
      yes("age_65", "Age 65 or more"),
      yes("cad_risk_factors", "Three or more coronary risk factors", 1, { hint: "Family history, hypertension, high cholesterol, diabetes, or current smoking" }),
      yes("known_cad", "Known coronary stenosis of 50% or more"),
      yes("asa_use", "Aspirin taken in the past 7 days"),
      yes("angina", "Two or more angina episodes in 24 hours"),
      yes("ekg_changes", "ST deviation of 0.5 mm or more on ECG"),
      yes("cardiac_marker", "Raised cardiac marker"),
    ],
    bands: timiNsteBands,
    guide: {
      use: "Use it in patients with ischaemic chest pain and suspected unstable angina or NSTEMI to gauge short-term risk.",
      method: ["Each item present adds 1 point, to a maximum of 7.", "Risk of death, MI or urgent revascularisation by 14 days rises from 4.7% at 0 to 1 points to 40.9% at 6 to 7 points."],
      cautions: [
        "A score of 0 or 1 is not safe for discharge alone. Event rates of 1.7 to 2.1% at 30 days were seen even at 0.",
        "Newer tools such as HEART stratify undifferentiated chest pain better.",
        "Built in patients with confirmed unstable angina or NSTEMI.",
      ],
    },
    references: [
      { text: "Antman EM, Cohen M, Bernink PJ, et al. JAMA. 2000;284(7):835-842.", url: "https://pubmed.ncbi.nlm.nih.gov/10938172/" },
      { text: "Pollack CV Jr, Sites FD, Shofer FS, et al. Acad Emerg Med. 2006;13(1):13-18." },
    ],
  },
];

export default calcs;
