/** Gastroenterology and surgery scores, part A: appendicitis, cirrhosis grading, bowel disease activity, reflux and encephalopathy. */
import { num, pick, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "alvarado-score",
    name: "Alvarado Score for Acute Appendicitis",
    description: "Adds up symptoms, signs and two blood findings to show how likely acute appendicitis is in a patient with right lower abdominal pain.",
    category: "surgery",
    alsoIn: ["medicine", "pediatrics", "pathology"],
    keywords: ["alvarado", "mantrels", "appendicitis", "right iliac fossa pain", "abdominal pain", "appendectomy"],
    kind: "score",
    fields: [
      yes("right_lower_quadrant_tenderness", "Tenderness in the right lower abdomen", 2),
      yes("elevated_temperature", "Temperature above 37.3 °C (99.1 °F)"),
      yes("rebound_tenderness", "Rebound tenderness"),
      yes("pain_right_lower_quadrant", "Pain that moved to the right lower abdomen"),
      yes("anorexia", "Loss of appetite"),
      yes("nausea", "Nausea or vomiting"),
      yes("leukocytosis", "White cell count above 10,000 per µL", 2),
      yes("leukocyte_left_shift", "Left shift, with neutrophils above 75%"),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Appendicitis unlikely", detail: "Imaging is usually not needed for the diagnosis. Look for other causes of the pain, and review again if it worsens." },
      { upTo: 6, tone: "caution", verdict: "Equivocal: appendicitis possible", detail: "Imaging, usually CT in adults or ultrasound in children and pregnancy, helps to decide." },
      { upTo: Infinity, tone: "alarm", verdict: "Appendicitis likely", detail: "Ask for surgical review. Many surgeons operate on a score of 7 or more without further imaging." },
    ],
    guide: {
      use: "Use it in adults and children with suspected acute appendicitis, usually right lower quadrant pain, to sort who needs imaging or surgery.",
      method: ["Tenderness in the right lower abdomen and a raised white cell count score 2 points each.", "The other six findings score 1 point each, for a total out of 10."],
      cautions: [
        "It works best at the low and high ends. A middle score does not settle the question.",
        "Diverticulitis and pelvic infection can also give high scores.",
        "Several modified versions exist for children, pregnancy and settings without laboratory tests. This is the original.",
      ],
    },
    references: [
      { text: "Alvarado A. A practical score for the early diagnosis of acute appendicitis. Ann Emerg Med. 1986;15(5):557-564.", url: "https://pubmed.ncbi.nlm.nih.gov/3963537/" },
      { text: "McKay R, Shepherd J. Am J Emerg Med. 2007;25(5):489-493.", url: "https://pubmed.ncbi.nlm.nih.gov/17543650/" },
    ],
  },
  {
    slug: "air-score-appendicitis",
    name: "Appendicitis Inflammatory Response (AIR) Score",
    description: "Combines findings and blood tests, including CRP, to sort children and adults with suspected appendicitis into low, indeterminate and high risk.",
    category: "surgery",
    alsoIn: ["pediatrics", "medicine", "radiology"],
    keywords: ["air score", "appendicitis", "crp", "rebound tenderness", "inflammatory response", "abdominal pain"],
    kind: "score",
    fields: [
      yes("vomit", "Vomiting"),
      yes("pain", "Pain in the right lower abdomen"),
      pick("rebound", "Rebound tenderness", [["None", 0], ["Light", 1], ["Medium", 2], ["Strong", 3]], { initial: 0 }),
      yes("body", "Temperature 38.5 °C (101.3 °F) or higher"),
      pick("poly", "Neutrophil share of white cells", [["Under 70%", 0], ["70 to 84%", 1], ["85% or more", 2]], { initial: 0 }),
      pick("wbc", "White cell count (×10⁹/L)", [["Under 10", 0], ["10.0 to 14.9", 1], ["15 or more", 2]], { initial: 0 }),
      pick("crp", "C-reactive protein (mg/L)", [["Under 10", 0], ["10 to 49", 1], ["50 or more", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "Low risk of appendicitis", detail: "Outpatient follow-up is reasonable if the patient looks well." },
      { upTo: 8, tone: "caution", verdict: "Indeterminate risk", detail: "Observe in hospital with repeat examinations, imaging or diagnostic laparoscopy, following local practice." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of appendicitis", detail: "Surgical exploration is usually the next step." },
    ],
    guide: {
      use: "Use it for suspected appendicitis in adults or children when a CRP result is available.",
      method: ["Vomiting, right-sided pain and fever each add 1 point.", "Rebound tenderness adds 0 to 3, and neutrophils, white cell count and CRP each add 0 to 2.", "The total runs from 0 to 12."],
      cautions: ["It needs a CRP, which is not part of every abdominal pain work-up.", "In the middle band, clinical judgement should lead."],
    },
    references: [
      { text: "Andersson M, Andersson RE. The appendicitis inflammatory response score. World J Surg. 2008;32(8):1843-1849.", url: "https://doi.org/10.1007/s00268-008-9649-y" },
      { text: "de Castro SM, Unlu C, Steller EP, et al. World J Surg. 2012;36(7):1540-1545.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3368113/" },
    ],
  },
  {
    slug: "pediatric-appendicitis-score",
    name: "Pediatric Appendicitis Score (PAS)",
    description: "Scores eight clinical and blood findings to estimate the chance of appendicitis in a child with abdominal pain.",
    category: "pediatrics",
    alsoIn: ["surgery", "medicine"],
    keywords: ["pas", "pediatric appendicitis score", "child abdominal pain", "appendicitis", "samuel score"],
    kind: "score",
    fields: [
      yes("rlq", "Right lower quadrant pain on coughing, percussion or hopping", 2),
      yes("anorexia", "Loss of appetite"),
      yes("fever", "Temperature 38.0 °C (100.4 °F) or higher"),
      yes("nausea", "Nausea or vomiting"),
      yes("rif", "Tenderness over the right iliac fossa", 2),
      yes("wbc", "White cell count above 10,000 per µL"),
      yes("shift", "Neutrophil count above 7,500 per µL"),
      yes("migration", "Pain that moved to the right lower abdomen"),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Appendicitis unlikely", detail: "Imaging is often unnecessary. Think of other causes of abdominal pain." },
      { upTo: 6, tone: "caution", verdict: "Equivocal score", detail: "Imaging helps here. Ultrasound is usually the first test in children to avoid radiation." },
      { upTo: Infinity, tone: "alarm", verdict: "Appendicitis likely", detail: "Involve the surgical team early." },
    ],
    guide: {
      use: "Use it in children with suspected appendicitis. It is best studied between 4 and 18 years.",
      method: ["Right lower quadrant pain on movement and right iliac fossa tenderness score 2 points each.", "The other six items score 1 point each, for a total out of 10."],
      cautions: [
        "Do not use it with known gut disease, pregnancy or earlier abdominal surgery.",
        "Young children describe pain poorly and may lack signs of peritonitis early on. Combine it with clinical judgement.",
      ],
    },
    references: [{ text: "Samuel M. Pediatric appendicitis score. J Pediatr Surg. 2002;37(6):877-881.", url: "https://pubmed.ncbi.nlm.nih.gov/12037754/" }],
  },
  {
    slug: "ripasa-score",
    name: "RIPASA Score for Acute Appendicitis",
    description: "Scores history, signs and basic tests to diagnose acute appendicitis, developed in an Asian population.",
    category: "surgery",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["ripasa", "appendicitis", "raja isteri pengiran anak saleha", "abdominal pain", "alvarado alternative"],
    kind: "score",
    fields: [
      pick("sex", "Sex", [["Female", 0.5], ["Male", 1]]),
      pick("age", "Age", [["40 years or younger", 1], ["Over 40 years", 0.5]]),
      yes("foreign", "Foreign national", 1, { hint: "Scored in the original Singapore series. Leave on No where it does not apply." }),
      yes("rifpain", "Pain in the right iliac fossa", 0.5),
      yes("rifmig", "Pain that moved to the right iliac fossa", 0.5),
      yes("ano", "Loss of appetite"),
      yes("nv", "Nausea and vomiting"),
      pick("dur", "How long symptoms have lasted", [["48 hours or less", 1], ["More than 48 hours", 0.5]]),
      yes("rifttp", "Tenderness in the right iliac fossa"),
      yes("guard", "Guarding", 2),
      yes("reb", "Rebound tenderness"),
      yes("rovsing", "Rovsing sign", 2),
      yes("temp", "Temperature between 37 and 39 °C", 1),
      yes("wbc", "Raised white cell count"),
      yes("urine", "Urine test normal: no blood, white cells or bacteria"),
    ],
    bands: [
      { upTo: 4.5, tone: "ok", verdict: "Appendicitis unlikely", detail: "Observe and look for another cause." },
      { upTo: 7, tone: "caution", verdict: "Low probability of appendicitis", detail: "Observe with repeat examination, and image if the picture is unclear." },
      { upTo: 11.5, tone: "elevated", verdict: "Appendicitis probable", detail: "A score of 7.5 or more had 98% sensitivity and 81% specificity in the original study. Refer to surgery." },
      { upTo: Infinity, tone: "alarm", verdict: "Appendicitis very likely", detail: "Surgical assessment is needed without delay." },
    ],
    guide: {
      use: "Use it for patients being assessed for acute appendicitis, especially in South and Southeast Asian settings.",
      method: ["Add the points of the 15 items. Half points are used for sex, age, pain site, pain migration and duration.", "The total runs from 0 to 16.5.", "Bands: under 5, 5 to 7, 7.5 to 11.5, 12 or more."],
      cautions: [
        "It was built in Singapore and studied mostly in Asian populations. Performance elsewhere is less certain.",
        "The foreign national item is of doubtful use outside the original setting.",
        "Fever scores 1 point in the original publication.",
      ],
    },
    references: [
      { text: "Chong CF, Adi MI, Thien A, et al. Development of the RIPASA score. Singapore Med J. 2010;51(3):220-225.", url: "https://pubmed.ncbi.nlm.nih.gov/20428745/" },
      { text: "Butt MQ, Chatha SS, Ghumman AQ, Farooq M. J Coll Physicians Surg Pak. 2014;24(12):894-897.", url: "https://pubmed.ncbi.nlm.nih.gov/25523723/" },
    ],
  },
  {
    slug: "child-pugh-score",
    name: "Child-Pugh Score for Cirrhosis",
    description: "Grades the severity of cirrhosis as class A, B or C from five findings, with the survival that usually goes with each class.",
    category: "gastroenterology",
    alsoIn: ["medicine", "surgery", "pathology"],
    keywords: ["child-pugh", "child-turcotte-pugh", "cirrhosis", "liver failure", "ascites", "hepatic encephalopathy"],
    kind: "score",
    fields: [
      pick("bilirubin", "Total bilirubin", [["Under 2 mg/dL (34 µmol/L)", 1], ["2 to 3 mg/dL (34 to 51 µmol/L)", 2], ["Over 3 mg/dL (51 µmol/L)", 3]]),
      pick("albumin", "Albumin", [["Over 3.5 g/dL (35 g/L)", 1], ["2.8 to 3.5 g/dL (28 to 35 g/L)", 2], ["Under 2.8 g/dL (28 g/L)", 3]]),
      pick("inr", "INR", [["Under 1.7", 1], ["1.7 to 2.3", 2], ["Over 2.3", 3]]),
      pick("ascites", "Ascites", [["Absent", 1], ["Slight", 2], ["Moderate", 3]]),
      pick("encephalopathy", "Hepatic encephalopathy", [["None", 1], ["Grade 1 or 2", 2], ["Grade 3 or 4", 3]]),
    ],
    bands: [
      { upTo: 6, tone: "ok", verdict: "Class A: well-compensated disease", detail: "Roughly 100% one-year and 85% two-year survival in the classic series." },
      { upTo: 9, tone: "elevated", verdict: "Class B: significant functional compromise", detail: "Roughly 81% one-year and 57% two-year survival in the classic series." },
      { upTo: Infinity, tone: "alarm", verdict: "Class C: decompensated disease", detail: "Roughly 45% one-year and 35% two-year survival in the classic series." },
    ],
    guide: {
      use: "Use it to grade cirrhosis at the bedside and to judge surgical and procedural risk in patients with liver disease.",
      method: ["Score each of the five findings from 1 to 3 and add them.", "5 to 6 is class A, 7 to 9 is class B, 10 to 15 is class C."],
      cautions: [
        "Ascites and encephalopathy grading is subjective.",
        "MELD and MELD-Na predict short-term survival better and drive transplant listing.",
        "The survival figures come from older series and treatment has improved since.",
      ],
    },
    references: [
      { text: "Child CG, Turcotte JG. Surgery and portal hypertension. In: The liver and portal hypertension. Philadelphia: Saunders; 1964:50-64." },
      { text: "Pugh RNH, Murray-Lyon IM, Dawson JL, Pietroni MC, Williams R. Br J Surg. 1973;60(8):646-649.", url: "https://pubmed.ncbi.nlm.nih.gov/4541913/" },
    ],
  },
  {
    slug: "harvey-bradshaw-index",
    name: "Harvey-Bradshaw Index (HBI) for Crohn's Disease",
    description: "Simple one-day clinical index that grades Crohn's disease activity from remission to severe.",
    category: "gastroenterology",
    alsoIn: ["medicine", "pathology"],
    keywords: ["harvey-bradshaw", "hbi", "crohn's disease", "crohn disease activity", "inflammatory bowel disease"],
    kind: "score",
    fields: [
      pick("wellbeing", "General well-being yesterday", [["Very well", 0], ["Slightly below par", 1], ["Poor", 2], ["Very poor", 3], ["Terrible", 4]], { initial: 0 }),
      pick("abpain", "Abdominal pain yesterday", [["None", 0], ["Mild", 1], ["Moderate", 2], ["Severe", 3]], { initial: 0 }),
      num("stools", "Liquid or soft stools yesterday", "none", 0, 60, { initial: 0, hint: "Each stool adds 1 point" }),
      pick("mass", "Abdominal mass", [["None", 0], ["Dubious", 1], ["Definite", 2], ["Definite and tender", 3]], { initial: 0 }),
      yes("comp1", "Joint pain (arthralgia)"),
      yes("comp2", "Uveitis"),
      yes("comp3", "Erythema nodosum"),
      yes("comp4", "Mouth ulcers (aphthous)"),
      yes("comp5", "Pyoderma gangrenosum"),
      yes("comp6", "Anal fissure"),
      yes("comp7", "New fistula"),
      yes("comp8", "Abscess"),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "Remission" },
      { upTo: 7, tone: "caution", verdict: "Mild disease" },
      { upTo: 16, tone: "elevated", verdict: "Moderate disease" },
      { upTo: Infinity, tone: "alarm", verdict: "Severe disease", detail: "Treatment choice also depends on disease site, complications and earlier response." },
    ],
    guide: {
      use: "Use it at clinic visits to track Crohn's disease activity with no blood test or endoscopy.",
      method: ["Add well-being (0 to 4), pain (0 to 3), the number of loose stools yesterday, mass (0 to 3) and 1 point for each complication."],
      cautions: ["It is based on the previous day only and relies on what the patient reports.", "Cut-offs are those widely used in trials: under 5 remission, 5 to 7 mild, 8 to 16 moderate, over 16 severe."],
    },
    references: [
      { text: "Harvey RF, Bradshaw JM. A simple index of Crohn's-disease activity. Lancet. 1980;1(8167):514.", url: "https://pubmed.ncbi.nlm.nih.gov/6102236/" },
      { text: "Peyrin-Biroulet L, Panes J, Sandborn WJ, et al. Clin Gastroenterol Hepatol. 2016;14(3):348-354." },
    ],
  },
  {
    slug: "uceis",
    name: "Ulcerative Colitis Endoscopic Index of Severity (UCEIS)",
    description: "Grades endoscopic severity of ulcerative colitis from vascular pattern, bleeding and ulceration on the worst-affected area.",
    category: "gastroenterology",
    alsoIn: ["medicine", "pathology", "surgery"],
    keywords: ["uceis", "ulcerative colitis", "endoscopy", "mucosal healing", "colonoscopy", "sigmoidoscopy"],
    kind: "score",
    fields: [
      pick("pattern", "Vascular pattern", [["Normal", 0], ["Patchy loss", 1], ["Lost completely", 2]], { initial: 0 }),
      pick("bleeding", "Bleeding", [["None", 0], ["Mucosal", 1], ["Luminal, mild", 2], ["Luminal, moderate or severe", 3]], { initial: 0 }),
      pick("ulcers", "Erosions and ulcers", [["None", 0], ["Erosions", 1], ["Superficial ulcer", 2], ["Deep ulcer", 3]], { initial: 0 }),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Remission" },
      { upTo: 4, tone: "caution", verdict: "Mild activity" },
      { upTo: 6, tone: "elevated", verdict: "Moderate activity", detail: "A baseline score of 6 or more has been linked to treatment failure of mesalazine." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe activity", detail: "Scores of 7 or more have been linked to a higher chance of colectomy." },
    ],
    guide: {
      use: "Use it to describe how active ulcerative colitis looks at endoscopy and to follow response to treatment.",
      method: ["Rate the worst-affected area for three descriptors and add: vascular pattern 0 to 2, bleeding 0 to 3, erosions and ulcers 0 to 3.", "0 to 1 remission, 2 to 4 mild, 5 to 6 moderate, 7 to 8 severe."],
      cautions: ["It scores the worst lesion and not how far the disease extends.", "Reliability is best with trained endoscopists."],
    },
    references: [
      { text: "Travis SPL, Schnell D, Krzeski P, et al. Gut. 2012;61(4):535-542.", url: "https://pubmed.ncbi.nlm.nih.gov/21997563/" },
      { text: "Travis SPL, Schnell D, Krzeski P, et al. Gastroenterology. 2013;145(5):987-995.", url: "https://pubmed.ncbi.nlm.nih.gov/23891974/" },
    ],
  },
  {
    slug: "la-grading-esophagitis",
    name: "Los Angeles (LA) Grading of Esophagitis",
    description: "Grades erosive reflux esophagitis A to D from the size and spread of mucosal breaks seen at endoscopy.",
    category: "gastroenterology",
    alsoIn: ["medicine", "pathology", "surgery"],
    keywords: ["los angeles classification", "la grade", "reflux esophagitis", "gerd", "endoscopy", "oesophagitis"],
    kind: "scale",
    fields: [
      pick("findings", "Endoscopic findings", [
        ["Breaks of 5 mm or less, not joining across folds", 0],
        ["Breaks over 5 mm, not joining across folds", 1],
        ["Breaks joining across two or more folds, under 75% of the circumference", 2],
        ["Breaks over 75% or more of the circumference", 3],
      ]),
    ],
    compute: ({ findings }) =>
      ([
        { value: "Grade A", tone: "ok", verdict: "Mild reflux esophagitis", detail: "Confirm GERD with further testing, as grade A alone can be found in people without reflux disease." },
        { value: "Grade B", tone: "caution", verdict: "Mild reflux esophagitis", detail: "Acid suppression with a proton pump inhibitor is the usual first treatment." },
        { value: "Grade C", tone: "elevated", verdict: "Severe reflux esophagitis", detail: "Treat with a proton pump inhibitor and repeat endoscopy after healing to check for Barrett's oesophagus." },
        { value: "Grade D", tone: "alarm", verdict: "Severe reflux esophagitis", detail: "Treat with a proton pump inhibitor and repeat endoscopy after healing to check for Barrett's oesophagus." },
      ] as const)[findings],
    guide: {
      use: "Use it to report the severity of erosive esophagitis at upper endoscopy.",
      method: ["A: breaks of 5 mm or less.", "B: a break over 5 mm.", "C: breaks that join across two or more folds, under 75% of the circumference.", "D: breaks over at least 75% of the circumference."],
      cautions: ["Only mucosal breaks count. Redness or friability alone is not graded.", "Grades A and B are called mild, C and D severe."],
    },
    references: [
      { text: "Armstrong D, Bennett JR, Blum AL, et al. Gastroenterology. 1996;111(1):85-92.", url: "https://pubmed.ncbi.nlm.nih.gov/8698230/" },
      { text: "Lundell LR, Dent J, Bennett JR, et al. Gut. 1999;45(2):172-180.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1727604/" },
    ],
  },
  {
    slug: "west-haven-criteria",
    name: "West Haven Criteria for Hepatic Encephalopathy",
    description: "Grades hepatic encephalopathy 0 to 4 from mental state and neurological signs, in a patient with liver disease.",
    category: "gastroenterology",
    alsoIn: ["medicine", "neurology", "critical-care"],
    keywords: ["west haven", "hepatic encephalopathy", "cirrhosis", "asterixis", "altered mental status"],
    kind: "scale",
    fields: [
      pick(
        "signs_symptoms",
        "Signs and symptoms",
        [
          ["Abnormal psychometric tests only, no clinical signs", 0],
          ["Poor attention, sleep change, euphoria or anxiety, oriented", 1],
          ["Disoriented in time, odd behaviour, personality change, asterixis, apathy", 2],
          ["Drowsy but rousable, gross disorientation, confusion", 3],
          ["Coma", 4],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ signs_symptoms }) =>
      ([
        { value: "Grade 0", tone: "ok", verdict: "Minimal encephalopathy: no overt signs", detail: "Tests may show subtle deficits. Not overt hepatic encephalopathy." },
        { value: "Grade 1", tone: "caution", verdict: "Mild changes in attention, sleep or mood", detail: "Not counted as overt encephalopathy. Look for a trigger." },
        { value: "Grade 2", tone: "elevated", verdict: "Overt encephalopathy with disorientation", detail: "Look for a trigger such as infection, bleeding, electrolyte upset or sedatives. Lactulose is the standard treatment." },
        { value: "Grade 3", tone: "alarm", verdict: "Overt encephalopathy with marked confusion and drowsiness", detail: "Protect the airway, look for triggers and treat with lactulose, with or without rifaximin." },
        { value: "Grade 4", tone: "alarm", verdict: "Coma", detail: "Secure the airway and manage in critical care. Exclude other causes of coma." },
      ] as const)[signs_symptoms],
    guide: {
      use: "Use it to name the grade of hepatic encephalopathy and to follow it over time.",
      method: ["Pick the highest grade whose findings are present. Grades 2 to 4 are overt encephalopathy."],
      cautions: ["Always look for other causes of altered mental state in people with cirrhosis.", "Grades are judged against the patient's usual cognition."],
    },
    references: [
      { text: "Vilstrup H, Amodio P, Bajaj J, et al. Hepatic encephalopathy in chronic liver disease: 2014 practice guideline. J Hepatol. 2014;61(3):642-659.", url: "https://pubmed.ncbi.nlm.nih.gov/25015420/" },
    ],
  },
  {
    slug: "mayo-score-ulcerative-colitis",
    name: "Mayo Score for Ulcerative Colitis",
    description: "Four-part activity score for ulcerative colitis used in trials and clinics, with the partial score that leaves out endoscopy.",
    category: "gastroenterology",
    alsoIn: ["medicine", "pathology", "pharmacology"],
    keywords: ["mayo score", "disease activity index", "ulcerative colitis", "partial mayo", "inflammatory bowel disease"],
    kind: "score",
    fields: [
      pick("stool", "Stool frequency compared with normal", [["Normal", 0], ["1 to 2 more per day", 1], ["3 to 4 more per day", 2], ["More than 4 more per day", 3]], { initial: 0 }),
      pick("rectal", "Rectal bleeding", [["None", 0], ["Blood in under half of stools", 1], ["Blood in half of stools or more", 2], ["Blood passed alone", 3]], { initial: 0 }),
      pick("mucos", "Endoscopic appearance", [["Normal or inactive", 0], ["Mild: redness, reduced vessels, mild friability", 1], ["Moderate: marked redness, no vessels, friability, erosions", 2], ["Severe: spontaneous bleeding, ulcers", 3]], { initial: 0 }),
      pick("rating", "Physician global rating", [["Normal", 0], ["Mild", 1], ["Moderate", 2], ["Severe", 3]], { initial: 0 }),
    ],
    compute: ({ stool, rectal, mucos, rating }) => {
      const total = stool + rectal + mucos + rating;
      const partial = stool + rectal + rating;
      const rows: [string, string][] = [["Partial Mayo (no endoscopy)", `${partial} of 9`]];
      const value = total;
      if (total <= 2) {
        const allLow = Math.max(stool, rectal, mucos, rating) <= 1;
        return allLow
          ? { value, unit: "points", tone: "ok", verdict: "Remission", detail: "Total of 2 or less with no item above 1.", rows }
          : { value, unit: "points", tone: "caution", verdict: "Low activity, but not remission: one item is above 1", rows };
      }
      if (total <= 5) return { value, unit: "points", tone: "caution", verdict: "Mild activity", rows };
      if (total <= 10) return { value, unit: "points", tone: "elevated", verdict: "Moderate activity", rows };
      return { value, unit: "points", tone: "alarm", verdict: "Severe activity", rows };
    },
    guide: {
      use: "Use it to measure ulcerative colitis activity and to judge response when treatment is started, changed or stopped.",
      method: ["Add four items, each scored 0 to 3: stool frequency, rectal bleeding, endoscopy and physician rating.", "Partial Mayo leaves out endoscopy (maximum 9).", "Common bands: 0 to 2 remission, 3 to 5 mild, 6 to 10 moderate, 11 to 12 severe."],
      cautions: ["Response is usually a fall of 3 points or more, but trials define it in different ways.", "The severity bands are conventions and were not set in the original trial.", "It is not a diagnostic test."],
    },
    references: [
      { text: "Schroeder KW, Tremaine WJ, Ilstrup DM. N Engl J Med. 1987;317(26):1625-1629.", url: "https://pubmed.ncbi.nlm.nih.gov/3317057/" },
      { text: "Lewis JD, Chuai S, Nessel L, et al. Inflamm Bowel Dis. 2008;14(12):1660-1666." },
    ],
  },
];

export default calcs;
