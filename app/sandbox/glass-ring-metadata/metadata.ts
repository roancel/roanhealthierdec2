/** Placeholder copy: what each circle could hold. Every entry is invented. */
const RECORDS: string[][] = [
  ["Trial match", "Phase 2", "Open label", "Status recruiting", "Sites 14", "Arm B", "Cohort 3", "ECOG 0-1", "Distance 11 mi", "Updated 04:12", "Eligibility 9/10", "Slots 6"],
  ["Genomic profile", "Panel 523 genes", "TMB 11.2", "MSI stable", "Variant p.G12C", "VAF 0.34", "Fusion none", "Germline negative", "Depth 812x", "Purity 0.62", "Ploidy 2.4"],
  ["Imaging", "CT chest", "Series 4", "Slice 0.6 mm", "Lesion 18 mm", "Change -22%", "Volume 2.9 cc", "Contrast IV", "Prior 08 weeks", "Reads 2", "Window lung"],
  ["Pathology", "Slide 07", "Stain H&E", "PD-L1 TPS 60%", "Ki-67 28%", "Grade 2", "Margin clear", "Nodes 0/14", "Block A3", "Scan 40x", "Review complete"],
  ["Publications", "Indexed 38.2M", "Relevant 1,204", "Cited 96", "New this week 17", "Full text 88%", "Meta-analysis 4", "Guideline v3", "Evidence level 1B", "Language 41"],
  ["Laboratory", "WBC 6.1", "HGB 13.4", "PLT 248", "ALT 22", "AST 19", "Creatinine 0.9", "eGFR 94", "LDH 171", "Albumin 4.3", "Drawn 07:40", "Flags 0"],
  ["Treatment history", "Line 2", "Cycle 6", "Response partial", "Interval 21 days", "Dose 200 mg", "Toxicity grade 1", "Progression none", "PFS 9.4 mo", "Adherence 98%"],
];

/** A circle's record as one line that can be read round and round. */
export function composeRecord(circle: number) {
  return `${RECORDS[circle % RECORDS.length].join(" / ")} / `.toUpperCase();
}
