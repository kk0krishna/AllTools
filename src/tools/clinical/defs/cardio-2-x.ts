import { clamp, heading, logistic, num, pick, round, yes } from "../kit";
import type { Calc, Outcome, Tone, Values } from "../types";

// ---- POSSUM scoring bands (Copeland 1991), each returns 1, 2, 4 or 8 ----
const UREA_MMOL_PER_BUN_MGDL = 0.357;

/** The paper's bands are in whole numbers, so readings are rounded first. */
function possumSbp(reading: number): number {
  const sbp = round(reading);
  if (sbp >= 110 && sbp <= 130) return 1;
  if ((sbp >= 100 && sbp <= 109) || (sbp >= 131 && sbp <= 170)) return 2;
  if ((sbp >= 90 && sbp <= 99) || sbp >= 171) return 4;
  return 8;
}

function possumPulse(reading: number): number {
  const pulse = round(reading);
  if (pulse >= 50 && pulse <= 80) return 1;
  if ((pulse >= 40 && pulse <= 49) || (pulse >= 81 && pulse <= 100)) return 2;
  if (pulse >= 101 && pulse <= 120) return 4;
  return 8;
}

/** Haemoglobin in g/dL, rounded to one decimal. */
function possumHaemoglobin(hb: number): number {
  if (hb >= 13 && hb <= 16) return 1;
  if ((hb >= 11.5 && hb <= 12.9) || (hb >= 16.1 && hb <= 17)) return 2;
  if ((hb >= 10 && hb <= 11.4) || (hb >= 17.1 && hb <= 18)) return 4;
  return 8;
}

/** White cells in ×10⁹/L, rounded to one decimal. This item tops out at 4 points. */
function possumWhite(wbc: number): number {
  if (wbc >= 4 && wbc <= 10) return 1;
  if ((wbc >= 10.1 && wbc <= 20) || (wbc >= 3.1 && wbc <= 3.9)) return 2;
  return 4;
}

function possumPotassium(k: number): number {
  if (k >= 3.5 && k <= 5) return 1;
  if ((k >= 3.2 && k <= 3.4) || (k >= 5.1 && k <= 5.3)) return 2;
  if ((k >= 2.9 && k <= 3.1) || (k >= 5.4 && k <= 5.9)) return 4;
  return 8;
}

// ---- PRIMaCY categorical hazard ratios (Miron 2020) ----
const PRIMACY_NSVT_HAZARD = 2.87;
const PRIMACY_SYNCOPE_HAZARD = 7.4;

// ---- PREVENT 10-year coefficients (Khan 2024; full precision from the supplement) ----
type PreventOutcome = "totalCvd" | "ascvd" | "heartFailure" | "chd" | "stroke";
type PreventModel = "base" | "uacr" | "hba1c" | "both";
type PreventTable = Record<PreventModel, Record<"female" | "male", Record<PreventOutcome, number[]>>>;

const PREVENT_BMI_RANGE = [18.5, 39.9] as const;
const MMOL_PER_MGDL_CHOLESTEROL = 0.02586;
const HBA1C_CENTRE = 5.3;

/** Term order: 22 base terms, then (both: 3 SDI terms, set to missing), uACR (2), HbA1c (3), then the constant. */
const PREVENT_10_YEAR: PreventTable = {
  base: {
    female: {
      totalCvd: [0.7939329, 0.0305239, -0.1606857, -0.2394003, 0.3600781, 0.8667604, 0.5360739, 0, 0, 0.6045917, 0.0433769, 0.3151672, -0.1477655, -0.0663612, 0.1197879, -0.0819715, 0.0306769, -0.0946348, -0.27057, -0.078715, 0, -0.1637806, -3.307728],
      ascvd: [0.719883, 0.1176967, -0.151185, -0.0835358, 0.3592852, 0.8348585, 0.4831078, 0, 0, 0.4864619, 0.0397779, 0.2265309, -0.0592374, -0.0395762, 0.0844423, -0.0567839, 0.0325692, -0.1035985, -0.2417542, -0.0791142, 0, -0.1671492, -3.819975],
      heartFailure: [0.8998235, 0, 0, -0.4559771, 0.3576505, 1.038346, 0.583916, -0.0072294, 0.2997706, 0.7451638, 0.0557087, 0.3534442, 0, -0.0981511, 0, 0, 0, -0.0946663, -0.3581041, -0.1159453, -0.003878, -0.1884289, -4.310409],
      chd: [0.7587146, 0.1810949, -0.2014507, -0.0881827, 0.3547731, 0.9045358, 0.5410917, 0, 0, 0.5198725, 0.0325935, 0.2010642, -0.036195, -0.0891238, 0.0750716, -0.0683256, 0.0484755, -0.0898086, -0.2569041, -0.0786607, 0, -0.1597513, -4.608751],
      stroke: [0.6907849, 0.0534279, -0.1055109, -0.113078, 0.3665217, 0.8013721, 0.4187039, 0, 0, 0.4539767, 0.0515087, 0.2494624, -0.0798829, -0.0079039, 0.0833101, -0.0409242, 0.016994, -0.1191213, -0.2480549, -0.0998063, 0, -0.1759075, -4.409199],
    },
    male: {
      totalCvd: [0.7688528, 0.0736174, -0.0954431, -0.4347345, 0.3362658, 0.7692857, 0.4386871, 0, 0, 0.5378979, 0.0164827, 0.288879, -0.1337349, -0.0475924, 0.150273, -0.0517874, 0.0191169, -0.1049477, -0.2251948, -0.0895067, 0, -0.1543702, -3.031168],
      ascvd: [0.7099847, 0.1658663, -0.1144285, -0.2837212, 0.3239977, 0.7189597, 0.3956973, 0, 0, 0.3690075, 0.0203619, 0.2036522, -0.0865581, -0.0322916, 0.114563, -0.0300005, 0.0232747, -0.0927024, -0.2018525, -0.0970527, 0, -0.1217081, -3.500655],
      heartFailure: [0.8972642, 0, 0, -0.6811466, 0.3634461, 0.923776, 0.5023736, -0.0485841, 0.3726929, 0.6926917, 0.0251827, 0.2980922, 0, -0.0497731, 0, 0, 0, -0.1289201, -0.3040924, -0.1401688, 0.0068126, -0.1797778, -3.946391],
      chd: [0.7423283, 0.2572109, -0.1820374, -0.3174515, 0.312778, 0.7485249, 0.3912047, 0, 0, 0.376487, 0.0193687, 0.1588199, -0.0494555, -0.0577851, 0.0809765, -0.0517872, 0.0489033, -0.0850404, -0.2107552, -0.1206397, 0, -0.07795, -4.156753],
      stroke: [0.722513, 0.0263348, -0.0248959, -0.268104, 0.3474634, 0.684699, 0.3874844, 0, 0, 0.3877827, 0.0201965, 0.232963, -0.1178935, 0.0120926, 0.155739, 0.0141928, -0.0111745, -0.1155391, -0.2123743, -0.0824133, 0, -0.180789, -4.20881],
    },
  },
  uacr: {
    female: {
      totalCvd: [0.7969249, 0.0256635, -0.1588107, -0.2255701, 0.3396649, 0.8047515, 0.5285338, 0, 0, 0.4803511, 0.0434472, 0.2985207, -0.1497787, -0.0742889, 0.106756, -0.0778126, 0.0306768, -0.0907168, -0.2705122, -0.0830564, 0, -0.1389249, 0.1793037, 0.0132073, -3.738341],
      ascvd: [0.7201999, 0.1135771, -0.1493506, -0.0726677, 0.3436259, 0.7773094, 0.4746662, 0, 0, 0.3824646, 0.0394178, 0.2125182, -0.0603046, -0.0466053, 0.0733118, -0.0534262, 0.0325689, -0.0999887, -0.2411762, -0.0826941, 0, -0.1444737, 0.1501217, 0.0050257, -4.174614],
      heartFailure: [0.9145975, 0, 0, -0.4441346, 0.3260323, 0.9611365, 0.5755787, 0.0008831, 0.2988964, 0.5915291, 0.0556823, 0.3314097, 0, -0.1078596, 0, 0, 0, -0.0875231, -0.356859, -0.1220248, -0.0053637, -0.1610389, 0.2197281, 0.0326667, -4.841506],
      chd: [0.7614931, 0.1765755, -0.1996513, -0.0760767, 0.3374299, 0.8515443, 0.5327847, 0, 0, 0.4067587, 0.0325967, 0.1879265, -0.036242, -0.0976864, 0.0631608, -0.0644549, 0.0488099, -0.0856819, -0.2559883, -0.0825615, 0, -0.1357371, 0.1588333, 0.03215, -4.989932],
      stroke: [0.6930839, 0.0497817, -0.1036238, -0.1018981, 0.3513877, 0.7371897, 0.4124697, 0, 0, 0.3574419, 0.0505453, 0.2339584, -0.0828306, -0.0134372, 0.073392, -0.0378598, 0.0169872, -0.1157191, -0.2469561, -0.1014342, 0, -0.155055, 0.140267, -0.0282752, -4.722218],
    },
    male: {
      totalCvd: [0.7768655, 0.0659949, -0.0951111, -0.420667, 0.3120151, 0.698521, 0.4314669, 0, 0, 0.3841364, 0.009384, 0.2676494, -0.1390966, -0.0579315, 0.1383719, -0.0488332, 0.0200406, -0.102454, -0.2236355, -0.089485, 0, -0.1321848, 0.1887974, 0.0916979, -3.510705],
      ascvd: [0.7141718, 0.1602194, -0.1139086, -0.2719456, 0.3058719, 0.6600631, 0.3884022, 0, 0, 0.2466316, 0.0151852, 0.186167, -0.0894395, -0.0411884, 0.1058212, -0.028089, 0.0240427, -0.0912325, -0.2004894, -0.096936, 0, -0.1022867, 0.1510073, 0.0556, -3.85146],
      heartFailure: [0.9111795, 0, 0, -0.6693649, 0.3290082, 0.8377655, 0.4978917, -0.042749, 0.3624165, 0.5075796, 0.0137716, 0.2739963, 0, -0.0645712, 0, 0, 0, -0.1230039, -0.3013297, -0.1410318, 0.0021531, -0.1548018, 0.2306299, 0.1472194, -4.556907],
      chd: [0.7502946, 0.2509378, -0.1815561, -0.3062719, 0.2951241, 0.6940439, 0.3853768, 0, 0, 0.2541989, 0.0141383, 0.1436559, -0.051752, -0.0668907, 0.072524, -0.0501194, 0.0496393, -0.0834809, -0.2093613, -0.1194638, 0, -0.0585638, 0.1440077, 0.0691246, -4.50564],
      stroke: [0.7318016, 0.0213625, -0.025297, -0.2574602, 0.3284184, 0.6166399, 0.3835512, 0, 0, 0.2677033, 0.0139698, 0.213571, -0.1219907, 0.0038137, 0.1454254, 0.0165197, -0.010184, -0.1131545, -0.2081075, -0.0804025, 0, -0.1617206, 0.1624239, 0.0412377, -4.594023],
    },
  },
  hba1c: {
    female: {
      totalCvd: [0.7858178, 0.0194438, -0.1521964, -0.2296681, 0.3465777, 0.5366241, 0.5411682, 0, 0, 0.5931898, 0.0472458, 0.3158567, -0.1535174, -0.0687752, 0.1054746, -0.0761119, 0.0307469, -0.0905966, -0.2241857, -0.080186, 0, -0.1667286, 0.1338348, 0.1622409, -0.0142496, -3.306162],
      ascvd: [0.7111831, 0.106797, -0.1425745, -0.0736824, 0.3480844, 0.5112951, 0.4880292, 0, 0, 0.4754997, 0.0438132, 0.2259093, -0.0648872, -0.0437645, 0.0697082, -0.0506382, 0.0327475, -0.0996442, -0.1924338, -0.0803539, 0, -0.1682586, 0.1339055, 0.1596461, 0.0015678, -3.838746],
      heartFailure: [0.8997391, 0, 0, -0.4422749, 0.3378691, 0.681284, 0.5886005, -0.0148657, 0.2958374, 0.73447, 0.05926, 0.3543475, 0, -0.1002139, 0, 0, 0, -0.0878765, -0.303684, -0.1178943, -0.008345, -0.1912183, 0.1856442, 0.1833083, -0.0143112, -4.288225],
      chd: [0.7559415, 0.1663933, -0.1905004, -0.0768509, 0.339647, 0.5632228, 0.5478, 0, 0, 0.5105085, 0.0381344, 0.2023093, -0.0425927, -0.0953791, 0.0587372, -0.0607664, 0.0485765, -0.0841698, -0.1986967, -0.0807069, 0, -0.1610913, 0.1832739, 0.1755465, 0.0268381, -4.667457],
      stroke: [0.6854957, 0.043261, -0.0983793, -0.1017197, 0.3565955, 0.4609555, 0.4198301, 0, 0, 0.4436518, 0.0544989, 0.2493831, -0.0859775, -0.0114564, 0.0689079, -0.036013, 0.0171809, -0.115679, -0.2025816, -0.1003882, 0, -0.1760082, 0.0929695, 0.1545054, -0.025509, -4.396448],
    },
    male: {
      totalCvd: [0.7699177, 0.0605093, -0.0888525, -0.417713, 0.3288657, 0.4759471, 0.4385663, 0, 0, 0.5334616, 0.0206431, 0.2917524, -0.1383313, -0.0482622, 0.1393796, -0.0463501, 0.0205926, -0.1037717, -0.1737697, -0.0915839, 0, -0.1637039, 0.13159, 0.1295185, -0.0128373, -3.040901],
      ascvd: [0.7064146, 0.1532267, -0.1082166, -0.2675288, 0.3173809, 0.432604, 0.3958842, 0, 0, 0.3665014, 0.0250243, 0.2061158, -0.0899988, -0.0334959, 0.1034168, -0.0255406, 0.0247538, -0.0917441, -0.1499195, -0.098089, 0, -0.1305231, 0.1157161, 0.1288303, -0.0010001, -3.51835],
      heartFailure: [0.911787, 0, 0, -0.6568071, 0.3524645, 0.5849752, 0.5014014, -0.0512352, 0.365294, 0.6892219, 0.0292377, 0.3038296, 0, -0.0515032, 0, 0, 0, -0.1262343, -0.2449514, -0.1392217, 0.0009592, -0.1917105, 0.1652857, 0.1505859, -0.0113444, -3.961954],
      chd: [0.7223642, 0.2443591, -0.1755236, -0.3025745, 0.3056892, 0.4874841, 0.3942456, 0, 0, 0.3748008, 0.0250407, 0.1616182, -0.0513733, -0.059131, 0.0710909, -0.0476587, 0.0502694, -0.0838455, -0.1630679, -0.1220691, 0, -0.0859505, 0.1251064, 0.1177006, 0.0285438, -4.219654],
      stroke: [0.7244468, 0.0134286, -0.0204357, -0.2506963, 0.3408562, 0.35355, 0.3854904, 0, 0, 0.3869787, 0.0237663, 0.236159, -0.1241976, 0.0095878, 0.1424174, 0.018922, -0.0093452, -0.1143576, -0.1559808, -0.0824194, 0, -0.1890904, 0.1076023, 0.1408596, -0.0470943, -4.179346],
    },
  },
  both: {
    female: {
      totalCvd: [0.7716794, 0.0062109, -0.1547756, -0.1933123, 0.3071217, 0.496753, 0.466605, 0, 0, 0.4780697, 0.0529077, 0.3034892, -0.1556524, -0.0667026, 0.1061825, -0.0742271, 0.0288245, -0.0875188, -0.2267102, -0.0676125, 0, -0.1493231, 0.1361989, 0.2261596, 0.1804508, 0.1645922, 0.0198413, 0.1298513, 0.1412555, -0.0031658, -3.860385],
      ascvd: [0.7023067, 0.0898765, -0.1407316, -0.0256648, 0.314511, 0.4799217, 0.4062049, 0, 0, 0.3847744, 0.0495174, 0.2133861, -0.0678552, -0.0451416, 0.0788187, -0.0535985, 0.0291762, -0.0961839, -0.2001466, -0.0586472, 0, -0.1537791, 0.1413965, 0.228136, 0.1588908, 0.1371824, 0.0061613, 0.123192, 0.1410572, 0.005866, -4.291503],
      heartFailure: [0.884209, 0, 0, -0.421474, 0.3002919, 0.6170359, 0.5380269, -0.0191335, 0.2764302, 0.5975847, 0.0654197, 0.3313614, 0, -0.1002304, 0, 0, 0, -0.0845363, -0.2989062, -0.1111354, 0.0008104, -0.1666635, 0.1213034, 0.2314147, 0.1819138, 0.1948135, 0.0395368, 0.176668, 0.1614911, -0.0010583, -4.896524],
      chd: [0.7544208, 0.1403589, -0.1954699, -0.0021814, 0.3127753, 0.523075, 0.4594228, 0, 0, 0.4173237, 0.0385169, 0.198164, -0.0557405, -0.0940465, 0.0844888, -0.0630114, 0.0473455, -0.0801956, -0.2002523, -0.0484742, 0, -0.1455343, 0.1651771, 0.2276, 0.1602508, 0.1406282, 0.032372, 0.1656628, 0.1586376, 0.0266703, -5.131505],
      stroke: [0.6848394, 0.0327248, -0.0957615, -0.07474, 0.3237856, 0.4441471, 0.3636951, 0, 0, 0.3629529, 0.0603154, 0.225342, -0.0885632, -0.0161592, 0.0727068, -0.0389022, 0.0141743, -0.1121459, -0.2089706, -0.0703397, 0, -0.1605001, 0.1064527, 0.2095741, 0.140274, 0.1285363, -0.0243528, 0.089734, 0.135479, -0.0158448, -4.800802],
    },
    male: {
      totalCvd: [0.7847578, 0.0534485, -0.0911282, -0.4921973, 0.2972415, 0.4527054, 0.3726641, 0, 0, 0.3886854, 0.0081661, 0.2508052, -0.1538484, -0.0474695, 0.1415382, -0.0436455, 0.0199549, -0.1022686, -0.1762507, -0.0715873, 0, -0.1428668, 0.0802431, 0.275073, 0.144759, 0.1772853, 0.1095674, 0.1165698, 0.1048297, -0.0230072, -3.631387],
      ascvd: [0.7128741, 0.1465201, -0.1125794, -0.3387216, 0.2980252, 0.399583, 0.3379111, 0, 0, 0.2582604, 0.0147769, 0.1686621, -0.1073619, -0.0381038, 0.1034169, -0.0228755, 0.0267453, -0.0897449, -0.1497464, -0.077206, 0, -0.1198368, 0.0651121, 0.2676683, 0.1388492, 0.1375837, 0.0652944, 0.101282, 0.1092726, -0.0112852, -3.969788],
      heartFailure: [0.9095703, 0, 0, -0.6765184, 0.3111651, 0.5535052, 0.4326811, -0.0854286, 0.3551736, 0.5102245, 0.015472, 0.2570964, 0, -0.0591177, 0, 0, 0, -0.1219056, -0.2437577, -0.105363, 0.0037907, -0.1660207, 0.1106372, 0.3371204, 0.1694628, 0.2164607, 0.1702805, 0.148297, 0.1234088, -0.0234637, -4.663513],
      chd: [0.7335852, 0.2403104, -0.1822238, -0.414886, 0.2880084, 0.4937277, 0.3326075, 0, 0, 0.2586836, 0.0124978, 0.1132755, -0.0823542, -0.0718794, 0.0765924, -0.0489011, 0.0531464, -0.0813293, -0.1679294, -0.0927969, 0, -0.0677064, 0.0705264, 0.2306082, 0.094206, 0.1354182, 0.0759494, 0.116195, 0.0991112, 0.0213677, -4.629874],
      stroke: [0.7182761, 0.0008864, -0.0220683, -0.2719759, 0.319957, 0.2728292, 0.3426763, 0, 0, 0.2907134, 0.0186548, 0.240036, -0.1218938, 0.0042588, 0.1412729, 0.0275883, -0.0079987, -0.1121897, -0.1446989, -0.0580327, 0, -0.1820914, 0.0797728, 0.3204988, 0.1892707, 0.1404936, 0.0536898, 0.0868309, 0.1187536, -0.060318, -4.683048],
    },
  },
};

interface PreventPatient {
  age: number;
  tc: number;
  hdl: number;
  sbp: number;
  diabetes: number;
  smoker: number;
  egfr: number;
  htn_med: number;
  statin: number;
  bmi: number;
}

function preventTerms(p: PreventPatient, model: PreventModel, acr: number | undefined, a1c: number | undefined): number[] {
  const age = (p.age - 55) / 10;
  const nonHdl = (p.tc - p.hdl) * MMOL_PER_MGDL_CHOLESTEROL - 3.5;
  const hdl = (p.hdl * MMOL_PER_MGDL_CHOLESTEROL - 1.3) / 0.3;
  const sbpLow = (Math.min(p.sbp, 110) - 110) / 20;
  const sbpHigh = (Math.max(p.sbp, 110) - 130) / 20;
  const bmiLow = (Math.min(p.bmi, 30) - 25) / 5;
  const bmiHigh = (Math.max(p.bmi, 30) - 30) / 5;
  const egfrLow = (Math.min(p.egfr, 60) - 60) / -15;
  const egfrHigh = (Math.max(p.egfr, 60) - 90) / -15;
  const base = [
    age, nonHdl, hdl, sbpLow, sbpHigh, p.diabetes, p.smoker, bmiLow, bmiHigh, egfrLow, egfrHigh, p.htn_med, p.statin,
    p.htn_med * sbpHigh, p.statin * nonHdl, age * nonHdl, age * hdl, age * sbpHigh, age * p.diabetes, age * p.smoker, age * bmiHigh, age * egfrLow,
  ];
  const uacrTerms = [Math.log(acr ?? 1), 0];
  const centred = (a1c ?? HBA1C_CENTRE) - HBA1C_CENTRE;
  const hba1cTerms = [p.diabetes === 1 ? centred : 0, p.diabetes === 1 ? 0 : centred, 0];
  const extra = model === "uacr" ? uacrTerms : model === "hba1c" ? hba1cTerms : model === "both" ? [0, 0, 1, ...uacrTerms, ...hba1cTerms] : [];
  return [...base, ...extra, 1];
}

// ---- VACS-CCI (McGinnis 2021): Charlson group (0, 1, 2, 3+) by age group (<50, 50-64, 65-79, 80+) ----
const VACS_AGE_CHARLSON = [
  [-0.69765, -0.38614, -0.40719, -0.1254],
  [-0.15826, 0, -0.10231, -0.04685],
  [0.38775, 0.27051, 0.03608, -0.03656],
  [0.87792, 0.56943, 0.19166, -0.08839],
];
const notMetastatic = (v: Values): boolean => v.nonmeta !== 2;

// ---- PCP-HF (Khan 2019), coefficients as printed ----
interface PcpHfGroup {
  lnAge: number;
  lnAgeSquared: number;
  smoker: number;
  lnBmi: number;
  sbpTreated: number;
  sbpUntreated: number;
  glucoseTreated: number;
  glucoseUntreated: number;
  lnTotal: number;
  lnHdl: number;
  lnQrs: number;
  ageBmi: number;
  ageSbpTreated: number;
  ageSbpUntreated: number;
  ageSmoker: number;
  meanCv: number;
  survival: number;
}

const PCP_HF: Record<"whiteMale" | "whiteFemale" | "blackMale" | "blackFemale", PcpHfGroup> = {
  whiteMale: { lnAge: 41.94, lnAgeSquared: -0.88, smoker: 0.74, lnBmi: 37.2, sbpTreated: 1.03, sbpUntreated: 0.91, glucoseTreated: 0.9, glucoseUntreated: 0.78, lnTotal: 0.49, lnHdl: -0.44, lnQrs: 0.63, ageBmi: -8.83, ageSbpTreated: 0, ageSbpUntreated: 0, ageSmoker: 0, meanCv: 171.5, survival: 0.98752 },
  whiteFemale: { lnAge: 20.55, lnAgeSquared: 0, smoker: 11.02, lnBmi: 1.33, sbpTreated: 12.95, sbpUntreated: 11.86, glucoseTreated: 1.04, glucoseUntreated: 0.91, lnTotal: 0, lnHdl: -0.07, lnQrs: 1.06, ageBmi: 0, ageSbpTreated: -2.96, ageSbpUntreated: -2.73, ageSmoker: -2.5, meanCv: 99.73, survival: 0.99348 },
  blackMale: { lnAge: 2.88, lnAgeSquared: 0, smoker: 1.66, lnBmi: 1.16, sbpTreated: 2.31, sbpUntreated: 2.17, glucoseTreated: 0.64, glucoseUntreated: 0.58, lnTotal: 0, lnHdl: -0.81, lnQrs: 0.73, ageBmi: 0, ageSbpTreated: 0, ageSbpUntreated: 0, ageSmoker: -0.25, meanCv: 28.73, survival: 0.98295 },
  blackFemale: { lnAge: 51.75, lnAgeSquared: 0, smoker: 0.76, lnBmi: 21.24, sbpTreated: 29, sbpUntreated: 28.18, glucoseTreated: 0.97, glucoseUntreated: 0.8, lnTotal: 0.32, lnHdl: 0, lnQrs: 1.27, ageBmi: -5, ageSbpTreated: -6.59, ageSbpUntreated: -6.42, ageSmoker: 0, meanCv: 233.9, survival: 0.9926 },
};

const calcs: Calc[] = [
  // ---------------------------------------------------------------- POSSUM
  {
    slug: "possum-surgical-risk",
    name: "POSSUM and P-POSSUM Surgical Risk",
    description: "Predicted death and complication rates after general surgery from physiology and operation severity.",
    category: "surgery",
    alsoIn: ["anesthesia", "critical-care", "community-medicine"],
    keywords: ["possum", "p-possum", "surgical risk", "operative mortality", "morbidity", "surgical audit"],
    kind: "equation",
    fields: [
      heading("Physiological score"),
      num("age", "Age", "years", 16, 110),
      pick("card", "Heart", [
        ["No failure", 1],
        ["Diuretic, digoxin, anti-anginal or antihypertensive drugs", 2],
        ["Ankle oedema, warfarin, or borderline enlarged heart on chest X-ray", 4],
        ["Raised JVP, or enlarged heart on chest X-ray", 8],
      ], { initial: 0 }),
      pick("resp", "Lungs", [
        ["No breathlessness", 1],
        ["Breathless on exertion, or mild COPD on X-ray", 2],
        ["Limiting breathlessness, or moderate COPD on X-ray", 4],
        ["Breathless at rest, or fibrosis or consolidation on X-ray", 8],
      ], { initial: 0 }),
      num("sbp", "Systolic blood pressure", "mmHg", 40, 300),
      num("pulse", "Heart rate", "bpm", 20, 250),
      num("gcs", "Glasgow Coma Scale", "none", 3, 15),
      num("hb", "Haemoglobin", "haemoglobin", 3, 22),
      num("wbc", "White cell count", "cells", 0.1, 150),
      num("bun", "Blood urea nitrogen (BUN)", "bun", 2, 250, { hint: "Converted to urea in mmol/L for scoring" }),
      num("na", "Sodium", "electrolyte", 100, 175),
      num("k", "Potassium", "electrolyte", 1.5, 9),
      pick("ekg", "ECG", [
        ["Normal", 1],
        ["Atrial fibrillation, rate 60 to 90", 4],
        ["5 or more ectopics a minute, Q waves, or ST or T changes", 8],
        ["Any other abnormal rhythm", 8],
      ], { initial: 0 }),
      heading("Operative severity score"),
      pick("opsev", "Operation size", [["Minor", 1], ["Moderate", 2], ["Major", 4], ["Major plus", 8]], {
        hint: "Moderate: appendicectomy, cholecystectomy, mastectomy, TURP. Major: laparotomy, bowel resection, peripheral vascular surgery, major amputation. Major plus: aortic surgery, abdominoperineal resection, pancreatic or liver resection, oesophagogastrectomy.",
        initial: 0,
      }),
      pick("proc", "Number of procedures", [["1", 1], ["2", 4], ["More than 2", 8]], { initial: 0 }),
      num("bloodloss", "Total blood loss", "mL", 0, 20000),
      pick("soil", "Peritoneal soiling", [["None", 1], ["Minor (serous fluid)", 2], ["Local pus", 4], ["Free bowel content, pus or blood", 8]], { initial: 0 }),
      pick("malig", "Malignancy", [["None", 1], ["Primary only", 2], ["Lymph node metastases", 4], ["Distant metastases", 8]], { initial: 0 }),
      pick("mode", "Urgency of surgery", [["Elective", 1], ["Emergency, within 24 hours, resuscitation over 2 hours possible", 4], ["Emergency, within 2 hours", 8]], { initial: 0 }),
    ],
    compute: ({ age, card, resp, sbp, pulse, gcs, hb, wbc, bun, na, k, ekg, opsev, proc, bloodloss, soil, malig, mode }) => {
      const urea = round(bun * UREA_MMOL_PER_BUN_MGDL, 1);
      const physiology =
        (age <= 60 ? 1 : age <= 70 ? 2 : 4) +
        card +
        resp +
        possumSbp(sbp) +
        possumPulse(pulse) +
        (gcs >= 15 ? 1 : gcs >= 12 ? 2 : gcs >= 9 ? 4 : 8) +
        possumHaemoglobin(round(hb, 1)) +
        possumWhite(round(wbc, 1)) +
        (urea <= 7.5 ? 1 : urea <= 10 ? 2 : urea <= 15 ? 4 : 8) +
        (na >= 136 ? 1 : na >= 131 ? 2 : na >= 126 ? 4 : 8) +
        possumPotassium(round(k, 1)) +
        ekg;
      const operative = opsev + proc + (bloodloss <= 100 ? 1 : bloodloss <= 500 ? 2 : bloodloss < 1000 ? 4 : 8) + soil + malig + mode;
      const possumDeath = logistic(-7.04 + 0.13 * physiology + 0.16 * operative);
      const possumComplication = logistic(-5.91 + 0.16 * physiology + 0.19 * operative);
      const portsmouthDeath = logistic(-9.065 + 0.1692 * physiology + 0.155 * operative);
      const tone: Tone = portsmouthDeath < 5 ? "ok" : portsmouthDeath < 15 ? "caution" : portsmouthDeath < 30 ? "elevated" : "alarm";
      return {
        value: round(portsmouthDeath, 1),
        unit: "% predicted death (P-POSSUM)",
        tone,
        verdict: tone === "ok" ? "Low predicted mortality" : tone === "caution" ? "Moderate predicted mortality" : tone === "elevated" ? "High predicted mortality" : "Very high predicted mortality",
        detail: "The Portsmouth version is the one to quote for mortality. The original equation tends to overestimate it, particularly at low risk. The tone bands are ours.",
        rows: [
          ["Physiological score", String(physiology)],
          ["Operative severity score", String(operative)],
          ["POSSUM predicted mortality", `${round(possumDeath, 1)}%`],
          ["POSSUM predicted morbidity", `${round(possumComplication, 1)}%`],
        ],
      };
    },
    guide: {
      use: "Use it when the decision to operate is made, to put figures on risk for the patient and for surgical audit.",
      method: [
        "Score 12 physiological items (1, 2, 4 or 8 points each) and 6 operative items. Use values at the time of surgery, not at admission.",
        "Each equation gives ln(R ÷ (1 − R)): POSSUM mortality = −7.04 + 0.13 × physiology + 0.16 × operative.",
        "POSSUM morbidity = −5.91 + 0.16 × physiology + 0.19 × operative.",
        "P-POSSUM mortality = −9.065 + 0.1692 × physiology + 0.155 × operative.",
      ],
      cautions: [
        "Not for trauma surgery. It was built on general surgical patients.",
        "It can overestimate risk in liver, pancreas and bile duct surgery.",
        "It informs the discussion and must not decide whether to operate.",
        "The reference text gave 2 points for atrial fibrillation. The original score gives it 4, which is used here.",
      ],
    },
    references: [
      { text: "Copeland GP, Jones D, Walters M. Br J Surg. 1991;78(3):355-360.", url: "https://pubmed.ncbi.nlm.nih.gov/2021856/" },
      { text: "Prytherch DR, Whiteley MS, Higgins B, et al. Br J Surg. 1998;85(9):1217-1220.", url: "https://pubmed.ncbi.nlm.nih.gov/9752863/" },
    ],
  },
  // ---------------------------------------------------------------- PRIMaCY
  {
    slug: "primacy-pediatric-hcm-hazard",
    name: "PRIMaCY Risk Factors, Paediatric Hypertrophic Cardiomyopathy",
    description: "Hazard multiplier for sudden cardiac death from the two categorical risk factors of the PRIMaCY model in children with HCM.",
    category: "cardiology",
    alsoIn: ["pediatrics", "medicine"],
    keywords: ["primacy", "hypertrophic cardiomyopathy", "sudden cardiac death", "children", "icd", "paediatric"],
    kind: "criteria",
    fields: [
      yes("hx_nsvt", "Non-sustained VT in the past 6 months", 1, { hint: "Three or more ventricular beats faster than 120 a minute, lasting under 30 seconds" }),
      yes("hx_syncope", "Unexplained fainting in the past 6 months", 1),
    ],
    compute: ({ hx_nsvt, hx_syncope }) => {
      const multiplier = round(PRIMACY_NSVT_HAZARD ** hx_nsvt * PRIMACY_SYNCOPE_HAZARD ** hx_syncope, 1);
      const present = [hx_nsvt === 1 ? "non-sustained VT" : "", hx_syncope === 1 ? "unexplained syncope" : ""].filter(Boolean);
      return {
        value: multiplier,
        unit: "× hazard",
        tone: present.length === 0 ? "info" : present.length === 1 ? "elevated" : "alarm",
        verdict: present.length === 0 ? "Neither categorical factor present" : `Raised hazard with ${present.join(" and ")}`,
        detail: "This is the combined hazard ratio of the two factors only. The 5-year sudden death probability needs the full PRIMaCY model, which is not computed here.",
      };
    },
    guide: {
      use: "Use it beside the official PRIMaCY tool to see how much the two history factors weigh in a child with primary HCM.",
      method: ["Hazard ratio for non-sustained VT: 2.87.", "Hazard ratio for unexplained syncope: 7.40.", "The combined multiplier is the product of the ratios for the factors present."],
      cautions: [
        "The 5-year risk needs height, weight, septal and wall thickness, atrial size, outflow gradient and genotype. Those inputs and the model are not included, so no probability is given.",
        "Only for primary HCM diagnosed before 18 years and not for patients who already have an ICD.",
        "Not a treatment rule. Use shared decision making with a paediatric cardiologist.",
      ],
    },
    references: [{ text: "Miron A, Lafreniere-Roula M, Steve Fan CP, et al. Circulation. 2020;142(3):217-229.", url: "https://pubmed.ncbi.nlm.nih.gov/32418493/" }],
  },
  // ---------------------------------------------------------------- PREVENT
  {
    slug: "prevent-cvd-risk",
    name: "AHA PREVENT 10-Year Cardiovascular Risk",
    description: "Ten-year risk of total cardiovascular disease, ASCVD, heart failure, coronary disease and stroke for adults aged 30 to 79.",
    category: "cardiology",
    alsoIn: ["community-medicine", "medicine", "endocrinology"],
    keywords: ["prevent", "cardiovascular risk", "ascvd", "heart failure risk", "10-year risk", "aha equations"],
    kind: "equation",
    fields: [
      pick("model", "Model", [["Base", 0], ["With uACR", 1], ["With HbA1c", 2], ["With uACR and HbA1c", 4]], {
        initial: 0,
        hint: "Pick the model that matches the optional results you have",
      }),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      num("age", "Age", "years", 30, 79),
      num("tc", "Total cholesterol", "cholesterol", 130, 320),
      num("hdl", "HDL cholesterol", "cholesterol", 20, 100),
      num("sbp", "Systolic blood pressure", "mmHg", 90, 180),
      yes("diabetes", "Diabetes"),
      yes("smoker", "Current smoker"),
      num("egfr", "eGFR", "gfr", 15, 140),
      yes("htn_med", "Takes blood pressure medicine"),
      yes("statin", "Takes a statin"),
      num("bmi", "Body mass index", "bmi", 10, 70, { hint: "Used for the heart failure estimate only, within 18.5 to 39.9" }),
      num("acr", "Urine albumin to creatinine ratio", "acr", 0.1, 25000, { when: (v) => v.model === 1 || v.model === 4, hint: "Enter 0.1 mg/g if the lab reports less" }),
      num("a1c", "HbA1c", "hba1c", 4.5, 15, { when: (v) => v.model === 2 || v.model === 4 }),
    ],
    compute: ({ model, sex, age, tc, hdl, sbp, diabetes, smoker, egfr, htn_med, statin, bmi, acr, a1c }): Outcome => {
      const key = model === 1 ? "uacr" : model === 2 ? "hba1c" : model === 4 ? "both" : "base";
      const terms = preventTerms({ age, tc, hdl, sbp, diabetes, smoker, egfr, htn_med, statin, bmi }, key, acr, a1c);
      const table = PREVENT_10_YEAR[key][sex === 1 ? "male" : "female"];
      const risk = (outcome: PreventOutcome): number => round(logistic(table[outcome].reduce((total, beta, index) => total + beta * terms[index], 0)), 1);
      const heartFailureInRange = bmi >= PREVENT_BMI_RANGE[0] && bmi <= PREVENT_BMI_RANGE[1];
      const ascvd = risk("ascvd");
      const band = ascvd < 3 ? { tone: "ok" as const, label: "low (under 3%)" } : ascvd < 5 ? { tone: "caution" as const, label: "borderline (3% to under 5%)" } : { tone: "elevated" as const, label: "5% or higher" };
      return {
        value: risk("totalCvd"),
        unit: "% total CVD in 10 years",
        tone: band.tone,
        verdict: `10-year ASCVD risk is ${band.label}`,
        detail: "Total CVD includes heart failure. The ASCVD figure is the one used for statin and prevention thresholds, which are still evolving for PREVENT.",
        rows: [
          ["ASCVD (heart attack and stroke)", `${ascvd}%`],
          ["Heart failure", heartFailureInRange ? `${risk("heartFailure")}%` : "Not estimated: BMI outside 18.5 to 39.9"],
          ["Coronary heart disease", `${risk("chd")}%`],
          ["Stroke", `${risk("stroke")}%`],
        ],
      };
    },
    guide: {
      use: "Use it for adults aged 30 to 79 without known cardiovascular disease. It replaces the pooled cohort equations and takes kidney function into account.",
      method: [
        "Centre and scale each input (for example age = (age − 55) ÷ 10, with separate slopes for systolic pressure below and above 110, and eGFR below and above 60).",
        "Add the sex-specific coefficients times the terms, including interactions with age, treatment and statin use.",
        "Convert the sum x to a percentage as 100 ÷ (1 + e^−x). Each outcome has its own coefficients.",
      ],
      cautions: [
        "Built on US cohorts. It may not transfer to other populations.",
        "Not for established ASCVD or familial hypercholesterolaemia.",
        "The 30-year estimates and the social deprivation index (US ZIP code) model are not included here.",
        "Coefficients are the published full-precision values, which differ slightly from the rounded table in the reference text.",
      ],
    },
    references: [
      { text: "Khan SS, Matsushita K, Sang Y, et al. Circulation. 2024;149(6):430-449.", url: "https://pubmed.ncbi.nlm.nih.gov/37947085/" },
    ],
  },
  // ---------------------------------------------------------------- Seattle HF
  {
    slug: "seattle-heart-failure-score",
    name: "Seattle Heart Failure Model Score",
    description: "Seattle Heart Failure Model risk score from clinical, drug, device and laboratory data, higher meaning worse survival.",
    category: "cardiology",
    alsoIn: ["medicine", "pharmacology", "critical-care"],
    keywords: ["seattle heart failure model", "shfm", "heart failure", "survival", "prognosis"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      pick("nyha", "NYHA class", [["Class I", 1], ["Class II", 2], ["Class III", 3], ["Class IV", 4]]),
      num("ef", "Ejection fraction", "percent", 5, 80),
      yes("isch", "Ischaemic cause"),
      num("sbp", "Systolic blood pressure", "mmHg", 50, 250, { hint: "Values above 160 count as 160" }),
      num("fur", "Furosemide per day", "mg", 0, 2000, { initial: 0 }),
      num("tor", "Torsemide per day", "mg", 0, 1000, { initial: 0 }),
      num("but", "Bumetanide per day", "mg", 0, 100, { initial: 0 }),
      num("met", "Metolazone per day", "mg", 0, 100, { initial: 0 }),
      num("hctz", "Hydrochlorothiazide per day", "mg", 0, 500, { initial: 0 }),
      num("wt", "Weight", "weight", 25, 300),
      yes("allo", "Takes allopurinol"),
      yes("stat", "Takes a statin"),
      yes("acei", "Takes an ACE inhibitor", 1, { hint: "Recorded but not scored: its coefficient could not be confirmed" }),
      yes("bb", "Takes a beta blocker"),
      yes("arb", "Takes an angiotensin receptor blocker"),
      yes("diur", "Takes a potassium-sparing diuretic"),
      pick("dev", "Device", [
        ["None", 0],
        ["Biventricular pacemaker", 1],
        ["Implantable defibrillator (ICD)", 2],
        ["Biventricular ICD", 3],
      ], { initial: 0 }),
      num("na", "Sodium", "electrolyte", 100, 175, { hint: "Values above 138 count as 138" }),
      num("tchol", "Total cholesterol", "cholesterol", 40, 500),
      num("hb", "Haemoglobin", "haemoglobin", 4, 22),
      num("lymph", "Lymphocytes", "percent", 1, 80, { hint: "Values above 47% count as 47%" }),
      num("uric", "Uric acid", "uricAcid", 1, 25, { hint: "Values below 3.4 mg/dL count as 3.4" }),
    ],
    compute: (v) => {
      const dose = (v.fur + 2 * v.tor + 26.7 * v.but + 40 * v.met + 3.2 * v.hctz) / v.wt;
      const hbScore = v.hb < 16 ? (16 - v.hb) * Math.log(1.124) : (v.hb - 16) * Math.log(1.336);
      // Resynchronisation (0.79) and an ICD (0.73) each lower risk, and a biventricular ICD has both.
      const deviceTerm = [0, Math.log(0.79), Math.log(0.73), Math.log(0.79) + Math.log(0.73)][v.dev];
      const score =
        (v.age / 10) * Math.log(1.09) +
        v.sex * Math.log(1.089) +
        v.nyha * Math.log(1.6) +
        (100 / v.ef) * Math.log(1.03) +
        v.isch * Math.log(1.354) +
        (Math.min(v.sbp, 160) / 10) * Math.log(0.877) +
        dose * Math.log(1.178) +
        v.allo * Math.log(1.571) +
        v.stat * Math.log(0.63) +
        v.bb * Math.log(0.66) +
        v.arb * Math.log(0.85) +
        v.diur * Math.log(0.74) +
        deviceTerm +
        (138 - Math.min(v.na, 138)) * Math.log(1.05) +
        (100 / v.tchol) * Math.log(2.206) +
        hbScore +
        (Math.min(v.lymph, 47) / 5) * Math.log(0.897) +
        Math.max(v.uric, 3.4) * Math.log(1.064);
      return {
        value: round(score, 2),
        unit: "score",
        tone: "info",
        verdict: "A higher score means a higher risk of death",
        detail: "Survival percentages are not given: the conversion from score to survival could not be confirmed. The ACE inhibitor term is also left out for the same reason.",
        rows: [["Diuretic dose", `${round(dose, 2)} mg/kg furosemide equivalent`], ["Relative hazard e^score", String(round(Math.exp(score), 2))]],
      };
    },
    guide: {
      use: "Use it to compare the relative risk of patients or of two treatment plans in chronic, mostly systolic, heart failure.",
      method: [
        "Each term is a hazard ratio's natural log times the patient's value, summed.",
        "Diuretic dose (mg/kg furosemide) = (furosemide + 2 × torsemide + 26.7 × bumetanide + 40 × metolazone + 3.2 × hydrochlorothiazide) ÷ weight.",
        "Haemoglobin: (16 − Hb) × ln 1.124 below 16 g/dL, otherwise (Hb − 16) × ln 1.336.",
      ],
      cautions: [
        "Only the score is given. The published 1, 2 and 3-year survival figures need a conversion that is not included.",
        "The ACE inhibitor term is not included in the sum, so the score is slightly incomplete for patients on one.",
        "Less reliable in diastolic heart failure. Validation varies between populations.",
      ],
    },
    references: [
      { text: "Levy WC, Mozaffarian D, Linker DT, et al. Circulation. 2006;113(11):1424-1433.", url: "https://pubmed.ncbi.nlm.nih.gov/16534009/" },
    ],
  },
  // ---------------------------------------------------------------- TIMI risk index
  {
    slug: "timi-risk-index",
    name: "TIMI Risk Index",
    description: "Simple bedside index from heart rate, age and systolic pressure that tracks 30-day mortality in acute myocardial infarction.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["timi risk index", "stemi", "nstemi", "acute coronary syndrome", "mortality"],
    kind: "equation",
    fields: [
      num("heart_rate", "Heart rate", "bpm", 20, 250),
      num("age", "Age", "years", 18, 110),
      num("systolic_blood_pressure", "Systolic blood pressure", "mmHg", 40, 300),
    ],
    compute: ({ heart_rate, age, systolic_blood_pressure }) => {
      const index = round((heart_rate * (age / 10) ** 2) / systolic_blood_pressure, 1);
      return {
        value: index,
        tone: "info",
        verdict: "Higher values mean higher 30-day mortality",
        detail: "In the original STEMI series, 30-day mortality rose more than 20-fold across quintiles of the index, from 0.8% to 17.4%. Quintile cut-offs are not reproduced here.",
      };
    },
    guide: {
      use: "Use it on arrival in suspected acute coronary syndrome as a quick way to rank risk, for example to choose the level of care.",
      method: ["Index = heart rate × (age ÷ 10)² ÷ systolic blood pressure"],
      cautions: [
        "The index is shown without a mortality table, because the category cut-offs could not be confirmed.",
        "It was derived in STEMI and has been tested in NSTEMI. It does not replace a full risk assessment.",
      ],
    },
    references: [
      { text: "Morrow DA, Antman EM, Giugliano RP, et al. Lancet. 2001;358(9293):1571-1575.", url: "https://pubmed.ncbi.nlm.nih.gov/11716882/" },
      { text: "Wiviott SD, Morrow DA, Frederick PD, et al. J Am Coll Cardiol. 2006;47(8):1581-1587.", url: "https://pubmed.ncbi.nlm.nih.gov/16630990/" },
    ],
  },
  // ---------------------------------------------------------------- T-MACS
  {
    slug: "t-macs-risk-bands",
    name: "T-MACS Risk Bands for Suspected ACS",
    description: "Turns a T-MACS probability of acute coronary syndrome into its rule-out, observe or rule-in band.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["t-macs", "troponin", "chest pain", "acute coronary syndrome", "rule out", "hs-ctnt"],
    kind: "criteria",
    fields: [
      num("probability", "T-MACS probability of ACS", "percent", 0, 100, {
        hint: "From the published T-MACS equation or app, using ECG ischaemia, crescendo angina, right arm pain, vomiting, sweating, hypotension and arrival hs-cTnT",
      }),
    ],
    compute: ({ probability }) => {
      if (probability < 2) return { value: "Very low", tone: "ok", verdict: "ACS ruled out", detail: "Discharge can be considered." };
      if (probability < 5) return { value: "Low", tone: "caution", verdict: "Low risk", detail: "Consider a repeat troponin, for example at 3 hours, and discharge if it stays normal." };
      if (probability < 95) return { value: "Moderate", tone: "elevated", verdict: "Moderate risk", detail: "Serial troponin on a ward, then consider stress testing or CT coronary angiography." };
      return { value: "High", tone: "alarm", verdict: "ACS ruled in", detail: "Refer to cardiology and treat as ACS." };
    },
    guide: {
      use: "Use it after you have the T-MACS probability, to read off the action band for an adult with possible cardiac chest pain.",
      method: ["Below 2%: very low risk.", "2% to under 5%: low risk.", "5% to under 95%: moderate risk.", "95% or higher: high risk."],
      cautions: [
        "The logistic equation itself is not computed here, because its coefficients could not be confirmed. Get the probability from the original tool.",
        "hs-cTnT is not specific to ACS. Kidney failure, heart failure, sepsis, pulmonary embolism and myocarditis also raise it.",
        "Built for a single hs-cTnT measurement on arrival, in patients with chest pain within 12 to 24 hours.",
      ],
    },
    references: [{ text: "Body R, Carlton E, Sperrin M, et al. Emerg Med J. 2017;34(6):349-356.", url: "https://pubmed.ncbi.nlm.nih.gov/27565197/" }],
  },
  // ---------------------------------------------------------------- Vancouver
  {
    slug: "vancouver-chest-pain-rule",
    name: "Vancouver Chest Pain Rule",
    description: "Finds low-risk emergency chest pain patients aged 25 or over who may be discharged early without provocative testing.",
    category: "cardiology",
    alsoIn: ["medicine", "surgery"],
    keywords: ["vancouver chest pain rule", "chest pain", "early discharge", "emergency department", "troponin"],
    kind: "criteria",
    fields: [
      heading("Step one"),
      yes("abnormal_ecg", "Abnormal first ECG", 1, { initial: undefined, hint: "ST elevation, ST depression over 0.5 mm, Q waves, LVH, paced rhythm or LBBB" }),
      yes("troponin", "Positive troponin at 2 hours", 1, { initial: undefined }),
      yes("acs_nitrate_use", "Earlier ACS or nitrate use", 1, { initial: undefined }),
      heading("Step two", { when: (v) => v.abnormal_ecg === 0 && v.troponin === 0 && v.acs_nitrate_use === 0 }),
      yes("palpation", "Pain reproduced by pressing on the chest", 1, {
        initial: undefined,
        when: (v) => v.abnormal_ecg === 0 && v.troponin === 0 && v.acs_nitrate_use === 0,
      }),
      heading("Step three", { when: (v) => v.abnormal_ecg === 0 && v.troponin === 0 && v.acs_nitrate_use === 0 && v.palpation === 0 }),
      yes("age_50", "Age 50 or over", 1, { initial: undefined, when: (v) => v.abnormal_ecg === 0 && v.troponin === 0 && v.acs_nitrate_use === 0 && v.palpation === 0 }),
      yes("pain_radiate", "Pain spreads to the neck, jaw or left arm", 1, {
        initial: undefined,
        when: (v) => v.abnormal_ecg === 0 && v.troponin === 0 && v.acs_nitrate_use === 0 && v.palpation === 0,
      }),
    ],
    compute: ({ abnormal_ecg, troponin, acs_nitrate_use, palpation, age_50, pain_radiate }) => {
      if (abnormal_ecg === 1 || troponin === 1 || acs_nitrate_use === 1) {
        return { value: "Standard work-up", tone: "alarm", verdict: "Not eligible for early discharge", detail: "An abnormal ECG, positive 2-hour troponin or earlier ACS or nitrate use means the usual chest pain evaluation." };
      }
      if (palpation === 1) return { value: "Early discharge", tone: "ok", verdict: "Low risk: early discharge", detail: "Reproducible pain on palpation with a normal ECG and troponin allows discharge without provocative testing." };
      if (age_50 === 0 && pain_radiate === 0) return { value: "Early discharge", tone: "ok", verdict: "Low risk: early discharge", detail: "Younger than 50, no spread of pain, normal ECG and troponin." };
      return { value: "Standard work-up", tone: "caution", verdict: "Not low risk by this rule", detail: "Age 50 or over, or pain spreading to the neck, jaw or left arm, means the usual evaluation." };
    },
    guide: {
      use: "Use it for adults aged 25 or over with chest pain in the emergency department, once a 2-hour troponin is back.",
      method: ["Step 1: an abnormal ECG, positive 2-hour troponin or earlier ACS or nitrate use means standard work-up.", "Step 2: pain reproduced by palpation means early discharge.", "Step 3: age 50 or over, or pain spreading to the neck, jaw or left arm, means standard work-up. Otherwise early discharge."],
      cautions: [
        "Not for trauma or a visible non-cardiac cause on imaging, such as pneumothorax or pneumonia.",
        "Developed in Canada, Australia and New Zealand, where disease prevalence may differ from your setting.",
        "It identifies low risk of ACS within 30 days. It is not a diagnosis of non-cardiac pain.",
      ],
    },
    references: [
      { text: "Scheuermeyer FX, Wong H, Yu E, et al. CJEM. 2014;16(2):106-119.", url: "https://pubmed.ncbi.nlm.nih.gov/24626115/" },
      { text: "Cullen L, Greenslade JH, Than M, et al. Am J Emerg Med. 2014;32(2):129-134.", url: "https://pubmed.ncbi.nlm.nih.gov/24238485/" },
    ],
  },
  // ---------------------------------------------------------------- VACS-CCI
  {
    slug: "vacs-cci-score",
    name: "VACS-CCI Mortality Index",
    description: "Combines Charlson comorbidities with routine labs into a 0 to 100 index of all-cause mortality risk for general patients.",
    category: "medicine",
    alsoIn: ["community-medicine", "oncology", "nephrology"],
    keywords: ["vacs-cci", "vacs index", "charlson", "comorbidity", "all-cause mortality", "prostate cancer"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      num("age", "Age", "years", 18, 110, { hint: "Values outside 30 to 90 are treated as 30 or 90" }),
      pick("nonmeta", "Prostate cancer history", [["None", 0], ["Yes, not metastatic", 1], ["Yes, metastatic", 2]]),
      num("hgb", "Haemoglobin", "haemoglobin", 3, 22, { when: notMetastatic }),
      num("fib4", "FIB-4", "none", 0.1, 50, { when: notMetastatic }),
      num("egfr", "eGFR", "gfr", 2, 200, { when: notMetastatic }),
      num("albumin", "Albumin", "albumin", 1, 6, { when: notMetastatic }),
      num("wbc", "White cell count", "cells", 0.5, 100, { when: notMetastatic }),
      num("bmi", "Body mass index", "bmi", 10, 80, { when: notMetastatic }),
      yes("hepc", "Hepatitis C, current or past", 1, { when: notMetastatic }),
      heading("Charlson comorbidities", { when: notMetastatic }),
      yes("mi", "Myocardial infarction", 1, { when: notMetastatic }),
      yes("chf", "Heart failure", 1, { when: notMetastatic }),
      yes("pvd", "Peripheral vascular disease", 1, { when: notMetastatic }),
      yes("cevd", "Cerebrovascular disease", 1, { when: notMetastatic }),
      yes("dementia", "Dementia", 1, { when: notMetastatic }),
      yes("copd", "Chronic lung disease", 1, { when: notMetastatic }),
      yes("rd", "Rheumatic disease", 1, { when: notMetastatic }),
      yes("pud", "Peptic ulcer disease", 1, { when: notMetastatic }),
      pick("diabetes", "Diabetes", [["None", 0], ["Without chronic complications", 1], ["With chronic complications", 2]], { initial: 0, when: notMetastatic }),
      yes("pleg", "Hemiplegia or paraplegia", 2, { when: notMetastatic }),
      pick("kd", "Kidney disease", [["None", 0], ["Mild to moderate", 1], ["Severe", 3]], { initial: 0, when: notMetastatic }),
      pick("cancer", "Cancer, any site including prostate", [["None", 0], ["Any malignancy", 2], ["Metastatic solid tumour", 6]], { initial: 0, when: notMetastatic }),
      pick("ld", "Liver disease", [["None", 0], ["Mild", 1], ["Moderate to severe", 3]], { initial: 0, when: notMetastatic }),
    ],
    compute: (v): Outcome => {
      if (v.nonmeta === 2) return { value: "Not applicable", tone: "info", verdict: "Not suited to metastatic prostate cancer", detail: "Use a cancer-specific resource such as SEER for mortality in metastatic prostate cancer." };
      const age = clamp(v.age, 30, 90);
      const cage = (age - 50) / 5;
      const hgb = clamp(v.hgb, 6, 18) - 14;
      const fib4 = clamp(v.fib4, 0.5, 10);
      const egfr = (Math.min(v.egfr, 150) - 90) / 10;
      const albumin = clamp(v.albumin, 2, 5) - 4;
      const wbc = clamp(v.wbc, 2.5, 15) - 4;
      const bmi = clamp(v.bmi, 15, 50) - 25;
      const charlson = v.mi + v.chf + v.pvd + v.cevd + v.dementia + v.copd + v.rd + v.pud + v.diabetes + v.pleg + v.kd + v.cancer + v.ld;
      const charlsonRow = Math.min(charlson, 3);
      const ageColumn = v.age < 50 ? 0 : v.age < 65 ? 1 : v.age < 80 ? 2 : 3;
      const linear =
        -0.51336 * v.sex +
        0.27823 * cage + 0.00607 * cage ** 2 - 0.0005611 * cage ** 3 +
        -0.11488 * hgb + 0.02444 * hgb ** 2 + 0.0042 * hgb ** 3 +
        0.20496 * fib4 - 0.00601 * fib4 ** 2 +
        0.07083 * egfr + 0.03588 * egfr ** 2 + 0.00185 * egfr ** 3 +
        -0.40522 * albumin + 0.32603 * albumin ** 2 + 0.1555 * albumin ** 3 +
        -0.01138 * wbc + 0.05293 * wbc ** 2 - 0.00779 * wbc ** 3 + 0.0003402 * wbc ** 4 +
        -0.06054 * bmi + 0.0048 * bmi ** 2 - 0.0000979 * bmi ** 3 +
        0.27322 * v.hepc +
        0.00827 * v.mi + 0.4202 * v.chf + 0.14061 * v.pvd + 0.11353 * v.cevd + 0.48924 * v.dementia + 0.27853 * v.copd +
        -0.03368 * v.rd - 0.07366 * v.pud +
        (v.diabetes === 1 ? 0.05267 : v.diabetes === 2 ? 0.07546 : 0) -
        0.04908 * (v.pleg / 2) +
        (v.kd === 1 ? -0.19937 : v.kd === 3 ? -0.09766 : 0) +
        (v.cancer === 2 ? 0.09041 : v.cancer === 6 ? 1.18425 : 0) +
        (v.ld === 1 ? -0.04474 : v.ld === 3 ? 0.22568 : 0) +
        VACS_AGE_CHARLSON[charlsonRow][ageColumn];
      const score = round(((linear + 2.5390222) / 10.6663937) * 100, 1);
      return {
        value: score,
        unit: "VACS-CCI index",
        tone: "info",
        verdict: "A higher index means a higher risk of death from any cause",
        detail: "The index runs on a 0 to 100 scale. Conversion to a percentage mortality is not included.",
        rows: [["Charlson comorbidity points", String(charlson)]],
      };
    },
    guide: {
      use: "Use it to rank all-cause mortality risk in adults with chronic disease, including men with non-metastatic prostate cancer.",
      method: [
        "Sum the coefficients for sex, age, haemoglobin, FIB-4, eGFR, albumin, white cells, BMI, hepatitis C and each comorbidity (age, haemoglobin, eGFR, albumin, WBC and BMI enter as polynomials).",
        "Add the Charlson-by-age interaction, with Charlson groups 0, 1, 2 and 3 or more and age groups under 50, 50 to 64, 65 to 79 and 80 or more.",
        "Index = (sum + 2.5390222) ÷ 10.6663937 × 100.",
        "Values outside range are set to the nearest limit: age 30 to 90, Hb 6 to 18, FIB-4 0.5 to 10, albumin 2 to 5, WBC 2.5 to 15, BMI 15 to 50, eGFR up to 150.",
      ],
      cautions: [
        "HIV status is not an input to this combined index.",
        "Comorbidities were identified from diagnosis codes in the source study, which can miss some diagnoses.",
        "The kidney disease split into mild to moderate and severe differs from other Charlson versions.",
        "No mortality percentage is given: the conversion could not be confirmed.",
      ],
    },
    references: [
      { text: "McGinnis KA, Justice AC, Marconi VC, et al. Combining Charlson comorbidity and VACS indices improves prognostic accuracy for all-cause mortality for patients with and without HIV. 2021.", url: "https://pubmed.ncbi.nlm.nih.gov/33449466/" },
    ],
  },
  // ---------------------------------------------------------------- PCP-HF
  {
    slug: "pcp-hf-risk",
    name: "PCP-HF 10-Year Heart Failure Risk",
    description: "Ten-year risk of new heart failure in adults without heart failure, from the pooled cohort equations to prevent heart failure.",
    category: "cardiology",
    alsoIn: ["community-medicine", "medicine"],
    keywords: ["pcp-hf", "heart failure", "incident heart failure", "10-year risk", "prevention"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      pick("race", "Race", [["White", 0], ["Black", 1]]),
      num("age", "Age", "years", 30, 79),
      yes("smoker", "Current smoker"),
      num("bmi", "Body mass index", "bmi", 12, 70),
      yes("htn", "Takes blood pressure medicine"),
      num("sbp", "Systolic blood pressure", "mmHg", 70, 260),
      yes("dm", "Takes diabetes medicine"),
      num("glu", "Fasting glucose", "glucose", 40, 600),
      num("tc", "Total cholesterol", "cholesterol", 70, 450),
      num("hdl", "HDL cholesterol", "cholesterol", 10, 150),
      num("qrs", "QRS duration", "ms", 60, 220),
    ],
    compute: ({ sex, race, age, smoker, bmi, htn, sbp, dm, glu, tc, hdl, qrs }) => {
      const g = PCP_HF[`${race === 1 ? "black" : "white"}${sex === 1 ? "Female" : "Male"}` as keyof typeof PCP_HF];
      const lnAge = Math.log(age);
      const lnBmi = Math.log(bmi);
      const lnSbp = Math.log(sbp);
      const sbpTerm = htn === 1 ? g.sbpTreated * lnSbp + g.ageSbpTreated * lnAge * lnSbp : g.sbpUntreated * lnSbp + g.ageSbpUntreated * lnAge * lnSbp;
      const linear =
        g.lnAge * lnAge +
        g.lnAgeSquared * lnAge ** 2 +
        g.smoker * smoker +
        g.lnBmi * lnBmi +
        sbpTerm +
        (dm === 1 ? g.glucoseTreated : g.glucoseUntreated) * Math.log(glu) +
        g.lnTotal * Math.log(tc) +
        g.lnHdl * Math.log(hdl) +
        g.lnQrs * Math.log(qrs) +
        g.ageBmi * lnAge * lnBmi +
        g.ageSmoker * lnAge * smoker;
      const risk = round((1 - g.survival ** Math.exp(linear - g.meanCv)) * 100, 1);
      return {
        value: risk,
        unit: "% in 10 years",
        tone: "info",
        verdict: `${risk}% chance of developing heart failure within 10 years`,
        detail: "Higher risk justifies closer control of blood pressure, glucose, weight and other drivers. No published treatment cut-off is attached to this score.",
      };
    },
    guide: {
      use: "Use it in adults without known heart failure to discuss and target prevention.",
      method: [
        "Each sex and race group has its own coefficients on the natural logs of age, BMI, blood pressure, glucose, cholesterol, HDL and QRS duration.",
        "Blood pressure and glucose use a separate coefficient when the patient takes medicine for them. Interactions with age are included.",
        "Risk % = (1 − S0 ^ e^(sum − mean)) × 100, where S0 is the baseline 10-year survival of the group.",
      ],
      cautions: [
        "Race is part of the original model and is kept for fidelity. It reflects differences in observed incidence, not biology.",
        "Developed in US cohorts and validated in the US and Europe.",
        "Coefficients are as printed in the reference, to two decimals.",
      ],
    },
    references: [
      { text: "Khan SS, Ning H, Shah SJ, et al. J Am Coll Cardiol. 2019;73(19):2388-2397.", url: "https://pubmed.ncbi.nlm.nih.gov/31097157/" },
    ],
  },
  // ---------------------------------------------------------------- ADHERE
  {
    slug: "adhere-risk-tree",
    name: "ADHERE Risk Tree for Acute Heart Failure",
    description: "Sorts patients admitted with acute decompensated heart failure into low, intermediate and high in-hospital mortality risk.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["adhere", "acute decompensated heart failure", "in-hospital mortality", "bun", "creatinine", "risk tree"],
    kind: "criteria",
    fields: [
      yes("bun", "BUN 43 mg/dL (15.35 mmol/L urea) or higher", 1, { initial: undefined }),
      yes("sbp", "Systolic blood pressure under 115 mmHg", 1, { initial: undefined }),
      yes("cr", "Creatinine 2.75 mg/dL (243 µmol/L) or higher", 1, { initial: undefined, when: (v) => v.bun === 1 && v.sbp === 1 }),
    ],
    compute: ({ bun, sbp, cr }) => {
      if (bun === 1 && sbp === 1 && cr === 1) return { value: "High risk", tone: "alarm", verdict: "Highest-risk group", detail: "About 21.9% in-hospital mortality in the derivation cohort." };
      if (bun === 0 && sbp === 0) return { value: "Low risk", tone: "ok", verdict: "Lowest-risk group", detail: "About 2.1% in-hospital mortality in the derivation cohort." };
      return { value: "Intermediate risk", tone: "caution", verdict: "Intermediate-risk group", detail: "In-hospital mortality fell between the low and high groups. The tree has three intermediate groups, and their separate figures are not given here." };
    },
    guide: {
      use: "Use it on admission with acute decompensated heart failure for a quick grouping by risk of death in hospital.",
      method: ["BUN below 43 and systolic pressure 115 or higher: low risk.", "BUN 43 or higher, systolic pressure below 115 and creatinine 2.75 or higher: high risk.", "Every other combination: intermediate risk."],
      cautions: [
        "Only in-hospital mortality, not longer-term outcomes.",
        "Three variables cannot capture individual risk. Heart rate and age were left out for simplicity.",
        "Registry data, so treatment and documentation varied between hospitals.",
      ],
    },
    references: [{ text: "Fonarow GC, Adams KF Jr, Abraham WT, et al. JAMA. 2005;293(5):572-580.", url: "https://pubmed.ncbi.nlm.nih.gov/15687312/" }],
  },
  // ---------------------------------------------------------------- CARE
  {
    slug: "care-cardiac-anesthesia-risk",
    name: "CARE, Cardiac Anesthesia Risk Evaluation",
    description: "Five-level class for risk of death and complications after cardiac surgery, with an emergency flag.",
    category: "anesthesia",
    alsoIn: ["cardiology", "surgery", "critical-care"],
    keywords: ["care score", "cardiac anesthesia risk", "cardiac surgery", "perioperative risk", "morbidity"],
    kind: "scale",
    fields: [
      pick("care", "Patient status", [
        ["Stable heart disease, no other medical problems, non-complex surgery", 1],
        ["Stable heart disease, one or more controlled medical problems, non-complex surgery", 2],
        ["Any uncontrolled medical problem, or complex surgery", 3],
        ["Any uncontrolled medical problem and complex surgery", 4],
        ["Chronic or advanced heart disease, surgery as a last hope", 5],
      ], { hint: "Complex surgery: redo operation, combined valve and bypass, multiple valves, LV aneurysm repair, post-infarct VSD repair, bypass of diffusely diseased vessels" }),
      yes("e", "Emergency: surgery as soon as the diagnosis is made and a theatre is free", 1, { optional: true, when: (v) => v.care >= 3 }),
    ],
    compute: ({ care, e }) => {
      const emergency = e === 1 ? "E" : "";
      const classes = [
        { tone: "ok", verdict: "CARE 1: lowest risk" },
        { tone: "caution", verdict: "CARE 2: low to moderate risk" },
        { tone: "elevated", verdict: "CARE 3: high risk" },
        { tone: "alarm", verdict: "CARE 4: very high risk" },
        { tone: "alarm", verdict: "CARE 5: highest risk" },
      ] as const;
      const entry = classes[care - 1];
      return {
        value: `CARE ${care}${emergency}`,
        tone: entry.tone,
        verdict: entry.verdict,
        detail: e === 1 ? "The emergency flag raises risk further." : "Use with clinical judgement and other risk indices.",
      };
    },
    guide: {
      use: "Use it before cardiac surgery in adults to place the patient on a five-level scale built on how stable the disease is and how complex the operation.",
      method: ["Rate the patient from 1 to 5 using control of medical problems and complexity of surgery.", "For levels 3 to 5, add E if surgery is an emergency."],
      cautions: [
        "Observed mortality and morbidity for each level are not reproduced here.",
        "Not for adults having heart transplant or ventricular assist device surgery, for under 18s, or for non-cardiac surgery.",
        "Middle levels depend on the clinician's judgement of whether problems are controlled.",
      ],
    },
    references: [
      { text: "Dupuis JY, Wang F, Nathan H, et al. Anesthesiology. 2001;94(2):194-204.", url: "https://pubmed.ncbi.nlm.nih.gov/11176081/" },
      { text: "Ouattara A, Landi M, Le Manach Y, et al. Anesthesiology. 2004;100(6):1405-1410.", url: "https://pubmed.ncbi.nlm.nih.gov/15166559/" },
    ],
  },
];

export default calcs;
