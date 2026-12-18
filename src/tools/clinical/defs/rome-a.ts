/** Rome IV criteria, part one: upper gut, liver and bile, child disorders and anorectal pain. */
import { heading, sum, yes } from "../kit";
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
const KEEFER = ref("Keefer L, Drossman DA, Guthrie E, et al. Centrally mediated disorders of gastrointestinal pain. Gastroenterology. 2016;150(6):1408-1419.", "https://pubmed.ncbi.nlm.nih.gov/27144628/");
const RAO = ref("Rao SS, Bharucha AE, Chiarioni G, et al. Functional anorectal disorders. Gastroenterology. 2016;150(6):1430-1442.", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5035713/");
const HYAMS = ref("Hyams JS, Di Lorenzo C, Saps M, et al. Functional disorders: children and adolescents. Gastroenterology. 2016;150(6):1456-1468.");

const calcs: Calc[] = [
  {
    slug: "rome-iv-functional-heartburn",
    name: "Rome IV Criteria: Functional Heartburn",
    description: "Checks whether burning chest discomfort that does not respond to acid suppression fits functional heartburn, for adults.",
    category: "gastroenterology",
    alsoIn: ["medicine", "physiology"],
    keywords: ["functional heartburn", "rome iv", "refractory heartburn", "ppi non-response", "esophageal"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago, at least twice a week" }),
      yes("one", "Burning pain or discomfort behind the breastbone"),
      yes("two", "No relief on well-optimised acid suppression"),
      yes("three", "Reflux disease and eosinophilic oesophagitis ruled out", 1, { hint: "No abnormal acid exposure or symptom-reflux link on testing" }),
      yes("four", "No major oesophageal motility disorder", 1, { hint: "Such as achalasia, outflow obstruction, spasm, jackhammer oesophagus or absent peristalsis" }),
    ],
    compute: (v) =>
      decide(allYes(v, ["one", "two", "three", "four"]), "functional heartburn", "Symptoms are best explained as functional. Treatment usually targets pain signalling rather than acid."),
    guide: {
      use: "Use it for persistent retrosternal burning that has not settled on proper acid suppression, after cardiac and structural causes are excluded.",
      method: ["All four features must be present.", "Symptoms must have run for 3 months, starting at least 6 months ago, at least twice a week."],
      cautions: [ALARM + " Chest pain that could be cardiac, dysphagia, anaemia, weight loss and persistent vomiting all need their own work-up.", "Reflux monitoring and manometry are usually needed to confirm the last two items."],
    },
    references: [AZIZ],
  },
  {
    slug: "rome-iv-belching-disorders",
    name: "Rome IV Criteria: Belching Disorders",
    description: "Checks for excessive supragastric or gastric belching in adults with bothersome belching.",
    category: "gastroenterology",
    alsoIn: ["medicine", "physiology"],
    keywords: ["belching", "supragastric belching", "gastric belching", "eructation", "rome iv"],
    kind: "criteria",
    fields: [
      heading("At least one must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Troublesome belching from the oesophagus, over 3 days a week", 1, { hint: "Bad enough to disrupt usual activities" }),
      yes("two", "Troublesome belching from the stomach, over 3 days a week", 1, { hint: "Bad enough to disrupt usual activities" }),
    ],
    compute: (v) => {
      const supragastric = v.one === 1;
      const gastric = v.two === 1;
      const rows: [string, string][] = [
        ["Supragastric belching", supragastric ? "Present" : "Not present"],
        ["Gastric belching", gastric ? "Present" : "Not present"],
      ];
      return decide(supragastric || gastric, "a belching disorder", "Impedance testing can separate the two types. Speech and behavioural therapy help the supragastric type.", rows);
    },
    guide: {
      use: "Use it for adults with frequent, bothersome belching for at least 6 months.",
      method: ["Either type counts: belching felt to come from the oesophagus (supragastric) or from the stomach (gastric).", "Each must occur more than 3 days a week and disturb usual activities."],
      cautions: [ALARM, "Belching often accompanies reflux disease, which should be considered separately.", "Gastric belching has no firm clinical marker. Supragastric belching is supported by seeing repeated belching."],
    },
    references: [STANGHELLINI],
  },
  {
    slug: "rome-iv-biliary-pain",
    name: "Rome IV Criteria: Biliary Pain and Its Functional Subtypes",
    description: "Checks typical biliary-type pain, then sorts it into functional gallbladder, sphincter of Oddi or biliary stenosis patterns.",
    category: "gastroenterology",
    alsoIn: ["surgery", "medicine", "radiology"],
    keywords: ["biliary pain", "functional gallbladder", "sphincter of oddi", "biliary stenosis", "post-cholecystectomy pain", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Pain in the upper middle or right upper abdomen, and all of these", { hint: "Step 1: does the pain fit the biliary pattern?" }),
      yes("one", "Pain builds to a steady level and lasts 30 minutes or more"),
      yes("two", "Episodes come at varying intervals, not every day"),
      yes("three", "Severe enough to stop activities or prompt an emergency visit"),
      yes("four", "Not clearly linked to bowel movements", 1, { hint: "Under 20% of the time" }),
      yes("five", "Not clearly eased by posture or acid suppression", 1, { hint: "Under 20% of the time" }),
      heading("Step 2: sort the pattern", { hint: "Shown once the pain meets the criteria", when: (v) => allYes(v, ["one", "two", "three", "four", "five"]) }),
      yes("gallbladder", "Gallbladder still in place", 1, { initial: undefined, when: (v) => allYes(v, ["one", "two", "three", "four", "five"]) }),
      yes("structural", "Gallstones, sludge or other structural disease found", 1, {
        initial: undefined,
        when: (v) => allYes(v, ["one", "two", "three", "four", "five"]) && v.gallbladder === 1,
      }),
      yes("enzymes", "Liver enzymes rise during painful episodes", 1, {
        initial: undefined,
        when: (v) => allYes(v, ["one", "two", "three", "four", "five"]) && v.gallbladder === 0,
      }),
      yes("dilated", "Bile duct is dilated for a reason other than opioids", 1, {
        initial: undefined,
        when: (v) => allYes(v, ["one", "two", "three", "four", "five"]) && v.gallbladder === 0,
      }),
    ],
    compute: (v) => {
      if (!allYes(v, ["one", "two", "three", "four", "five"])) return decide(false, "biliary pain", "");
      const subtype =
        v.gallbladder === 1
          ? v.structural === 1
            ? "Structural disease present: not a functional disorder"
            : "Functional gallbladder disorder"
          : v.enzymes === 1 && v.dilated === 1
            ? "Biliary stenosis"
            : v.enzymes === 1 || v.dilated === 1
              ? "Functional biliary sphincter of Oddi disorder"
              : "Functional biliary-like pain";
      return decide(true, "biliary pain", "Supportive features are nausea, vomiting, pain to the back or right shoulder blade, and waking at night.", [["Pattern", subtype]]);
    },
    guide: {
      use: "Use it for adults with episodic upper abdominal pain of a biliary kind, once ultrasound and blood tests have excluded an obvious cause.",
      method: [
        "Step 1: all five pain features must be present.",
        "Gallbladder present: no stones or structural disease gives functional gallbladder disorder.",
        "Gallbladder absent: raised liver enzymes plus a dilated duct gives biliary stenosis; one of the two gives sphincter of Oddi disorder; neither gives functional biliary-like pain.",
      ],
      cautions: [
        "Chronic opioid use can dilate the duct and cause hyperalgesia, so judge the duct findings with care.",
        "Liver enzymes should be measured during an episode, not between them.",
        "Pain that does not fit the pattern points to dyspepsia or IBS rather than a biliary cause.",
      ],
    },
    references: [COTTON],
  },
  {
    slug: "rome-iv-cannabinoid-hyperemesis",
    name: "Rome IV Criteria: Cannabinoid Hyperemesis Syndrome (CHS)",
    description: "Checks whether recurrent stereotyped vomiting after long cannabis use fits cannabinoid hyperemesis in adults.",
    category: "gastroenterology",
    alsoIn: ["psychiatry", "forensic-medicine", "pharmacology"],
    keywords: ["cannabinoid hyperemesis", "chs", "cannabis", "cyclic vomiting", "hot showers", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Stereotyped vomiting episodes, like cyclic vomiting in onset, length and frequency"),
      yes("two", "Began after long-term, heavy cannabis use"),
      yes("three", "Vomiting settles after cannabis is stopped for a sustained period"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "cannabinoid hyperemesis", "Lasting cessation of cannabis is the main treatment. Hot bathing for relief is a common clue."),
    guide: {
      use: "Use it when a cyclic-vomiting picture occurs in a long-term cannabis user.",
      method: ["All three features must be present for the last 3 months, with onset 6 or more months ago.", "Relief is judged after cessation lasting at least the span of two or three typical episodes."],
      cautions: [ALARM, "Organic, systemic and metabolic causes must be excluded first. A drug screen helps if use is denied.", "Cyclic vomiting syndrome continues after cannabis stops. CHS does not."],
    },
    references: [STANGHELLINI],
  },
  {
    slug: "rome-iv-caps",
    name: "Rome IV Criteria: Centrally Mediated Abdominal Pain Syndrome (CAPS)",
    description: "Checks for chronic abdominal pain that is only loosely tied to gut function, for adults after a structural work-up.",
    category: "gastroenterology",
    alsoIn: ["psychiatry", "medicine"],
    keywords: ["caps", "centrally mediated abdominal pain", "functional abdominal pain syndrome", "chronic abdominal pain", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Constant or almost constant abdominal pain"),
      yes("two", "Little or no link to eating, bowel movements or periods", 1, { hint: "Some gut dysfunction may coexist" }),
      yes("three", "Pain limits some part of daily life", 1, { hint: "Work, intimacy, leisure, family life or caring roles" }),
      yes("four", "The pain is genuine, not feigned"),
      yes("five", "No other gut disorder or medical condition explains the pain"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four", "five"]), "CAPS", "Treatment rests on a steady patient-clinician relationship, neuromodulators and psychological therapy."),
    guide: {
      use: "Use it for adults with long-standing, near-constant abdominal pain after structural and metabolic causes and other gut disorders have been excluded.",
      method: ["All five features must be present for the last 3 months, with onset 6 or more months ago."],
      cautions: [ALARM, "Pain tied to meals or bowel habit points to dyspepsia or IBS. A positive Carnett sign points to abdominal wall pain. Rising opioid doses suggest narcotic bowel syndrome.", "Mood and anxiety disorders are common, but no psychiatric profile is needed for the label."],
    },
    references: [KEEFER],
  },
  {
    slug: "rome-iv-child-abdominal-migraine",
    name: "Rome IV Criteria: Child Abdominal Migraine",
    description: "Checks whether paroxysmal, stereotyped bouts of severe abdominal pain in a child fit abdominal migraine.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "neurology"],
    keywords: ["abdominal migraine", "child", "paediatric", "pediatric", "recurrent abdominal pain", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "At least 2 episodes in the last 6 months" }),
      yes("one", "Sudden bouts of severe central or diffuse pain lasting an hour or more", 1, { hint: "The worst and most distressing symptom" }),
      yes("two", "Bouts are weeks to months apart"),
      yes("three", "Pain is disabling and stops normal activity"),
      yes("four", "Each child has a stereotyped pattern of bouts"),
      yes("five", "At least two accompanying features", 1, { hint: "Poor appetite, nausea, vomiting, headache, light sensitivity or pallor" }),
      yes("eleven", "No other medical condition fully explains the symptoms after proper assessment"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four", "five", "eleven"]), "child abdominal migraine", "A positive diagnosis, managed much like migraine headache with triggers, rest and, if bouts are frequent, preventive treatment."),
    guide: {
      use: "Use it for a child or teenager with periodic, severe, stereotyped abdominal pain and normal health in between.",
      method: ["All six items must be present.", "At least 2 episodes must have occurred over the last 6 months."],
      cautions: [ALARM + " These include night pain, bilious or persistent vomiting, blood loss, weight loss, poor growth, fever and a family history of IBD or coeliac disease.", "Mild baseline gut symptoms between bouts can reflect another gut-brain disorder."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-cyclic-vomiting",
    name: "Rome IV Criteria: Child Cyclic Vomiting Syndrome",
    description: "Checks whether repeated, stereotyped bouts of vomiting in a child fit cyclic vomiting syndrome.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "neurology"],
    keywords: ["cyclic vomiting", "child", "paediatric", "pediatric", "recurrent vomiting", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present"),
      yes("one", "Two or more bouts of unrelenting nausea with sudden vomiting in 6 months", 1, { hint: "Each lasting hours to days" }),
      yes("two", "Bouts look alike from one to the next"),
      yes("three", "Bouts are weeks to months apart, with full recovery in between"),
      yes("four", "No other condition explains the symptoms after proper assessment"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three", "four"]), "child cyclic vomiting syndrome", "Care is guided by age, frequency and impact. It combines supportive, abortive and preventive steps."),
    guide: {
      use: "Use it for a child with stereotyped vomiting bouts separated by well periods.",
      method: ["All four items must be present."],
      cautions: [ALARM + " Bilious vomiting, severe pain, neurological signs and altered mental state call for further tests.", "Consider metabolic tests in children under 2, or when bouts follow fasting or illness.", "Chronic cannabis use can cause a similar picture in teenagers."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-functional-abdominal-pain",
    name: "Rome IV Criteria: Child Functional Abdominal Pain",
    description: "Checks whether recurrent abdominal pain in a child fits functional abdominal pain once IBS, dyspepsia and abdominal migraine are set aside.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "community-medicine"],
    keywords: ["functional abdominal pain", "child", "recurrent abdominal pain", "paediatric", "pediatric", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "At least 4 times a month for 2 or more months" }),
      yes("one", "Episodic or constant abdominal pain not limited to meals or periods"),
      yes("two", "Criteria for IBS, dyspepsia or abdominal migraine are not met"),
      yes("three", "No other medical condition fully explains the pain after assessment"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "child functional abdominal pain", "Explain the diagnosis, reassure, and use a biopsychosocial approach. Endoscopy is not needed to make it."),
    guide: {
      use: "Use it for a child with chronic or recurrent abdominal pain who does not fit another pain-predominant gut disorder.",
      method: ["All three items must be present.", "Pain at least 4 times a month for at least 2 months."],
      cautions: [ALARM, "Pain linked to defecation suggests IBS. Upper abdominal pain with meals suggests dyspepsia. A positive Carnett sign suggests abdominal wall pain.", "Avoid telling the family the pain is imagined."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-functional-constipation",
    name: "Rome IV Criteria: Child Functional Constipation",
    description: "Counts constipation features in a child aged 4 or older to see whether Rome IV functional constipation is met.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "community-medicine"],
    keywords: ["functional constipation", "child", "paediatric", "pediatric", "encopresis", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Two or more features needed", { hint: "At least once a week for a month, with too few features for IBS" }),
      yes("one", "Two or fewer toilet bowel movements a week", 1, { hint: "Developmental age 4 or over" }),
      yes("two", "At least one episode of soiling a week"),
      yes("three", "Holding back stool, or retentive posturing"),
      yes("four", "Painful or hard stools"),
      yes("five", "Large faecal mass felt in the rectum"),
      yes("six", "Very wide stools that can block the toilet"),
    ],
    compute: (v) => {
      const count = sum(v, ["one", "two", "three", "four", "five", "six"]);
      return decide(count >= 2, "child functional constipation", "Treat impaction if present, then keep going with a laxative plan, toilet routine and fibre.", [["Features present", `${count} of 6`]]);
    },
    guide: {
      use: "Use it for a child aged 4 or older with at least a month of constipation symptoms.",
      method: ["Count the features present.", "Two or more, at least weekly for a month and with insufficient IBS criteria, meets the definition."],
      cautions: [ALARM + " Very early onset, late meconium, ribbon stools, blood without a fissure, failure to thrive and abnormal examination need more tests.", "Routine abdominal X-rays are not helpful for the diagnosis.", "A child with constipation can present with overflow soiling that looks like diarrhoea."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-functional-dyspepsia",
    name: "Rome IV Criteria: Child Functional Dyspepsia",
    description: "Checks functional dyspepsia in a child and flags the postprandial distress and epigastric pain subtypes.",
    category: "pediatrics",
    alsoIn: ["gastroenterology"],
    keywords: ["functional dyspepsia", "child", "paediatric", "pediatric", "epigastric pain syndrome", "postprandial distress", "rome iv"],
    kind: "criteria",
    fields: [
      heading("At least one symptom, and no other cause", { hint: "At least 4 days a month for 2 or more months" }),
      yes("one", "Fullness after meals"),
      yes("two", "Early satiety"),
      yes("three", "Upper abdominal pain or burning not tied to defecation"),
      yes("four", "No other medical condition fully explains the symptoms after assessment"),
      heading("Subtypes", { hint: "Shown once the main criteria are met", when: (v) => (v.one === 1 || v.two === 1 || v.three === 1) && v.four === 1 }),
      yes("five", "Troublesome fullness or early satiety that stops a regular meal", 1, { when: (v) => (v.one === 1 || v.two === 1 || v.three === 1) && v.four === 1 }),
      yes("six", "Troublesome pain or burning confined to the upper middle abdomen", 1, { hint: "Bad enough to interfere with activities", when: (v) => (v.one === 1 || v.two === 1 || v.three === 1) && v.four === 1 }),
      yes("seven", "Pain not widespread or elsewhere, and not eased by stool or wind", 1, { when: (v) => (v.one === 1 || v.two === 1 || v.three === 1) && v.four === 1 }),
    ],
    compute: (v) => {
      const met = (v.one === 1 || v.two === 1 || v.three === 1) && v.four === 1;
      if (!met) return decide(false, "child functional dyspepsia", "");
      const pds = v.five === 1;
      const eps = v.six === 1 && v.seven === 1;
      const rows: [string, string][] = [
        ["Postprandial distress syndrome", pds ? "Met" : "Not met"],
        ["Epigastric pain syndrome", eps ? "Met" : "Not met"],
      ];
      return decide(true, "child functional dyspepsia", "A positive diagnosis. Both subtypes can coexist. Routine H. pylori screening and endoscopy are not needed.", rows);
    },
    guide: {
      use: "Use it for a child or teenager with recurrent upper abdominal symptoms for at least 2 months.",
      method: ["Main criteria: at least one of the three symptoms, and no other explanation.", "Postprandial distress: troublesome fullness or early satiety.", "Epigastric pain: troublesome epigastric pain or burning that is localised and not relieved by stool or wind."],
      cautions: [ALARM, "The epigastric pain subtype is applied here as needing both pain items. Confirm against the Rome IV paper if the distinction matters.", "Reflux, gastroparesis, constipation and IBS often overlap."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-functional-nausea-vomiting",
    name: "Rome IV Criteria: Child Functional Nausea and Vomiting",
    description: "Checks for functional nausea, functional vomiting or both in a child or teenager.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "psychiatry"],
    keywords: ["functional nausea", "functional vomiting", "child", "paediatric", "pediatric", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Functional nausea: all needed", { hint: "For 2 or more months" }),
      yes("one", "Troublesome nausea, at least twice a week, mostly unrelated to meals"),
      yes("two", "Not reliably accompanied by vomiting"),
      yes("three", "No other condition explains the nausea after assessment"),
      heading("Functional vomiting: all needed", { hint: "For 2 or more months" }),
      yes("four", "On average at least one vomit a week"),
      yes("five", "No self-induced vomiting, eating disorder or rumination"),
      yes("six", "No other condition explains the vomiting after assessment"),
    ],
    compute: (v) => {
      const nausea = allYes(v, ["one", "two", "three"]);
      const vomiting = allYes(v, ["four", "five", "six"]);
      const rows: [string, string][] = [
        ["Functional nausea", nausea ? "Met" : "Not met"],
        ["Functional vomiting", vomiting ? "Met" : "Not met"],
      ];
      if (nausea && vomiting) return { value: "Both", tone: "info", verdict: "Criteria for functional nausea and functional vomiting are both met", detail: "The two often overlap. Support, CBT and treatment of anxiety or autonomic symptoms are the base.", rows };
      if (nausea) return { value: "Nausea", tone: "info", verdict: "Rome IV criteria for functional nausea are met", detail: "Pain is absent, which separates it from dyspepsia. Support and CBT are the base.", rows };
      if (vomiting) return { value: "Vomiting", tone: "info", verdict: "Rome IV criteria for functional vomiting are met", detail: "Rumination can be hard to tell apart. Support and CBT are the base.", rows };
      return { value: "Not met", tone: "info", verdict: "Neither set of Rome IV criteria is met", detail: NOT_MET, rows };
    },
    guide: {
      use: "Use it for a child or teenager with nausea unrelated to meals, or vomiting without an eating disorder, for at least 2 months.",
      method: ["Functional nausea needs all three nausea items.", "Functional vomiting needs all three vomiting items.", "Either, or both, may be reported."],
      cautions: [ALARM + " Early-morning or night vomiting, headache, visual change, blood or bile in vomit and severe pain need a further search.", "Severe vomiting warrants a search for CNS, obstructive and motility causes."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-ibs",
    name: "Rome IV Criteria: Child Irritable Bowel Syndrome (IBS)",
    description: "Checks whether abdominal pain tied to stool changes in a child fits Rome IV irritable bowel syndrome.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "community-medicine"],
    keywords: ["child ibs", "irritable bowel", "paediatric", "pediatric", "abdominal pain", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "For 2 or more months" }),
      yes("one", "Pain on 4 or more days a month, tied to stool", 1, { hint: "Linked to defecation, or to a change in stool frequency or form" }),
      yes("two", "In constipated children, the pain persists once constipation is treated", 1, { hint: "If the pain goes, it is functional constipation instead" }),
      yes("three", "No other medical condition fully explains the symptoms after assessment"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "child IBS", "A positive diagnosis. Subtype follows the main stool form on the Bristol scale."),
    guide: {
      use: "Use it for a child or teenager with pain related to bowel habit for at least 2 months.",
      method: ["All three items must be present.", "In constipation, treat first. Pain that goes away points to functional constipation."],
      cautions: [ALARM, "Most children with functional constipation report pain, so avoid repeated clean-outs before judging.", "Subtypes shift over time."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-nonretentive-fecal-incontinence",
    name: "Rome IV Criteria: Child Non-retentive Fecal Incontinence",
    description: "Checks whether soiling in a child aged 4 or over, without stool retention, fits non-retentive faecal incontinence.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "surgery"],
    keywords: ["fecal incontinence", "faecal incontinence", "encopresis", "non-retentive", "child", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "For at least a month, developmental age 4 or over" }),
      yes("one", "Passes stool in socially unsuitable places"),
      yes("two", "No sign of stool retention"),
      yes("three", "No other medical condition explains the incontinence after assessment"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "child non-retentive faecal incontinence", "Treatment combines education, behavioural work and, at times, loperamide or rectal emptying."),
    guide: {
      use: "Use it for a child with developmental age 4 or over who soils for at least a month without retained stool.",
      method: ["All three items must be present."],
      cautions: ["Alarm signs include sacral or spinal skin abnormalities, absent anal reflex, weak legs, urinary problems, blood, vomiting and distension. Image the spine if present.", "Overflow in constipation looks similar. Check for a loaded rectum.", "Laxative overuse can cause soiling."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-child-rumination",
    name: "Rome IV Criteria: Child Rumination Syndrome",
    description: "Checks whether effortless regurgitation after meals in a child or teenager fits rumination syndrome.",
    category: "pediatrics",
    alsoIn: ["gastroenterology", "psychiatry"],
    keywords: ["rumination", "child", "regurgitation", "paediatric", "pediatric", "eating disorder", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "For 2 or more months" }),
      yes("one", "Repeated regurgitation with re-chewing or spitting soon after meals, not during sleep"),
      yes("two", "No retching beforehand"),
      yes("three", "No other condition explains it after assessment, and an eating disorder is excluded"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "child rumination syndrome", "Diaphragmatic breathing, relaxation and biofeedback are the mainstays. Manometry with impedance can confirm it."),
    guide: {
      use: "Use it for a child or teenager who brings recent food back into the mouth without effort for at least 2 months.",
      method: ["All three items must be present."],
      cautions: [ALARM, "An eating disorder, especially bulimia, must be ruled out.", "Functional vomiting can be hard to tell apart from rumination."],
    },
    references: [HYAMS],
  },
  {
    slug: "rome-iv-cnvs",
    name: "Rome IV Criteria: Chronic Nausea Vomiting Syndrome (CNVS)",
    description: "Checks whether long-standing bothersome nausea or vomiting without an organic cause fits CNVS in adults.",
    category: "gastroenterology",
    alsoIn: ["medicine", "psychiatry"],
    keywords: ["cnvs", "chronic nausea", "chronic vomiting", "functional nausea", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Troublesome nausea at least 1 day a week, or vomiting at least weekly", 1, { hint: "Bad enough to disrupt usual activities" }),
      yes("two", "Self-induced vomiting, eating disorder, regurgitation and rumination excluded"),
      yes("three", "No organic, systemic or metabolic cause on routine tests, including upper endoscopy"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "CNVS", "Antiemetics, mirtazapine, tricyclics and behavioural therapy are options. Symptom-free gaps are not typical."),
    guide: {
      use: "Use it for adults with nausea, with or without vomiting, lasting 6 months or more.",
      method: ["All three items must be present.", "Nausea alone is enough."],
      cautions: [ALARM, "Symptoms of recent onset need a fuller work-up.", "Cyclic vomiting has symptom-free periods. CNVS does not."],
    },
    references: [STANGHELLINI],
  },
  {
    slug: "rome-iv-cyclic-vomiting-syndrome",
    name: "Rome IV Criteria: Cyclic Vomiting Syndrome (CVS) in Adults",
    description: "Checks whether stereotyped vomiting episodes with well intervals fit cyclic vomiting syndrome in adults.",
    category: "gastroenterology",
    alsoIn: ["neurology", "medicine"],
    keywords: ["cyclic vomiting syndrome", "cvs", "episodic vomiting", "migraine", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Stereotyped episodes with sudden onset, lasting under a week"),
      yes("two", "At least 3 episodes in the past year and 2 in the past 6 months, a week or more apart"),
      yes("three", "No vomiting between episodes, though milder symptoms may persist"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "cyclic vomiting syndrome", "Treat episodes early, and consider prevention with a tricyclic or other agent. A migraine history supports the diagnosis."),
    guide: {
      use: "Use it for adults with repeated, stereotyped vomiting bouts separated by symptom-free periods.",
      method: ["All three items must be present."],
      cautions: [ALARM, "Exclude organic, systemic and metabolic causes first.", "Cannabinoid hyperemesis can look the same and must be excluded."],
    },
    references: [STANGHELLINI],
  },
  {
    slug: "rome-iv-fecal-incontinence",
    name: "Rome IV Criteria: Fecal Incontinence",
    description: "Checks whether repeated uncontrolled passage of stool for 3 months meets the Rome IV definition of faecal incontinence.",
    category: "gastroenterology",
    alsoIn: ["surgery", "obstetrics", "medicine"],
    keywords: ["fecal incontinence", "faecal incontinence", "bowel leakage", "soiling", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Must be present", { hint: "For the last 3 months" }),
      yes("one", "Repeated uncontrolled passage of stool, developmental age 4 or over"),
    ],
    compute: (v) => decide(v.one === 1, "faecal incontinence", "Ask about warning urgency, stool type, frequency and impact, and about laxatives, surgery and childbirth."),
    guide: {
      use: "Use it for anyone with developmental age 4 or over who has had repeated soiling or loss of stool for 3 months.",
      method: ["One item: repeated, uncontrolled passage of stool for at least 3 months."],
      cautions: ["Clear mucus alone, isolated old episodes and children under 4 do not count.", "Rule out soiling from poor hygiene and overflow from constipation.", "For research, 2 to 4 episodes over 4 weeks and onset 6 or more months ago are used."],
    },
    references: [RAO],
  },
  {
    slug: "rome-iv-functional-anorectal-pain",
    name: "Rome IV Criteria: Levator Ani Syndrome and Functional Anorectal Pain",
    description: "Checks chronic rectal pain for levator ani syndrome or unspecified functional anorectal pain after structural causes are excluded.",
    category: "gastroenterology",
    alsoIn: ["surgery", "medicine", "anatomy"],
    keywords: ["levator ani syndrome", "anorectal pain", "proctalgia", "puborectalis", "rectal pain", "rome iv"],
    kind: "criteria",
    fields: [
      heading("Levator ani syndrome: all needed", { hint: "Over the last 3 months, with onset 6 or more months ago" }),
      yes("one", "Chronic or recurring rectal pain or ache"),
      yes("two", "Episodes last 30 minutes or more"),
      yes("three", "Tender when the puborectalis is pulled on rectal examination"),
      yes("four", "Other causes excluded", 1, { hint: "IBD, abscess, fissure, thrombosed haemorrhoids, prostatitis, coccygodynia, major pelvic floor change" }),
      heading("If the puborectalis is not tender", { when: (v) => v.three === 0 }),
      yes("five", "Symptom criteria met but no tenderness on puborectalis traction", 1, { when: (v) => v.three === 0 }),
    ],
    compute: (v) => {
      if (allYes(v, ["one", "two", "three", "four"])) return { value: "Levator ani syndrome", tone: "info", verdict: "Rome IV criteria for levator ani syndrome are met", detail: "Pelvic floor relaxation, home massage, sitz baths and biofeedback are the usual approach." };
      if (allYes(v, ["one", "two", "four"]) && v.three === 0 && v.five === 1) return { value: "Unspecified", tone: "info", verdict: "Rome IV criteria for unspecified functional anorectal pain are met", detail: "Same symptom pattern, without tenderness on puborectalis traction." };
      return decide(false, "functional anorectal pain", "");
    },
    guide: {
      use: "Use it for chronic rectal pain lasting over 30 minutes, often worse sitting, once structural disease has been excluded.",
      method: ["Levator ani syndrome: all four items.", "Unspecified type: the same symptom pattern but no puborectalis tenderness."],
      cautions: ["Examine the rectum, and the prostate or pelvis. Consider sigmoidoscopy or colonoscopy before the label.", "A raised CRP, white count or fever suggests another cause.", "The unspecified question appears only when puborectalis tenderness is absent."],
    },
    references: [RAO],
  },
  {
    slug: "rome-iv-biliary-sphincter-of-oddi-disorder",
    name: "Rome IV Criteria: Functional Biliary Sphincter of Oddi Disorder",
    description: "Checks biliary-type pain with raised liver enzymes or a dilated duct, but not both, to identify biliary sphincter of Oddi disorder.",
    category: "gastroenterology",
    alsoIn: ["surgery", "physiology", "medicine"],
    keywords: ["sphincter of oddi", "sod", "biliary", "post-cholecystectomy", "sphincterotomy", "rome iv"],
    kind: "criteria",
    fields: [
      heading("All must be present"),
      yes("one", "Pain meets the biliary pain criteria"),
      yes("two", "Raised liver enzymes or a dilated bile duct, but not both"),
      yes("three", "No duct stones or other structural abnormality"),
    ],
    compute: (v) => decide(allYes(v, ["one", "two", "three"]), "biliary sphincter of Oddi disorder", "Manometry and scintigraphy support but are not required. Sphincterotomy carries a real risk of pancreatitis."),
    guide: {
      use: "Use it after cholecystectomy in a patient with biliary-type pain and one, but not both, of raised enzymes or a dilated duct.",
      method: ["All three items must be present."],
      cautions: ["Do not use it with atypical pain, daily opioids, a structural cause, or with neither or both of the duct and enzyme findings.", "A duct of 1 cm or more is more suspicious, since mild dilation is common after cholecystectomy.", "Supportive findings are normal amylase and lipase, abnormal manometry and abnormal scintigraphy."],
    },
    references: [COTTON],
  },
];

export default calcs;
