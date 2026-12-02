/** What a circle looks into: where its thread begins, where it goes, and what may branch from it. Placeholder copy. */
export interface Inquiry {
  steps: string[];
  branches: string[];
}

const TOPICS: [string[], string[]][] = [
  [["Analyzing...", "Pulling 3 new trials", "Phase II, opened Oct", "Slots open: 6"], ["Within 42 miles", "Arm B"]],
  [["Reading pathology", "Grade 2", "Margins clear", "Ki-67 28%"], ["Slide 07", "PD-L1 60%"]],
  [["Reading genes...", "Exon 19 deletion", "MET amplified", "Copy number 9.2"], ["TP53 R273H", "TMB 11.2"]],
  [["Comparing scans", "Left lung nodule", "14 to 19 mm", "Growth in 4 months"], ["CT, 0.6 mm", "Two reads"]],
  [["Reading 312 studies", "41 relevant", "Evidence level 1B", "Shrank in 47 of 100"], ["Guideline v4", "New this week: 17"]],
  [["Checking labs", "CEA rising", "9.8 ng/mL", "ALT in range"], ["12 months", "Flags: 1"]],
  [["Reading history", "Velotinib, line 2", "Response, then growth", "Cycle 6"], ["Once daily", "Grade 1 effects"]],
  [["Checking fit...", "9 of 10 criteria", "Asks for tissue", "Biopsy on file"], ["ECOG 0-1", "Cohort 3"]],
  [["Finding sites", "14 recruiting", "Cedar Hollow", "42 miles"], ["Brightwater", "Opens Monday"]],
  [["Analyzing...", "Resistance pattern", "MET bypass", "Combination likely"], ["Retest blood", "2 mechanisms"]],
  [["Asking oncology", "Dr. Okafor", "Visit at 10:40", "3 questions ready"], ["Second opinion", "Notes sent"]],
  [["Checking approvals", "Approved 2025", "With velotinib", "Covered"], ["Label updated", "Prior auth"]],
  [["Reading records", "2,481 pages", "4 clinics", "p. 1,284"], ["Report found", "Since 2022"]],
  [["Analyzing...", "Similar cases: 218", "Outcomes matched", "Median 9.4 months"], ["Age 55-65", "Same variant"]],
  [["Checking safety", "Interactions: 0", "Liver in range", "Dose 200 mg"], ["Watch: rash", "eGFR 94"]],
  [["Pulling 3 new trials", "SYN-401 fits", "SYN-215 likely", "SYN-388 ruled out"], ["To confirm: 1", "Updated 04:12"]],
];

export function inquiryOf(circle: number): Inquiry {
  const [steps, branches] = TOPICS[circle % TOPICS.length];
  return { steps, branches };
}

/** What a long way to another thread is made of. */
export const LINKS = ["Cross-checking", "Shared finding", "Matching", "Weighing both", "Connecting", "Same patient", "Agrees"];
