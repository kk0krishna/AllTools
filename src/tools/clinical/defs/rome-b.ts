/** Rome IV criteria, part two: oesophageal, bowel, gallbladder, pancreatic and infant disorders. */
import { heading, pick, sum, yes } from "../kit";
import type { Calc, Outcome, Values } from "../types";

const NOT_MET = "A needed feature is missing or not yet confirmed, so this label does not fit as things stand. Another disorder may fit better.";
const ALARM = "Check for alarm features before settling on this label.";

const allYes = (values: Values, ids: readonly string[]): boolean => ids.every((id) => values[id] === 1);

function decide(isMet: boolean, label: string, detail: string, rows?: [string, string][]): Outcome {
  return isMet
    ? { value: "Met", tone: "info", verdict: `Rome IV criteria for ${label} are met`, detail, rows }
    : { value: "Not met", tone: "info", verdict: `Rome IV criteria for ${label} are not met`, detail: NOT_MET, rows };
}

const ref = (text: string, url?: string) => (url ? { text, url } : { text });
const AZIZ = ref("Aziz Q, Fass R, Gyawali CP, et al. Functional esophageal disorders. Gastroenterology. 2016;150(6):1368-1379.", "https://pubmed.ncbi.nlm.nih.gov/27144625/");
const STANGHELLINI = ref("Stanghellini V, Chan FKL, Hasler WL, et al. Gastroduodenal disorders. Gastroenterology. 2016;150(6):1380-1392.", "https://pubmed.ncbi.nlm.nih.gov/27147122/");
const COTTON = ref("Cotton PB, Elta GH, Carter CR, et al. Gallbladder and sphincter of Oddi disorders. Gastroenterology. 2016;150(6):1420-1429.", "https://pubmed.ncbi.nlm.nih.gov/27144629/");
const RAO = ref("Rao SS, Bharucha AE, Chiarioni G, et al. Functional anorectal disorders. Gastroenterology. 2016;150(6):1430-1442.", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5035713/");
const LACY = ref("Lacy BE, Mearin F, Chang L, et al. Bowel disorders. Gastroenterology. 2016;150(6):1393-1407.");
const BENNINGA = ref("Benninga MA, Faure C, Hyman PE, et al. Childhood functional gastrointestinal disorders: neonate/toddler. Gastroenterology. 2016;150(6):1443-1455.");
const DROSSMAN = ref("Drossman DA. Functional gastrointestinal disorders: history, pathophysiology, clinical features and Rome IV. Gastroenterology. 2016;150(6):1262-1279.", "https://pubmed.ncbi.nlm.nih.gov/27144617/");

const IBS_SUBTYPES = ["IBS-C (constipation predominant)", "IBS-D (diarrhoea predominant)", "IBS-M (mixed bowel habits)", "IBS-U (unclassified)"] as const;

const calcs: Calc[] = [
  {
    slug: "rome-iv-functional-chest-pain",
    name: "Rome IV Criteria: Functional Chest Pain",
    description: "Checks whether recurrent unexplained retrosternal pain fits functional chest pain, once cardiac and oesophageal causes are excluded.",
    category: "gastroenterology",
    alsoIn: ["cardiology", "medicine"],
    keywords: ["functional chest pain", "non-cardiac chest pain", "esophageal chest pain", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago, at least weekly" }),
      yes("one", "Pain or discomfort behind the breastbone, with cardiac causes ruled out"),
      yes("two", "No heartburn, dysphagia or other oesophageal symptoms"),
      yes("three", "Reflux disease and eosinophilic oesophagitis excluded as the cause"),
      yes("four", "No major oesophageal motility disorder", 1, { hint: "Achalasia, outflow obstruction, spasm, jackhammer oesophagus, absent peristalsis" }),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four"]), "functional chest pain", "Neuromodulators such as tricyclics, SSRIs, SNRIs or trazodone, and behavioural therapy, are the usual options."),
    guide: {
      use: "Use it for recurrent chest pain of at least 6 months after the heart has been cleared and the oesophagus work-up is non-diagnostic.",
      method: ["All four items must be present."],
      cautions: [ALARM + " Possible cardiac ischaemia must always be excluded first.", "A trial of high-dose PPI, reflux monitoring, biopsies for EoE and manometry are the usual steps.", "Anxiety and depression are common."],
    },
    references: [AZIZ],
  },
  {
    slug: "rome-iv-functional-constipation",
    name: "Rome IV Criteria: Functional Constipation (Adult)",
    description: "Counts constipation features in an adult and checks the Rome IV rule for functional constipation, with IBS excluded.",
    category: "gastroenterology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["functional constipation", "chronic idiopathic constipation", "bristol stool", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Two or more features needed", { hint: "Over the last 3 months, with onset 6 or more months ago. Items 1 to 5 apply to over a quarter of bowel movements." }),
      yes("strain", "Straining"),
      yes("lumpy", "Lumpy or hard stool", 1, { hint: "Bristol type 1 or 2" }),
      yes("evacuation", "Feeling of incomplete emptying"),
      yes("blockage", "Feeling of anorectal blockage"),
      yes("manual", "Hand manoeuvres to help passing stool", 1, { hint: "For example digital evacuation or pelvic floor support" }),
      yes("spontaneous", "Fewer than 3 unaided bowel movements a week"),
      heading("Both must be present"),
      yes("laxative", "Loose stool is rare unless laxatives are used"),
      yes("ibs", "Rome IV criteria for IBS are not met"),
    ],
    compute: (v) => {
      const count = sum(v, ["strain", "lumpy", "evacuation", "blockage", "manual", "spontaneous"]);
      const isMet = count >= 2 && v.laxative === 1 && v.ibs === 1;
      return decide(isMet, "functional constipation", "Fibre, osmotic and stimulant laxatives, secretagogues and prucalopride are the usual ladder. Judge symptoms off laxatives.", [["Features present", `${count} of 6`]]);
    },
    guide: {
      use: "Use it for adults with constipation lasting 3 months or more, with onset at least 6 months ago.",
      method: ["Two or more of the six features.", "Loose stools rarely occur without laxatives.", "IBS criteria are not met."],
      cautions: [ALARM, "Secondary causes such as opioids, obstruction and systemic illness must be considered.", "Pain with constipation suggests IBS-C."],
    },
    references: [DROSSMAN],
  },
  {
    slug: "rome-iv-functional-defecation-disorders",
    name: "Rome IV Criteria: Functional Defecation Disorders",
    description: "Checks for a defecation disorder in constipation, and sorts it into inadequate propulsion or dyssynergic defecation.",
    category: "gastroenterology",
    alsoIn: ["physiology", "surgery", "medicine"],
    keywords: ["dyssynergic defecation", "defecation disorder", "balloon expulsion", "anorectal manometry", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Meets criteria for functional constipation and/or IBS with constipation"),
      yes("two", "Impaired evacuation on 2 of 3 tests", 1, { hint: "Balloon expulsion, anorectal manometry or surface EMG pattern, and imaging of evacuation" }),
      heading("Subtype", { hint: "Shown once the main criteria are met", when: (v) => v.one === 1 && v.two === 1 }),
      yes("four", "Weak propulsive force on manometry, with or without sphincter or pelvic floor contraction", 1, { when: (v) => v.one === 1 && v.two === 1 }),
      yes("six", "Pelvic floor contracts during straining despite adequate propulsion", 1, { when: (v) => v.one === 1 && v.two === 1 }),
    ],
    compute: (v) => {
      if (!(v.one === 1 && v.two === 1)) return decide(false, "a functional defecation disorder", "");
      const rows: [string, string][] = [
        ["Inadequate defecatory propulsion", v.four === 1 ? "Met" : "Not met"],
        ["Dyssynergic defecation", v.six === 1 ? "Met" : "Not met"],
      ];
      return decide(true, "a functional defecation disorder", "Anorectal biofeedback is the main treatment, alongside treatment of the underlying constipation.", rows);
    },
    guide: {
      use: "Use it when constipation is suspected to come from disordered evacuation, after secondary causes and colorectal screening are dealt with.",
      method: ["Constipation criteria met, plus two abnormal evacuation tests.", "Inadequate propulsion or dyssynergia are then separated by manometry or EMG."],
      cautions: ["Normal volunteers can show dyssynergic patterns on manometry, so more than one abnormal test is needed.", "A normal balloon test does not exclude the disorder.", "Test conditions often fail to reproduce a private setting."],
    },
    references: [RAO],
  },
  {
    slug: "rome-iv-functional-diarrhea",
    name: "Rome IV Criteria: Functional Diarrhea (Adult)",
    description: "Checks for chronic loose stools without prominent pain or bloating, in adults with no other cause found.",
    category: "gastroenterology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["functional diarrhea", "chronic diarrhoea", "bristol stool", "ibs-d", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("stools", "Loose or watery stool in over a quarter of motions, without main pain or bloating"),
      yes("ibs", "Criteria for IBS with diarrhoea are not met"),
    ],
    compute: (v) => decide(allYes(v, ["stools", "ibs"]), "functional diarrhoea", "Diet changes, fibre, loperamide, bile acid binders and other agents are used, mostly on limited evidence."),
    guide: {
      use: "Use it for adults with chronic diarrhoea of over 6 months and no systemic cause.",
      method: ["Both items must be present.", "Diarrhoea means Bristol type 6 or 7 stool, judged off bowel-altering medicines."],
      cautions: [ALARM + " Nocturnal diarrhoea, recent antibiotics, high volume and fever call for a work-up.", "Take colonic biopsies for microscopic colitis during colonoscopy, even if the mucosa looks normal.", "Pain suggests IBS-D."],
    },
    references: [LACY],
  },
  {
    slug: "rome-iv-functional-dyspepsia",
    name: "Rome IV Criteria: Functional Dyspepsia (Adult)",
    description: "Checks for functional dyspepsia in adults and sorts it into postprandial distress and epigastric pain syndromes.",
    category: "gastroenterology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["functional dyspepsia", "postprandial distress", "epigastric pain syndrome", "early satiation", "rome iv"],
    kind: "criteria",
    fields: [
      heading("At least one symptom", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("fullness", "Troublesome fullness after meals"),
      yes("satiation", "Troublesome early satiety"),
      yes("pain", "Troublesome epigastric pain"),
      yes("burning", "Troublesome epigastric burning"),
      heading("Also required"),
      yes("ruleout", "No organic, systemic, metabolic or structural cause found", 1, { hint: "Including a normal upper endoscopy" }),
      heading("Subtype", { hint: "Shown once the main criteria are met", when: (v) => sum(v, ["fullness", "satiation", "pain", "burning"]) >= 1 && v.ruleout === 1 }),
      yes("day3", "Fullness or early satiety on 3 or more days a week", 1, { when: (v) => sum(v, ["fullness", "satiation", "pain", "burning"]) >= 1 && v.ruleout === 1 }),
      yes("day1", "Epigastric pain or burning on 1 or more days a week", 1, { when: (v) => sum(v, ["fullness", "satiation", "pain", "burning"]) >= 1 && v.ruleout === 1 }),
    ],
    compute: (v) => {
      const met = sum(v, ["fullness", "satiation", "pain", "burning"]) >= 1 && v.ruleout === 1;
      if (!met) return decide(false, "functional dyspepsia", "");
      const rows: [string, string][] = [
        ["Postprandial distress syndrome", v.day3 === 1 && (v.fullness === 1 || v.satiation === 1) ? "Met" : "Not met"],
        ["Epigastric pain syndrome", v.day1 === 1 && (v.pain === 1 || v.burning === 1) ? "Met" : "Not met"],
      ];
      return decide(true, "functional dyspepsia", "Both subtypes can coexist. Treat H. pylori if present. Prokinetics, PPIs and neuromodulators are chosen by subtype.", rows);
    },
    guide: {
      use: "Use it for adults with recurrent upper abdominal symptoms of 6 months or more after endoscopy and H. pylori testing.",
      method: ["At least one of four symptoms, and no structural or systemic explanation.", "Postprandial distress: fullness or early satiety on 3 or more days a week.", "Epigastric pain syndrome: epigastric pain or burning on 1 or more days a week."],
      cautions: [ALARM, "Without endoscopy, the picture is called uninvestigated dyspepsia.", "The subtype also needs a matching symptom, so a day-count answer alone is not enough here."],
    },
    references: [DROSSMAN],
  },
  {
    slug: "rome-iv-functional-dysphagia",
    name: "Rome IV Criteria: Functional Dysphagia",
    description: "Checks whether a sense of food or fluid passing abnormally fits functional dysphagia, with structural and motility causes excluded.",
    category: "gastroenterology",
    alsoIn: ["ent", "medicine", "physiology"],
    keywords: ["functional dysphagia", "swallowing", "oesophageal", "eosinophilic esophagitis", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago, at least weekly" }),
      yes("one", "Food or liquid seems to stick, lodge or pass abnormally in the oesophagus"),
      yes("two", "No mucosal or structural abnormality explains it"),
      yes("three", "Reflux disease and eosinophilic oesophagitis excluded as the cause"),
      yes("four", "No major oesophageal motility disorder", 1, { hint: "Achalasia, outflow obstruction, spasm, jackhammer oesophagus, absent peristalsis" }),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four"]), "functional dysphagia", "Options include dilation for a subtle ring, PPI if reflux complicates, and neuromodulators."),
    guide: {
      use: "Use it for dysphagia of 6 months or more once oropharyngeal, structural, reflux, EoE and major motility causes are excluded.",
      method: ["All four items must be present."],
      cautions: [ALARM + " Painful swallowing, sore throat, reflux symptoms, anaemia and weight loss need further study.", "Minor or borderline motility findings are still compatible with the label.", "Endoscopy with biopsies, a PPI trial and manometry are usually needed."],
    },
    references: [AZIZ],
  },
  {
    slug: "rome-iv-functional-gallbladder-disorder",
    name: "Rome IV Criteria: Functional Gallbladder Disorder",
    description: "Checks biliary-type pain with the gallbladder in place and no stones or structural disease.",
    category: "gastroenterology",
    alsoIn: ["surgery", "medicine", "radiology"],
    keywords: ["functional gallbladder disorder", "biliary dyskinesia", "gallbladder ejection fraction", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Both must be present"),
      yes("one", "Pain meets the biliary pain criteria"),
      yes("two", "No gallstones or other structural disease"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two"]), "functional gallbladder disorder", "Supportive findings are a low gallbladder ejection fraction and normal liver tests and pancreatic enzymes. Reassurance often suffices."),
    guide: {
      use: "Use it for typical biliary-type pain in a patient who still has a gallbladder, with no stones or sludge.",
      method: ["Both items must be present."],
      cautions: ["Not for atypical pain, visible stones or sludge, or unexplained duct dilation or abnormal liver tests.", "Repeated attacks should prompt a search for microlithiasis.", "Cholecystectomy for a low ejection fraction lacks trial evidence."],
    },
    references: [COTTON],
  },
  {
    slug: "rome-iv-pancreatic-sphincter-of-oddi-disorder",
    name: "Rome IV Criteria: Functional Pancreatic Sphincter of Oddi Disorder",
    description: "Checks for the rare pancreatic sphincter of Oddi disorder behind recurrent pancreatitis, after other causes are excluded.",
    category: "gastroenterology",
    alsoIn: ["surgery", "physiology", "medicine"],
    keywords: ["pancreatic sphincter of oddi", "recurrent pancreatitis", "sod", "manometry", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present"),
      yes("one", "Documented recurrent pancreatitis", 1, { hint: "Typical pain with amylase or lipase over 3 times normal, or imaging evidence" }),
      yes("two", "Other causes of pancreatitis excluded"),
      yes("three", "Endoscopic ultrasound is negative"),
      yes("four", "Sphincter manometry is abnormal"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four"]), "pancreatic sphincter of Oddi disorder", "A biliary sphincterotomy is usually enough and has a lower procedural risk than a dual cut."),
    guide: {
      use: "Use it for recurrent, documented pancreatitis once the common causes have been excluded.",
      method: ["All four items must be present."],
      cautions: ["Not for pain without objective pancreatitis, a single idiopathic episode, gallstones or sludge, or pancreatitis-causing drugs.", "If the criteria fail, consider genetic causes and hidden alcohol or opioid use.", "The benefit of pancreatic sphincterotomy is unclear."],
    },
    references: [COTTON],
  },
  {
    slug: "rome-iv-infant-colic",
    name: "Rome IV Criteria: Infant Colic",
    description: "Checks whether unexplained, prolonged crying in an infant under 5 months fits infant colic.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "community-medicine"],
    keywords: ["infant colic", "crying", "baby", "neonate", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present"),
      yes("one", "Infant under 5 months when symptoms begin and end"),
      yes("two", "Repeated, long spells of crying or fussing without cause that caregivers cannot stop"),
      yes("three", "No failure to thrive, fever or illness"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "infant colic", "Support the family, and suggest soothing methods. Crying usually peaks at 4 to 6 weeks and settles by 3 to 4 months."),
    guide: {
      use: "Use it for a well infant with prolonged, unexplained crying, based on history and examination.",
      method: ["All three items must be present."],
      cautions: [ALARM + " These include a high-pitched cry, symptoms after 4 months, poor growth, fever, vomiting, blood in stool and abnormal examination.", "The older rule of three (3 hours, 3 days, 3 weeks) is too strict.", "Caregiver exhaustion is a risk for shaking injury, so ask about support."],
    },
    references: [BENNINGA],
  },
  {
    slug: "rome-iv-infant-dyschezia",
    name: "Rome IV Criteria: Infant Dyschezia",
    description: "Checks whether straining and crying before passing soft stool in a healthy infant under 9 months is dyschezia.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "physiology"],
    keywords: ["infant dyschezia", "straining", "baby stool", "neonate", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Infant under 9 months" }),
      yes("one", "At least 10 minutes of straining and crying before passing soft stool, or failing to"),
      yes("two", "No other health problems"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two"]), "infant dyschezia", "It settles on its own in weeks as the baby learns to relax the pelvic floor. Avoid rectal stimulation and laxatives."),
    guide: {
      use: "Use it for a thriving infant under 9 months who strains and cries before soft stools.",
      method: ["Both items must be present."],
      cautions: [ALARM + " Constipation, poor growth, blood in stool, vomiting, distension and fever point elsewhere.", "Stools are soft and passed normally, so these infants are not constipated."],
    },
    references: [BENNINGA],
  },
  {
    slug: "rome-iv-infant-functional-constipation",
    name: "Rome IV Criteria: Infant and Toddler Functional Constipation",
    description: "Counts constipation features in a child under 4, with extra items for toilet-trained children.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "community-medicine"],
    keywords: ["infant constipation", "toddler constipation", "functional constipation", "paediatric", "pediatric", "rome iv"],
    kind: "criteria",
    fields: [
      yes("trained", "The child is toilet-trained"),
      heading("Two or more features needed", { hint: "For at least 1 month, in a child under 4" }),
      yes("one", "Two or fewer bowel movements a week"),
      yes("two", "Signs of holding back stool"),
      yes("three", "Painful or hard stools"),
      yes("four", "Very wide stools"),
      yes("five", "Large faecal mass in the rectum"),
      yes("six", "At least one soiling episode a week since toilet skills were learned", 1, { optional: true, when: (v) => v.trained === 1 }),
      yes("seven", "Very wide stools that can block the toilet", 1, { optional: true, when: (v) => v.trained === 1 }),
    ],
    compute: (v) => {
      const count = sum(v, ["one", "two", "three", "four", "five", "six", "seven"]);
      return decide(count >= 2, "infant functional constipation", "Disimpact if needed, then use a maintenance regimen. Treatment often runs months to years. A dairy trial may help some infants.", [["Features present", String(count)]]);
    },
    guide: {
      use: "Use it for infants and toddlers under 4 with at least a month of constipation symptoms.",
      method: ["Count the features present.", "Two or more meets the definition. The last two items count only in toilet-trained children."],
      cautions: [ALARM + " Onset in the first month, late meconium, ribbon stools, blood without fissure, poor growth, fever, bilious vomiting and spinal or anal abnormalities need more tests.", "Organic disease is more likely under 6 months.", "Breastfed infants may stool rarely, so avoid overdiagnosis."],
    },
    references: [BENNINGA],
  },
  {
    slug: "rome-iv-infant-functional-diarrhea",
    name: "Rome IV Criteria: Infant and Toddler Functional Diarrhea",
    description: "Checks for toddler's diarrhoea: painless, daily loose stools in a thriving child aged 6 to 60 months.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "community-medicine"],
    keywords: ["toddler diarrhoea", "functional diarrhea", "chronic nonspecific diarrhea", "infant", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present"),
      yes("one", "Daily, painless passage of 4 or more large, unformed stools"),
      yes("two", "Lasting over 4 weeks"),
      yes("three", "Started between 6 and 60 months of age"),
      yes("four", "Growing normally when calorie intake is adequate"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four"]), "infant functional diarrhoea", "Reassure, reduce fructose, sorbitol and sugary drinks, and normalise fat intake. It resolves by school age."),
    guide: {
      use: "Use it for an otherwise well infant or pre-schooler with chronic, painless loose stools.",
      method: ["All four items must be present."],
      cautions: [ALARM + " Weight loss, poor growth, pain, blood, vomiting, fever and respiratory symptoms need other diagnoses considered.", "Mucus and undigested food in the stool are not meaningful.", "Avoid restrictive diets."],
    },
    references: [BENNINGA],
  },
  {
    slug: "rome-iv-infant-regurgitation",
    name: "Rome IV Criteria: Infant Regurgitation",
    description: "Checks whether frequent spitting up in a healthy infant of 3 weeks to 12 months fits infant regurgitation.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "community-medicine"],
    keywords: ["infant regurgitation", "spitting up", "reflux", "baby", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Both must be present", { hint: "Otherwise healthy infant aged 3 weeks to 12 months" }),
      yes("one", "Regurgitation twice a day or more, for 3 weeks or more"),
      yes("two", "None of: retching, vomited blood, aspiration, apnoea, poor growth, feeding trouble, abnormal posturing"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two"]), "infant regurgitation", "Reassure and support. Smaller, more frequent feeds, thickening and upright positioning may help. PPIs do not help."),
    guide: {
      use: "Use it for a thriving infant who regurgitates often but shows no complication.",
      method: ["Both items must be present."],
      cautions: [ALARM + " Onset before 3 weeks or after 6 months, bilious or forceful vomiting, respiratory symptoms, poor growth, blood and neurological signs suggest another diagnosis.", "Complications make it reflux disease instead."],
    },
    references: [BENNINGA],
  },
  {
    slug: "rome-iv-ibs",
    name: "Rome IV Criteria: Irritable Bowel Syndrome (IBS)",
    description: "Checks recurrent abdominal pain with altered bowel habit for IBS in adults, and gives the stool-based subtype.",
    category: "gastroenterology",
    alsoIn: ["medicine", "community-medicine", "psychiatry"],
    keywords: ["ibs", "irritable bowel syndrome", "ibs-c", "ibs-d", "bristol stool", "rome iv"],
    kind: "criteria",
    fields: [
      yes("pain", "Recurrent abdominal pain on average at least 1 day a week over the last 3 months", 1, { hint: "Required. Symptoms began at least 6 months ago." }),
      heading("Two or more must go with the pain"),
      yes("related", "Pain related to defecation", 1, { hint: "Gets worse or better after a bowel movement" }),
      yes("frequency", "Linked to a change in stool frequency"),
      yes("form", "Linked to a change in stool form"),
      pick(
        "subtype",
        "Stool pattern",
        [
          [">25% hard stools (Bristol 1-2) and <25% loose", 0],
          [">25% loose stools (Bristol 6-7) and <25% hard", 1],
          [">25% hard and >25% loose", 2],
          ["Neither pattern fits clearly", 3],
        ],
        { initial: 3, hint: "Judged on days with an abnormal stool, off bowel medicines", when: (v) => v.pain === 1 && sum(v, ["related", "frequency", "form"]) >= 2 },
      ),
    ],
    compute: (v) => {
      const count = sum(v, ["related", "frequency", "form"]);
      const isMet = v.pain === 1 && count >= 2;
      const rows: [string, string][] = [["Stool-linked features", `${count} of 3`]];
      if (isMet && v.subtype !== undefined) rows.push(["Subtype", IBS_SUBTYPES[v.subtype]]);
      return decide(isMet, "IBS", "A positive symptom diagnosis. Management follows the most bothersome symptoms and the subtype.", rows);
    },
    guide: {
      use: "Use it for adults with chronic abdominal pain and altered bowel habit, after alarm features are checked.",
      method: ["Abdominal pain at least 1 day a week on average over 3 months, with onset 6 months ago.", "Plus two or more of: related to defecation, change in stool frequency, change in stool form.", "Subtype from the Bristol stool forms on days with an abnormal stool."],
      cautions: [ALARM, "Pain should not occur only with periods in women.", "Painless bowel change is not IBS: consider functional constipation or diarrhoea.", "Subtypes can only be set when off medicines that alter bowel habit, and they shift over time."],
    },
    references: [ref("Drossman DA, Hasler WL. Rome IV: functional GI disorders: disorders of gut-brain interaction. Gastroenterology. 2016;150(6):1257-1261.", "https://pubmed.ncbi.nlm.nih.gov/27147121/"), LACY],
  },
  {
    slug: "rome-iv-proctalgia-fugax",
    name: "Rome IV Criteria: Proctalgia Fugax",
    description: "Checks whether brief, sudden rectal pain unrelated to defecation, with pain-free gaps, fits proctalgia fugax.",
    category: "gastroenterology",
    alsoIn: ["surgery", "medicine"],
    keywords: ["proctalgia fugax", "rectal pain", "anorectal pain", "functional", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present"),
      yes("one", "Repeated bouts of rectal pain not tied to defecation"),
      yes("two", "Bouts last seconds to minutes, never over 30 minutes"),
      yes("three", "No anorectal pain between bouts"),
      yes("four", "Other causes excluded", 1, { hint: "IBD, abscess, fissure, thrombosed haemorrhoids, prostatitis, coccygodynia, major pelvic floor change" }),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four"]), "proctalgia fugax", "Attacks are brief and infrequent, so reassurance is often enough. Inhaled salbutamol shortened longer episodes in a trial."),
    guide: {
      use: "Use it for sudden, severe rectal pain lasting seconds to minutes, once structural causes are excluded.",
      method: ["All four items must be present."],
      cautions: ["Pain over 30 minutes points to levator ani syndrome.", "Examination between attacks should be normal, without tenderness on traction.", "Look for structural disease first. Inflammatory markers help if infection or IBD is possible."],
    },
    references: [RAO],
  },
  {
    slug: "rome-iv-reflux-hypersensitivity",
    name: "Rome IV Criteria: Reflux Hypersensitivity",
    description: "Checks for heartburn or chest pain triggered by reflux events despite normal acid exposure on monitoring.",
    category: "gastroenterology",
    alsoIn: ["medicine", "physiology"],
    keywords: ["reflux hypersensitivity", "heartburn", "ph-impedance", "functional esophageal", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago, at least twice a week" }),
      yes("one", "Retrosternal symptoms such as heartburn or chest pain"),
      yes("two", "Normal endoscopy, and eosinophilic oesophagitis not the cause"),
      yes("three", "No major oesophageal motility disorder", 1, { hint: "Achalasia, outflow obstruction, spasm, jackhammer oesophagus, absent peristalsis" }),
      yes("four", "Symptoms triggered by reflux events despite normal acid exposure", 1, { hint: "On pH or pH-impedance monitoring. Response to acid suppression does not exclude it." }),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four"]), "reflux hypersensitivity", "PPIs or high-dose H2 blockers may help, as may neuromodulators."),
    guide: {
      use: "Use it for 6 months or more of retrosternal symptoms with a normal acid load but a clear symptom-reflux link.",
      method: ["All four items must be present."],
      cautions: [ALARM, "The diagnosis rests on ambulatory pH or pH-impedance results.", "Manometry can reveal a motility disorder that explains or coexists with the symptoms."],
    },
    references: [AZIZ],
  },
  {
    slug: "rome-iv-rumination-syndrome",
    name: "Rome IV Criteria: Rumination Syndrome (Adult)",
    description: "Checks whether effortless regurgitation of recent food with re-chewing or spitting fits adult rumination syndrome.",
    category: "gastroenterology",
    alsoIn: ["psychiatry", "physiology", "medicine"],
    keywords: ["rumination syndrome", "regurgitation", "re-chewing", "bulimia", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Both must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Persistent or repeated regurgitation of recent food into the mouth, then spat out or re-chewed and swallowed"),
      yes("two", "Regurgitation does not follow retching"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two"]), "rumination syndrome", "Diaphragmatic breathing is the main treatment. Baclofen or a low-dose tricyclic are used at times."),
    guide: {
      use: "Use it for adults who regurgitate recent food without effort for at least 6 months.",
      method: ["Both items must be present."],
      cautions: [ALARM + " Heartburn, dysphagia, bleeding, anaemia and weight loss need their own work-up.", "Bulimia nervosa can coexist.", "Impedance with high-resolution manometry can confirm the diagnosis."],
    },
    references: [STANGHELLINI],
  },
  {
    slug: "rome-iv-unspecified-functional-bowel-disorder",
    name: "Rome IV Criteria: Unspecified Functional Bowel Disorder",
    description: "Checks bowel symptoms with no organic cause that fit none of IBS, functional constipation, diarrhoea or bloating.",
    category: "gastroenterology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["unspecified functional bowel disorder", "functional bowel", "bowel symptoms", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("unspecified", "Bowel symptoms with no organic cause, not meeting criteria for IBS or the other functional bowel disorders"),
    ],
    compute: (v) => decide(v.unspecified === 1, "an unspecified functional bowel disorder", "No treatment has been studied for this group. Follow the patient, as symptoms may later fit a specific disorder."),
    guide: {
      use: "Use it last, after the IBS, constipation, diarrhoea and bloating criteria have been checked and found not to fit.",
      method: ["One item: bowel symptoms without an organic cause that fit no other functional bowel disorder."],
      cautions: [ALARM, "Re-check the other criteria as symptoms evolve."],
    },
    references: [LACY],
  },
];

export default calcs;
