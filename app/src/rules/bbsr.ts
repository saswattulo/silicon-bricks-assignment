// Bhubaneswar Development Authority (BDA) area: the Odisha Development Authorities
// (Planning and Building Standards) Rules, 2020 ("ODA Rules"), which apply to every
// development authority in Odisha including BDA, as amended up to the Second Amendment
// Rules, 2025 (Gazette No. 1603, 10 June 2025). Read table by table from the gazette text;
// see docs/DECISIONS.md §11 for sources and every judgement call.

import type { BuildingType } from './engine'

/** "High Rise Building": height 15 m or more (ODA Rules 2020, rule 2(1)(lxxiii)). */
export const BBSR_HIGH_RISE_M = 15

/** Rule 35, Table No. 7: FAR by the width of the road the plot abuts. */
export const FAR_BY_ROAD: { minRoad: number; base: number; max: number; label: string }[] = [
  { minRoad: 0, base: 1.5, max: 1.5, label: 'under 6 m' },
  { minRoad: 6, base: 2, max: 2, label: '6 to under 9 m' },
  { minRoad: 9, base: 2, max: 3, label: '9 to under 12 m' },
  { minRoad: 12, base: 2, max: 4, label: '12 to under 18 m' },
  { minRoad: 18, base: 2, max: 5, label: '18 to under 30 m' },
  { minRoad: 30, base: 2, max: 6, label: '30 to under 60 m' },
  { minRoad: 60, base: 2, max: 7, label: '60 m and above' },
]

export function farForRoad(width: number) {
  let row = FAR_BY_ROAD[0]
  for (const r of FAR_BY_ROAD) if (width >= r.minRoad) row = r
  return row
}

/** Commercial buildings include hotels (rule 2(1)(xxvii)). */
export function isCommercial(t: BuildingType): boolean {
  return t !== 'condo'
}

/**
 * Base FAR (free) and maximum FAR (with purchasable FAR or TDR, rule 35(3)) for a use.
 * Commercial buildings on a road 18 m or wider get a base FAR of 5 (rule 35(8), 2025).
 * In a Transit Oriented Zone or Mixed Use Zone, plots over 2,000 m² on a road of 18 m or more
 * get +25% on the maximum (rule 35(5)); commercial buildings get +40% (2025 proviso).
 */
export function bbsrFar(width: number, type: BuildingType, plotArea: number, tozMuz: boolean) {
  const row = farForRoad(width)
  const commercial = isCommercial(type)
  const base = commercial && width >= 18 ? Math.min(row.max, 5) : row.base
  const bonusOk = tozMuz && width >= 18 && plotArea > 2000
  const bonusPct = bonusOk ? (commercial ? 40 : 25) : 0
  const max = row.max * (1 + bonusPct / 100)
  return { row, base, max, bonusPct, bonusOk }
}

/** Rule 33, Table No. 6: setback on all sides and ground coverage by building height. */
export const SETBACK_BY_HEIGHT: { upTo: number; setback: number; coverage: number | null; label: string }[] = [
  { upTo: 12, setback: 2, coverage: null, label: 'up to 12 m' },
  { upTo: 15, setback: 3, coverage: null, label: 'over 12 m, under 15 m' },
  { upTo: 18, setback: 4.5, coverage: 50, label: '15 to 18 m' },
  { upTo: 40, setback: 6, coverage: 40, label: 'over 18 m, up to 40 m' },
  { upTo: Infinity, setback: 9, coverage: 40, label: 'over 40 m' },
]

export function heightRow(h: number) {
  const T = SETBACK_BY_HEIGHT
  const e = 1e-6
  if (h <= 12 + e) return T[0]
  if (h < 15 - e) return T[1] // "more than 12 and less than 15"
  if (h <= 18 + e) return T[2] // "15 and up to 18"
  if (h <= 40 + e) return T[3]
  return T[4]
}

/** Minimum setback on every side, road side included, for a building of height h. */
export function bbsrSetback(h: number): number {
  return heightRow(h).setback
}

/**
 * Maximum ground coverage (% of plot) for a building of height h, or null for no limit.
 * Since the Second Amendment Rules 2025, rule 33(5)(i): no limit for commercial buildings.
 */
export function bbsrCoverage(h: number, type: BuildingType): number | null {
  if (isCommercial(type)) return null
  return heightRow(h).coverage
}

/** Rule 31: means of access. Every plot needs a 6 m road; hotels, offices and high-rise need 12 m. */
export function minRoadFor(type: BuildingType, highRise: boolean): { width: number; why: string } {
  if (type === 'hotel') return { width: 12, why: 'hotels need a road of at least 12 m (rule 31(3))' }
  if (type === 'office') return { width: 12, why: 'office complexes need a road of at least 12 m (rule 31(3))' }
  if (highRise) return { width: 12, why: 'high-rise buildings need a road of at least 12 m (rule 31(3))' }
  return { width: 6, why: 'every plot needs a road of at least 6 m (rule 31(2))' }
}

/** Rule 37, Table No. 9 as substituted in 2025: parking area as % of the built-up area counted in FAR. */
export const PARKING_PCT: Record<BuildingType, number> = { condo: 30, hotel: 30, office: 30 }

/** Rule 30: one tree per 80 m² of plot (plots over 115 m²), and half of the open space pervious. */
export function treesRequired(plotArea: number): number {
  return plotArea > 115 ? Math.ceil(plotArea / 80) : 0
}

/** EIA Notification 2006, Schedule item 8(a)/8(b): built-up area thresholds for environmental clearance. */
export function ecCategory(builtUp: number): string | null {
  if (builtUp >= 150000) return 'Item 8(b), township and area development: environmental clearance with EIA'
  if (builtUp >= 20000) return 'Item 8(a), building and construction: state environmental clearance (SEIAA)'
  return null
}
