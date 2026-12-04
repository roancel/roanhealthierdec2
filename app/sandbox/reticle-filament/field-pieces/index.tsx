import type { ReactNode } from "react";
import { BoxGrid, boxGridSize, ProfileMatch, profileMatchSize, SurvivalCurves, survivalSize, WhiskerChart, whiskerSize } from "./charts";
import { DetachedMatch, detachedMatchSize, TrialCard, trialCardSize, TrialNodes, trialNodesSize, TrialRing, trialRingSize, TreatmentRing, treatmentRingSize } from "./matches";
import { DotDiagonal, dotDiagonalSize, DotMerge, dotMergeSize, DotRipple, dotRippleSize, DotSearch, dotSearchSize, ResearchDots, researchDotsSize } from "./dots";
import { CaseTimeline, caseTimelineSize, CellInterface, cellInterfaceSize } from "./diagrams";
import { Guidance, guidanceSize, Literature, literatureSize, TrialScan, trialScanSize } from "./cards";

/**
 * The data-visualisation pieces of Diego's D3 prototype (healthier, D1-Sphere, app/d3), redrawn as
 * ink line-art for the research field: static, deterministic, server-renderable. `width` and
 * `height` are the exact box each piece's root fills at scale 1.
 */
export type FieldPiece = { id: string; name: string; group: string; width: number; height: number; render: () => ReactNode };

const piece = (id: string, name: string, group: string, size: { width: number; height: number }, Render: () => ReactNode): FieldPiece => ({
  id,
  name,
  group,
  width: size.width,
  height: size.height,
  render: () => <Render />,
});

const CHARTS = "D3 · Charts";
const MATCHES = "D3 · Matches";
const DOTS = "D3 · Dots";
const DIAGRAMS = "D3 · Diagrams";
const CARDS = "D3 · Cards";

export const D3_PIECES: FieldPiece[] = [
  piece("d3-whisker-chart", "Signal study", CHARTS, whiskerSize, WhiskerChart),
  piece("d3-box-grid", "Box grid", CHARTS, boxGridSize, BoxGrid),
  piece("d3-survival-curves", "Outcomes over time", CHARTS, survivalSize, SurvivalCurves),
  piece("d3-profile-match", "Molecular match", CHARTS, profileMatchSize, ProfileMatch),

  piece("d3-treatment-ring", "Treatment match", MATCHES, treatmentRingSize, TreatmentRing),
  piece("d3-detached-match", "Your mutation", MATCHES, detachedMatchSize, DetachedMatch),
  piece("d3-trial-ring", "Trial ring", MATCHES, trialRingSize, TrialRing),
  piece("d3-trial-nodes", "Trial nodes", MATCHES, trialNodesSize, TrialNodes),
  piece("d3-trial-card", "Trial match", MATCHES, trialCardSize, TrialCard),

  piece("d3-research-dots", "Papers & trials", DOTS, researchDotsSize, ResearchDots),
  piece("d3-dot-merge", "Dot merge", DOTS, dotMergeSize, DotMerge),
  piece("d3-dot-ripple", "Dot ripple", DOTS, dotRippleSize, DotRipple),
  piece("d3-dot-diagonal", "Dot diagonal", DOTS, dotDiagonalSize, DotDiagonal),
  piece("d3-dot-search", "Trial search", DOTS, dotSearchSize, DotSearch),

  piece("d3-case-timeline", "Genome ring", DIAGRAMS, caseTimelineSize, CaseTimeline),
  piece("d3-cell-interface", "Cell interface", DIAGRAMS, cellInterfaceSize, CellInterface),

  piece("d3-literature", "Research paper", CARDS, literatureSize, Literature),
  piece("d3-trial-scan", "Trial scan", CARDS, trialScanSize, TrialScan),
  piece("d3-guidance", "Possible match", CARDS, guidanceSize, Guidance),
];
