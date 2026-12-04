// Title deed area compared with the drawn plot. Bangkok: chanote in Thai units, 1 rai = 4 ngan =
// 400 square wah = 1,600 m², 1 square wah = 4 m². Bhubaneswar: Record of Rights (RoR) in acres,
// 1 acre = 100 decimals = 4,046.86 m².
export const ACRE_M2 = 4046.8564224

export interface Deed {
  unit: 'thai' | 'sqm' | 'acre'
  rai: number
  ngan: number
  wah: number // square wah, may have decimals
  sqm: number
  acre?: number // acres, may have decimals (0.0125 acre = 1.25 decimals)
}

export const EMPTY_DEED: Deed = { unit: 'thai', rai: 0, ngan: 0, wah: 0, sqm: 0, acre: 0 }

const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0)

export function deedArea(d: Deed): number {
  if (d.unit === 'sqm') return n(d.sqm)
  if (d.unit === 'acre') return n(d.acre ?? 0) * ACRE_M2
  return n(d.rai) * 1600 + n(d.ngan) * 400 + n(d.wah) * 4
}

export interface DeedCheck {
  deedM2: number
  drawnM2: number
  diffPct: number // (drawn - deed) / deed, in %
  level: 'match' | 'over' | 'under'
  message: string
}

/** Within ±1% is a match: the drawing is close enough to the survey. */
export const DEED_TOLERANCE_PCT = 1

export function checkDeed(d: Deed, drawnM2: number): DeedCheck | null {
  const deedM2 = deedArea(d)
  if (deedM2 <= 0 || drawnM2 <= 0) return null
  const diffPct = ((drawnM2 - deedM2) / deedM2) * 100
  const abs = Math.abs(diffPct).toFixed(1)
  if (Math.abs(diffPct) <= DEED_TOLERANCE_PCT)
    return { deedM2, drawnM2, diffPct, level: 'match', message: `The drawn plot matches the deed (within ${DEED_TOLERANCE_PCT}%).` }
  if (diffPct > 0)
    return {
      deedM2,
      drawnM2,
      diffPct,
      level: 'over',
      message: `The drawn plot is ${abs}% larger than the deed. Floor area and open space are worked out from the drawing, so they are overstated. Move the corners to match the survey plan.`,
    }
  return {
    deedM2,
    drawnM2,
    diffPct,
    level: 'under',
    message: `The drawn plot is ${abs}% smaller than the deed. The results are on the safe side, but you may be leaving floor area unused.`,
  }
}
