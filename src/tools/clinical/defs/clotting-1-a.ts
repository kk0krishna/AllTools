/** Anticoagulation and clotting scores, part a: points added up from yes/no and banded answers. */
import { banded, pick, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

const DOAC_SCORE_CAP = 10;

/** Friberg 2012, Swedish cohort, no anticoagulation: [ischaemic stroke %, stroke/TIA/embolism %] by score 0 to 9. */
const VASC_RISK: readonly (readonly [number, number])[] = [
  [0.2, 0.3], [0.6, 0.9], [2.2, 2.9], [3.2, 4.6], [4.8, 6.7], [7.2, 10.0], [9.7, 13.6], [11.2, 15.7], [10.8, 15.2], [12.2, 17.4],
];

const DOAC_BANDS: Band[] = [
  { upTo: 3, tone: "ok", verdict: "Very low bleeding risk", detail: "Review modifiable factors at routine follow-up." },
  { upTo: 5, tone: "ok", verdict: "Low bleeding risk", detail: "Review modifiable factors at routine follow-up." },
  { upTo: 7, tone: "caution", verdict: "Moderate bleeding risk", detail: "Deal with what can be changed, such as NSAIDs or antiplatelet drugs, and review more often." },
  { upTo: 9, tone: "elevated", verdict: "High bleeding risk", detail: "Deal with reversible factors and review closely. A DOAC may still be right." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high bleeding risk", detail: "Treat every reversible factor and follow up closely. Weigh against stroke risk." },
];

const calcs: Calc[] = [
  {
    slug: "aims65-score",
    name: "AIMS65 Score for Upper GI Bleeding",
    description: "Predicts hospital death in acute upper gastrointestinal bleeding from five bedside and lab findings.",
    category: "gastroenterology",
    alsoIn: ["critical-care", "medicine", "surgery"],
    keywords: ["aims65", "upper gi bleed", "gastrointestinal haemorrhage", "hematemesis", "mortality"],
    kind: "score",
    fields: [
      yes("alb", "Albumin below 3 g/dL", 1, { hint: "Below 30 g/L" }),
      yes("inr", "INR above 1.5"),
      yes("ams", "Altered mental status", 1, { hint: "GCS under 14, or described as disoriented, lethargic, stuporous or comatose" }),
      yes("sbp", "Systolic blood pressure 90 mmHg or lower"),
      yes("age", "Age 65 years or older"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Lowest risk group", detail: "About 0.3% died in hospital." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "About 1.2% died in hospital." },
      { upTo: 2, tone: "caution", verdict: "Moderate risk", detail: "About 5.3% died in hospital." },
      { upTo: 3, tone: "elevated", verdict: "High risk", detail: "About 10.3% died in hospital." },
      { upTo: 4, tone: "alarm", verdict: "Very high risk", detail: "About 16.5% died in hospital." },
      { upTo: Infinity, tone: "alarm", verdict: "Highest risk", detail: "About 24.5% died in hospital." },
    ],
    guide: {
      use: "Use it in the emergency department for a patient with acute upper GI bleeding to judge the risk of dying in hospital and the level of care needed.",
      method: ["Each finding present adds 1 point, from 0 to 5.", "Resuscitate first. Score afterwards."],
      cautions: [
        "It predicts death, not the need for transfusion or endoscopic treatment. Glasgow-Blatchford is better for deciding who can go home.",
        "A low score is no reason to discharge on its own.",
      ],
    },
    references: [
      { text: "Saltzman JR, Tabak YP, Hyett BH, et al. Gastrointest Endosc. 2011;74(6):1215-1224.", url: "https://pubmed.ncbi.nlm.nih.gov/21907980/" },
      { text: "Thandassery RB, Sharma M, John AK, et al. Clin Endosc. 2015;48(5):380-384.", url: "https://pubmed.ncbi.nlm.nih.gov/26473125/" },
    ],
  },
  {
    slug: "atria-bleeding-score",
    name: "ATRIA Bleeding Risk Score",
    description: "Estimates the risk of major bleeding in atrial fibrillation patients who take, or may start, warfarin.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["atria", "bleeding risk", "warfarin", "atrial fibrillation", "haemorrhage"],
    kind: "score",
    fields: [
      yes("anemia", "Anaemia", 3, { hint: "Haemoglobin below 13 g/dL in men, below 12 g/dL in women" }),
      yes("severe_renal_disease", "Severe kidney disease", 3, { hint: "GFR under 30 mL/min, or on dialysis" }),
      yes("age_75", "Age 75 years or older", 2),
      yes("prior_hemorrhage_diagnosis", "Any earlier haemorrhage", 1, { hint: "For example gastrointestinal or intracranial bleeding" }),
      yes("hypertension", "History of hypertension"),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low bleeding risk", detail: "Under 1% a year had a major bleed in the derivation study." },
      { upTo: 4, tone: "elevated", verdict: "Intermediate bleeding risk", detail: "About 2.6% a year had a major bleed." },
      { upTo: Infinity, tone: "alarm", verdict: "High bleeding risk", detail: "About 5.8% a year had a major bleed." },
    ],
    guide: {
      use: "Use it with a stroke score and clinical judgement when you weigh warfarin for atrial fibrillation.",
      method: ["Anaemia 3, severe kidney disease 3, age 75 or over 2, earlier haemorrhage 1, hypertension 1.", "Add the points. The maximum is 10."],
      cautions: [
        "Built on warfarin users in one health system. It was not made for direct oral anticoagulants.",
        "Patients at the highest bleeding risk, such as after an intracranial bleed, were probably not given warfarin and so are under-represented.",
      ],
    },
    references: [
      { text: "Fang MC, Go AS, Chang Y, et al. J Am Coll Cardiol. 2011;58(4):395-401.", url: "https://pubmed.ncbi.nlm.nih.gov/21757117/" },
      { text: "Roldan V, Marin F, Fernandez H, et al. Chest. 2013;143(1):179-184.", url: "https://pubmed.ncbi.nlm.nih.gov/22722228/" },
    ],
  },
  {
    slug: "chads2-score",
    name: "CHADS₂ Score for Atrial Fibrillation Stroke Risk",
    description: "Adds five risk factors to estimate yearly stroke risk in non-valvular atrial fibrillation.",
    category: "cardiology",
    alsoIn: ["neurology", "medicine", "hematology"],
    keywords: ["chads2", "atrial fibrillation", "stroke risk", "anticoagulation", "af"],
    kind: "score",
    fields: [
      yes("heart_failure", "Heart failure"),
      yes("hypertension", "Hypertension"),
      yes("age_75", "Age 75 years or older"),
      yes("diabetes", "Diabetes mellitus"),
      yes("stroke", "Earlier stroke or TIA", 2),
    ],
    bands: [
      { upTo: 0, tone: "caution", verdict: "Lowest group, but not risk free", detail: "About 1.9% a year had a stroke. Check CHA₂DS₂-VASc to sort this group further." },
      { upTo: 1, tone: "caution", verdict: "Low to moderate risk", detail: "About 2.8% a year." },
      { upTo: 2, tone: "elevated", verdict: "Moderate risk", detail: "About 4.0% a year." },
      { upTo: 3, tone: "alarm", verdict: "High risk", detail: "About 5.9% a year." },
      { upTo: 4, tone: "alarm", verdict: "High risk", detail: "About 8.5% a year." },
      { upTo: 5, tone: "alarm", verdict: "Very high risk", detail: "About 12.5% a year." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "About 18.2% a year." },
    ],
    guide: {
      use: "Use it as a quick stroke estimate in non-valvular atrial fibrillation. Most guidelines now prefer CHA₂DS₂-VASc.",
      method: ["Heart failure, hypertension, age 75 or over and diabetes are 1 point each.", "Earlier stroke or TIA is 2 points. Maximum 6."],
      cautions: [
        "A score of 0 does not mean a safe patient. It leaves out vascular disease, female sex and ages 65 to 74.",
        "Rates are adjusted figures from hospitalised Medicare patients who were not taking warfarin.",
      ],
    },
    references: [
      { text: "Gage BF, Waterman AD, Shannon W, et al. JAMA. 2001;285(22):2864-2870.", url: "https://pubmed.ncbi.nlm.nih.gov/11401607/" },
    ],
  },
  {
    slug: "cha2ds2-va-score",
    name: "CHA₂DS₂-VA Score for Atrial Fibrillation Stroke Risk",
    description: "Stroke risk score for atrial fibrillation that works like CHA₂DS₂-VASc but leaves out sex.",
    category: "cardiology",
    alsoIn: ["neurology", "medicine", "community-medicine"],
    keywords: ["cha2ds2-va", "atrial fibrillation", "stroke risk", "anticoagulation", "esc 2024"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 65", 0], ["65 to 74", 1], ["75 or older", 2]]),
      yes("heart_failure", "Chronic heart failure"),
      yes("hypertension", "Hypertension"),
      yes("stroke", "Earlier stroke, TIA or arterial embolism", 2),
      yes("vascular_disease", "Vascular disease"),
      yes("diabetes", "Diabetes mellitus"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Anticoagulation is not recommended", detail: "About 0.5 ischaemic strokes per 100 patient-years." },
      { upTo: 1, tone: "caution", verdict: "Anticoagulation should be considered", detail: "About 1.5 ischaemic strokes per 100 patient-years." },
      { upTo: 2, tone: "elevated", verdict: "Anticoagulation is recommended", detail: "About 2.9 ischaemic strokes per 100 patient-years." },
      { upTo: 3, tone: "alarm", verdict: "Anticoagulation is recommended", detail: "About 5.1 ischaemic strokes per 100 patient-years." },
      { upTo: 4, tone: "alarm", verdict: "Anticoagulation is recommended", detail: "About 7.3 ischaemic strokes per 100 patient-years." },
      { upTo: 5, tone: "alarm", verdict: "Anticoagulation is recommended", detail: "About 11.2 ischaemic strokes per 100 patient-years." },
      { upTo: 6, tone: "alarm", verdict: "Anticoagulation is recommended", detail: "About 15.5 ischaemic strokes per 100 patient-years." },
      { upTo: 7, tone: "alarm", verdict: "Anticoagulation is recommended", detail: "About 14.7 ischaemic strokes per 100 patient-years. Small numbers make this figure unsteady." },
      { upTo: Infinity, tone: "alarm", verdict: "Anticoagulation is recommended", detail: "About 19.5 ischaemic strokes per 100 patient-years." },
    ],
    guide: {
      use: "Use it for atrial fibrillation when deciding on stroke prevention, following the 2024 ESC approach that no longer counts sex.",
      method: ["Age 65 to 74 is 1 point, 75 or over is 2.", "Heart failure, hypertension, vascular disease and diabetes are 1 point each.", "Earlier stroke, TIA or embolism is 2 points. Maximum 8."],
      cautions: [
        "Event rates come from a Danish cohort. Rates at the highest scores rest on few patients and do not always rise.",
        "Look at bleeding risk and correct what can be changed before starting treatment.",
      ],
    },
    references: [
      { text: "Champsi A, Mobley AR, Subramanian A, et al. Eur Heart J. 2024;45(36):3707-3717.", url: "https://pubmed.ncbi.nlm.nih.gov/39217497/" },
      { text: "Van Gelder IC, Rienstra M, Bunting KV, et al. 2024 ESC guidelines for atrial fibrillation. Eur Heart J. 2024;45(36):3314-3414.", url: "https://pubmed.ncbi.nlm.nih.gov/39210723/" },
    ],
  },
  {
    slug: "cha2ds2-vasc-score",
    name: "CHA₂DS₂-VASc Score for Atrial Fibrillation Stroke Risk",
    description: "Stroke and thromboembolism risk in atrial fibrillation, with a suggestion on anticoagulation.",
    category: "cardiology",
    alsoIn: ["neurology", "medicine", "hematology", "community-medicine"],
    keywords: ["cha2ds2-vasc", "chadsvasc", "atrial fibrillation", "stroke risk", "anticoagulation"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 65", 0], ["65 to 74", 1], ["75 or older", 2]]),
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      yes("heart_failure", "Heart failure"),
      yes("hypertension", "Hypertension"),
      yes("stroke", "Earlier stroke, TIA or thromboembolism", 2),
      yes("vascular_disease", "Vascular disease", 1, { hint: "Earlier heart attack, peripheral artery disease or aortic plaque" }),
      yes("diabetes", "Diabetes mellitus"),
    ],
    compute: (values) => {
      const score = sum(values);
      const female = values.sex === 1;
      const otherPoints = score - values.sex;
      const [ischaemic, anyEvent] = VASC_RISK[Math.min(score, VASC_RISK.length - 1)];
      const rows: [string, string][] = [
        ["Ischaemic stroke", `${ischaemic.toFixed(1)}% a year`],
        ["Stroke, TIA or embolism", `${anyEvent.toFixed(1)}% a year`],
      ];
      const base = { value: score, unit: "points", rows };
      if (otherPoints === 0) return { ...base, tone: "ok", verdict: "Low risk: anticoagulation is not advised", detail: female ? "Female sex alone does not count as a risk factor." : "No risk factor is present." };
      if (otherPoints === 1) return { ...base, tone: "caution", verdict: "One risk factor: consider anticoagulation", detail: "Weigh the stroke risk against bleeding risk and the patient's wishes." };
      return { ...base, tone: "alarm", verdict: "Anticoagulation is recommended", detail: "A direct oral anticoagulant is usually preferred when there is no contraindication." };
    },
    guide: {
      use: "Use it for non-valvular atrial fibrillation to judge stroke risk and to guide the decision to anticoagulate.",
      method: ["Age 65 to 74 is 1 point, 75 or over is 2.", "Female sex, heart failure, hypertension, vascular disease and diabetes are 1 point each.", "Earlier stroke, TIA or thromboembolism is 2 points. Maximum 9.", "The advice counts risk factors other than sex: none means no treatment, one means consider, two or more means recommend."],
      cautions: [
        "Risk figures come from a Swedish cohort of untreated patients. The rate does not rise steadily between 7 and 8 points.",
        "Not for mitral stenosis or a mechanical valve, where anticoagulation is advised regardless of score.",
        "Newer guidelines differ in how they treat sex. Check the one you follow.",
      ],
    },
    references: [
      { text: "Lip GYH, Nieuwlaat R, Pisters R, et al. Chest. 2010;137(2):263-272.", url: "https://pubmed.ncbi.nlm.nih.gov/19762550/" },
      { text: "Friberg L, Rosenqvist M, Lip GYH. Eur Heart J. 2012;33(12):1500-1510.", url: "https://pubmed.ncbi.nlm.nih.gov/22246443/" },
    ],
  },
  {
    slug: "doac-bleeding-score",
    name: "DOAC Score for Bleeding Risk",
    description: "Estimates major bleeding risk in atrial fibrillation patients taking a direct oral anticoagulant.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["doac score", "bleeding risk", "atrial fibrillation", "apixaban", "rivaroxaban", "anticoagulant"],
    kind: "score",
    fields: [
      pick("q1", "Age", [["Under 65", 0], ["65 to 69", 2], ["70 to 74", 3], ["75 to 79", 4], ["80 or older", 5]]),
      pick("q2", "Creatinine clearance or eGFR", [["Above 60 mL/min", 0], ["30 to 60 mL/min", 1], ["Below 30 mL/min", 2]], { initial: 0 }),
      yes("q3", "Underweight", 1, { hint: "BMI below 18.5 kg/m²" }),
      yes("q4", "Earlier stroke, TIA or embolism"),
      yes("q5", "Diabetes"),
      yes("q6", "Hypertension"),
      pick("q7", "Antiplatelet drug", [["None", 0], ["Aspirin", 2], ["Dual antiplatelet therapy", 3]], { initial: 0 }),
      yes("q8", "Takes an NSAID"),
      yes("q9", "Earlier bleeding", 3),
      yes("q10", "Liver disease", 2, { hint: "AST or ALT at least 3 times normal, ALP at least 2 times normal, or cirrhosis" }),
    ],
    compute: (values) => {
      const raw = sum(values);
      const score = Math.min(raw, DOAC_SCORE_CAP);
      const capped = raw > DOAC_SCORE_CAP ? { rows: [["Points before capping", String(raw)]] as [string, string][] } : {};
      return banded(score, DOAC_BANDS, capped);
    },
    guide: {
      use: "Use it when an atrial fibrillation patient is on, or about to start, a DOAC, to see bleeding risk and which factors can be changed.",
      method: ["Add the points for age, kidney function, weight, earlier events, drugs, bleeding and liver disease.", "A total above 10 is shown as 10."],
      cautions: ["It estimates major bleeding only. Minor bleeding also matters to patients.", "A high score is not a reason to withhold a DOAC. Use it to find and treat modifiable factors."],
    },
    references: [
      { text: "Aggarwal R, Ruff CT, Virdone S, et al. Circulation. 2023;148(12):936-946.", url: "https://pubmed.ncbi.nlm.nih.gov/37621213/" },
    ],
  },
  {
    slug: "geneva-vte-prophylaxis-score",
    name: "Geneva Risk Score for VTE Prophylaxis",
    description: "Separates acutely ill medical inpatients who need thromboprophylaxis from those who do not.",
    category: "medicine",
    alsoIn: ["hematology", "cardiology", "pharmacology"],
    keywords: ["geneva risk score", "vte prophylaxis", "thromboprophylaxis", "medical inpatient", "dvt"],
    kind: "score",
    fields: [
      yes("cardiac", "Heart failure", 2),
      yes("resp", "Respiratory failure", 2),
      yes("stroke", "Stroke in the last 3 months", 2),
      yes("mi", "Heart attack in the last 4 weeks", 2),
      yes("id", "Acute infection, including sepsis", 2),
      yes("rheum", "Acute rheumatic disease", 2),
      yes("malignancy", "Active cancer", 2),
      yes("myelo", "Myeloproliferative disorder", 2),
      yes("neph", "Nephrotic syndrome", 2),
      yes("hxvte", "Earlier venous thromboembolism", 2),
      yes("hyper", "Known thrombophilia", 2),
      yes("immob", "Immobile for 3 days or more", 1, { hint: "Walking less than 30 minutes a day" }),
      yes("travel", "Travel of more than 6 hours recently"),
      yes("age", "Older than 60 years"),
      yes("obese", "BMI above 30 kg/m²"),
      yes("venousinsuf", "Chronic venous insufficiency"),
      yes("preg", "Pregnant"),
      yes("hormone", "Hormonal contraception or replacement"),
      yes("dehydration", "Dehydration"),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk: drug prophylaxis is not indicated", detail: "About 0.6% had a symptomatic clot or clot-related death within 90 days. Encourage walking." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk: prophylaxis is indicated", detail: "About 3.2% had a symptomatic clot or clot-related death within 90 days. Check bleeding risk first." },
    ],
    guide: {
      use: "Use it on admission for an acutely ill medical patient, and again if the condition changes.",
      method: ["Eleven major factors score 2 points each.", "Eight lesser factors score 1 point each.", "A total of 3 or more is high risk."],
      cautions: ["Not for surgical, trauma or obstetric patients.", "Do not confuse it with the revised Geneva score for suspected pulmonary embolism.", "Bleeding risk must be checked before starting drugs."],
    },
    references: [
      { text: "Chopard P, Spirk D, Bounameaux H. J Thromb Haemost. 2006;4(4):915-916.", url: "https://pubmed.ncbi.nlm.nih.gov/16634769/" },
      { text: "Nendaz M, Spirk D, Kucher N, et al. Thromb Haemost. 2014;111(3):531-538.", url: "https://pubmed.ncbi.nlm.nih.gov/24226257/" },
    ],
  },
  {
    slug: "revised-geneva-score",
    name: "Revised Geneva Score for Pulmonary Embolism",
    description: "Clinical probability of pulmonary embolism from eight objective items, as an alternative to Wells.",
    category: "pulmonology",
    alsoIn: ["critical-care", "cardiology", "medicine", "radiology"],
    keywords: ["revised geneva", "pulmonary embolism", "pe probability", "pretest probability", "d-dimer"],
    kind: "score",
    fields: [
      yes("age_65", "Older than 65 years"),
      yes("dvt_pe", "Earlier DVT or pulmonary embolism", 3),
      yes("surgery_limb_fracture", "Surgery under general anaesthesia or leg fracture in the last month", 2),
      yes("malignant_condition", "Active cancer", 2, { hint: "Solid or blood cancer that is active, or judged cured less than a year ago" }),
      yes("limb_pain", "Pain in one leg", 3),
      yes("hemoptysis", "Haemoptysis", 2),
      pick("heart_rate", "Heart rate", [["Under 75 beats/min", 0], ["75 to 94 beats/min", 3], ["95 or more beats/min", 5]], { initial: 0 }),
      yes("pain_on_limb_palpatation", "Pain on leg palpation with swelling of one leg", 4),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low probability", detail: "About 8% had pulmonary embolism. A normal D-dimer can rule it out. In the two-level version, 5 or less is PE unlikely." },
      { upTo: 10, tone: "elevated", verdict: "Intermediate probability", detail: "About 29% had pulmonary embolism. Test D-dimer, or image. In the two-level version, 6 or more is PE likely." },
      { upTo: Infinity, tone: "alarm", verdict: "High probability", detail: "About 74% had pulmonary embolism. Go to imaging." },
    ],
    guide: {
      use: "Use it when pulmonary embolism is already suspected, to choose between D-dimer and direct imaging.",
      method: ["Add the points, from 0 to 22.", "0 to 3 is low, 4 to 10 intermediate, 11 or more high."],
      cautions: ["Not a screening tool for every patient with chest pain or breathlessness.", "Not well tested in pregnancy.", "Wells is a little better at picking out pulmonary embolism in some meta-analyses."],
    },
    references: [
      { text: "Le Gal G, Righini M, Roy PM, et al. Ann Intern Med. 2006;144(3):165-171.", url: "https://pubmed.ncbi.nlm.nih.gov/16461960/" },
      { text: "Konstantinides SV, Meyer G, Becattini C, et al. 2019 ESC guidelines on acute pulmonary embolism. Eur Heart J. 2020;41(4):543-603.", url: "https://pubmed.ncbi.nlm.nih.gov/31504429/" },
    ],
  },
  {
    slug: "hemorr2hages-score",
    name: "HEMORR₂HAGES Bleeding Risk Score",
    description: "Bleeding risk for older atrial fibrillation patients on anticoagulation, from eleven risk factors.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["hemorr2hages", "bleeding risk", "atrial fibrillation", "warfarin", "haemorrhage"],
    kind: "score",
    fields: [
      yes("hepatic_renal_disease", "Liver or kidney disease"),
      yes("ethanol_alcohol_abuse", "Alcohol misuse"),
      yes("malignancy", "Cancer history"),
      yes("age_75", "Older than 75 years"),
      yes("reduced_platelet", "Low platelet count or function", 1, { hint: "Includes aspirin use, thrombocytopenia and bleeding disorders" }),
      yes("rebleeding", "Earlier bleeding", 2),
      yes("hypertension", "Uncontrolled hypertension"),
      yes("anemia", "Anaemia", 1, { hint: "Haemoglobin below 13 g/dL in men, below 12 g/dL in women" }),
      yes("genetic", "Genetic factors", 1, { hint: "CYP2C9 variants" }),
      yes("fall_risk", "High risk of falls"),
      yes("stroke_history", "Earlier stroke"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "About 1.9 major bleeds per 100 patient-years on warfarin." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "About 2.5 major bleeds per 100 patient-years." },
      { upTo: 2, tone: "caution", verdict: "Intermediate risk", detail: "About 5.3 major bleeds per 100 patient-years." },
      { upTo: 3, tone: "elevated", verdict: "Intermediate risk", detail: "About 8.4 major bleeds per 100 patient-years." },
      { upTo: 4, tone: "alarm", verdict: "High risk", detail: "About 10.4 major bleeds per 100 patient-years." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 12.3 major bleeds per 100 patient-years." },
    ],
    guide: {
      use: "Use it beside a stroke score when you weigh anticoagulation in atrial fibrillation, mainly to spot risks to correct.",
      method: ["Earlier bleeding is 2 points.", "The other ten factors are 1 point each, so the maximum is 12.", "0 to 1 is low, 2 to 3 intermediate, 4 or more high."],
      cautions: ["Built from hospital diagnosis codes, so some terms have no strict definition.", "Rates are for warfarin and for any bleed coded in hospital records."],
    },
    references: [
      { text: "Gage BF, Yan Y, Milligan PE, et al. Am Heart J. 2006;151(3):713-719.", url: "https://pubmed.ncbi.nlm.nih.gov/16504638/" },
    ],
  },
  {
    slug: "impede-vte-score",
    name: "IMPEDE VTE Score for Multiple Myeloma",
    description: "Six-month risk of venous thromboembolism in newly diagnosed myeloma, to guide thromboprophylaxis.",
    category: "hematology",
    alsoIn: ["oncology", "pharmacology", "medicine"],
    keywords: ["impede vte", "multiple myeloma", "thromboprophylaxis", "lenalidomide", "venous thromboembolism"],
    kind: "score",
    fields: [
      yes("immuno", "Immunomodulatory drug", 4, { hint: "Thalidomide, lenalidomide or pomalidomide" }),
      yes("bmi", "BMI 25 kg/m² or more"),
      yes("fracture", "Pelvic, hip or femur fracture", 4),
      yes("esa", "Erythropoiesis-stimulating agent"),
      yes("dox", "Doxorubicin", 3),
      pick("dex", "Dexamethasone", [["None", 0], ["Low dose", 2], ["High dose", 4]], { initial: 0 }),
      yes("race", "Asian or Pacific Islander", -3, { initial: undefined }),
      yes("hx", "Venous thromboembolism before myeloma", 5),
      yes("tunnel", "Tunnelled line or central venous catheter", 2),
      yes("warfarin", "On therapeutic LMWH or warfarin", -4),
      yes("aspirin", "On prophylactic LMWH or aspirin", -3),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low risk", detail: "NCCN suggests aspirin 81 to 325 mg a day." },
      { upTo: 7, tone: "elevated", verdict: "Intermediate risk", detail: "NCCN suggests an anticoagulant for scores of 4 or more, such as LMWH or a direct oral anticoagulant." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "Anticoagulant prophylaxis is advised while on myeloma treatment." },
    ],
    guide: {
      use: "Use it at diagnosis of multiple myeloma, before chemotherapy, to choose aspirin or an anticoagulant for prevention.",
      method: ["Add the points. Asian or Pacific Islander ethnicity and existing prophylaxis take points away.", "3 or less is low, 4 to 7 intermediate, 8 or more high."],
      cautions: ["NCCN splits risk only at 3 and 4.", "Existing prophylaxis lowers the score, so check what the patient already takes."],
    },
    references: [
      { text: "Sanfilippo KM, Luo S, Wang TF, et al. Am J Hematol. 2019;94(11):1176-1184.", url: "https://pubmed.ncbi.nlm.nih.gov/31379000/" },
      { text: "Covut F, Ahmed R, Chawla S, et al. Br J Haematol. 2021;193(6):1213-1219.", url: "https://pubmed.ncbi.nlm.nih.gov/33997961/" },
    ],
  },
];

export default calcs;
