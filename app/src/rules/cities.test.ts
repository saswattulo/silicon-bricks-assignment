import { describe, it, expect } from 'vitest'
import { analyse, DEFAULT_DESIGN, planeHeight, type Inputs } from './engine'
import { CITIES, CITY_LIST, cityForLngLat, type CityId } from './cities'
import { mumbaiFsi, mumbaiSide, mumbaiParking } from './mumbai'
import { shBoundary, shReduction, shRoadSetback } from './shanghai'
import { sfRear, SF_HEIGHT_M } from './sf'
import { LocalFrame } from '../geo/frame'
import { ensureCCW, type Ring } from '../geo/geom'

const rect = (w: number, h: number): Ring => [[0, 0], [w, 0], [w, h], [0, h]]

function demo(id: CityId, type: Inputs['type'] = 'condo', station?: boolean) {
  const C = CITIES[id]
  const f = new LocalFrame([C.demoPlot.reduce((s, p) => s + p[0], 0) / 4, C.demoPlot.reduce((s, p) => s + p[1], 0) / 4])
  const plot = ensureCCW(f.ringToLocal(C.demoPlot))
  return analyse({ city: id, plot, roads: C.demoRoads, zone: C.zone, type, nearStation: station ?? C.stationDefault, bonusPct: 0, design: DEFAULT_DESIGN })
}

const fails = (c: { checks: { pass: boolean | null; id: string }[] }) => c.checks.filter((k) => k.pass === false).map((k) => k.id)

describe('rule tables', () => {
  it('Mumbai FSI by road width (DCPR reg. 30, Table 12)', () => {
    expect(mumbaiFsi(6, true).total).toBe(1.33)
    expect(mumbaiFsi(12, true).total).toBe(2.4)
    expect(mumbaiFsi(30, true).total).toBe(3)
    expect(mumbaiFsi(12, false).total).toBe(2.2)
    expect(mumbaiFsi(27, false).total).toBe(2.5)
  })
  it('Mumbai side and rear open space (reg. 41(2), Table A)', () => {
    expect(mumbaiSide(10, 800, 'condo')).toBe(3.6)
    expect(mumbaiSide(30, 800, 'condo')).toBe(6)
    expect(mumbaiSide(30, 2000, 'condo')).toBe(7.5)
    expect(mumbaiSide(60, 2000, 'condo')).toBe(12)
    expect(mumbaiSide(100, 2000, 'condo')).toBe(16)
    expect(mumbaiSide(130, 2000, 'condo')).toBe(20)
    expect(mumbaiSide(10, 800, 'office')).toBe(4.5)
  })
  it('Mumbai parking (reg. 44, Table 21)', () => {
    expect(mumbaiParking('condo', 0, 40, 35)).toBe(13) // 10 + 25% visitors
    expect(mumbaiParking('office', 1500, 0, 0)).toBe(44) // 40 + 4
  })
  it('Shanghai setbacks and FAR cut (art. 14, 33, 34)', () => {
    expect(shRoadSetback(20, 12)).toBe(3)
    expect(shRoadSetback(30, 12)).toBe(8)
    expect(shRoadSetback(30, 30)).toBe(10)
    expect(shBoundary(60, 'condo', true)).toBe(15)
    expect(shBoundary(30, 'condo', true)).toBe(12)
    expect(shBoundary(30, 'office', false)).toBe(6.5)
    expect(shReduction(900)).toBe(20)
    expect(shReduction(2144)).toBe(15)
  })
  it('San Francisco rear yard (sec. 134): 25% of depth, at least 15 ft', () => {
    expect(sfRear(76)).toBe(19)
    expect(sfRear(16)).toBeCloseTo(15 * 0.3048)
  })
  it('a drawn plot picks the city from its longitude', () => {
    expect(cityForLngLat(100.5)).toBe('bkk')
    expect(cityForLngLat(85.8)).toBe('bbsr')
    expect(cityForLngLat(72.8)).toBe('mum')
    expect(cityForLngLat(121.5)).toBe('sha')
    expect(cityForLngLat(-122.4)).toBe('sf')
    expect(CITY_LIST).toHaveLength(5)
  })
})

describe('demo plots', () => {
  for (const id of ['mum', 'sha', 'sf'] as const) {
    it(`${CITIES[id].name}: both generated concepts pass for homes`, () => {
      const a = demo(id)
      expect(a.error).toBeNull()
      expect(a.limits.plotArea).toBeGreaterThan(2000)
      for (const c of a.concepts.slice(0, 2)) {
        expect(c.infeasible).toBeUndefined()
        expect(fails(c)).toEqual([])
      }
      expect(a.concepts[1].height).toBeGreaterThanOrEqual(a.concepts[0].height)
    })
  }

  it('Mumbai: Island City, 12 m road gives FSI 2.4; outside it 2.2', () => {
    expect(demo('mum').limits.farCap).toBe(2.4)
    expect(demo('mum', 'condo', false).limits.farCap).toBe(2.2)
  })

  it('Mumbai: the height line lifts 12 m back from a road over 9 m', () => {
    const a = demo('mum')
    const pl = a.limits.plane!
    expect(pl.ratio).toBe(3)
    expect(pl.free).toBe(12)
    expect(planeHeight(pl, pl.a)).toBeCloseTo(36)
  })

  it('Shanghai: FAR 2.5 cut 15% for a 2,144 m² plot without a detailed plan; 1.5:1 height line', () => {
    const a = demo('sha')
    expect(a.limits.farCap).toBeCloseTo(2.125)
    expect(demo('sha', 'condo', true).limits.farCap).toBe(2.5)
    expect(a.limits.plane!.ratio).toBe(1.5)
    // the low-rise concept stays under the multi-storey FAR of 1.8 less 15%
    expect(a.concepts[0].gfa / a.limits.plotArea).toBeLessThanOrEqual(1.53 + 1e-6)
  })

  it('Shanghai: a high-rise hotel needs a 3,000 m² plot (art. 18)', () => {
    const t = demo('sha', 'hotel').concepts[1]
    expect(fails(t)).toContain('minplot')
  })

  it('San Francisco: 130 ft cap, FAR 7, rear yard waived when modified', () => {
    const a = demo('sf')
    expect(a.limits.farCap).toBe(7)
    for (const c of a.concepts.slice(0, 2)) expect(c.height).toBeLessThanOrEqual(SF_HEIGHT_M + 0.01)
    const design = a.concepts[2]
    expect(fails(design)).toContain('height') // the default 19-storey design is too tall
    const mod = demo('sf', 'condo', true)
    expect(mod.low!.setbacks[0].every((s) => s === 0)).toBe(true)
    expect(Math.max(...a.low!.setbacks[0])).toBeCloseTo(19, 0)
  })
})

describe('generic plots', () => {
  for (const id of ['mum', 'sha', 'sf'] as const) {
    for (const [name, plot, road] of [
      ['60x50 on an 18 m road', rect(60, 50), 18],
      ['80x70 on a 30 m road', rect(80, 70), 30],
    ] as [string, Ring, number][]) {
      it(`${CITIES[id].name} homes on ${name}: generated concepts pass`, () => {
        const roads = plot.map((_, i) => (i === 0 ? { width: road } : null))
        const a = analyse({ city: id, plot, roads, zone: CITIES[id].zone, type: 'condo', nearStation: CITIES[id].stationDefault, bonusPct: 0 })
        expect(a.error).toBeNull()
        for (const c of a.concepts) {
          if (c.infeasible || fails(c).length) console.log(id, name, c.name, c.infeasible, fails(c), c.checks.filter((k) => k.pass === false).map((k) => `${k.actual} vs ${k.required}`))
          expect(c.infeasible).toBeUndefined()
          expect(fails(c)).toEqual([])
        }
      })
    }
  }
})
