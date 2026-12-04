// Shanghai central city: 上海市城市规划管理技术规定（土地使用 建筑管理）, Shanghai Municipal
// Government Order No. 12 of 2003, as amended by Order No. 52 of 2010 ("the Technical
// Regulations"), read from the Shanghai Planning and Natural Resources Bureau text
// (ghzyj.sh.gov.cn). Parking: DG/TJ 08-7 (建筑工程交通设计及停车库(场)设置标准).
// Only plots inside the Inner Ring are modelled. Judgement calls: docs/DECISIONS.md §8.

import { type Check, type Concept, type Inputs, fmt } from './engine'
import type { CityRules, RuleRow, SiteCtx } from './cityRules'
import { isCommercialUse } from './cityRules'
import type { BuildingType } from './engine'

/** Appendix 1: high-rise = over 24 m (residential: 10 storeys or more, taken here as over 24 m). */
export const SH_HIGH_RISE_M = 24
export const SH_LOW_RISE_M = 10

type Cls = 'low' | 'mid' | 'high'
export const shClass = (h: number): Cls => (h <= SH_LOW_RISE_M ? 'low' : h <= SH_HIGH_RISE_M ? 'mid' : 'high')
const clsName: Record<Cls, string> = { low: 'low-rise', mid: 'multi-storey', high: 'high-rise' }

/** Table 2, inside the Inner Ring: building density (coverage %) and FAR caps. Low-rise read as multi-storey. */
export const SH_TABLE2: Record<'res' | 'com', Record<'mid' | 'high', { cov: number; far: number }>> = {
  res: { mid: { cov: 33, far: 1.8 }, high: { cov: 25, far: 2.5 } },
  com: { mid: { cov: 50, far: 2.0 }, high: { cov: 50, far: 4.0 } },
}

/** Art. 14 and Table 3: without an approved detailed plan, the Table 2 FAR is cut by plot size. */
export function shReduction(plotArea: number): number {
  if (plotArea <= 1000) return 20
  if (plotArea <= 3000) return 15
  if (plotArea <= 7000) return 10
  return 5
}

const groupOf = (t: BuildingType) => (isCommercialUse(t) ? 'com' : 'res')
const t2 = (t: BuildingType, h: number) => SH_TABLE2[groupOf(t)][shClass(h) === 'high' ? 'high' : 'mid']

/** Art. 34: distance back from the road red line, by building height h and road width D. */
export function shRoadSetback(h: number, D: number): number {
  const wide = D > 24
  if (h <= 24) return wide ? 5 : 3
  if (h <= 60) return wide ? 10 : 8
  if (h <= 100) return wide ? 15 : 10
  return wide ? 20 : 15
}

/** Art. 33: distance to a plot boundary that is not a road. "Main" faces are the north and south ones. */
export function shBoundary(h: number, type: BuildingType, main: boolean): number {
  const c = shClass(h)
  if (!isCommercialUse(type)) {
    if (main) return c === 'low' ? Math.max(0.5 * h, 6) : c === 'mid' ? Math.max(0.5 * h, 9) : Math.max(0.25 * h, 12)
    return c === 'low' ? Math.max(0.25 * h, 2) : c === 'mid' ? Math.max(0.25 * h, 4) : Math.max(0.2 * h, 12)
  }
  if (main) return c === 'low' ? 3 : c === 'mid' ? 5 : Math.max(0.2 * h, 12)
  return c === 'high' ? 6.5 : 3 // fire spacing, half of 6 m
}

/** Art. 50: longest continuous facade, projected. */
export function shMaxFacade(h: number): number {
  return h <= 24 ? 80 : h <= 60 ? 70 : 60
}

/** Art. 18: smallest plot that can be built on alone. */
export function shMinPlot(h: number, type: BuildingType): number {
  const c = shClass(h)
  if (isCommercialUse(type)) return c === 'high' ? 3000 : 1000
  return c === 'high' ? 2000 : c === 'mid' ? 1000 : 500
}

const planned = (inp: Inputs) => inp.nearStation

function facadeLength(inp: Inputs, c: Concept): number {
  // extent of the building along the main road, the facade the street sees
  const a = inp.plot[0]
  let edge = inp.roads.findIndex((r) => r)
  if (edge < 0) edge = 0
  const p = inp.plot[edge]
  const q = inp.plot[(edge + 1) % inp.plot.length]
  const ux = (q[0] - p[0]) / Math.hypot(q[0] - p[0], q[1] - p[1])
  const uy = (q[1] - p[1]) / Math.hypot(q[0] - p[0], q[1] - p[1])
  let lo = Infinity
  let hi = -Infinity
  for (const f of c.blocks.flatMap((b) => b.floors))
    for (const poly of f.plate)
      for (const r of poly)
        for (const v of r) {
          const t = (v[0] - a[0]) * ux + (v[1] - a[1]) * uy
          lo = Math.min(lo, t)
          hi = Math.max(hi, t)
        }
  return hi > lo ? hi - lo : 0
}

export const shanghaiRules: CityRules = {
  id: 'sha',
  zone: 'SH',
  highRiseM: SH_HIGH_RISE_M,
  highRiseText: 'over 24 m',
  classSource: 'Technical Regulations, Appendix 1',
  minRoad: 0,
  minRoadText: '',
  far(inp, s, h) {
    const row = t2(inp.type, h)
    const cut = planned(inp) ? 0 : shReduction(s.plotArea)
    const max = Math.round(row.far * (1 - cut / 100) * 1000) / 1000
    const what = `${clsName[shClass(h) === 'low' ? 'mid' : shClass(h)]} ${isCommercialUse(inp.type) ? 'commercial / office / hotel' : 'residential'}`
    return {
      base: max,
      max,
      bonusPct: 0,
      rowLabel: `inside the Inner Ring, ${what}: Table 2 FAR ${row.far}${cut ? `, less ${cut}% without a detailed plan` : ''}`,
      reason: `FAR ${fmt(max, 2)} × plot (Table 2, ${what} inside the Inner Ring: FAR ${row.far}${cut ? `; Table 3 cuts ${cut}% for a ${fmt(s.plotArea)} m² plot with no approved detailed plan` : ''})`,
      source: cut ? 'Technical Regulations art. 14, Tables 2 and 3' : 'Technical Regulations Table 2 (approved detailed plan assumed to match)',
    }
  },
  setback(inp, s, i, h) {
    const e = s.edges[i]
    if (e.kind === 'front') return shRoadSetback(h, e.road!.width)
    return shBoundary(h, inp.type, e.facing === 'ns')
  },
  setbackText(inp, s, h) {
    const front = s.edges.filter((e) => e.kind === 'front').map((e) => shRoadSetback(h, e.road!.width))
    return `Road red line ${fmt(Math.max(0, ...front), 1)} m; north and south boundaries ${fmt(shBoundary(h, inp.type, true), 1)} m, east and west ${fmt(shBoundary(h, inp.type, false), 1)} m for a ${fmt(h, 1)} m ${clsName[shClass(h)]} building`
  },
  setbackSource: 'Technical Regulations art. 33, 34',
  breaks: () => [10, 24, 36, 48, 60, 72, 84, 100, 120, 140],
  coverage: (inp, _s, h) => t2(inp.type, h).cov,
  coverageSource: 'Technical Regulations art. 14, Table 2 (building density)',
  plane: {
    ratio: 1.5,
    label: 'Height ≤ 1.5 × (road red line width {w} m + distance back from the red line)',
    source: 'Technical Regulations art. 49',
  },
  heightLimit: () => Infinity,
  towerRows: () => [36, 50, 60, 80, 100],
  parking(inp, g, units) {
    if (inp.type === 'condo') return units
    if (inp.type === 'office') return Math.ceil((0.6 * g) / 100)
    return Math.ceil(0.5 * Math.max(units, 0))
  },
  parkingRule: (inp) =>
    inp.type === 'condo' ? 'one space a home (commercial housing)' : inp.type === 'office' ? '0.6 per 100 m² of floor area, at most 0.7 (Inner Ring)' : '0.5 per guest room (three-star and above)',
  parkingSource: 'DG/TJ 08-7-2021 §5.2 (housing, office); DGJ 08-7-2006 Table 5.2.1 (hotel); art. 57',
  lowTagline: 'Stays at 24 m or under, so high-rise setbacks (12 m from boundaries) and the 25% density cap do not apply.',
  towerTagline: (inp, _s, h) =>
    `High-rise up to ${fmt(h, 0)} m: ${fmt(shBoundary(h, inp.type, true), 1)} m from north and south boundaries, under the 1.5:1 road height line.`,
  extraChecks(inp: Inputs, L, c, s: SiteCtx): Check[] {
    const out: Check[] = []
    const fac = facadeLength(inp, c)
    out.push({
      id: 'facade',
      label: 'Facade width',
      required: `Longest continuous facade ≤ ${shMaxFacade(c.height)} m`,
      actual: `${fmt(fac, 1)} m along the road`,
      pass: fac <= shMaxFacade(c.height) + 0.05,
      source: 'Technical Regulations art. 50',
    })
    const minPlot = shMinPlot(c.height, inp.type)
    out.push({
      id: 'minplot',
      label: 'Smallest plot',
      required: `≥ ${fmt(minPlot)} m² for a ${clsName[shClass(c.height)]} ${isCommercialUse(inp.type) ? 'public' : 'residential'} building`,
      actual: `${fmt(s.plotArea)} m²`,
      pass: s.plotArea >= minPlot,
      source: 'Technical Regulations art. 18',
    })
    const green = isCommercialUse(inp.type) ? 5 : 10
    out.push({
      id: 'planted',
      label: 'Concentrated green space',
      required: `≥ ${green}% of the plot (${fmt((green / 100) * L.plotArea)} m²) in one green area`,
      actual: `${fmt(c.openSpace)} m² open around the building`,
      pass: c.openSpace >= (green / 100) * L.plotArea,
      source: 'Technical Regulations art. 54',
    })
    out.push({
      id: 'sunlight',
      label: 'Spacing to neighbours',
      required: 'Distance to neighbouring homes by their height, and one hour of winter-solstice sun in their windows',
      actual: 'Not checked: needs the neighbours’ heights and windows',
      pass: null,
      source: 'Technical Regulations art. 23-31',
    })
    return out
  },
  ruleRows(a, type): RuleRow[] {
    const L = a.limits
    const B = L.city
    if (!B) return []
    const com = isCommercialUse(type)
    const k = com ? 'com' : 'res'
    return [
      {
        label: 'Floor area',
        limit: `FAR ${fmt(B.max, 2)} (${fmt(L.gfaCap)} m²) for a high-rise; ${fmt(L.gfaCap > 0 ? (SH_TABLE2[k].mid.far / SH_TABLE2[k].high.far) * B.max : 0, 2)} for up to 24 m`,
        detail: `${B.rowLabel}. A public open space can earn up to 20% more (art. 20), not modelled.`,
        source: 'art. 14; Tables 2 and 3',
      },
      {
        label: 'Density',
        limit: `Ground coverage at most ${SH_TABLE2[k].high.cov}% for a high-rise, ${SH_TABLE2[k].mid.cov}% up to 24 m`,
        source: 'Table 2',
      },
      {
        label: 'From the road',
        limit: 'Back from the road red line by height and road width: 3 to 5 m up to 24 m, 8 to 10 m to 60 m, 10 to 15 m to 100 m, 15 to 20 m above',
        detail: 'The wider figure applies on roads over 24 m.',
        source: 'art. 34',
      },
      {
        label: 'From boundaries',
        limit: com ? 'North and south: 0.2 × height, at least 12 m for a high-rise; east and west 6.5 m' : 'North and south: 0.25 × height, at least 12 m for a high-rise (0.5 × height below 24 m); east and west 0.2 × height, at least 12 m',
        detail: 'Inside the Inner Ring, Puxi factors. Neighbouring homes also need their sunlight spacing (art. 23-31).',
        source: 'art. 33',
      },
      {
        label: 'Height',
        limit: `At most 1.5 × (road width + distance back from the red line); ${fmt(1.5 * B.road, 0)} m at the red line of this ${fmt(B.road, 1)} m road`,
        detail: 'Facade at most 80 m wide up to 24 m, 70 m to 60 m, 60 m above (art. 50). Heritage areas and airports set lower heights.',
        source: 'art. 49, 50',
      },
      {
        label: 'Parking',
        limit: com ? (type === 'office' ? '0.6 to 0.7 per 100 m² of office' : '0.5 per guest room') : 'One space a home',
        source: 'DG/TJ 08-7',
      },
      {
        label: 'Smallest plot',
        limit: `${com ? '3,000' : '2,000'} m² for a high-rise, 1,000 m² for a multi-storey building`,
        source: 'art. 18',
      },
    ]
  },
  table: {
    title: 'Table 2, inside the Inner Ring (coverage / FAR)',
    rows: [
      { label: 'Residential, multi-storey', value: '33% / 1.8' },
      { label: 'Residential, high-rise', value: '25% / 2.5' },
      { label: 'Commercial, multi-storey', value: '50% / 2.0' },
      { label: 'Commercial, high-rise', value: '50% / 4.0' },
    ],
  },
}
