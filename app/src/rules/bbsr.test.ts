import { describe, it, expect } from 'vitest'
import { analyse, DEFAULT_DESIGN, type Inputs } from './engine'
import { bbsrCoverage, bbsrFar, bbsrSetback, farForRoad, minRoadFor } from './bbsr'
import { CITIES } from './cities'
import { LocalFrame } from '../geo/frame'
import { ensureCCW, type Ring } from '../geo/geom'

const rect = (w: number, h: number): Ring => [[0, 0], [w, 0], [w, h], [0, h]]

function run(plot: Ring, width: number, type: Inputs['type'] = 'condo', toz = false) {
  const roads = plot.map((_, i) => (i === 0 ? { width } : null))
  return analyse({ city: 'bbsr', plot, roads, zone: 'BDA', type, nearStation: toz, bonusPct: 0, design: DEFAULT_DESIGN })
}

describe('ODA Rules 2020 tables', () => {
  it('Table 7: FAR by road width', () => {
    expect(farForRoad(5).max).toBe(1.5)
    expect(farForRoad(6).max).toBe(2)
    expect(farForRoad(9).max).toBe(3)
    expect(farForRoad(12).max).toBe(4)
    expect(farForRoad(18).max).toBe(5)
    expect(farForRoad(30).max).toBe(6)
    expect(farForRoad(60).max).toBe(7)
    expect(farForRoad(30).base).toBe(2)
  })
  it('commercial base FAR 5 on 18 m roads; TOZ/MUZ bonus only on big plots and wide roads', () => {
    expect(bbsrFar(24, 'office', 3000, false).base).toBe(5)
    expect(bbsrFar(24, 'condo', 3000, false).base).toBe(2)
    expect(bbsrFar(30, 'condo', 3000, true).max).toBeCloseTo(7.5)
    expect(bbsrFar(30, 'hotel', 3000, true).max).toBeCloseTo(8.4)
    expect(bbsrFar(30, 'condo', 1500, true).max).toBe(6)
    expect(bbsrFar(12, 'condo', 3000, true).max).toBe(4)
  })
  it('Table 6: setbacks and coverage by height', () => {
    expect(bbsrSetback(10)).toBe(2)
    expect(bbsrSetback(12)).toBe(2)
    expect(bbsrSetback(14.4)).toBe(3)
    expect(bbsrSetback(15)).toBe(4.5)
    expect(bbsrSetback(18)).toBe(4.5)
    expect(bbsrSetback(30)).toBe(6)
    expect(bbsrSetback(40)).toBe(6)
    expect(bbsrSetback(41)).toBe(9)
    expect(bbsrCoverage(14, 'condo')).toBeNull()
    expect(bbsrCoverage(16, 'condo')).toBe(50)
    expect(bbsrCoverage(30, 'condo')).toBe(40)
    expect(bbsrCoverage(30, 'office')).toBeNull()
  })
  it('rule 31: road access', () => {
    expect(minRoadFor('condo', false).width).toBe(6)
    expect(minRoadFor('condo', true).width).toBe(12)
    expect(minRoadFor('hotel', false).width).toBe(12)
  })
})

describe('Bhubaneswar concepts', () => {
  for (const [name, plot, road] of [
    ['50x50 on 30 m road', rect(50, 50), 30],
    ['40x60 on 12 m road', rect(40, 60), 12],
    ['L-shape on 18 m road', [[0, 0], [80, 0], [80, 30], [35, 30], [35, 70], [0, 70]] as Ring, 18],
  ] as [string, Ring, number][]) {
    for (const type of ['condo', 'hotel', 'office'] as const) {
      it(`${type} on ${name}: generated concepts pass every rule`, () => {
        const a = run(plot, road, type)
        expect(a.error).toBeNull()
        for (const c of a.concepts.slice(0, 2)) {
          const fails = c.checks.filter((k) => k.pass === false)
          if (fails.length || c.infeasible)
            console.log(name, type, c.name, Math.round(c.gfa), c.height.toFixed(1), c.infeasible ?? '', fails.map((f) => `${f.id}: ${f.actual} vs ${f.required}`))
          expect(c.infeasible).toBeUndefined()
          expect(fails).toEqual([])
        }
        const [low, tower] = a.concepts
        expect(low.height).toBeLessThan(15)
        expect(tower.height).toBeGreaterThanOrEqual(15)
        expect(tower.gfa).toBeLessThanOrEqual(a.limits.gfaCap + 1)
      })
    }
  }

  it('the demo plot gives FAR 4 on a 12 m road in Jayadev Vihar', () => {
    const city = CITIES.bbsr
    const f = new LocalFrame([
      city.demoPlot.reduce((s, p) => s + p[0], 0) / 4,
      city.demoPlot.reduce((s, p) => s + p[1], 0) / 4,
    ])
    const plot = ensureCCW(f.ringToLocal(city.demoPlot))
    const a = analyse({ city: 'bbsr', plot, roads: city.demoRoads, zone: 'BDA', type: 'condo', nearStation: false, bonusPct: 0 })
    expect(a.error).toBeNull()
    expect(a.limits.plotArea).toBeGreaterThan(2100)
    expect(a.limits.plotArea).toBeLessThan(2300)
    expect(a.limits.farCap).toBe(4)
    for (const c of a.concepts.slice(0, 2)) expect(c.checks.filter((k) => k.pass === false)).toEqual([])
    // the envelope steps in: 4.5 m to 18 m, 6 m to 40 m, 9 m above
    expect(a.high!.bands.map((b) => b.sideSetback)).toEqual([4.5, 6, 9])
  })

  it('a high-rise hotel on a 9 m road fails road access', () => {
    const roads = rect(50, 50).map((_, i) => (i === 0 ? { width: 9 } : null))
    const a = analyse({ city: 'bbsr', plot: rect(50, 50), roads, zone: 'BDA', type: 'hotel', nearStation: false, bonusPct: 0 })
    const t = a.concepts[1]
    expect(t.checks.find((k) => k.id === 'access')?.pass).toBe(false)
  })

  it('Bangkok results do not change when no city is given', () => {
    const roads = rect(50, 70).map((_, i) => (i === 0 ? { width: 12 } : null))
    const a = analyse({ plot: rect(50, 70), roads, zone: 'ย.8', type: 'condo', nearStation: false, bonusPct: 0 })
    expect(a.limits.farCap).toBe(6)
    expect(a.limits.bbsr).toBeUndefined()
    expect(a.concepts[0].checks.some((k) => k.source.includes('BKK'))).toBe(true)
  })
})
