import { num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "prostate-volume-psa-density",
    name: "Prostate Volume & PSA Density",
    description: "Estimates ellipsoid prostate gland volume and PSA density to help assess prostate cancer risk.",
    category: "oncology",
    alsoIn: ["surgery", "radiology", "anatomy"],
    keywords: ["prostate volume", "psa density", "psad", "bph", "prostate cancer", "ellipsoid"],
    kind: "equation",
    fields: [
      num("pro_length", "Prostate length", "cm", 0.5, 15),
      num("pro_width", "Prostate width", "cm", 0.5, 15),
      num("pro_height", "Prostate height", "cm", 0.5, 15),
      num("psa", "Serum PSA", "ngPerMl", 0.01, 1000),
    ],
    compute: ({ pro_length, pro_width, pro_height, psa }) => {
      const volume = pro_length * pro_width * pro_height * (Math.PI / 6);
      const density = round(psa / volume, 2);
      const rows: [string, string][] = [["Prostate volume", `${round(volume, 1)} cm³`]];

      return density >= 0.15
        ? {
            value: density,
            unit: "ng/mL/cm³",
            tone: "elevated",
            verdict: "Raised PSA density (0.15 ng/mL/cm³ or higher)",
            detail: "Raises suspicion for clinically significant prostate cancer over benign enlargement alone.",
            rows,
          }
        : {
            value: density,
            unit: "ng/mL/cm³",
            tone: "ok",
            verdict: "PSA density below 0.15 ng/mL/cm³",
            detail: "More consistent with benign prostatic hyperplasia, though it does not exclude malignancy.",
            rows,
          };
    },
    guide: {
      use: "Use alongside transrectal ultrasound or MRI gland dimensions when total PSA is borderline to weigh benign enlargement against prostate cancer.",
      method: [
        "Prostate volume = length × width × height × π ÷ 6 (in cm³ or mL).",
        "PSA density = serum PSA ÷ prostate volume.",
      ],
      cautions: [
        "The ellipsoid formula estimates total prostate gland volume rather than actual tumour volume.",
        "Interpret the 0.15 ng/mL/cm³ threshold alongside MRI findings, digital rectal examination, and clinical context.",
      ],
    },
    references: [
      {
        text: "Benson MC, Whang IS, Pantuck A, et al. J Urol. 1992;147(3 Pt 2):815-816.",
      },
      {
        text: "Vollmer RT, Humphrey PA. Am J Clin Pathol. 2003;119(1):80-89.",
        url: "https://pubmed.ncbi.nlm.nih.gov/12520701/",
      },
    ],
  },
  {
    slug: "rai-staging-cll",
    name: "Rai Staging System for CLL",
    description: "Stages chronic lymphocytic leukaemia from Stage 0 to IV and gives risk group and median survival.",
    category: "hematology",
    alsoIn: ["oncology", "medicine"],
    keywords: ["rai staging", "cll", "chronic lymphocytic leukaemia", "chronic lymphocytic leukemia", "lymphocytosis"],
    kind: "criteria",
    fields: [
      yes("lymph", "Enlarged lymph nodes"),
      yes("spleen", "Enlarged spleen"),
      yes("liver", "Enlarged liver"),
      yes("anemia", "Anaemia (haemoglobin below 11 g/dL)"),
      yes("thrombocytopenia", "Thrombocytopenia (platelets below 100,000/mm³)"),
    ],
    compute: ({ lymph, spleen, liver, anemia, thrombocytopenia }) => {
      if (thrombocytopenia === 1) {
        return {
          value: "Stage IV",
          tone: "alarm",
          verdict: "Rai Stage IV (high risk)",
          detail: "Thrombocytopenia present regardless of node or organ enlargement. Modern median overall survival <4 years (Nabhan 2014).",
        };
      }
      if (anemia === 1) {
        return {
          value: "Stage III",
          tone: "alarm",
          verdict: "Rai Stage III (high risk)",
          detail: "Anaemia present without thrombocytopenia. Modern median overall survival <4 years (Nabhan 2014).",
        };
      }
      if (spleen === 1 || liver === 1) {
        return {
          value: "Stage II",
          tone: "elevated",
          verdict: "Rai Stage II (intermediate risk)",
          detail: "Splenomegaly or hepatomegaly present without cytopenias. Modern median overall survival ~7 years (Nabhan 2014).",
        };
      }
      if (lymph === 1) {
        return {
          value: "Stage I",
          tone: "caution",
          verdict: "Rai Stage I (intermediate risk)",
          detail: "Lymphadenopathy only, without organomegaly or cytopenias. Modern median overall survival ~7 years (Nabhan 2014).",
        };
      }
      return {
        value: "Stage 0",
        tone: "ok",
        verdict: "Rai Stage 0 (low risk)",
        detail: "Lymphocytosis alone without palpable nodes, organomegaly, or cytopenias. Modern median overall survival >10 years (Nabhan 2014).",
      };
    },
    guide: {
      use: "Use at diagnosis of chronic lymphocytic leukaemia (established lymphocytosis) to assign modified three-tier risk and baseline stage.",
      method: [
        "Assign the highest stage met: Stage IV if platelets <100,000/mm³, Stage III if Hb <11 g/dL, Stage II if spleen or liver is palpable, Stage I if lymph nodes are palpable, else Stage 0.",
      ],
      cautions: [
        "Exclude non-CLL causes of anaemia or thrombocytopenia (such as autoimmune haemolysis or ITP) before assigning Stage III or IV.",
        "Does not incorporate IGHV mutation status, del(17p), or TP53 status, which strongly affect prognosis.",
      ],
    },
    references: [
      {
        text: "Rai KR, Sawitsky A, Cronkite EP, et al. Blood. 1975;46(2):219-234.",
        url: "https://pubmed.ncbi.nlm.nih.gov/1139039/",
      },
    ],
  },
  {
    slug: "reids-colposcopic-index",
    name: "Reid's Colposcopic Index (RCI)",
    description: "Scores four colposcopic signs to predict histological grade of cervical intraepithelial neoplasia.",
    category: "obstetrics",
    alsoIn: ["oncology", "pathology", "microbiology"],
    keywords: ["reid colposcopic index", "rci", "colposcopy", "cin", "cervical dysplasia", "hpv"],
    kind: "score",
    fields: [
      pick("q1", "Lesion margin", [
        ["Condylomatous, feathered, jagged, indistinct, or satellite acetowhitening beyond transformation zone", 0],
        ["Smooth, straight outline with sharp peripheral border", 1],
        ["Rolled or peeling edges, or internal border separating zones", 2],
      ]),
      pick("q2", "Acetowhite colour", [
        ["Glossy snow-white, faint or semi-transparent acetowhitening", 0],
        ["Glossy off-white or intermediate grey-white", 1],
        ["Dull oyster-grey opaque appearance", 2],
      ]),
      pick("q3", "Vascular pattern", [
        ["Fine, uniform-calibre vessels, non-dilated loops, or poorly formed fine punctation or mosaic", 0],
        ["No surface vessels visible after acetic acid application", 1],
        ["Coarse, dilated, sharply demarcated punctation or mosaicism", 2],
      ]),
      pick("q4", "Lugol's iodine staining", [
        ["Mahogany-brown uptake, or negative uptake in a lesion scoring 2 or less on the first three signs", 0],
        ["Partial, patchy, tortoiseshell uptake", 1],
        ["Mustard-yellow non-staining in a lesion scoring 3 or more on the first three signs", 2],
      ]),
    ],
    bands: [
      {
        upTo: 2,
        tone: "ok",
        verdict: "Low-grade score (0 to 2): likely HPV change or CIN 1",
        detail: "Low probability of high-grade dysplasia; biopsy only if clinical suspicion or screening history warrants it.",
      },
      {
        upTo: 4,
        tone: "caution",
        verdict: "Intermediate score (3 to 4): likely CIN 1 or CIN 2",
        detail: "Overlapping features; take a targeted colposcopic biopsy for histological confirmation.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "High-grade score (5 to 8): likely CIN 2 or CIN 3",
        detail: "Strongly suggestive of high-grade intraepithelial neoplasia; directed biopsy or excisional management is indicated.",
      },
    ],
    guide: {
      use: "Use during colposcopic inspection of the cervix to grade lesions and guide biopsy targeting.",
      method: [
        "Score margin, acetowhite colour, vessels, and iodine uptake from 0 to 2 each, then sum to 0 to 8.",
      ],
      cautions: [
        "Reid and Scalzi (1985) grouped scores as 0 to 2, 3 to 4, and 5 to 8; some later colposcopy protocols use 3 to 5 for intermediate and 6 to 8 for high grade.",
        "Accuracy depends on colposcopist experience and must be interpreted alongside cytology and high-risk HPV results.",
      ],
    },
    references: [
      {
        text: "Reid R, Scalzi P. Am J Obstet Gynecol. 1985;153(6):611-618.",
        url: "https://pubmed.ncbi.nlm.nih.gov/2998190/",
      },
      {
        text: "Ferris DG, Greenberg MD. J Fam Pract. 1994;39(1):65-70.",
        url: "https://pubmed.ncbi.nlm.nih.gov/7517993/",
      },
      {
        text: "Kaban I, Cengiz H, Kaban A, et al. Ginekol Pol. 2015;86(7):537-540.",
        url: "https://pubmed.ncbi.nlm.nih.gov/26376533/",
      },
      {
        text: "Wentzensen N, Massad LS, Mayeaux EJ Jr, et al. J Low Genit Tract Dis. 2017;21(4):216-222.",
        url: "https://pubmed.ncbi.nlm.nih.gov/28953109/",
      },
    ],
  },
  {
    slug: "multiple-myeloma-r-iss",
    name: "Revised Multiple Myeloma ISS (R-ISS)",
    description: "Combines ISS stage, cytogenetics, and LDH to stage newly diagnosed multiple myeloma.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["r-iss", "revised iss", "multiple myeloma", "ifish", "cytogenetics", "ldh", "staging"],
    kind: "criteria",
    fields: [
      pick("micro", "Serum β₂-microglobulin", [
        ["Below 3.5 mg/L", 0],
        ["3.5 to 5.4 mg/L", 1],
        ["5.5 mg/L or higher", 2],
      ]),
      pick("alb", "Serum albumin", [
        ["Below 3.5 g/dL", 0],
        ["3.5 g/dL or higher", 1],
      ]),
      pick("ca", "Cytogenetics by interphase FISH", [
        ["Standard risk (none of the high-risk lesions)", 0],
        ["High risk: del(17p), t(4;14), or t(14;16)", 1],
      ]),
      pick("ldh", "Serum LDH", [
        ["Normal (at or below upper limit of normal)", 0],
        ["Raised (above upper limit of normal)", 1],
      ]),
    ],
    compute: ({ micro, alb, ca, ldh }) => {
      const iss = micro === 2 ? 3 : micro === 0 && alb === 1 ? 1 : 2;
      const rows: [string, string][] = [["Baseline ISS stage", `ISS ${["I", "II", "III"][iss - 1]}`]];

      if (iss === 1 && ca === 0 && ldh === 0) {
        return {
          value: "R-ISS I",
          tone: "ok",
          verdict: "R-ISS Stage I: 82% 5-year overall survival",
          detail: "Median progression-free survival 66 months; median overall survival not reached (Palumbo 2015).",
          rows,
        };
      }
      if (iss === 3 && (ca === 1 || ldh === 1)) {
        return {
          value: "R-ISS III",
          tone: "alarm",
          verdict: "R-ISS Stage III: 40% 5-year overall survival",
          detail: "Median progression-free survival 29 months; median overall survival 43 months (Palumbo 2015).",
          rows,
        };
      }
      return {
        value: "R-ISS II",
        tone: "elevated",
        verdict: "R-ISS Stage II: 62% 5-year overall survival",
        detail: "Median progression-free survival 42 months; median overall survival 83 months (Palumbo 2015).",
        rows,
      };
    },
    guide: {
      use: "Use at diagnosis of symptomatic multiple myeloma when baseline labs and interphase FISH cytogenetics are available.",
      method: [
        "R-ISS I: ISS Stage I plus standard-risk cytogenetics and normal LDH.",
        "R-ISS III: ISS Stage III plus either high-risk cytogenetics or raised LDH.",
        "R-ISS II: all other combinations.",
      ],
      cautions: [
        "Validated for newly diagnosed multiple myeloma only; not validated in MGUS, smouldering myeloma, or relapse.",
        "Guides prognosis and trial stratification rather than dictating a single regimen on its own.",
      ],
    },
    references: [
      {
        text: "Palumbo A, Avet-Loiseau H, Oliva S, et al. J Clin Oncol. 2015;33(26):2863-2869.",
      },
      {
        text: "Greipp PR, San Miguel J, Durie BGM, et al. J Clin Oncol. 2005;23(15):3412-3420.",
        url: "https://pubmed.ncbi.nlm.nih.gov/15809451/",
      },
    ],
  },
  {
    slug: "revised-tokuhashi-score",
    name: "Revised Tokuhashi Score",
    description: "Predicts survival and guides surgical planning in patients with spinal metastases.",
    category: "oncology",
    alsoIn: ["orthopedics", "surgery", "neurology"],
    keywords: ["tokuhashi", "revised tokuhashi", "spinal metastases", "frankel grade", "karnofsky", "prognosis"],
    kind: "score",
    fields: [
      pick("kps", "General condition (Karnofsky performance status)", [
        ["Good (KPS 80 to 100%)", 2],
        ["Moderate (KPS 50 to 70%)", 1],
        ["Poor (KPS 10 to 40%)", 0],
      ]),
      pick("foci", "Extraspinal bone metastasis foci", [
        ["None", 2],
        ["1 or 2", 1],
        ["3 or more", 0],
      ]),
      pick("vert", "Metastases in the vertebral body", [
        ["1", 2],
        ["2", 1],
        ["3 or more", 0],
      ]),
      pick("organs", "Metastases to major internal organs", [
        ["None", 2],
        ["Resectable", 1],
        ["Unresectable", 0],
      ]),
      pick("site", "Primary tumour site", [
        ["Thyroid, prostate, breast, or carcinoid", 5],
        ["Rectum", 4],
        ["Kidney or uterus", 3],
        ["Other sites", 2],
        ["Liver, gallbladder, or unknown primary", 1],
        ["Lung, osteosarcoma, stomach, bladder, oesophagus, or pancreas", 0],
      ]),
      pick("grade", "Spinal cord palsy (Frankel grade)", [
        ["None (Frankel E)", 2],
        ["Incomplete (Frankel C or D)", 1],
        ["Complete (Frankel A or B)", 0],
      ]),
    ],
    bands: [
      {
        upTo: 8,
        tone: "alarm",
        verdict: "Predicted survival under 6 months",
        detail: "Original Tokuhashi 2005 guide favours conservative care or limited palliative decompression.",
      },
      {
        upTo: 11,
        tone: "elevated",
        verdict: "Predicted survival 6 months or more",
        detail: "Original Tokuhashi 2005 guide favours palliative surgery, or excisional surgery for a solitary metastasis.",
      },
      {
        upTo: Infinity,
        tone: "ok",
        verdict: "Predicted survival 12 months or more",
        detail: "Original Tokuhashi 2005 guide supports excisional surgery where technically feasible.",
      },
    ],
    guide: {
      use: "Use during multidisciplinary preoperative assessment of metastatic spinal disease to estimate survival and surgical suitability.",
      method: [
        "Sum points across performance status (0 to 2), extraspinal bone foci (0 to 2), vertebral metastases (0 to 2), visceral metastases (0 to 2), primary site (0 to 5), and Frankel palsy grade (0 to 2) for a total of 0 to 15.",
      ],
      cautions: [
        "Developed before modern targeted therapies and immunotherapy, so it can underestimate survival in sensitive primary tumours.",
        "Always weigh neurological urgency and mechanical instability alongside the score.",
      ],
    },
    references: [
      {
        text: "Tokuhashi Y, Matsuzaki H, Oda H, Oshima M, Ryu J. Spine (Phila Pa 1976). 2005;30(19):2186-2191.",
        url: "https://pubmed.ncbi.nlm.nih.gov/16205345/",
      },
      {
        text: "Quraishi NA, Manoharan SR, Arealis G, et al. Eur Spine J. 2013;22(Suppl 1):S21-S26.",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3578515/",
      },
    ],
  },
  {
    slug: "rema-mastocytosis-score",
    name: "REMA Mastocytosis Score",
    description: "Estimates the likelihood of clonal mast cell disease or systemic mastocytosis before bone marrow biopsy.",
    category: "hematology",
    alsoIn: ["medicine", "dermatology", "community-medicine"],
    keywords: ["rema score", "mastocytosis", "mast cell activation", "tryptase", "mcad", "anaphylaxis"],
    kind: "score",
    fields: [
      pick("q1", "Sex", [
        ["Female", -1],
        ["Male", 1],
      ]),
      pick("q2", "Urticaria or angioedema during episodes", [
        ["Yes", -2],
        ["No", 1],
      ]),
      pick(
        "q3",
        "Presyncope or syncope during episodes",
        [
          ["No", 0],
          ["Yes", 3],
        ],
        { initial: 0 },
      ),
      pick("q4", "Baseline serum tryptase", [
        ["Below 15 ng/mL", -1],
        ["15 to 25 ng/mL", 0],
        ["Above 25 ng/mL", 2],
      ]),
    ],
    bands: [
      {
        upTo: 1,
        tone: "ok",
        verdict: "Low probability of clonal mast cell disorder",
        detail: "Score below 2 makes systemic mastocytosis unlikely; pursue KIT or alpha-tryptasaemia testing if suspicion persists.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "High probability of clonal mast cell disorder",
        detail: "Score 2 or higher supports proceeding to bone marrow biopsy for systemic mastocytosis or clonal MCAD.",
      },
    ],
    guide: {
      use: "Use in adults with systemic mast cell activation episodes (such as unexplained anaphylaxis) without cutaneous mastocytosis lesions.",
      method: [
        "Sum sex (-1 or +1), absence/presence of urticaria or angioedema (-2 or +1), presyncope or syncope (0 or +3), and baseline tryptase (-1, 0, or +2) for a range of -4 to +7.",
      ],
      cautions: [
        "Screens for biopsy candidacy rather than replacing WHO diagnostic criteria for systemic mastocytosis.",
        "Measure serum tryptase at baseline outside an acute reaction.",
      ],
    },
    references: [
      {
        text: "Alvarez-Twose I, Gonzalez de Olano D, Sanchez-Munoz L, et al. J Allergy Clin Immunol. 2010;125(6):1269-1278.e2.",
        url: "https://pubmed.ncbi.nlm.nih.gov/20434205/",
      },
      {
        text: "Alvarez-Twose I, Gonzalez-de-Olano D, Sanchez-Munoz L, et al. Int Arch Allergy Immunol. 2012;157(3):275-280.",
        url: "https://pubmed.ncbi.nlm.nih.gov/22042301/",
      },
    ],
  },
];

export default calcs;
