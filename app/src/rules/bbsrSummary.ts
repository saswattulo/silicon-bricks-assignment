// "What the rules allow" rows for a Bhubaneswar plot, shared by the side panel and the PDF report.
import { type Analysis, type BuildingType, fmt } from './engine'
import { SETBACK_BY_HEIGHT, isCommercial, minRoadFor, PARKING_PCT, treesRequired } from './bbsr'

export interface RuleRow {
  label: string
  limit: string
  detail?: string
  source: string
}

export function bbsrRuleRows(a: Analysis, type: BuildingType): RuleRow[] {
  const L = a.limits
  const B = L.bbsr
  if (!B) return []
  const commercial = isCommercial(type)
  const steps = SETBACK_BY_HEIGHT.map((r) => `${r.label}: ${fmt(r.setback, 1)} m${r.coverage && !commercial ? `, coverage ${r.coverage}%` : ''}`).join(' · ')
  const lowAccess = minRoadFor(type, false)
  const highAccess = minRoadFor(type, true)
  const rows: RuleRow[] = [
    {
      label: 'Floor area',
      limit: `Base FAR ${fmt(B.base, 2)} (${fmt(B.base * L.plotArea)} m²) free; up to FAR ${fmt(B.max, 2)} (${fmt(L.gfaCap)} m²) by buying FAR or TDR`,
      detail: `Road ${fmt(B.road, 1)} m wide: Table 7 row "${B.rowLabel}"${B.bonusPct ? `, +${B.bonusPct}% in a Transit Oriented or Mixed Use Zone` : ''}${commercial && B.road >= 18 ? '; commercial base FAR 5 on roads of 18 m or more (2025)' : ''}`,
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
}
