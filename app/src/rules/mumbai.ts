// Greater Mumbai: Development Control and Promotion Regulations for Greater Mumbai 2034
// (DCPR 2034), in force from 13 November 2018. Read from the MCGM / Maharashtra Urban
// Development Department text (dtp.maharashtra.gov.in/wp-content/uploads/2025/01/MUMBAI-DCPR.pdf).
// Judgement calls are in docs/DECISIONS.md §7.

import { type Check, fmt } from './engine'
import type { CityRules, RuleRow, SiteCtx } from './cityRules'
import { isCommercialUse } from './cityRules'
import { ecCategory } from './bbsr'
import type { BuildingType, Inputs } from './engine'

/** "High-rise building": above 32 m (DCPR reg. 2; fire service rules start here). */
export const MUM_HIGH_RISE_M = 32

/** Reg. 30, Table 12: permissible FSI by road width = zonal (basic) + premium + TDR. */
export const FSI_BY_ROAD: { minRoad: number; label: string; island: [number, number, number]; suburbs: [number, number, number] }[] = [
  { minRoad: 0, label: 'under 9 m', island: [1.33, 0, 0], suburbs: [1, 0, 0] },
  { minRoad: 9, label: '9 to under 12 m', island: [1.33, 0.5, 0.17], suburbs: [1, 0.5, 0.5] },
  { minRoad: 12, label: '12 to under 18 m', island: [1.33, 0.62, 0.45], suburbs: [1, 0.5, 0.7] },
  { minRoad: 18, label: '18 to under 27 m', island: [1.33, 0.73, 0.64], suburbs: [1, 0.5, 0.9] },
  { minRoad: 27, label: '27 m and above', island: [1.33, 0.84, 0.83], suburbs: [1, 0.5, 1.0] },
]

export function mumbaiFsi(road: number, island: boolean) {
  let row = FSI_BY_ROAD[0]
  for (const r of FSI_BY_ROAD) if (road >= r.minRoad) row = r
  const [zonal, premium, tdr] = island ? row.island : row.suburbs
  return { row, zonal, premium, tdr, total: Math.round((zonal + premium + tdr) * 100) / 100 }
}

/** Table 18A: front open space from the road edge. Island City 3 m (residential) / 4.5 m (commercial); elsewhere 4.5 m. */
export function mumbaiFront(type: BuildingType, island: boolean): number {
  return island && !isCommercialUse(type) ? 3 : 4.5
}

/** Reg. 41(2), Table A: side and rear open space for a building of height h on a plot of this area. */
export function mumbaiSide(h: number, plotArea: number, type: BuildingType): number {
  const min = isCommercialUse(type) ? 4.5 : 3.6
  const k = plotArea > 1000 ? 1 / 4 : 1 / 5
  if (h <= 32) return Math.max(min, k * h)
  if (h <= 70) return Math.min(12, Math.max(min, k * h))
  if (h <= 120) return Math.min(16, Math.max(min, h / 4))
  return 20
}

/** Reg. 44, Table 21: off-street car parking. Units are tenements; carpet area per unit decides the rate. */
export function mumbaiParking(type: BuildingType, g: number, units: number, unitCarpet: number): number {
  if (type === 'condo') {
    const perUnit = unitCarpet <= 45 ? 1 / 4 : unitCarpet <= 60 ? 1 / 2 : unitCarpet <= 90 ? 1 : 2
    const n = units * perUnit
    return units > 0 ? Math.ceil(n + Math.max(1, n * 0.25)) : 0 // + 25% for visitors, at least one
  }
  const base = type === 'hotel' ? g / 100 : Math.min(g, 1500) / 37.5 + Math.max(0, g - 1500) / 75
  return g > 0 ? Math.ceil(base + Math.max(2, base * 0.1)) : 0 // reg. 44(3): +10% for other vehicles, at least two
}

const island = (inp: Inputs) => inp.nearStation

export const mumbaiRules: CityRules = {
  id: 'mum',
  zone: 'MCGM',
  highRiseM: MUM_HIGH_RISE_M,
  highRiseText: 'above 32 m',
  classSource: 'DCPR 2034 reg. 2 (high-rise building)',
  minRoad: 0,
  minRoadText: '',
  far(inp, s) {
    const f = mumbaiFsi(s.road, island(inp))
    return {
      base: f.zonal,
      max: f.total,
      bonusPct: 0,
      rowLabel: `${island(inp) ? 'Island City' : 'Suburbs'}, ${fmt(s.road, 1)} m road (Table 12 "${f.row.label}")`,
      reason: `FSI ${fmt(f.total, 2)} × plot (reg. 30, Table 12: zonal ${f.zonal}${f.premium ? ` + premium ${f.premium} + TDR ${f.tdr}` : ''}, ${island(inp) ? 'Island City' : 'Suburbs'}, ${f.row.label} road)`,
      source: 'DCPR 2034 reg. 30, Table 12',
    }
  },
  setback(inp, s, i, h) {
    const e = s.edges[i]
    if (e.kind === 'front') return mumbaiFront(inp.type, island(inp))
    return mumbaiSide(h, s.plotArea, inp.type)
  },
  setbackText: (inp, s, h) =>
    `Road side ${fmt(mumbaiFront(inp.type, island(inp)), 1)} m; sides and rear ${fmt(mumbaiSide(h, s.plotArea, inp.type), 1)} m for a ${fmt(h, 1)} m building (${s.plotArea > 1000 ? 'H/4' : 'H/5'}, steps at 32, 70 and 120 m)`,
  setbackSource: 'DCPR 2034 Table 18A; reg. 41(2), Table A',
  breaks: () => [12, 18, 24, 32, 36, 40, 48, 56, 64, 70, 80, 90, 100, 110, 120, 140, 160],
  coverage: () => null,
  plane: {
    ratio: 3,
    free: (w) => (w <= 9 ? 9 : 12),
    label: 'Height ≤ 3 × (road width {w} m + distance back from the road), lifted beyond 9 m (12 m on roads over 9 m) back',
    source: 'DCPR 2034 reg. 43',
  },
  heightLimit: () => Infinity,
  towerRows: () => [36, 40, 45, 60, 70, 90, 120, 150],
  parking: (inp, g, u) => mumbaiParking(inp.type, g, u, inp.system?.unitArea ?? 35),
  parkingRule: (inp) =>
    inp.type === 'condo'
      ? `1 per 4 flats up to 45 m² carpet (1 per 2 to 60 m², 1 per flat to 90 m², 2 above), +25% visitors (${fmt(inp.system?.unitArea ?? 35)} m² flats)`
      : inp.type === 'hotel'
        ? '1 per 100 m² of floor area (starred hotel), +10% for other vehicles'
        : '1 per 37.5 m² of office up to 1,500 m², 1 per 75 m² above, +10% for other vehicles',
  parkingSource: 'DCPR 2034 reg. 44, Table 21; reg. 44(3)',
  lowTagline: 'Stays at 32 m or under, so high-rise fire rules (refuge floors, CFO high-rise NOC) do not apply.',
  towerTagline: (inp, s, h) =>
    `High-rise up to ${fmt(h, 0)} m: ${fmt(mumbaiSide(h, s.plotArea, inp.type), 1)} m side and rear open space, set back from the road to climb the 3:1 height line.`,
  extraChecks(_inp: Inputs, _L, c, s: SiteCtx): Check[] {
    const out: Check[] = []
    if (c.height > MUM_HIGH_RISE_M)
      out.push({
        id: 'fire',
        label: 'Fire safety (high-rise)',
        required: 'Mumbai Fire Brigade NOC; refuge areas and a 6 m fire-engine access around the building',
        actual: `${fmt(c.height, 1)} m`,
        pass: null,
        source: 'Maharashtra Fire Prevention and Life Safety Measures Act 2006; CFO NOC',
      })
    out.push(
      {
        id: 'fungible',
        label: 'Fungible area',
        required: 'Up to 35% more built area on payment of premium, not counted in FSI',
        actual: 'Not drawn: the concepts stay within FSI',
        pass: null,
        source: 'DCPR 2034 reg. 31(3)',
      },
      {
        id: 'airport',
        label: 'Airport height clearance',
        required: 'Height within the AAI colour-coded zoning map for Mumbai airport, or an AAI NOC',
        actual: `${fmt(c.height, 1)} m: check on AAI NOCAS`,
        pass: null,
        source: 'AAI CCZM, Mumbai',
      },
      {
        id: 'eia',
        label: 'Environmental clearance',
        required: 'Needed at ≥ 20,000 m² built-up area',
        actual: ecCategory(c.gfa) ?? 'Not needed',
        pass: null,
        source: 'MoEFCC EIA Notification 2006, Schedule item 8',
      },
    )
    if (s.road < 9 && c.height > MUM_HIGH_RISE_M)
      out.push({ id: 'access', label: 'Road access', required: 'A high-rise needs a wide access road for fire engines', actual: `${fmt(s.road, 1)} m road`, pass: null, source: 'CFO NOC (not modelled)' })
    return out
  },
  ruleRows(a, type): RuleRow[] {
    const L = a.limits
    const B = L.city
    if (!B) return []
    const site = B.site
    const isl = B.rowLabel.startsWith('Island')
    const f = mumbaiFsi(B.road, isl)
    return [
      {
        label: 'Floor area (FSI)',
        limit: `Zonal FSI ${fmt(f.zonal, 2)} (${fmt(f.zonal * L.plotArea)} m²); up to FSI ${fmt(f.total, 2)} (${fmt(L.gfaCap)} m²) with premium FSI and TDR`,
        detail: `${B.rowLabel}. Fungible area of up to 35% more is allowed on premium and is not counted (reg. 31(3)).`,
        source: 'DCPR 2034 reg. 30, Table 12',
      },
      {
        label: 'Front',
        limit: `${fmt(mumbaiFront(type, isl), 1)} m open space from the road edge`,
        detail: 'Island City: 3 m residential, 4.5 m commercial; Suburbs 4.5 m. Road widening lines come first.',
        source: 'Table 18A',
      },
      {
        label: 'Sides and rear',
        limit: `${site.plotArea > 1000 ? 'H/4' : 'H/5'} of the building height, at least ${isCommercialUse(type) ? '4.5' : '3.6'} m`,
        detail: 'Up to 12 m for buildings to 70 m, 16 m to 120 m, 20 m above. Larger plots (over 1,000 m²) use H/4.',
        source: 'reg. 41(2), Table A',
      },
      {
        label: 'Height',
        limit: 'At most 3 × (road width + distance back from the road)',
        detail: `No limit once the building is set back 9 m (12 m on roads over 9 m). Above 32 m is a high-rise. Check the airport height map. This road: ${fmt(B.road, 1)} m.`,
        source: 'reg. 43; reg. 2',
      },
      {
        label: 'Parking',
        limit: type === 'condo' ? 'By flat size: 1 per 4 small flats (up to 45 m² carpet), +25% visitors' : type === 'hotel' ? '1 per 100 m² of floor area' : '1 per 37.5 m² of office up to 1,500 m², 1 per 75 m² above',
        detail: 'In basements, podium or stilt floors, or mechanical parking. Non-residential buildings add 10% for other vehicles.',
        source: 'reg. 44, Table 21',
      },
      {
        label: 'Not modelled',
        limit: 'Recreational open space on larger layouts (reg. 27), redevelopment schemes under reg. 33, heritage and CRZ areas, and road widening.',
        source: 'DCPR 2034',
      },
    ]
  },
  table: {
    title: 'FSI by road width (Table 12, Island City / Suburbs)',
    rows: FSI_BY_ROAD.map((r) => ({
      label: r.label,
      value: `${fmt(r.island.reduce((a, b) => a + b, 0), 2)} / ${fmt(r.suburbs.reduce((a, b) => a + b, 0), 2)}`,
    })),
  },
}
