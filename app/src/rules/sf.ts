// San Francisco: Planning Code, RC-4 (Residential-Commercial, High Density) district inside the
// Van Ness Special Use District (sec. 243), 130-V height and bulk district. Read from the
// Planning Code on American Legal Publishing and recent Planning Commission case reports for
// Van Ness Avenue lots. Judgement calls: docs/DECISIONS.md §9.

import { type Check, type Inputs, fmt } from './engine'
import type { CityRules, RuleRow, SiteCtx } from './cityRules'

const FT = 0.3048
export const ft = (m: number) => m / FT

/** California Building Code 403 / SF Building Code: high-rise when an occupied floor is over 75 ft. */
export const SF_HIGH_RISE_M = 75 * FT
/** 130-V height district on Van Ness Avenue (Zoning Map HT02). */
export const SF_HEIGHT_M = 130 * FT
/** Sec. 243(c)(1): basic FAR 7.0:1 in the 130-ft district, dwellings included. */
export const SF_FAR = 7
/** Sec. 134(a)(1), (c): rear yard 25% of lot depth, at least 15 ft. */
export const sfRear = (depth: number) => Math.max(15 * FT, 0.25 * depth)
/** Table 135A, RC-4: usable open space per dwelling, private / common. */
export const SF_OPEN_PRIVATE_M2 = 36 * FT * FT
export const SF_OPEN_COMMON_M2 = 48 * FT * FT

const modified = (inp: Inputs) => inp.nearStation

export const sfRules: CityRules = {
  id: 'sf',
  zone: 'RC-4',
  highRiseM: SF_HIGH_RISE_M,
  highRiseText: 'occupied floor over 75 ft',
  classSource: 'California Building Code sec. 403 (high-rise)',
  minRoad: 0,
  minRoadText: '',
  far: () => ({
    base: SF_FAR,
    max: SF_FAR,
    bonusPct: 0,
    rowLabel: 'Van Ness SUD, 130-ft height district',
    reason: `FAR ${SF_FAR}:1 × lot (sec. 243(c)(1), Van Ness SUD in the 130-ft height district; dwellings count too)`,
    source: 'Planning Code sec. 243(c)(1), sec. 124',
  }),
  setback(inp, s, i) {
    const e = s.edges[i]
    if (e.kind === 'rear' && !modified(inp)) return sfRear(s.depth)
    return 0
  },
  setbackText: (inp, s) =>
    modified(inp)
      ? 'No front or side setbacks; rear yard modified by the Zoning Administrator (comparable open space elsewhere)'
      : `No front or side setbacks; rear yard ${fmt(sfRear(s.depth), 1)} m (${fmt(ft(sfRear(s.depth)), 0)} ft, 25% of the ${fmt(s.depth, 0)} m lot depth)`,
  setbackSource: 'Planning Code sec. 134(a)(1), (c); sec. 243(c)(6)',
  breaks: () => [],
  coverage: () => null,
  heightLimit: () => SF_HEIGHT_M,
  heightText: '130 ft, 130-V district',
  heightSource: 'Zoning Map HT02; Planning Code sec. 250, 260',
  towerRows: () => [Infinity],
  parking: () => 0,
  parkingRule: () => 'none required (minimums removed citywide in 2018); accessory parking is capped',
  parkingSource: 'Planning Code sec. 151, 151.1',
  lowTagline: 'Stays under 75 ft (22.9 m), so high-rise building code rules (fire service elevator, smoke control) do not apply.',
  towerTagline: (inp, s) =>
    `High-rise to the 130 ft (39.6 m) height limit, ${modified(inp) ? 'rear yard modified' : `${fmt(sfRear(s.depth), 1)} m rear yard kept open`}; no front or side setbacks in RC-4.`,
  extraChecks(inp: Inputs, _L, c, s: SiteCtx): Check[] {
    const out: Check[] = []
    if (inp.type === 'condo') {
      const need = c.units * SF_OPEN_COMMON_M2
      out.push({
        id: 'open',
        label: 'Usable open space',
        required: `${fmt(SF_OPEN_COMMON_M2, 1)} m² (48 sq ft) common per home, or ${fmt(SF_OPEN_PRIVATE_M2, 1)} m² private: ${fmt(need)} m² for ${c.units} homes`,
        actual: `${fmt(c.openSpace)} m² open at ground; roof decks and balconies can count`,
        pass: c.openSpace >= need ? true : null,
        source: 'Planning Code sec. 135, Table 135A',
      })
    }
    if (c.height > 50 * FT)
      out.push({
        id: 'cu',
        label: 'Over 50 ft on Van Ness',
        required: 'Conditional use; the Planning Commission may ask for up to 20 ft setback above 50 ft on Van Ness Avenue',
        actual: `${fmt(ft(c.height), 0)} ft`,
        pass: null,
        source: 'Planning Code sec. 243(c)(7), 253.2',
      })
    out.push(
      {
        id: 'bulk',
        label: 'Bulk (V district)',
        required: 'Upper floors within the plan length and diagonal limits of the V bulk district',
        actual: 'Not checked here',
        pass: null,
        source: 'Planning Code sec. 270',
      },
      {
        id: 'use',
        label: 'Use permitted',
        required: inp.type === 'condo' ? 'Residential: permitted in RC-4' : inp.type === 'hotel' ? 'Hotel: conditional use in RC-4' : 'Office: check the RC-4 use table (limits by floor)',
        actual: inp.type === 'condo' ? 'Permitted' : 'Needs a closer look',
        pass: inp.type === 'condo' ? true : null,
        source: 'Planning Code sec. 209.3',
      },
    )
    if (modified(inp) && s.depth > 0)
      out.push({
        id: 'rear-mod',
        label: 'Rear yard modification',
        required: 'Comparable open space elsewhere on the lot; no harm to mid-block open space or neighbours’ light and air',
        actual: 'Assumed granted by the Zoning Administrator',
        pass: null,
        source: 'Planning Code sec. 243(c)(6), 307(g)',
      })
    return out
  },
  ruleRows(a, type): RuleRow[] {
    const L = a.limits
    const B = L.city
    if (!B) return []
    const s = B.site
    return [
      {
        label: 'Floor area',
        limit: `FAR 7.0 (${fmt(L.gfaCap)} m², ${fmt(L.gfaCap / (FT * FT))} sq ft)`,
        detail: 'In the 130-ft district of the Van Ness Special Use District the 7:1 limit applies to homes too; the floor-area premium of sec. 125 does not apply. Unit density is not limited.',
        source: 'sec. 243(c)(1), (c)(2)',
      },
      {
        label: 'Height',
        limit: '130 ft (39.6 m), 130-V height and bulk district',
        detail: 'Over 50 ft needs conditional use on Van Ness; the Family Zoning Plan (in effect 12 Jan 2026) may allow more under the local program. Check the adopted map.',
        source: 'Zoning Map HT02; sec. 253.2; Family Zoning Plan',
      },
      {
        label: 'Setbacks',
        limit: `No front or side setback. Rear yard 25% of lot depth, at least 15 ft: ${fmt(sfRear(s.depth), 1)} m here`,
        detail: 'Applies at the lowest floor with homes and above. In the Van Ness SUD the Zoning Administrator can modify it (switch above).',
        source: 'sec. 134; sec. 243(c)(6)',
      },
      {
        label: 'Open space',
        limit: type === 'condo' ? '36 sq ft private or 48 sq ft common a home' : 'Set by use',
        source: 'sec. 135, Table 135A',
      },
      {
        label: 'Parking',
        limit: 'None required; accessory parking is capped',
        source: 'sec. 151, 151.1',
      },
    ]
  },
}
