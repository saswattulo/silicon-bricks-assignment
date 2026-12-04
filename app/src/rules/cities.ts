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
    center: [85.8207, 20.3101],
    tzHours: 5.5,
    // East side of Nandankanan Road, about 500 m south of NALCO Chhak. 50 m x 50 m, 2,500 m².
    // The west edge sits ~23 m east of the OSM centre line of the northbound carriageway.
    demoPlot: [
      [85.82045, 20.3099],
      [85.82093, 20.3099],
      [85.82093, 20.31035],
      [85.82045, 20.31035],
    ],
    demoRoads: [null, null, null, { width: 30, name: 'Nandankanan Road' }],
    demoNote: 'Nandankanan Road, south of NALCO Chhak',
    stationLabel: 'In a Transit Oriented Zone or Mixed Use Zone',
    rulesShort: 'Odisha Development Authorities (Planning and Building Standards) Rules 2020, as amended to 2025',
  },
}

export const CITY_LIST: City[] = [CITIES.bkk, CITIES.bbsr]

/** Which city a point is in: anything east of 92°E is treated as Bangkok, the rest of India as Bhubaneswar rules. */
export function cityForLngLat(lng: number): CityId {
  return lng > 92 ? 'bkk' : 'bbsr'
}
