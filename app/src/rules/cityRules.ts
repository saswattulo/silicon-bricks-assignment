// A rule set for a city other than Bangkok. Bangkok keeps its own code path in engine.ts
// (the original assignment); every other city is a table of rules behind this interface, and
// engine.ts builds the envelopes, concepts and checklists from it the same way for all of them.
// See docs/DECISIONS.md §6 onwards for each city's sources and judgement calls.

import type { Analysis, BuildingType, Check, Concept, Inputs, Limits, Road } from './engine'
import type { CityId } from './cities'
import type { ZoneCode } from './zones'

/** One plot edge, as the rules see it. */
export interface EdgeCtx {
  /** front: on a road. rear: not on a road and roughly parallel to the main road. side: the rest. */
  kind: 'front' | 'rear' | 'side'
  road: Road | null
  /** Which way the edge faces out of the plot: mostly north/south, or mostly east/west. */
  facing: 'ns' | 'ew'
  len: number
}

/** Facts about the plot that every rule reads. */
export interface SiteCtx {
  plotArea: number
  road: number // widest abutting road, m
  edges: EdgeCtx[]
  depth: number // deepest point of the plot measured from the main road line, m
}

export interface FarInfo {
  base: number // FAR before anything is bought or claimed
  max: number // most FAR the rules allow on this plot, for a building of the given height
  bonusPct: number
  rowLabel: string // table row the plot falls in, shown in the panel
  reason: string // one line for "Max floor area"
  source: string
}

export interface RuleRow {
  label: string
  limit: string
  detail?: string
  source: string
}

export interface CityRules {
  id: CityId
  zone: ZoneCode
  /** Height at which high-rise rules start (m). */
  highRiseM: number
  /** Words for "high-rise" in this city, e.g. "high-rise (32 m or more)". */
  highRiseText: string
  classSource: string
  /** A plot on a narrower road cannot be built on at all. */
  minRoad: number
  minRoadText: string
  far(inp: Inputs, s: SiteCtx, h: number): FarInfo
  /** Required distance from plot edge i to a building of total height h (m). */
  setback(inp: Inputs, s: SiteCtx, i: number, h: number): number
  setbackText(inp: Inputs, s: SiteCtx, h: number): string
  setbackSource: string
  /** Heights (m) where the setback rules step; the envelope is drawn in bands between them. */
  breaks(inp: Inputs, s: SiteCtx): number[]
  /** Ground coverage cap, % of plot, for a building of height h; null = no cap. */
  coverage(inp: Inputs, s: SiteCtx, h: number): number | null
  coverageSource?: string // set when the city has a coverage rule, so the checklist shows it
  /** Height in front of the road: H <= ratio x (road width + distance back from the road edge). */
  plane?: { ratio: number; free?: (roadWidth: number) => number; label: string; source: string }
  /** Mapped height limit (m); Infinity for none. */
  heightLimit(inp: Inputs, s: SiteCtx): number
  heightText?: string
  heightSource?: string
  /** Height caps to try for the tower concept; the best one that passes is kept. */
  towerRows(inp: Inputs, s: SiteCtx): number[]
  /** Required parking spaces for a gross floor area (excluding parking) and unit count. */
  parking(inp: Inputs, g: number, units: number): number
  parkingRule(inp: Inputs): string
  parkingSource: string
  lowTagline: string
  towerTagline(inp: Inputs, s: SiteCtx, hMax: number): string
  extraChecks(inp: Inputs, L: Limits, c: Concept, s: SiteCtx): Check[]
  ruleRows(a: Analysis, type: BuildingType): RuleRow[]
  /** An optional lookup table shown under the rules, e.g. FAR by road width. */
  table?: { title: string; rows: { label: string; value: string }[] }
}

export function isCommercialUse(t: BuildingType): boolean {
  return t !== 'condo'
}
