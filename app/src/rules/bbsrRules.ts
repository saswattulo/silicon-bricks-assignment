// Bhubaneswar (BDA) as a city rule set: ODA (Planning and Building Standards) Rules 2020 as
// amended to 2025. The tables live in bbsr.ts; this file says how the engine reads them.
import { type Check, fmt } from './engine'
import type { CityRules, RuleRow } from './cityRules'
import {
  BBSR_HIGH_RISE_M,
  FAR_BY_ROAD,
  PARKING_PCT,
  SETBACK_BY_HEIGHT,
  bbsrCoverage,
  bbsrFar,
  bbsrSetback,
  ecCategory,
  heightRow,
  isCommercial,
  minRoadFor,
  treesRequired,
} from './bbsr'

const PARKING_GROSS_M2 = 30

export const bbsrRules: CityRules = {
  id: 'bbsr',
  zone: 'BDA',
  highRiseM: BBSR_HIGH_RISE_M,
  highRiseText: '15 m or more',
  classSource: 'ODA r.2(1)(lxxiii)',
  minRoad: 6,
  minRoadText: 'ODA rule 31(2): a plot needs access from a road at least 6 m wide before anything can be built.',
  far(inp, s) {
    const f = bbsrFar(s.road, inp.type, s.plotArea, inp.nearStation)
    return {
      base: f.base,
      max: f.max,
      bonusPct: f.bonusPct,
      rowLabel: `${fmt(s.road, 1)} m road, Table 7 row "${f.row.label}"`,
      reason:
        `FAR ${fmt(f.max, 2)} × plot (rule 35, Table 7: ${f.row.label} road` +
        (f.bonusPct ? `, +${f.bonusPct}% in a TOZ/MUZ` : '') +
        `; base FAR ${fmt(f.base, 2)}, the rest bought as purchasable FAR or TDR)`,
      source: `ODA Rules 2020 r.35, Table 7${f.bonusPct ? ', r.35(5)' : ''}${inp.type !== 'condo' && s.road >= 18 ? ', r.35(8) (2025)' : ''}`,
    }
  },
  setback: (_inp, _s, _i, h) => bbsrSetback(h),
  setbackText: (_inp, _s, h) => `${fmt(bbsrSetback(h), 1)} m on every side, road side included (building ${heightRow(h).label})`,
  setbackSource: 'ODA r.33, Table 6',
  breaks: () => [12, 18, 40],
  coverage: (inp, _s, h) => bbsrCoverage(h, inp.type),
  coverageSource: 'ODA r.33, Table 6; r.33(5)(i) (2025)',
  heightLimit: () => Infinity,
  towerRows: () => [18, 40, Infinity],
  parking: (inp, g) => Math.ceil(((PARKING_PCT[inp.type] / 100) * g) / PARKING_GROSS_M2),
  parkingRule: (inp) => `parking area ${PARKING_PCT[inp.type]}% of the floor area counted in FAR (${PARKING_GROSS_M2} m² a car incl. aisles)`,
  parkingSource: 'ODA r.37, Table 9 (2025)',
  lowTagline: 'Stays under 15 m, so ODA high-rise rules (wider setbacks, coverage cap, 12 m road, fire NOC) do not apply.',
  towerTagline: (_inp, _s, hMax) =>
    `High-rise (15 m or more): ${fmt(bbsrSetback(hMax), 1)} m clear on every side${Number.isFinite(hMax) ? ` for a height up to ${hMax} m` : ' for any height over 40 m'}, ground coverage within the ODA Table 6 cap.`,
  extraChecks(inp, L, c, s) {
    const high = c.height >= BBSR_HIGH_RISE_M
    const mr = minRoadFor(inp.type, high)
    const out: Check[] = [
      {
        id: 'planted',
        label: 'Pervious open space and trees',
        required: `≥ 50% of open space pervious (${fmt(c.openSpace * 0.5)} m²); ${treesRequired(L.plotArea)} trees (1 per 80 m² of plot)`,
        actual: `${fmt(c.openSpace)} m² open around the building`,
        pass: c.openSpace > 0,
        source: 'ODA r.30',
      },
      {
        id: 'access',
        label: 'Road access',
        required: `Road ≥ ${mr.width} m: ${mr.why.replace(/ \(rule.*\)$/, '')}`,
        actual: `${fmt(s.road, 1)} m road`,
        pass: s.road >= mr.width,
        source: 'ODA r.31',
      },
    ]
    if (high)
      out.push({
        id: 'fire',
        label: 'Fire safety',
        required: 'Fire NOC; setback kept unbuilt and hard enough for a 45 t fire engine (7.5 m wide where the setback allows)',
        actual: `${fmt(bbsrSetback(c.height), 1)} m clear on every side`,
        pass: null,
        source: 'ODA r.33 Table 6 note; Odisha Fire Prevention and Fire Safety Rules 2017',
      })
    const ec = ecCategory(c.gfa)
    out.push(
      {
        id: 'airport',
        label: 'Airport height clearance',
        required: 'Height within the AAI colour-coded zoning map for Biju Patnaik airport, or an AAI NOC',
        actual: `${fmt(c.height, 1)} m: check on AAI NOCAS`,
        pass: null,
        source: 'ODA r.5(3); AAI CCZM',
      },
      {
        id: 'eia',
        label: 'Environmental clearance',
        required: 'Needed at ≥ 20,000 m² built-up area',
        actual: ec ? `Needed: ${ec}` : 'Not needed',
        pass: null,
        source: 'MoEFCC EIA Notification 2006, Schedule item 8',
      },
    )
    return out
  },
  ruleRows(a, type): RuleRow[] {
    const L = a.limits
    const B = L.city
    if (!B) return []
    const commercial = isCommercial(type)
    const steps = SETBACK_BY_HEIGHT.map((r) => `${r.label}: ${fmt(r.setback, 1)} m${r.coverage && !commercial ? `, coverage ${r.coverage}%` : ''}`).join(' · ')
    const lowAccess = minRoadFor(type, false)
    const highAccess = minRoadFor(type, true)
    const rows: RuleRow[] = [
      {
        label: 'Floor area',
        limit: `Base FAR ${fmt(B.base, 2)} (${fmt(B.base * L.plotArea)} m²) free; up to FAR ${fmt(B.max, 2)} (${fmt(L.gfaCap)} m²) by buying FAR or TDR`,
        detail: `Road ${fmt(B.road, 1)} m wide: ${B.rowLabel}${B.bonusPct ? `, +${B.bonusPct}% in a Transit Oriented or Mixed Use Zone` : ''}${commercial && B.road >= 18 ? '; commercial base FAR 5 on roads of 18 m or more (2025)' : ''}`,
        source: 'ODA Rules 2020 r.35, Table 7',
      },
      {
        label: 'Setbacks',
        limit: 'The same on every side, road side included, set by the height of the whole building',
        detail: steps + (commercial ? '. Commercial buildings (offices, hotels) have no ground coverage cap since 2025.' : ''),
        source: 'r.33, Table 6; r.33(5)(i) as amended 2025',
      },
      {
        label: 'Height',
        limit: 'No height limit in the ODA Rules: floor area, setbacks and coverage decide it',
        detail: '15 m or more is a high-rise: wider setbacks, fire NOC, a 12 m road. Check the airport height map (AAI NOCAS) near Biju Patnaik airport.',
        source: 'r.2(1)(lxxiii); AAI CCZM',
      },
      {
        label: 'Road access',
        limit: lowAccess.width === highAccess.width ? `Road at least ${lowAccess.width} m wide` : `At least ${lowAccess.width} m; ${highAccess.width} m for a high-rise`,
        detail: `${highAccess.why[0].toUpperCase()}${highAccess.why.slice(1)}. This plot: ${fmt(B.road, 1)} m.`,
        source: 'r.31',
      },
      {
        label: 'Parking',
        limit: `Parking area of ${PARKING_PCT[type]}% of the floor area counted in FAR`,
        detail: 'On the ground, in a stilt floor, basement or parking floors; 15 m² a car in stacked parking.',
        source: 'r.37, Table 9 (2025)',
      },
      {
        label: 'Open space',
        limit: `Half of it pervious; ${treesRequired(L.plotArea)} trees (one per 80 m² of plot)`,
        source: 'r.30',
      },
    ]
    if (L.plotArea <= 500)
      rows.push({
        label: 'Small plot',
        limit: 'Up to 500 m², up to 10 m and no basement in an approved layout counts as low risk: Table 5 setbacks and no FAR limit. Not modelled here.',
        source: 'r.32, Table 5; r.35(2) (2025)',
      })
    return rows
  },
  table: { title: 'FAR by road width (ODA Table 7)', rows: FAR_BY_ROAD.map((z) => ({ label: z.label, value: `FAR ${z.max}` })) },
}
