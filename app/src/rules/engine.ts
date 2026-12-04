// Rules engine: from a plot + road + zone + building type to
// (1) the applicable rules, (2) two legal envelopes, (3) concept designs,
// (4) an independent pass/fail check of each concept.
//
// Everything is in a local metric frame (metres). See docs/DECISIONS.md.

import {
  type MultiPoly,
  type Pt,
  type Ring,
  capsule,
  centroid,
  clipHalfPlane,
  ensureCCW,
  distToSegment,
  dist,
  difference,
  insetByEdges,
  insetMP,
  intersection,
  mpArea,
  polyArea,
  rot,
  signedArea,
  signedDistToLine,
  union,
  isSelfIntersecting,
} from '../geo/geom'
import { ZONES, type Zone, type ZoneCode } from './zones'
import type { CityId } from './cities'
import {
  BBSR_HIGH_RISE_M,
  PARKING_PCT,
  bbsrCoverage,
  bbsrFar,
  bbsrSetback,
  ecCategory,
  heightRow,
  minRoadFor,
  treesRequired,
} from './bbsr'

export type BuildingType = 'condo' | 'hotel' | 'office'

export interface Road {
  width: number
  name?: string
}

export interface Inputs {
  city?: CityId // rule set; defaults to Bangkok
  plot: Ring // CCW, metres
  roads: (Road | null)[] // one entry per edge i (plot[i] -> plot[i+1])
  zone: ZoneCode
  type: BuildingType
  nearStation: boolean // Bangkok: BTS/MRT within 500 m. Bhubaneswar: plot in a Transit Oriented or Mixed Use Zone
  bonusPct: number // FAR bonus claimed, 0..20 (cl. 51-57); Bangkok only
  system?: SystemSpec // structural system / custom building; defaults to cast-in-place concrete
  design?: Design // the user's own massing, shown as a third concept
}

export type DesignShape = 'rect' | 'circle' | 'ellipse' | 'L' | 'hexagon' | 'octagon' | 'triangle' | 'polygon' | 'custom'

/** A massing the user shapes: a tower of any of the shapes above, optionally on a podium. */
export interface Design {
  shape: DesignShape
  width: number // m (diameter for circle)
  depth: number // m
  rotation: number // degrees, 0 = long side along the road
  offsetX: number // m along the road from the centre of the buildable area
  offsetY: number // m away from the road
  towerFloors: number
  podiumFloors: number // 0 = no podium
  podiumFill: boolean // podium fills the buildable area (else it follows the tower shape)
  taper: number // % the top floor shrinks vs the bottom, 0-60
  twist: number // degrees the top floor turns vs the bottom
  trim: boolean // cut each floor back to the legal envelope
  outline?: Pt[] // shape 'custom': outline in unit box (-0.5..0.5), y up, from a picture
  facade?: Facade
  tiers?: Tier[] // tower as stacked tiers, bottom to top; replaces the single tower shape when set
  sides?: number // shape 'polygon': number of sides, 3-12
  hole?: Pt[] // drawn inner shape in the unit box (-0.5..0.5) of width x depth
  courtyard?: number // open courtyard in the middle, as a share of the outer size, 0-0.8
}

/** One part of a stepped tower: a run of identical floors, offset from the tower's centre. */
export interface Tier {
  floors: number
  shape: DesignShape
  sides?: number
  courtyard?: number
  outline?: Pt[] // shape 'custom': unit-box outline
  hole?: Pt[] // drawn inner shape (courtyard / atrium) in the same unit box
  width: number
  depth: number
  dx: number // m along the road from the tower centre
  dy: number // m away from the road
}

/** How the building looks. Only roof steps change the floor plates; the rest is appearance. */
export interface Facade {
  wall: string // #rrggbb
  glass: string
  frame: string // slab edges, mullions
  glazing: number // share of each storey that is window, 10-90 %
  podiumGlass: boolean // glazed podium / lobby
  balconies: boolean // recessed balconies on home and hotel floors
  roofSteps: number // top floors stepped back, 0-4
  roofStepM: number // m each step goes back
  roof?: 'flat' | 'gable' | 'hip' // pitched roofs are drawn above the top slab (height is measured to the slab)
  pattern?: 'ribbon' | 'punched' | 'curtain' // window bands, single windows, or a full glass wall
}

export const DEFAULT_FACADE: Facade = { wall: '#f2eee6', glass: '#86a9c2', frame: '#8a8279', glazing: 45, podiumGlass: true, balconies: true, roofSteps: 0, roofStepM: 2 }

export const DEFAULT_DESIGN: Design = {
  shape: 'circle',
  width: 26,
  depth: 26,
  rotation: 0,
  offsetX: 0,
  offsetY: 0,
  towerFloors: 16,
  podiumFloors: 3,
  podiumFill: true,
  taper: 0,
  twist: 0,
  trim: false,
}

/** Outline of a shape centred on the origin, w along x and d along y. Counter-clockwise. */
export function shapeRing(shape: DesignShape, w: number, d: number, outline?: Pt[], sides = 5): Ring {
  if (shape === 'custom' && outline && outline.length >= 3) return ensureCCW(outline.map(([x, y]) => [x * w, y * d] as Pt))
  if (shape === 'polygon') {
    // regular N-gon with a flat side facing the road, stretched to fill w x d
    const n = Math.round(Math.min(12, Math.max(3, sides)))
    const pts: Pt[] = Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + Math.PI / n + (2 * Math.PI * i) / n
      return [Math.cos(a), Math.sin(a)] as Pt
    })
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    return pts.map(([x, y]) => [((x - x0) / (x1 - x0) - 0.5) * w, ((y - y0) / (y1 - y0) - 0.5) * d] as Pt)
  }
  const reg = (n: number, a0: number, rx: number, ry: number): Ring =>
    Array.from({ length: n }, (_, i) => {
      const a = a0 + (2 * Math.PI * i) / n
      return [rx * Math.cos(a), ry * Math.sin(a)] as Pt
    })
  switch (shape) {
    case 'circle':
      return reg(64, 0, w / 2, w / 2)
    case 'ellipse':
      return reg(64, 0, w / 2, d / 2)
    case 'hexagon':
      return reg(6, 0, w / 2, d / 2)
    case 'octagon':
      return reg(8, Math.PI / 8, w / 2 / Math.cos(Math.PI / 8), d / 2 / Math.cos(Math.PI / 8))
    case 'triangle':
      return [[-w / 2, -d / 3], [w / 2, -d / 3], [0, (2 * d) / 3]]
    case 'L': {
      const t = Math.min(w, d) * 0.5
      return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, -d / 2 + t], [-w / 2 + t, -d / 2 + t], [-w / 2 + t, d / 2], [-w / 2, d / 2]]
    }
    default:
      return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
  }
}

/** Footprint with an optional courtyard: the same shape scaled down and cut out of the middle. */
export function shapePoly(shape: DesignShape, w: number, d: number, opts: { outline?: Pt[]; sides?: number; courtyard?: number; hole?: Pt[] } = {}): Pt[][] {
  const outer = ensureCCW(shapeRing(shape, w, d, opts.outline, opts.sides))
  if (opts.hole && opts.hole.length >= 3) {
    // a drawn inner shape: cut it out, keeping only the part inside the outline
    const inner = ensureCCW(opts.hole.map(([x, y]) => [x * w, y * d] as Pt))
    const cut = difference([[outer]], [[inner]])
    if (cut.length) return cut.reduce((best: Pt[][], p: Pt[][]) => (polyArea(p) > polyArea(best) ? p : best))
    return [outer]
  }
  const k = Math.min(0.8, Math.max(0, opts.courtyard ?? 0))
  if (k < 0.08) return [outer]
  return [outer, outer.map(([x, y]) => [x * k, y * k] as Pt).reverse()]
}

/** How the building is built: storey heights, plate size, grid and efficiency. The use (condo,
 *  hotel, office) still decides which zoning and parking rules apply. */
export interface SystemSpec {
  id: string
  name: string
  groundH: number
  typH: number
  lowGroundH: number
  lowTypH: number
  efficiency: number
  unitArea: number
  towerDepth: number
  towerMaxLen: number
  grid: number // structural bay in metres along the plate; 0 = free
}

export interface TypeSpec {
  label: string
  residential: boolean
  groundH: number
  typH: number
  lowTypH: number
  lowGroundH: number
  efficiency: number // net sellable or lettable / gross
  unitArea: number // condo unit or hotel key, net m²
  towerDepth: number
  towerMaxLen: number
  parking: (gfaNonParking: number, units: number, large: boolean) => number
  parkingRule: string
  grid?: number
}

// Parking: Ministerial Regulation No. 7 (B.E. 2517) as amended by No. 41 (B.E. 2537), Bangkok figures.
export const TYPES: Record<BuildingType, TypeSpec> = {
  condo: {
    label: 'Condominium',
    residential: true,
    groundH: 4.5,
    typH: 3.0,
    lowGroundH: 3.2,
    lowTypH: 2.8,
    efficiency: 0.72,
    unitArea: 35,
    towerDepth: 21,
    towerMaxLen: 60,
    // Units are <60 m², so the per-unit rule (cl.84(3)) does not bite; the large-building rule does.
    parking: (g, _u, large) => (large ? Math.ceil(g / 120) : 0),
    parkingRule: 'Large building: 1 per 120 m² (units under 60 m² need none per unit)',
  },
  hotel: {
    label: 'Hotel',
    residential: false,
    groundH: 5.0,
    typH: 3.2,
    lowGroundH: 4.0,
    lowTypH: 3.0,
    efficiency: 0.62,
    unitArea: 32,
    towerDepth: 19,
    towerMaxLen: 60,
    parking: (g, rooms, large) => {
      let n = rooms <= 0 ? 0 : 10
      if (rooms > 30) n += Math.ceil((Math.min(rooms, 100) - 30) / 5)
      if (rooms > 100) n += Math.ceil((rooms - 100) / 10)
      return Math.max(n, large ? Math.ceil(g / 120) : 0)
    },
    parkingRule: '10 for first 30 rooms, +1 per 5 rooms to 100, +1 per 10 above; large building ≥ 1 per 120 m²',
  },
  office: {
    label: 'Office',
    residential: false,
    groundH: 5.0,
    typH: 3.8,
    lowGroundH: 4.5,
    lowTypH: 3.6,
    efficiency: 0.75,
    unitArea: 0,
    towerDepth: 26,
    towerMaxLen: 50,
    parking: (g) => Math.ceil(g / 60),
    parkingRule: '1 per 60 m² of office floor area',
  },
}

export const PARKING_GROSS_M2 = 30 // per space incl. aisles and ramps (structured parking)
export const HIGH_RISE_M = 23
export const EXTRA_LARGE_M2 = 10000

export const isBbsr = (inp: Pick<Inputs, 'city'>) => inp.city === 'bbsr'
/** Height at which high-rise rules start: 23 m in Bangkok (MR33), 15 m in Bhubaneswar (ODA rule 2). */
export const highRiseM = (inp: Pick<Inputs, 'city'>) => (isBbsr(inp) ? BBSR_HIGH_RISE_M : HIGH_RISE_M)

// ---------- Rule primitives ----------

/** BKK Building Control Ordinance 2544 cl.50 / MR55 cl.41: setback from the road boundary. */
export function roadSetback(width: number): number {
  if (width < 10) return Math.max(0, 6 - width / 2) // 6 m from centreline
  if (width <= 20) return width / 10
  return 2
}

export interface SkyPlane {
  a: Pt
  b: Pt
  width: number
  edge: number
  /** No height plane (Bhubaneswar): the edge only orients the concepts. */
  none?: boolean
}

/** MR55 cl.44-46 / BKK cl.49: max height at p = 2 x distance to the far side of the (wider) road. */
export function planeHeight(pl: SkyPlane, p: Pt): number {
  if (pl.none) return Infinity
  return 2 * (pl.width + signedDistToLine(p, pl.a, pl.b))
}

export function chooseSkyPlane(plot: Ring, roads: (Road | null)[]): SkyPlane | null {
  let best: SkyPlane | null = null
  let bestLen = 0
  roads.forEach((r, i) => {
    if (!r) return
    const a = plot[i]
    const b = plot[(i + 1) % plot.length]
    const len = dist(a, b)
    if (!best || r.width > best.width || (r.width === best.width && len > bestLen)) {
      best = { a, b, width: r.width, edge: i }
      bestLen = len
    }
  })
  return best
}

/** Region of a footprint where the sky plane allows at least height z. */
export function clipToPlane(mp: MultiPoly, pl: SkyPlane, z: number): MultiPoly {
  if (pl.none) return mp
  return clipHalfPlane(mp, pl.a, pl.b, z / 2 - pl.width)
}

// ---------- Envelopes ----------

export type BuildingClass = 'low' | 'high'

export interface Band {
  z0: number
  z1: number
  region: MultiPoly // footprint before the sky plane
  sideSetback: number
}

export interface Envelope {
  cls: BuildingClass
  bands: Band[]
  plane: SkyPlane
  maxHeight: number
  groundArea: number
  setbacks: number[][] // per band, per edge
}

function edgeSetbacks(inp: Inputs, side: number, roadMin: number): number[] {
  return inp.roads.map((r) => (r ? Math.max(roadSetback(r.width), roadMin) : side))
}

/** Bhubaneswar envelope: the union of every legal building. Table 6 setbacks apply to the whole
 *  building by its height, so a taller building keeps the wider setback on every floor. */
const BBSR_BANDS: Record<BuildingClass, { z0: number; z1: number; s: number }[]> = {
  low: [
    { z0: 0, z1: 12, s: 2 },
    { z0: 12, z1: BBSR_HIGH_RISE_M, s: 3 },
  ],
  high: [
    { z0: 0, z1: 18, s: 4.5 },
    { z0: 18, z1: 40, s: 6 },
    { z0: 40, z1: 400, s: 9 },
  ],
}

export function buildEnvelope(inp: Inputs, cls: BuildingClass, plane: SkyPlane): Envelope {
  const bands: Band[] = []
  const setbacks: number[][] = []
  if (isBbsr(inp)) {
    for (const b of BBSR_BANDS[cls]) {
      const sb = inp.roads.map(() => b.s)
      bands.push({ z0: b.z0, z1: b.z1, region: insetByEdges(inp.plot, sb), sideSetback: b.s })
      setbacks.push(sb)
    }
  } else if (cls === 'low') {
    // BKK cl.54: openings 2 m up to 9 m / floor 2, 3 m above. BKK cl.55: >15 m tall => 2 m clear all round.
    const s1 = edgeSetbacks(inp, 2, 2)
    const s2 = edgeSetbacks(inp, 3, 2)
    bands.push({ z0: 0, z1: 9, region: insetByEdges(inp.plot, s1), sideSetback: 2 })
    bands.push({ z0: 9, z1: HIGH_RISE_M, region: insetByEdges(inp.plot, s2), sideSetback: 3 })
    setbacks.push(s1, s2)
  } else {
    // MR33 cl.4: >=6 m from neighbours and from the public road.
    const s = edgeSetbacks(inp, 6, 6)
    const region = insetByEdges(inp.plot, s)
    let zMax = 0
    for (const p of region) for (const r of p) for (const v of r) zMax = Math.max(zMax, planeHeight(plane, v))
    bands.push({ z0: 0, z1: Math.min(zMax, 400), region, sideSetback: 6 })
    setbacks.push(s)
  }
  let maxHeight = 0
  for (const b of bands) {
    for (const p of b.region)
      for (const r of p) for (const v of r) maxHeight = Math.max(maxHeight, Math.min(b.z1, planeHeight(plane, v)))
  }
  return {
    cls,
    bands,
    plane,
    maxHeight,
    groundArea: mpArea(clipToPlane(bands[0].region, plane, 0)),
    setbacks,
  }
}

// ---------- Concepts ----------

export interface Floor {
  z0: number
  z1: number
  plate: MultiPoly
  area: number
  use: 'lobby' | 'parking' | 'residential' | 'hotel' | 'office' | 'amenity'
}

export interface Block {
  name: string
  floors: Floor[]
}

export interface Concept {
  id: string
  name: string
  tagline: string
  cls: BuildingClass
  blocks: Block[]
  gfa: number
  height: number
  floors: number
  footprint: number // projected roofed area
  openSpace: number
  units: number
  parkingRequired: number
  parkingProvided: number
  checks: Check[]
  infeasible?: string
  facade?: Facade // set for the user's design; other concepts use defaults by use
}

export interface Check {
  id: string
  label: string
  required: string
  actual: string
  pass: boolean | null // null = information / triggered obligation
  source: string
}

/** The rules spec for this use, with the chosen structural system's geometry swapped in. */
export function specFor(inp: Pick<Inputs, 'type' | 'system' | 'city'>): TypeSpec {
  const base0 = TYPES[inp.type]
  // ODA rule 37, Table 9: parking AREA of 30% of the built-up area counted in FAR. Expressed here in
  // spaces of PARKING_GROSS_M2 so it compares with the same supply count as Bangkok.
  const pct = PARKING_PCT[inp.type]
  const base: TypeSpec = isBbsr(inp)
    ? {
        ...base0,
        parking: (g) => Math.ceil(((pct / 100) * g) / PARKING_GROSS_M2),
        parkingRule: `parking area ${pct}% of the floor area counted in FAR (${PARKING_GROSS_M2} m² a car incl. aisles)`,
      }
    : base0
  const sys = inp.system
  if (!sys) return base
  const spec: TypeSpec = {
    ...base,
    groundH: sys.groundH,
    typH: sys.typH,
    lowGroundH: sys.lowGroundH,
    lowTypH: sys.lowTypH,
    efficiency: sys.efficiency,
    unitArea: inp.type === 'office' ? 0 : sys.unitArea,
    towerDepth: sys.towerDepth,
    towerMaxLen: sys.towerMaxLen,
    grid: sys.grid,
  }
  if (inp.type === 'condo' && sys.unitArea >= 60 && !isBbsr(inp)) {
    // BKK Ord. cl.84(3): one space per unit of 60 m² or more
    spec.parking = (g, u, large) => Math.max(u, large ? Math.ceil(g / 120) : 0)
    spec.parkingRule = '1 per unit (units 60 m² or more); large building ≥ 1 per 120 m²'
  }
  return spec
}

function useFor(t: BuildingType): Floor['use'] {
  return t === 'condo' ? 'residential' : t
}

export interface Limits {
  plotArea: number
  farCap: number
  gfaCap: number // FAR (+bonus) and zoning use caps combined
  gfaCapReason: string
  zone: Zone
  plane: SkyPlane | null
  useBlocked: string | null
  /** Bhubaneswar only: FAR detail from ODA rule 35, Table 7. */
  bbsr?: {
    road: number // widest abutting road, the one Table 7 is read against
    base: number
    max: number
    bonusPct: number
    rowLabel: string
    minRoad: { width: number; why: string }
  }
}

function bbsrLimits(inp: Inputs): Limits {
  const zone = ZONES['BDA']
  const plotArea = Math.abs(signedArea(inp.plot))
  const road = Math.max(0, ...inp.roads.map((r) => r?.width ?? 0))
  const f = bbsrFar(road, inp.type, plotArea, inp.nearStation)
  const best = chooseSkyPlane(inp.plot, inp.roads)
  const plane: SkyPlane | null = best ? { ...(best as SkyPlane), none: true } : null
  const gfaCap = f.max * plotArea
  const gfaCapReason =
    `FAR ${fmt(f.max, 2)} × plot (rule 35, Table 7: ${f.row.label} road` +
    (f.bonusPct ? `, +${f.bonusPct}% in a TOZ/MUZ` : '') +
    `; base FAR ${fmt(f.base, 2)}, the rest bought as purchasable FAR or TDR)`
  let useBlocked: string | null = null
  if (!plane) useBlocked = 'Mark at least one plot edge as facing a public road.'
  else if (road < 6) useBlocked = 'ODA rule 31(2): a plot needs access from a road at least 6 m wide before anything can be built.'
  return {
    plotArea,
    farCap: f.max,
    gfaCap,
    gfaCapReason,
    zone,
    plane,
    useBlocked,
    bbsr: { road, base: f.base, max: f.max, bonusPct: f.bonusPct, rowLabel: f.row.label, minRoad: minRoadFor(inp.type, true) },
  }
}

export function limits(inp: Inputs): Limits {
  if (isBbsr(inp)) return bbsrLimits(inp)
  const zone = ZONES[inp.zone]
  const plotArea = Math.abs(signedArea(inp.plot))
  const bonus = Math.max(0, Math.min(20, inp.bonusPct))
  const farCap = zone.far * (1 + bonus / 100)
  let gfaCap = farCap * plotArea
  let gfaCapReason = `FAR ${fmt(farCap, 2)} × plot`
  let useBlocked: string | null = null
  const plane = chooseSkyPlane(inp.plot, inp.roads)
  const maxRoad = Math.max(0, ...inp.roads.map((r) => r?.width ?? 0))
  if (inp.type === 'office') {
    // cl.15(12): find largest band allowed by road / station
    let allowed = 0
    for (const band of zone.office) {
      if (band.minRoad === null) break
      if (inp.nearStation || maxRoad >= band.minRoad) allowed = band.upTo
    }
    if (allowed < gfaCap) {
      gfaCap = allowed
      gfaCapReason = `ย.8 cl.15(12): offices limited to ${fmt(allowed)} m² on a ${fmt(maxRoad, 1)} m road${inp.nearStation ? ' near a station' : ''}`
    }
  }
  if (inp.type === 'hotel' && !inp.nearStation && maxRoad < zone.hotel.minRoad) {
    // ≤50 rooms
    const hs = specFor(inp)
    const maxGfa = (zone.hotel.freeRooms * hs.unitArea) / hs.efficiency
    if (maxGfa < gfaCap) {
      gfaCap = maxGfa
      gfaCapReason = `ย.8 cl.15(8): hotels limited to ${zone.hotel.freeRooms} rooms unless on a ≥${zone.hotel.minRoad} m road or within 500 m of a station`
    }
  }
  // MR33 cl.2: a building over 30,000 m² needs a side of at least 12 m on a road at least 18 m wide.
  const on18 = inp.roads.some((r, i) => r && r.width >= 18 && dist(inp.plot[i], inp.plot[(i + 1) % inp.plot.length]) >= 12)
  if (!on18 && gfaCap > 30000) {
    gfaCap = 30000
    gfaCapReason = 'MR33 cl.2: over 30,000 m² needs 12 m of frontage on a road at least 18 m wide'
  }
  if (!plane) useBlocked = 'Mark at least one plot edge as facing a public road.'
  return { plotArea, farCap, gfaCap, gfaCapReason, zone, plane, useBlocked }
}

function openSpaceRequired(inp: Inputs, L: Limits, gfa: number, maxPlate: number, xl: boolean, height = 0): { req: number; why: string } {
  if (isBbsr(inp)) {
    // ODA rule 33, Table 6: ground coverage cap from 15 m up (none for commercial since 2025)
    const cov = bbsrCoverage(height, inp.type)
    return cov === null ? { req: 0, why: 'no ground coverage limit' } : { req: (1 - cov / 100) * L.plotArea, why: `ground coverage ≤ ${cov}% of plot` }
  }
  const spec = specFor(inp)
  const cands: [number, string][] = [
    [(L.zone.osrPct / 100) * gfa, `OSR ${L.zone.osrPct}% of floor area`],
    [(spec.residential ? 0.3 : 0.1) * maxPlate, `${spec.residential ? 30 : 10}% of largest floor (MR55 cl.33)`],
  ]
  if (xl) cands.push([(spec.residential ? 0.3 : 0.1) * L.plotArea, `${spec.residential ? 30 : 10}% of plot (MR33 cl.6)`])
  cands.sort((a, b) => b[0] - a[0])
  return { req: cands[0][0], why: cands[0][1] }
}

function bisect(lo: number, hi: number, ok: (t: number) => boolean, iters = 28): number | null {
  // smallest t in [lo,hi] with ok(t) (ok assumed monotone false->true)
  if (ok(lo)) return lo
  if (!ok(hi)) return null
  for (let i = 0; i < iters; i++) {
    const m = (lo + hi) / 2
    if (ok(m)) hi = m
    else lo = m
  }
  return hi
}

/** Concept A: low-rise below the 23 m high-rise line, footprint follows the plot. */
export function lowRiseConcept(inp: Inputs, L: Limits): Concept {
  const spec = specFor(inp)
  const plane = L.plane!
  const bb = isBbsr(inp)
  const n = Math.max(1, Math.floor((highRiseM(inp) - 0.05 - spec.lowGroundH) / spec.lowTypH) + 1)
  const tops = Array.from({ length: n }, (_, k) => spec.lowGroundH + k * spec.lowTypH)
  // Bangkok: 3 m sides on every floor (conservative, see DECISIONS). Bhubaneswar: Table 6 setback
  // for the full low-rise height, on every side including the road.
  const s = bb ? inp.roads.map(() => bbsrSetback(tops[n - 1])) : edgeSetbacks(inp, 3, 2)
  const base = insetByEdges(inp.plot, s)

  // Two ways to shrink the footprint to the floor-area cap: a uniform inset (keeps the
  // building centred, best on small plots) or a band along the road (keeps the building
  // near the road for fire access, best on large plots). Both are tried; the better wins.
  const roadEdges = inp.roads.map((r, i) => (r ? i : -1)).filter((i) => i >= 0)
  const band = (R: number): MultiPoly =>
    intersection(base, union(...roadEdges.map((i) => [[capsule(inp.plot[i], inp.plot[(i + 1) % inp.plot.length], R, 16)]] as MultiPoly)))
  const MAX_BAND = 120
  const footprint = (mode: 'inset' | 'band', t: number): MultiPoly => (mode === 'inset' ? insetMP(base, t) : band(MAX_BAND - t))
  const build = (mode: 'inset' | 'band', t: number, floors = n) => {
    const fp = footprint(mode, t)
    const plates: MultiPoly[] = []
    for (let k = 0; k < floors; k++) plates.push(clipToPlane(fp, plane, tops[k]))
    return plates
  }
  const evalPlates = (plates: MultiPoly[]) => {
    const areas = plates.map(mpArea)
    const gfa = areas.reduce((a, b) => a + b, 0)
    const cover = mpArea(union(...plates))
    const maxPlate = Math.max(0, ...areas)
    return { areas, gfa, cover, maxPlate }
  }
  const capGfa = bb ? L.gfaCap : Math.min(L.gfaCap, EXTRA_LARGE_M2 - 1)
  const feasible = (mode: 'inset' | 'band', t: number, floors: number) => {
    const e = evalPlates(build(mode, t, floors))
    if (e.gfa <= 0) return true
    const os = openSpaceRequired(inp, L, e.gfa, e.maxPlate, false)
    return e.gfa <= capGfa && L.plotArea - e.cover >= os.req
  }
  const make = (mode: 'inset' | 'band'): Concept => {
    // Try full height first; fewer floors only if no footprint works.
    let floors = n
    let t: number | null = null
    const hi = mode === 'inset' ? 60 : MAX_BAND
    while (floors >= 1) {
      t = bisect(0, hi, (x) => feasible(mode, x, floors))
      if (t !== null && evalPlates(build(mode, t, floors)).gfa > 50) break
      floors--
    }
    const plates = t === null ? [] : build(mode, t, floors)
    const floorsArr: Floor[] = plates.map((plate, k) => ({
      z0: k === 0 ? 0 : tops[k - 1],
      z1: tops[k],
      plate,
      area: mpArea(plate),
      use: useFor(inp.type),
    }))
    // Parking: ground floor is lobby + parking; convert floors above to parking until demand is met.
    if (floorsArr.length) {
      floorsArr[0].use = 'lobby'
      for (let k = 1; k < floorsArr.length - 1; k++) {
        const trial = assemble(inp, L, { id: 'x', name: '', tagline: '', cls: 'low', blocks: [{ name: '', floors: floorsArr }], surfaceParking: true, skipChecks: true })
        if (trial.parkingProvided >= trial.parkingRequired) break
        floorsArr[k].use = 'parking'
      }
    }
    const c = assemble(inp, L, {
      id: 'low',
      name: `${floorsArr.length}-storey low-rise`,
      tagline: bb
        ? `Stays under 15 m, so ODA high-rise rules (wider setbacks, coverage cap, 12 m road, fire NOC) do not apply. ${mode === 'inset' ? 'Footprint follows the plot.' : 'Kept along the road for fire-truck access.'}`
        : mode === 'inset'
          ? 'Stays under 23 m and 10,000 m², so MR33 high-rise rules do not apply. Footprint follows the plot.'
          : 'Stays under 23 m and 10,000 m², so MR33 high-rise rules do not apply. Kept along the road for fire-truck access.',
      cls: 'low',
      blocks: [{ name: 'Low-rise block', floors: floorsArr }],
      surfaceParking: true,
    })
    if (!floorsArr.length) c.infeasible = 'No floor plate fits inside the low-rise setbacks.'
    return c
  }
  const fails = (c: Concept) => (c.infeasible ? 99 : c.checks.filter((k) => k.pass === false).length)
  const a = make('inset')
  if (fails(a) === 0 || !roadEdges.length) return a
  const b = make('band')
  return fails(b) < fails(a) || (fails(b) === fails(a) && b.gfa > a.gfa) ? b : a
}

/** Concept B: tower on a parking podium, tower slab placed far from the road to climb the sky plane.
 *  Bhubaneswar has no height plane; there the setback on every side and the height cap come from
 *  one row of ODA Table 6 (`opt`), and bbsrTowerConcept picks the best row. */
export function towerConcept(inp: Inputs, L: Limits, opt: { side: number; hMax: number } = { side: 6, hMax: Infinity }): Concept {
  const spec = specFor(inp)
  const plane = L.plane!
  const bb = isBbsr(inp)
  const s = bb ? inp.roads.map(() => opt.side) : edgeSetbacks(inp, 6, 6)
  const base6 = insetByEdges(inp.plot, s)
  const theta = Math.atan2(plane.b[1] - plane.a[1], plane.b[0] - plane.a[0])
  // rotated frame: x along road, y = distance from road line (inward)
  const toR = (p: Pt): Pt => {
    const q = rot([p[0] - plane.a[0], p[1] - plane.a[1]], -theta)
    return q
  }
  const fromR = (q: Pt): Pt => {
    const p = rot(q, theta)
    return [p[0] + plane.a[0], p[1] + plane.a[1]]
  }
  const baseR: MultiPoly = base6.map((poly) => poly.map((r) => r.map(toR)))
  let ymin = Infinity
  let ymax = -Infinity
  for (const p of baseR) for (const r of p) for (const [, y] of r) {
    ymin = Math.min(ymin, y)
    ymax = Math.max(ymax, y)
  }

  const xIntervals = (y: number): [number, number][] => {
    const xs: number[] = []
    for (const p of baseR)
      for (const r of p)
        for (let i = 0; i < r.length; i++) {
          const [x1, y1] = r[i]
          const [x2, y2] = r[(i + 1) % r.length]
          if (y1 > y !== y2 > y) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1))
        }
    xs.sort((a, b) => a - b)
    const out: [number, number][] = []
    for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]])
    return out
  }
  const intersectIv = (a: [number, number][], b: [number, number][]) => {
    const out: [number, number][] = []
    for (const [a0, a1] of a)
      for (const [b0, b1] of b) {
        const lo = Math.max(a0, b0)
        const hi = Math.min(a1, b1)
        if (hi - lo > 0.01) out.push([lo, hi])
      }
    return out
  }

  type Cand = { y0: number; x0: number; x1: number; depth: number }
  const cands: Cand[] = []
  const D = spec.towerDepth
  const grid = spec.grid ?? 0
  // On a structural grid, plate length is a whole number of bays.
  const snap = (len: number) => (grid > 0 ? Math.floor(len / grid + 1e-6) * grid : len)
  // Bhubaneswar: keep the slab within the Table 6 ground-coverage cap for this setback row
  const covPct = bb ? bbsrCoverage(Number.isFinite(opt.hMax) ? opt.hMax : 41, inp.type) : null
  for (let depth = D; depth >= Math.max(12, D * 0.6); depth -= 2) {
    if (ymax - ymin < depth) continue
    const covLen = covPct === null ? Infinity : ((covPct / 100) * L.plotArea * 0.95) / depth
    for (let y0 = ymax - depth; y0 >= ymin - 1e-6; y0 -= 1) {
      let iv: [number, number][] | null = null
      for (let k = 0; k <= 6; k++) {
        const yy = y0 + (depth * k) / 6 + (k === 0 ? 0.01 : k === 6 ? -0.01 : 0)
        const cur = xIntervals(yy)
        iv = iv === null ? cur : intersectIv(iv, cur)
        if (!iv.length) break
      }
      if (!iv || !iv.length) continue
      for (const [x0, x1] of iv) {
        if (x1 - x0 < 12) continue
        const len = snap(Math.min(spec.towerMaxLen, x1 - x0, covLen))
        if (len < 12) continue
        const cx = (x0 + x1) / 2
        cands.push({ y0, x0: cx - len / 2, x1: cx + len / 2, depth })
      }
    }
    if (cands.length) break
  }

  const rectPlate = (c: Cand, z: number): MultiPoly => {
    if (z > opt.hMax + 1e-6) return []
    const yLow = plane.none ? c.y0 : Math.max(c.y0, z / 2 - plane.width)
    if (c.y0 + c.depth - yLow < c.depth * 0.6) return []
    const ring: Ring = [
      [c.x0, yLow],
      [c.x1, yLow],
      [c.x1, c.y0 + c.depth],
      [c.x0, c.y0 + c.depth],
    ].map((q) => fromR(q as Pt))
    return [[ring]]
  }

  // Iterate podium size <-> parking demand
  let podiumFloors = 2
  let best: { c: Cand; tower: Floor[]; podium: Floor[] } | null = null
  for (let iter = 0; iter < 5; iter++) {
    const podTop = (k: number) => spec.groundH + (k - 1) * 3.0
    const zPod = podTop(podiumFloors)
    // Podium footprint: base6 inset to respect open space (estimated with full GFA)
    const podiumPlates = (t: number) => {
      const fp = insetMP(base6, t)
      const out: MultiPoly[] = []
      for (let k = 1; k <= podiumFloors; k++) out.push(clipToPlane(fp, plane, podTop(k)))
      return out
    }
    best = null
    let bestGfa = -1
    for (const c of cands) {
      // tower floors given podium; cap computed later
      const tower: Floor[] = []
      let z = zPod
      for (let i = 0; i < 200; i++) {
        const z1 = z + spec.typH
        const plate = rectPlate(c, z1)
        if (!plate.length) break
        tower.push({ z0: z, z1, plate, area: mpArea(plate), use: useFor(inp.type) })
        z = z1
      }
      const g = tower.reduce((a, f) => a + f.area, 0)
      const score = Math.min(g, L.gfaCap) + c.y0 * 0.01
      if (score > bestGfa) {
        bestGfa = score
        best = { c, tower, podium: [] }
      }
    }
    if (!best) break
    // Choose podium inset so open space holds with this tower
    const towerFp = rectPlate(best.c, zPod + spec.typH)
    const towerFull = best.tower
    const t = bisect(0, 60, (tt) => {
      const pp = podiumPlates(tt)
      const podGfa = pp.reduce((a, m) => a + mpArea(m), 0)
      const towerG = Math.min(
        towerFull.reduce((a, f) => a + f.area, 0),
        Math.max(0, L.gfaCap - podGfa),
      )
      const gfa = podGfa + towerG
      const cover = mpArea(union(...pp, towerFp))
      const maxPlate = Math.max(0, ...pp.map(mpArea), ...towerFull.map((f) => f.area))
      const os = openSpaceRequired(inp, L, gfa, maxPlate, true, Number.isFinite(opt.hMax) ? opt.hMax : 41)
      return L.plotArea - cover >= os.req && podGfa <= L.gfaCap
    })
    const pp = t === null ? [] : podiumPlates(t)
    const podium: Floor[] = pp.map((plate, k) => ({
      z0: k === 0 ? 0 : podTop(k),
      z1: podTop(k + 1),
      plate,
      area: mpArea(plate),
      use: k === 0 ? 'lobby' : 'parking',
    }))
    const podGfa = podium.reduce((a, f) => a + f.area, 0)
    // trim tower to GFA cap (whole floors)
    const tower: Floor[] = []
    let acc = podGfa
    for (const f of towerFull) {
      if (acc + f.area > L.gfaCap + 1e-6) break
      tower.push(f)
      acc += f.area
    }
    best = { c: best.c, tower, podium }
    // parking demand -> podium floors
    const nonPark = acc - podium.filter((f) => f.use === 'parking').reduce((a, f) => a + f.area, 0)
    const units = spec.unitArea ? Math.floor((tower.reduce((a, f) => a + f.area, 0) * spec.efficiency) / spec.unitArea) : 0
    const need = spec.parking(nonPark, units, true)
    const groundSpaces = podium[0] ? Math.floor((podium[0].area * 0.4) / PARKING_GROSS_M2) : 0
    const perFloor = podium[1] ? podium[1].area / PARKING_GROSS_M2 : podium[0] ? podium[0].area / PARKING_GROSS_M2 : 1
    const wanted = 1 + Math.max(0, Math.ceil((need - groundSpaces) / Math.max(1, perFloor)))
    const next = Math.min(12, Math.max(1, wanted))
    if (next === podiumFloors) break
    podiumFloors = next
  }

  if (best && bb) {
    // Coverage caps the podium, so parking can run short: drop top floors until it is met.
    const t = best
    const trial = () =>
      assemble(inp, L, { id: 'x', name: '', tagline: '', cls: 'high', blocks: [{ name: 'Podium', floors: t.podium }, { name: 'Tower', floors: t.tower }], surfaceParking: false, skipChecks: true })
    for (let c = trial(); c.parkingProvided < c.parkingRequired && t.tower.length > 1; c = trial()) t.tower = t.tower.slice(0, -1)
  }
  const blocks: Block[] = []
  if (best) {
    if (best.podium.length) blocks.push({ name: 'Podium', floors: best.podium })
    if (best.tower.length) blocks.push({ name: 'Tower', floors: best.tower })
  }
  const c = assemble(inp, L, {
    id: 'tower',
    name: best ? `${best.podium.length + best.tower.length}-storey tower on podium` : 'Tower on podium',
    tagline: bb
      ? `High-rise (15 m or more): ${fmt(opt.side, 1)} m clear on every side${Number.isFinite(opt.hMax) ? ` for a height up to ${opt.hMax} m` : ' for any height over 40 m'}, ground coverage within the ODA Table 6 cap.`
      : 'High-rise (MR33): 6 m clear all round, slab set back from the road so it can climb the 2:1 height plane.',
    cls: 'high',
    blocks,
    surfaceParking: false,
  })
  if (!best || !best.tower.length) c.infeasible = `No tower slab (≥12 m deep) fits inside the ${fmt(opt.side, 1)} m high-rise setbacks.`
  return c
}

/** Bhubaneswar tower: try each high-rise row of ODA Table 6 and keep the one that passes and holds the most floor area. */
export function bbsrTowerConcept(inp: Inputs, L: Limits): Concept {
  const rows = [
    { side: 4.5, hMax: 18 },
    { side: 6, hMax: 40 },
    { side: 9, hMax: Infinity },
  ]
  const score = (c: Concept) => (c.infeasible ? 99 : c.checks.filter((k) => k.pass === false).length)
  let best: Concept | null = null
  for (const r of rows) {
    const c = towerConcept(inp, L, r)
    if (c.height < BBSR_HIGH_RISE_M && !c.infeasible) continue // not a high-rise: the low-rise concept covers it
    if (!best || score(c) < score(best) || (score(c) === score(best) && c.gfa > best.gfa + 1)) best = c
  }
  return best ?? towerConcept(inp, L, rows[1])
}

interface AssembleArgs {
  id: string
  name: string
  tagline: string
  cls: BuildingClass
  blocks: Block[]
  surfaceParking: boolean
  skipChecks?: boolean
}

function assemble(inp: Inputs, L: Limits, a: AssembleArgs): Concept {
  const spec = specFor(inp)
  const floors = a.blocks.flatMap((b) => b.floors)
  const gfa = floors.reduce((s, f) => s + f.area, 0)
  const height = Math.max(0, ...floors.map((f) => f.z1))
  const allPlates = floors.map((f) => f.plate)
  const footprint = allPlates.length ? mpArea(union(...allPlates)) : 0
  const openSpace = L.plotArea - footprint
  const programme = floors.filter((f) => f.use !== 'parking' && f.use !== 'lobby').reduce((s, f) => s + f.area, 0)
  const units = spec.unitArea ? Math.floor((programme * spec.efficiency) / spec.unitArea) : 0
  const parkingArea = floors.filter((f) => f.use === 'parking').reduce((s, f) => s + f.area, 0)
  const nonPark = gfa - parkingArea
  const large = gfa > 2000 || (height >= 15 && gfa > 1000)
  const parkingRequired = spec.parking(nonPark, units, large)
  // structured parking + share of ground floor + surface spaces in open space beyond the planted half
  const lobby = floors.filter((f) => f.use === 'lobby').reduce((s, f) => s + f.area, 0)
  let parkingProvided = Math.floor(parkingArea / PARKING_GROSS_M2) + Math.floor((lobby * 0.4) / PARKING_GROSS_M2)
  if (a.surfaceParking) {
    const paved = Math.max(0, openSpace * (1 - L.zone.plantedShareOfOpen))
    parkingProvided += Math.floor((paved * 0.6) / 25) + (inp.type === 'condo' ? 0 : 0)
  }
  const c: Concept = {
    id: a.id,
    name: a.name,
    tagline: a.tagline,
    cls: a.cls,
    blocks: a.blocks,
    gfa,
    height,
    floors: Math.max(0, ...a.blocks.map((b) => b.floors.length)) + (a.blocks.length > 1 ? a.blocks[0].floors.length : 0),
    footprint,
    openSpace,
    units,
    parkingRequired,
    parkingProvided,
    checks: [],
  }
  c.floors = new Set(floors.map((f) => f.z1.toFixed(2))).size
  if (!a.skipChecks) c.checks = verify(inp, L, c)
  return c
}

// ---------- Independent verification ----------

/** Smallest distance from any floor plate to each plot edge, against the required setback. */
function worstSetback(inp: Inputs, floors: Floor[], reqFor: (edge: number, zTop: number) => number) {
  let worst = { margin: Infinity, req: 0, act: 0, edge: -1, z: 0 }
  for (const f of floors) {
    for (let i = 0; i < inp.plot.length; i++) {
      const req = reqFor(i, f.z1)
      const a = inp.plot[i]
      const b = inp.plot[(i + 1) % inp.plot.length]
      let act = Infinity
      for (const p of f.plate)
        for (const r of p)
          for (let k = 0; k < r.length; k++) {
            act = Math.min(act, distToSegment(r[k], a, b), distToSegment(a, r[k], r[(k + 1) % r.length]), distToSegment(b, r[k], r[(k + 1) % r.length]))
          }
      if (act - req < worst.margin) worst = { margin: act - req, req, act, edge: i, z: f.z1 }
    }
  }
  return worst
}

/** Bhubaneswar checklist, ODA (Planning and Building Standards) Rules 2020 as amended to 2025. */
function verifyBbsr(inp: Inputs, L: Limits, c: Concept): Check[] {
  const floors = c.blocks.flatMap((b) => b.floors)
  const checks: Check[] = []
  if (!floors.length || !L.bbsr) return checks
  const B = L.bbsr
  const high = c.height >= BBSR_HIGH_RISE_M
  const far = c.gfa / L.plotArea
  const overBase = c.gfa - B.base * L.plotArea

  checks.push({
    id: 'far',
    label: 'Floor area ratio',
    required: `≤ ${fmt(B.max, 2)} on a ${fmt(B.road, 1)} m road (base ${fmt(B.base, 2)}${B.bonusPct ? `, +${B.bonusPct}% TOZ/MUZ` : ''})`,
    actual: `${fmt(far, 2)} (${fmt(c.gfa)} m²)${overBase > 0.5 ? `; ${fmt(overBase)} m² above base, to be bought as purchasable FAR or TDR` : ''}`,
    pass: c.gfa <= B.max * L.plotArea + 0.5,
    source: `ODA Rules 2020 r.35, Table 7${B.bonusPct ? ', r.35(5)' : ''}${inp.type !== 'condo' && B.road >= 18 ? ', r.35(8) (2025)' : ''}`,
  })

  const cov = bbsrCoverage(c.height, inp.type)
  const covPct = (c.footprint / L.plotArea) * 100
  checks.push({
    id: 'coverage',
    label: 'Ground coverage',
    required:
      cov !== null
        ? `≤ ${cov}% of plot (${fmt((cov / 100) * L.plotArea)} m²) for ${heightRow(c.height).label}`
        : high
          ? 'No limit for commercial buildings (2025 amendment)'
          : 'No limit below 15 m; setbacks govern',
    actual: `${fmt(covPct, 1)}% (${fmt(c.footprint)} m²)`,
    pass: cov === null ? true : c.footprint <= (cov / 100) * L.plotArea + 0.5,
    source: cov === null && high ? 'ODA r.33(5)(i), Second Amendment 2025' : 'ODA r.33, Table 6',
  })

  const req = bbsrSetback(c.height)
  const worst = worstSetback(inp, floors, () => req)
  checks.push({
    id: 'setbacks',
    label: 'Setbacks on all sides',
    required: `${fmt(req, 1)} m on every side, road side included (building ${heightRow(c.height).label})`,
    actual: worst.edge < 0 ? '-' : `Tightest: ${fmt(worst.act, 2)} m (edge ${worst.edge + 1})`,
    pass: worst.margin >= -0.05,
    source: 'ODA r.33, Table 6',
  })

  checks.push({
    id: 'planted',
    label: 'Pervious open space and trees',
    required: `≥ 50% of open space pervious (${fmt(c.openSpace * 0.5)} m²); ${treesRequired(L.plotArea)} trees (1 per 80 m² of plot)`,
    actual: `${fmt(c.openSpace)} m² open around the building`,
    pass: c.openSpace > 0,
    source: 'ODA r.30',
  })

  checks.push({
    id: 'class',
    label: 'Building class',
    required: c.cls === 'low' ? 'Under 15 m (stay out of high-rise rules)' : 'High-rise rules apply (15 m or more)',
    actual: `${fmt(c.height, 1)} m → ${high ? 'high-rise' : 'not high-rise'}`,
    pass: c.cls === 'low' ? !high : true,
    source: 'ODA r.2(1)(lxxiii)',
  })

  const mr = minRoadFor(inp.type, high)
  checks.push({
    id: 'access',
    label: 'Road access',
    required: `Road ≥ ${mr.width} m: ${mr.why.replace(/ \(rule.*\)$/, '')}`,
    actual: `${fmt(B.road, 1)} m road`,
    pass: B.road >= mr.width,
    source: 'ODA r.31',
  })

  checks.push({
    id: 'parking',
    label: 'Parking',
    required: `${fmt(PARKING_PCT[inp.type])}% of FAR area as parking ≈ ${c.parkingRequired} cars (${fmt(c.parkingRequired * PARKING_GROSS_M2)} m²)`,
    actual: `${c.parkingProvided} cars (${fmt(c.parkingProvided * PARKING_GROSS_M2)} m²)`,
    pass: c.parkingProvided >= c.parkingRequired,
    source: 'ODA r.37, Table 9 (2025)',
  })

  if (high) {
    checks.push({
      id: 'fire',
      label: 'Fire safety',
      required: 'Fire NOC; setback kept unbuilt and hard enough for a 45 t fire engine (7.5 m wide where the setback allows)',
      actual: `${fmt(req, 1)} m clear on every side`,
      pass: null,
      source: 'ODA r.33 Table 6 note; Odisha Fire Prevention and Fire Safety Rules 2017',
    })
  }
  checks.push({
    id: 'airport',
    label: 'Airport height clearance',
    required: 'Height within the AAI colour-coded zoning map for Biju Patnaik airport, or an AAI NOC',
    actual: `${fmt(c.height, 1)} m: check on AAI NOCAS`,
    pass: null,
    source: 'ODA r.5(3); AAI CCZM',
  })
  const ec = ecCategory(c.gfa)
  checks.push({
    id: 'eia',
    label: 'Environmental clearance',
    required: 'Needed at ≥ 20,000 m² built-up area',
    actual: ec ? `Needed: ${ec}` : 'Not needed',
    pass: null,
    source: 'MoEFCC EIA Notification 2006, Schedule item 8',
  })
  return checks
}

export function verify(inp: Inputs, L: Limits, c: Concept): Check[] {
  if (isBbsr(inp)) return verifyBbsr(inp, L, c)
  const spec = specFor(inp)
  const zone = L.zone
  const plane = L.plane!
  const floors = c.blocks.flatMap((b) => b.floors)
  const checks: Check[] = []
  if (!floors.length) return checks
  const isHigh = c.height >= HIGH_RISE_M
  const isXL = c.gfa >= EXTRA_LARGE_M2
  const mr33 = isHigh || isXL
  const far = c.gfa / L.plotArea

  checks.push({
    id: 'far',
    label: 'Floor area ratio',
    required: `≤ ${fmt(L.farCap, 2)}${inp.bonusPct ? ` (base ${zone.far} + ${inp.bonusPct}% bonus)` : ''}`,
    actual: `${fmt(far, 2)} (${fmt(c.gfa)} m²)`,
    pass: c.gfa <= L.farCap * L.plotArea + 0.5,
    source: `2013 plan cl.${zone.clause}(1)${inp.bonusPct ? ', cl.51-57' : ''}`,
  })
  const osr = (c.openSpace / c.gfa) * 100
  checks.push({
    id: 'osr',
    label: 'Open space ratio',
    required: `≥ ${zone.osrPct}% of floor area (${fmt((zone.osrPct / 100) * c.gfa)} m²)`,
    actual: `${fmt(osr, 1)}% (${fmt(c.openSpace)} m² open)`,
    pass: c.openSpace + 0.5 >= (zone.osrPct / 100) * c.gfa,
    source: `2013 plan cl.${zone.clause}(2)`,
  })
  checks.push({
    id: 'planted',
    label: 'Planted permeable ground',
    required: `≥ 50% of open space (${fmt(c.openSpace * 0.5)} m²)`,
    actual: `${fmt(c.openSpace * 0.5)} m² allocated in this concept`,
    pass: c.openSpace > 0,
    source: `2013 plan cl.${zone.clause}(2)`,
  })
  const maxPlate = Math.max(...floors.map((f) => f.area))
  const r33 = spec.residential ? 0.3 : 0.1
  checks.push({
    id: 'mr55-open',
    label: 'Open space vs largest floor',
    required: `≥ ${r33 * 100}% of largest floor (${fmt(r33 * maxPlate)} m²)`,
    actual: `${fmt(c.openSpace)} m²`,
    pass: c.openSpace + 0.5 >= r33 * maxPlate,
    source: 'MR55 cl.33',
  })
  if (mr33) {
    checks.push({
      id: 'mr33-open',
      label: 'High-rise open space vs plot',
      required: `≥ ${r33 * 100}% of plot (${fmt(r33 * L.plotArea)} m²)`,
      actual: `${fmt((c.openSpace / L.plotArea) * 100, 1)}% of plot`,
      pass: c.openSpace + 0.5 >= r33 * L.plotArea,
      source: 'MR33 cl.6',
    })
  }

  // Setbacks measured from the final geometry, edge by edge
  let worst = { margin: Infinity, req: 0, act: 0, edge: -1, z: 0 }
  for (const f of floors) {
    const zTop = f.z1
    for (let i = 0; i < inp.plot.length; i++) {
      const road = inp.roads[i]
      let req: number
      if (mr33) req = road ? Math.max(6, roadSetback(road.width)) : 6
      else {
        const side = zTop > 9 ? 3 : 2
        req = road ? Math.max(roadSetback(road.width), c.height > 15 ? 2 : 1) : side
      }
      const a = inp.plot[i]
      const b = inp.plot[(i + 1) % inp.plot.length]
      let act = Infinity
      for (const p of f.plate) for (const r of p) for (const v of r) act = Math.min(act, distToSegment(v, a, b))
      // also edge-vs-plate (plot vertex near plate edge)
      for (const p of f.plate)
        for (const r of p)
          for (let k = 0; k < r.length; k++) {
            act = Math.min(act, distToSegment(a, r[k], r[(k + 1) % r.length]), distToSegment(b, r[k], r[(k + 1) % r.length]))
          }
      if (act - req < worst.margin) worst = { margin: act - req, req, act, edge: i, z: zTop }
    }
  }
  checks.push({
    id: 'setbacks',
    label: 'Setbacks from boundaries and road',
    required: mr33 ? '6 m all round, road setback if larger' : 'Road: cl.50 setback; sides 2 m (≤9 m) / 3 m (>9 m)',
    actual: worst.edge < 0 ? '-' : `Tightest: ${fmt(worst.act, 2)} m vs ${fmt(worst.req, 2)} m (edge ${worst.edge + 1})`,
    pass: worst.margin >= -0.05,
    source: mr33 ? 'MR33 cl.4; BKK Ord. 2544 cl.50' : 'BKK Ord. 2544 cl.50, 54, 55',
  })

  // Height plane, measured on every plate vertex
  let worstH = { over: -Infinity, z: 0, allow: 0 }
  for (const f of floors)
    for (const p of f.plate)
      for (const r of p)
        for (const v of r) {
          const allow = planeHeight(plane, v)
          if (f.z1 - allow > worstH.over) worstH = { over: f.z1 - allow, z: f.z1, allow }
        }
  checks.push({
    id: 'height-plane',
    label: 'Height vs road width (2:1 plane)',
    required: `Height ≤ 2 × distance to far side of ${fmt(plane.width, 1)} m road`,
    actual: worstH.over > 0 ? `Exceeds by ${fmt(worstH.over, 2)} m` : `Max ${fmt(c.height, 1)} m, ${fmt(-worstH.over, 1)} m spare at tightest point`,
    pass: worstH.over <= 0.01,
    source: 'BKK Ord. 2544 cl.49; MR55 cl.44-46',
  })

  checks.push({
    id: 'class',
    label: 'Building class',
    required: c.cls === 'low' ? '< 23 m and < 10,000 m² (stay out of MR33)' : 'High-rise / extra-large rules apply',
    actual: `${fmt(c.height, 1)} m, ${fmt(c.gfa)} m² → ${mr33 ? (isHigh ? 'high-rise' : 'extra-large') : 'ordinary'}`,
    pass: c.cls === 'low' ? !mr33 : true,
    source: 'MR33 cl.1',
  })

  if (mr33) {
    const need = c.gfa > 30000 ? 18 : 10
    let frontage = 0
    inp.roads.forEach((r, i) => {
      if (r && r.width >= need) frontage = Math.max(frontage, dist(inp.plot[i], inp.plot[(i + 1) % inp.plot.length]))
    })
    checks.push({
      id: 'frontage',
      label: 'High-rise road access',
      required: `A side ≥ 12 m on a road ≥ ${need} m wide`,
      actual: frontage > 0 ? `${fmt(frontage, 1)} m on a qualifying road` : `No edge on a ≥${need} m road`,
      pass: frontage >= 12,
      source: 'MR33 cl.2',
    })
  }

  // BKK cl.52(6)/53: >3 floors needs 12 m front fire space unless face on road within 20 m and >= 1/8 perimeter
  if (c.floors > 3) {
    const roadEdges = inp.roads.map((r, i) => (r ? i : -1)).filter((i) => i >= 0)
    const ground = floors.filter((f) => f.z0 === 0).map((f) => f.plate)
    const g = union(...ground)
    let facing = 0
    let perim = 0
    for (const p of g)
      for (const r of p)
        for (let k = 0; k < r.length; k++) {
          const a = r[k]
          const b = r[(k + 1) % r.length]
          const len = dist(a, b)
          perim += len
          const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
          for (const i of roadEdges) {
            const ea = inp.plot[i]
            const eb = inp.plot[(i + 1) % inp.plot.length]
            if (distToSegment(mid, ea, eb) <= 20 && distToSegment(a, ea, eb) <= 20 && distToSegment(b, ea, eb) <= 20) {
              facing += len
              break
            }
          }
        }
    checks.push({
      id: 'fire-front',
      label: 'Fire-truck frontage',
      required: `Face within 20 m of road ≥ 1/8 of perimeter (${fmt(perim / 8, 1)} m)`,
      actual: `${fmt(facing, 1)} m within 20 m of the road`,
      pass: facing >= perim / 8,
      source: 'BKK Ord. 2544 cl.52(6), 53',
    })
  }

  // Zoning use permission
  const maxRoad = Math.max(0, ...inp.roads.map((r) => r?.width ?? 0))
  if (inp.type === 'condo') {
    checks.push({ id: 'use', label: 'Use permitted in zone', required: 'Condominium in ย.8', actual: 'No size or road limit', pass: true, source: `2013 plan cl.${zone.clause}` })
  } else if (inp.type === 'hotel') {
    const ok = c.units <= zone.hotel.freeRooms || maxRoad >= zone.hotel.minRoad || inp.nearStation
    checks.push({
      id: 'use',
      label: 'Use permitted in zone',
      required: `>${zone.hotel.freeRooms} rooms needs ≥${zone.hotel.minRoad} m road or a station within 500 m`,
      actual: `${c.units} rooms, ${fmt(maxRoad, 1)} m road${inp.nearStation ? ', near station' : ''}`,
      pass: ok,
      source: `2013 plan cl.${zone.clause}(8)`,
    })
  } else {
    const office = c.gfa - floors.filter((f) => f.use === 'parking').reduce((s, f) => s + f.area, 0)
    checks.push({
      id: 'use',
      label: 'Use permitted in zone',
      required: 'Office floor area within the road-width band',
      actual: `${fmt(office)} m² office (cap ${fmt(L.gfaCap)} m²)`,
      pass: c.gfa <= L.gfaCap + 0.5,
      source: `2013 plan cl.${zone.clause}(12)`,
    })
  }

  checks.push({
    id: 'parking',
    label: 'Parking',
    required: `${c.parkingRequired} spaces: ${spec.parkingRule}`,
    actual: `${c.parkingProvided} spaces provided`,
    pass: c.parkingProvided >= c.parkingRequired,
    source: 'BKK Ord. 2544 cl.83-86; MR 7 / MR 41',
  })

  const eia = inp.type === 'office' ? c.gfa >= 10000 : c.units >= 80 || c.gfa >= 4000
  checks.push({
    id: 'eia',
    label: 'Environmental impact assessment',
    required: inp.type === 'office' ? 'Triggered at ≥ 10,000 m²' : 'Triggered at ≥ 80 units/rooms or ≥ 4,000 m²',
    actual: eia ? 'EIA required (adds ~6-12 months)' : 'Not triggered',
    pass: null,
    source: 'MoNRE EIA notification, 19 Nov 2018, rows 30-31',
  })
  return checks
}

export function validatePlot(plot: Ring): string | null {
  if (plot.length < 3) return 'A plot needs at least 3 corners.'
  if (isSelfIntersecting(plot)) return 'The plot outline crosses itself. Move a corner so the edges do not cross.'
  const a = Math.abs(signedArea(plot))
  if (a < 100) return 'The plot is smaller than 100 m², too small to analyse.'
  if (a > 200000) return 'The plot is larger than 20 ha. Draw a single development plot.'
  return null
}

const SHAPE_NAMES: Record<DesignShape, string> = {
  rect: 'rectangular',
  circle: 'round',
  ellipse: 'elliptical',
  L: 'L-shaped',
  hexagon: 'hexagonal',
  octagon: 'octagonal',
  triangle: 'triangular',
  polygon: 'polygonal',
  custom: 'traced',
}

/** Concept C: the user's own massing. Built exactly as drawn (or trimmed to the envelope), then
 *  run through the same independent checklist as the generated concepts. */
export function designConcept(inp: Inputs, L: Limits, d: Design, env: { low: Envelope; high: Envelope }): Concept {
  const spec = specFor(inp)
  const plane = L.plane!
  const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo))
  const w = clampN(d.width, 4, 200)
  const dep = d.shape === 'circle' ? w : clampN(d.depth, 4, 200)
  const tiers = (d.tiers ?? []).map((t) => ({ ...t, floors: Math.round(clampN(t.floors, 0, 120)) })).filter((t) => t.floors > 0)
  const towerN = tiers.length ? Math.min(120, tiers.reduce((s2, t) => s2 + t.floors, 0)) : Math.round(clampN(d.towerFloors, 0, 120))
  const podN = Math.round(clampN(d.podiumFloors, 0, 10))
  const taper = clampN(d.taper, 0, 60) / 100
  const twist = (clampN(d.twist, -180, 180) * Math.PI) / 180

  // Storey heights: low-rise heights if the whole building then stays under 23 m.
  const totalN = towerN + podN
  const bb = isBbsr(inp)
  const HR = highRiseM(inp)
  const lowFits = totalN > 0 && spec.lowGroundH + (totalN - 1) * spec.lowTypH < HR
  const gH = lowFits ? spec.lowGroundH : spec.groundH
  const tH = lowFits ? spec.lowTypH : spec.typH
  const podH = lowFits ? spec.lowTypH : 3.0
  const tops: number[] = []
  for (let k = 0; k < totalN; k++) tops.push(k === 0 ? gH : tops[k - 1] + (k < podN ? podH : tH))
  const height = tops.length ? tops[tops.length - 1] : 0

  // Frame: x along the road, y away from it, centred on the buildable area.
  const theta = Math.atan2(plane.b[1] - plane.a[1], plane.b[0] - plane.a[0])
  const buildable = env.high.bands[0].region.length ? env.high.bands[0].region : env.low.bands[0].region
  const anchor: Pt = buildable.length ? centroid(buildable.reduce((best, p) => (polyArea(p) > polyArea(best) ? p : best))[0]) : centroid(inp.plot)
  const toWorld = (p: Pt): Pt => {
    const q = rot([p[0] + clampN(d.offsetX, -200, 200), p[1] + clampN(d.offsetY, -200, 200)], theta)
    return [anchor[0] + q[0], anchor[1] + q[1]]
  }
  const base = shapePoly(d.shape, w, dep, { outline: d.outline, sides: d.sides, courtyard: d.courtyard, hole: d.hole })
  const towerPlate = (k: number): MultiPoly => {
    const f = towerN > 1 ? k / (towerN - 1) : 0
    const sc = 1 - taper * f
    const a = (clampN(d.rotation, -360, 360) * Math.PI) / 180 + twist * f
    let rings = base
    if (tiers.length) {
      let left = k
      const t = tiers.find((x) => (left < x.floors ? true : ((left -= x.floors), false))) ?? tiers[tiers.length - 1]
      const tw = clampN(t.width, 4, 200)
      const shift = (p: Pt): Pt => [p[0] + clampN(t.dx, -100, 100), p[1] + clampN(t.dy, -100, 100)]
      rings = shapePoly(t.shape, tw, t.shape === 'circle' ? tw : clampN(t.depth, 4, 200), { outline: t.outline, sides: t.sides, courtyard: t.courtyard, hole: t.hole }).map((r) => r.map(shift))
    }
    const plate: MultiPoly = [rings.map((r) => r.map((p) => toWorld(rot([p[0] * sc, p[1] * sc], a))))]
    // stepped roof: the top floors step back, one step per floor
    const steps = Math.round(clampN(d.facade?.roofSteps ?? 0, 0, 4))
    const fromTop = towerN - 1 - k
    if (steps && fromTop < steps && towerN > steps) {
      const inset = insetMP(plate, clampN(d.facade?.roofStepM ?? 2, 0.5, 6) * (steps - fromTop))
      return inset.length ? inset : plate
    }
    return plate
  }

  const bbRegion = bb ? insetByEdges(inp.plot, inp.roads.map(() => bbsrSetback(height))) : []
  const build = (cls: BuildingClass): Floor[] => {
    const e = cls === 'low' ? env.low : env.high
    const out: Floor[] = []
    for (let k = 0; k < totalN; k++) {
      const z0 = k === 0 ? 0 : tops[k - 1]
      const z1 = tops[k]
      let plate: MultiPoly
      if (k < podN && d.podiumFill) plate = bb ? bbRegion : (cls === 'low' ? env.low : env.high).bands[0].region
      else plate = towerPlate(Math.max(0, k - podN))
      if (d.trim && bb) {
        // ODA Table 6: one setback for the whole building, by its full height
        plate = intersection(plate, bbRegion)
      } else if (d.trim) {
        const band = e.bands.find((b) => z1 <= b.z1 + 1e-6) ?? e.bands[e.bands.length - 1]
        plate = clipToPlane(intersection(plate, band.region), plane, z1)
      }
      const area = mpArea(plate)
      if (area < 1) {
        if (d.trim) break
        continue
      }
      out.push({ z0, z1, plate, area, use: k === 0 ? 'lobby' : k < podN ? 'parking' : useFor(inp.type) })
    }
    if (out.length === 1) out[0].use = useFor(inp.type)
    return out
  }
  let cls: BuildingClass = height >= HR ? 'high' : 'low'
  let floors = build(cls)
  if (!bb && cls === 'low' && floors.reduce((s, f) => s + f.area, 0) >= EXTRA_LARGE_M2) {
    cls = 'high'
    floors = build(cls)
  }
  const podTxt = podN ? ` on a ${podN}-floor ${d.podiumFill ? 'podium' : 'base'}` : ''
  const extras = [taper ? `tapering ${Math.round(taper * 100)}%` : '', twist ? `twisting ${Math.round(clampN(d.twist, -180, 180))}°` : '', d.trim ? 'trimmed to the envelope' : ''].filter(Boolean)
  const c = assemble(inp, L, {
    id: 'design',
    name: `Your design: ${totalN}-storey ${tiers.length > 1 ? 'stepped' : SHAPE_NAMES[tiers[0]?.shape ?? d.shape]} ${totalN <= 4 ? 'building' : 'tower'}`,
    tagline: `${tiers.length > 1 ? `${tiers.length} tiers (${tiers.map((t) => t.floors).join(' + ')} floors)` : d.shape === 'circle' ? `${fmt(w)} m across` : `${fmt(w)} × ${fmt(dep)} m`}${podTxt}${extras.length ? ', ' + extras.join(', ') : ''}. Checked against the same rules as the other concepts.`,
    cls,
    blocks: [{ name: 'Your design', floors }],
    surfaceParking: cls === 'low',
  })
  if (d.facade) c.facade = d.facade
  if (!floors.length) c.infeasible = d.trim ? 'Nothing is left after trimming to the envelope. Move or shrink the shape.' : 'The design has no floors.'
  return c
}

export interface Analysis {
  limits: Limits
  low: Envelope | null
  high: Envelope | null
  concepts: Concept[]
  error: string | null
}

export function analyse(inp: Inputs): Analysis {
  const err = validatePlot(inp.plot)
  const L = limits(inp)
  if (err || !L.plane) return { limits: L, low: null, high: null, concepts: [], error: err ?? L.useBlocked }
  const low = buildEnvelope(inp, 'low', L.plane)
  const high = buildEnvelope(inp, 'high', L.plane)
  const concepts = [lowRiseConcept(inp, L), isBbsr(inp) ? bbsrTowerConcept(inp, L) : towerConcept(inp, L)]
  if (inp.design) concepts.push(designConcept(inp, L, inp.design, { low, high }))
  if (isBbsr(inp)) {
    // No height limit in the ODA Rules (only the airport map): draw the top step to just above the
    // tallest concept, at least 48 m so the 40 m step shows.
    const top = Math.max(48, ...concepts.map((c) => c.height + 6))
    const last = high.bands[high.bands.length - 1]
    last.z1 = Math.max(last.z0 + 3, Math.ceil(top))
    high.maxHeight = high.bands.reduce((m, b) => (b.region.length ? Math.max(m, b.z1) : m), 0)
    low.maxHeight = low.bands.reduce((m, b) => (b.region.length ? Math.max(m, b.z1) : m), 0)
  }
  return { limits: L, low, high, concepts, error: null }
}

export function fmt(n: number, d = 0): string {
  if (!isFinite(n)) return '–'
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

// re-export for tests
export { polyArea, intersection }
