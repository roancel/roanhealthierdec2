export interface Row {
  label: string;
  value: string;
  /** Part of the thread that runs from the finding to the study to the trial. */
  marked?: boolean;
  notes?: string[];
}

export const RECORDS: Row[] = [
  { label: "2022-03-14", value: "Surgery. Margins clear." },
  { label: "2022-05-02", value: "Chemotherapy, four cycles." },
  { label: "2024-02-11", value: "Genomic panel sent at recurrence." },
  { label: "p. 1,284", value: "Report filed. No matching drug then." },
  { label: "2024-12-09", value: "Velotinib started, once daily." },
  { label: "2025-06-03", value: "Scan: response. 22 to 12 mm." },
  { label: "2026-10-26", value: "Scan: growth. 14 to 19 mm." },
  { label: "2026-11-13", value: "Visit with Dr. Okafor, 10:40 AM." },
];

/** Left lung nodule, mm. */
export const NODULE = [22, 12, 12, 12, 14, 19];

export const GENES: Row[] = [
  { label: "Histology", value: "Adenocarcinoma. TTF-1 positive." },
  { label: "EGFR", value: "Exon 19 deletion, detected." },
  { label: "MET", value: "Copy number 9.2. Amplified.", marked: true },
  { label: "TP53", value: "R273H, detected." },
  { label: "ALK ROS1 RET", value: "Not detected." },
  { label: "PD-L1", value: "Tumour proportion score 10%." },
  { label: "TMB", value: "4 mutations per megabase." },
];

export const LABS: Row[] = [
  { label: "CEA", value: "4.1, 4.4, 6.0, 9.8 ng/mL. Rising." },
  { label: "ALT", value: "31 U/L. In range." },
  { label: "Creatinine", value: "0.9 mg/dL. In range." },
  { label: "Hemoglobin", value: "12.9 g/dL. In range." },
];

export const LITERATURE = [
  {
    claim: "When cancers like this one stop responding to this class of medicine, extra copies of MET are among the more common reasons.",
    source: "Review of 41 studies, 2025",
  },
  {
    claim: "Adding a medicine that blocks MET, while continuing the first, shrank tumours in 47 of 100 people.",
    source: "Phase II, 2026 · single arm · 100 people",
    marked: true,
  },
  {
    claim: "Switching to chemotherapy remains a standard next step, with or without immunotherapy.",
    source: "Guideline, version 4.2026",
  },
  {
    claim: "A blood test can miss MET amplification that a tissue biopsy would find.",
    source: "Comparison study, 2024 · 218 people",
  },
];

export const TRIALS: Row[] = [
  {
    label: "SYN-401",
    value: "Phase II. Opened Oct 2026.",
    marked: true,
    notes: ["Cedar Hollow Cancer Institute · 42 miles", "Asks for MET amplification on tissue or blood."],
  },
  {
    label: "SYN-215",
    value: "Phase I/II. Recruiting.",
    notes: ["Brightwater Lung Center · 61 miles", "Asks for a blood test showing MET."],
  },
  { label: "SYN-388", value: "Phase III. Does not fit.", notes: ["Asks for no earlier velotinib."] },
  // The number was hidden behind a bubble in the reference; this one is a reading of its upper edge.
  { label: "SYN-029", value: "Phase I. To confirm.", notes: ["Asks for a measurement the record lacks."] },
];

export const TREATMENT: Row[] = [{ label: "Corabimab", value: "Approved 2025 for MET, with velotinib." }];
