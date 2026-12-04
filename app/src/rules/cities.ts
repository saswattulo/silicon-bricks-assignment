// The cities the tool knows. Each one brings its own rule set (see engine.ts and cityRegistry.ts),
// demo plot, map start, time zone for the sun study and wording for the panel.
import type { Road } from './engine'
import type { ZoneCode } from './zones'

export type CityId = 'bkk' | 'bbsr' | 'mum' | 'sha' | 'sf'

export interface City {
  id: CityId
  name: string
  country: string
  zoneLabel: string
  center: [number, number]
  tzHours: number // standard time offset from UTC (San Francisco ignores daylight saving here)
  demoPlot: [number, number][]
  demoRoads: (Road | null)[]
  demoNote: string
  stationLabel: string // the yes/no switch on the Building step
  stationDefault: boolean // its value for the demo plot
  stationHelp?: string
  rulesShort: string // footer and PDF line
  zone: ZoneCode
  deedUnit: 'thai' | 'acre' | 'sqm' // how the land record states the area
  deedLabel: string
  legend: { low: string; high: string }
  zoneLink: { href: string; text: string }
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
    stationDefault: true,
    rulesShort: 'Bangkok Comprehensive Plan 2013, BMA Building Control Ordinance 2544, Ministerial Regulations 33 and 55',
    zone: 'ย.8',
    deedUnit: 'thai',
    deedLabel: 'Title deed area',
    legend: { low: 'Low-rise envelope (<23 m)', high: 'High-rise envelope (2:1 road plane)' },
    zoneLink: { href: 'https://cityplangis.bangkok.go.th/', text: 'check zone on BMA map' },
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
    stationDefault: false,
    rulesShort: 'Odisha Development Authorities (Planning and Building Standards) Rules 2020, as amended to 2025',
    zone: 'BDA',
    deedUnit: 'acre',
    deedLabel: 'Record of Rights area',
    legend: { low: 'Low-rise envelope (<15 m)', high: 'High-rise envelope (setback steps at 18 m and 40 m)' },
    zoneLink: { href: 'https://www.bda.gov.in/', text: 'check land use on BDA CDP' },
  },
  mum: {
    id: 'mum',
    name: 'Mumbai',
    country: 'India',
    zoneLabel: 'Greater Mumbai, DCPR 2034',
    center: [72.841594, 19.019641],
    tzHours: 5.5,
    // Dadar West: the municipal market block between N C Kelkar Marg and Ranade Road Extension,
    // about 2,180 m². The north-east edge faces Ranade Road Extension. Dense mapped context.
    demoPlot: [
      [72.841291, 19.019455],
      [72.841546, 19.019302],
      [72.841897, 19.019827],
      [72.841642, 19.019979],
    ],
    demoRoads: [null, null, { width: 12, name: 'Ranade Road Extension' }, null],
    demoNote: 'Dadar West, off Ranade Road',
    stationLabel: 'In the Island City (south of Mahim and Sion)',
    stationDefault: true,
    rulesShort: 'Development Control and Promotion Regulations for Greater Mumbai 2034 (DCPR 2034)',
    zone: 'MCGM',
    deedUnit: 'sqm',
    deedLabel: 'Property card area',
    legend: { low: 'Low-rise envelope (up to 32 m)', high: 'High-rise envelope (H/4 sides, 3:1 road line)' },
    zoneLink: { href: 'https://portal.mcgm.gov.in/', text: 'check the DP 2034 remarks with MCGM' },
  },
  sha: {
    id: 'sha',
    name: 'Shanghai',
    country: 'China',
    zoneLabel: 'Central city, inside the Inner Ring',
    center: [121.4667, 31.209891],
    tzHours: 8,
    // Dapuqiao, Huangpu: a lilong block on the south side of Taikang Road, 61 m along it and 35 m
    // deep, about 2,130 m², the kind of old-lane block that is redeveloped. Mapped houses around.
    demoPlot: [
      [121.466443, 31.209663],
      [121.467059, 31.209815],
      [121.466957, 31.210119],
      [121.466341, 31.209967],
    ],
    demoRoads: [null, null, { width: 12, name: 'Taikang Road' }, null],
    demoNote: 'Taikang Road, Huangpu',
    stationLabel: 'An approved detailed plan sets this plot’s FAR',
    stationDefault: false,
    stationHelp: 'Off: Table 3 cuts the Table 2 FAR by 5 to 20% for the plot size.',
    rulesShort: 'Shanghai Urban Planning Management Technical Regulations (Land Use and Building Management) 2003, amended 2010; DG/TJ 08-7 parking',
    zone: 'SH',
    deedUnit: 'sqm',
    deedLabel: 'Land certificate area',
    legend: { low: 'Multi-storey envelope (up to 24 m)', high: 'High-rise envelope (1.5:1 road line)' },
    zoneLink: { href: 'https://ghzyj.sh.gov.cn/', text: 'check the detailed plan with the planning bureau' },
  },
  sf: {
    id: 'sf',
    name: 'San Francisco',
    country: 'United States',
    zoneLabel: 'RC-4, Van Ness Special Use District, 130-V',
    center: [-122.421716, 37.78401],
    tzHours: -8,
    // 901 Van Ness Avenue at Ellis Street, the old Packard showroom lot: 76 m deep from Van Ness,
    // 37 m along it, about 2,790 m². OpenStreetMap has every building around it, with heights.
    demoPlot: [
      [-122.422109, 37.783788],
      [-122.421257, 37.783904],
      [-122.421324, 37.78423],
      [-122.422173, 37.784118],
    ],
    demoRoads: [{ width: 21, name: 'Ellis Street' }, { width: 38.1, name: 'Van Ness Avenue' }, null, null],
    demoNote: 'Van Ness Avenue at Ellis Street',
    stationLabel: 'Rear yard modified by the Zoning Administrator',
    stationDefault: false,
    stationHelp: 'Van Ness SUD, sec. 243(c)(6): allowed if comparable open space is provided elsewhere.',
    rulesShort: 'San Francisco Planning Code (RC-4, Van Ness SUD sec. 243, rear yard sec. 134, height map HT02)',
    zone: 'RC-4',
    deedUnit: 'sqm',
    deedLabel: 'Lot area (assessor)',
    legend: { low: 'Envelope under 75 ft', high: 'Envelope to the 130 ft height limit' },
    zoneLink: { href: 'https://sfplanninggis.org/pim/', text: 'check the lot on the Property Information Map' },
  },
}

export const CITY_LIST: City[] = [CITIES.bkk, CITIES.bbsr, CITIES.mum, CITIES.sha, CITIES.sf]

/** Which city's rules a drawn plot gets, from its longitude. */
export function cityForLngLat(lng: number): CityId {
  if (lng < -30) return 'sf'
  if (lng > 110) return 'sha'
  if (lng > 92) return 'bkk'
  return lng < 79 ? 'mum' : 'bbsr'
}
