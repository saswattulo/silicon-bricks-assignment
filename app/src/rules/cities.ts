// The cities the tool knows. Each one brings its own rule set (see engine.ts and bbsr.ts),
// demo plot, map start, time zone for the sun study and wording for the panel.
import type { Road } from './engine'

export type CityId = 'bkk' | 'bbsr'

export interface City {
  id: CityId
  name: string
  country: string
  zoneLabel: string
  center: [number, number]
  tzHours: number // local time offset from UTC, no daylight saving in either city
  demoPlot: [number, number][]
  demoRoads: (Road | null)[]
  demoNote: string
  stationLabel: string // the yes/no switch on the Building step
  rulesShort: string // footer and PDF line
}

export const CITIES: Record<CityId, City> = {
  bkk: {
    id: 'bkk',
    name: 'Bangkok',
    country: 'Thailand',
    zoneLabel: 'ย.8 very high-density residential',
    center: [100.5806, 13.72668],
    tzHours: 7,
    // East side of Thong Lo (Sukhumvit Soi 55), zone ย.8-23. Footprint of low shophouses today.
    demoPlot: [
      [100.580276, 13.72645],
      [100.58085, 13.72645],
      [100.58085, 13.7269],
      [100.580556, 13.7269],
    ],
    demoRoads: [null, null, null, { width: 25, name: 'Thong Lo (Sukhumvit 55)' }],
    demoNote: 'Thong Lo, Sukhumvit 55',
    stationLabel: 'Within 500 m of a BTS/MRT platform',
    rulesShort: 'Bangkok Comprehensive Plan 2013, BMA Building Control Ordinance 2544, Ministerial Regulations 33 and 55',
  },
  bbsr: {
    id: 'bbsr',
    name: 'Bhubaneswar',
    country: 'India',
    zoneLabel: 'BDA development area',
    center: [85.81876, 20.29828],
    tzHours: 5.5,
    // Jayadev Vihar: a block of houses on the east side of a local road (OSM tertiary), 50 m along
    // it and 44 m deep, about 2,200 m². The front edge is 9 m from the OSM centre line. Chosen
    // because OpenStreetMap has the houses around it mapped, so the 3D context is full.
    demoPlot: [
      [85.818477, 20.298148],
      [85.818865, 20.297993],
      [85.819052, 20.298406],
      [85.818664, 20.298561],
    ],
    demoRoads: [null, null, null, { width: 12, name: 'Jayadev Vihar local road' }],
    demoNote: 'Jayadev Vihar, among mapped houses',
    stationLabel: 'In a Transit Oriented Zone or Mixed Use Zone',
    rulesShort: 'Odisha Development Authorities (Planning and Building Standards) Rules 2020, as amended to 2025',
  },
}

export const CITY_LIST: City[] = [CITIES.bkk, CITIES.bbsr]

/** Which city a point is in: anything east of 92°E is treated as Bangkok, the rest of India as Bhubaneswar rules. */
export function cityForLngLat(lng: number): CityId {
  return lng > 92 ? 'bkk' : 'bbsr'
}
