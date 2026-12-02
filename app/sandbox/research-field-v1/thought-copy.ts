/** A step of a thought: what it says while it is being worked on, and once it is done. */
export type Step = [doing: string, done: string];

const found: Step = ["Looking for context.", "Context found."];

/** What an orb thinks as it rolls over each part of the sheet. Placeholder copy. */
export const THOUGHTS: Record<string, Step[][]> = {
  Records: [[["Reading history.", "History read."], ["Saving 8 data points.", "8 data points saved."], found], [["Opening p. 1,284.", "Report found."], ["Reading 2,481 pages.", "2,481 pages read."], found]],
  "Fig. 2": [[["Comparing scans.", "Growth found."], ["Measuring 6 scans.", "14 to 19 mm."], found]],
  Labs: [[["Checking labs.", "CEA rising."], ["Saving 4 data points.", "4 data points saved."], found]],
  "Fig. 7": [[["Checking safety.", "Mostly grade 1."], ["Weighing 9 side effects.", "Watch: rash."], ["Checking liver.", "In range."]]],
  Treatment: [[["Checking approvals.", "Approved 2025."], ["Reading the label.", "With velotinib."], found]],
  "Fig. 1": [[["Reading curves.", "Curves read."], ["Saving 12 data points.", "12 data points saved."], ["Finding median.", "9.4 months."]]],
  "Genes & tissue": [[["Reading genes.", "MET amplified."], ["Saving 7 data points.", "7 data points saved."], found]],
  "Fig. 5": [[["Matching cases.", "218 similar."], ["Following 14 people.", "5 still on drug."], found]],
  "Fig. 3": [[["Reading responses.", "36 read."], ["Saving 36 data points.", "36 data points saved."], found]],
  "Table 2": [[["Pulling 6 studies.", "6 studies read."], ["Comparing outcomes.", "SYN-401 leads."], found]],
  "Fig. 4": [[["Weighing subgroups.", "MET: 0.41."], ["Saving 9 data points.", "9 data points saved."], found]],
  "Table 1": [[["Checking likeness.", "Alike."], ["Matching 7 traits.", "6 of 7 match."], found]],
  "Fig. 6": [[["Scanning genes.", "MET stands out."], ["Reading 19,400 genes.", "19,400 genes read."], found]],
  "Fig. 10": [[["Reading curves.", "Curves read."], ["Saving 10 data points.", "10 data points saved."], found]],
  "Fig. 11": [[["Reading blood.", "MET stands out."], ["Matching tissue.", "Tissue agrees."], found]],
  Exons: [[["Aligning reads.", "Exon 19 deletion."], ["Saving 5 sequences.", "5 sequences saved."], found]],
  "Fig. 8": [[["Modeling dose.", "Dose modeled."], ["Fitting 3 curves.", "3 curves fitted."], found]],
  Notes: [[["Checking tests.", "Retest tissue."], ["Reading 218 cases.", "218 cases read."], found]],
  Trials: [[["Checking fit.", "Fits."], ["Weighing 10 criteria.", "9 of 10 met."], ["Finding sites.", "42 miles away."]]],
  "Fig. 9": [[["Finding patterns.", "MET bypass."], ["Reading 32 specimens.", "6 of 32 match."], found]],
  Guideline: [[["Opening guideline.", "Version 4.2026."], ["Saving 3 data points.", "3 data points saved."], found]],
  "Table 3": [[["Sorting variants.", "2 likely drivers."], ["Saving 8 data points.", "8 data points saved."], found]],
  Literature: [[["Reading studies.", "41 relevant."], ["Saving 8 data points.", "8 data points saved."], found], [["Cross-checking.", "Sources agree."], ["Reading 312 studies.", "312 studies read."], found]],
};
