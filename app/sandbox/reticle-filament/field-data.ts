/** Placeholder research: invented studies, invented numbers. */
export const FOREST = [
  ["All patients", "548", 0.58, 0.47, 0.72],
  ["Age under 65", "306", 0.54, 0.4, 0.72],
  ["Age 65 and over", "242", 0.63, 0.46, 0.86],
  ["Never smoked", "341", 0.5, 0.38, 0.66],
  ["Smoked before", "207", 0.71, 0.51, 0.98],
  ["Exon 19 deletion", "317", 0.49, 0.36, 0.66],
  ["L858R", "231", 0.72, 0.52, 0.99],
  ["Brain metastases", "168", 0.66, 0.46, 0.95],
  ["MET amplified", "112", 0.41, 0.26, 0.64],
] as const;

export const RESPONSE = [34, 26, 20, 14, 11, 6, 2, -4, -9, -13, -18, -22, -26, -29, -31, -34, -36, -38, -41, -44, -46, -48, -51, -53, -56, -58, -61, -64, -68, -71, -75, -80, -86, -94, -100, -100];

export const BASELINE = [
  ["Median age, y", "62", "63", "0.71"],
  ["Female", "164 (60%)", "159 (58%)", "0.66"],
  ["ECOG 0", "118 (43%)", "121 (44%)", "0.80"],
  ["Adenocarcinoma", "267 (97%)", "270 (99%)", "0.24"],
  ["Stage IV", "251 (92%)", "248 (91%)", "0.76"],
  ["CNS disease", "82 (30%)", "86 (31%)", "0.71"],
  ["Prior TKI", "274 (100%)", "274 (100%)", "–"],
] as const;

export const ADVERSE = [
  ["Rash", 61, 7], ["Diarrhea", 48, 4], ["Paronychia", 44, 3], ["Edema", 39, 6], ["Fatigue", 33, 2],
  ["Nausea", 29, 1], ["ALT raised", 24, 5], ["Stomatitis", 22, 1], ["Neutropenia", 14, 6],
] as const;

export const OUTCOMES = [
  ["SYN-401", "II", "100", "47%", "8.3", "0.41"],
  ["SYN-215", "I/II", "64", "39%", "6.9", "0.55"],
  ["SYN-388", "III", "548", "52%", "9.1", "0.58"],
  ["SYN-176", "II", "82", "31%", "5.6", "0.69"],
  ["SYN-340", "III", "421", "44%", "7.4", "0.63"],
  ["SYN-052", "II", "57", "28%", "4.8", "0.77"],
] as const;

/** One row a gene, one column a specimen: . none, m mutated, a amplified, d deleted. */
export const ONCOPRINT = [
  ["EGFR", "mmmmmmmmmmmmmmmmmmmmmmmm....m..."],
  ["TP53", "mm.mm..mmm.m.mm..mm.m.mmm.m..m.."],
  ["MET", "aaaaaa.a.....a....a.............."],
  ["PIK3CA", "..m...m.....m........m...m......"],
  ["RB1", ".d..d......d......d.........d..."],
  ["CDKN2A", "dd...d.dd..d....d..d..d....dd..."],
  ["ERBB2", ".....a.......a............a.m..."],
  ["KRAS", "............................mm.m"],
  ["STK11", "..........................m..d.m"],
  ["MYC", "..a....a....a......a......a....."],
] as const;

export const SEQUENCE = [
  ["745", "AAG GAA TTA AGA GAA GCA ACA TCT"],
  ["746", "AAG ··· ··· ··· ··· ··· ACA TCT"],
  ["790", "CTC ACC TCC ACC GTG CAG CTC ATC"],
  ["858", "GGG CGG GCC AAA CTG CTG GGT GCG"],
  ["1003", "GAC TAC CGA GCT ACT TTT CCA GAA"],
] as const;

export const NOTES = [
  { claim: "Resistance is rarely one thing. In 4 of 10 tumours, two or more mechanisms were found side by side.", source: "Cohort, 2025 · 412 biopsies" },
  { claim: "Circulating DNA cleared by week six in those who went on to respond the longest.", source: "Biomarker analysis, 2026" },
];
