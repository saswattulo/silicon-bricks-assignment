// Which rule set each city uses. Bangkok (or no city) has its own code path in engine.ts.
import type { CityId } from './cities'
import type { CityRules } from './cityRules'
import { bbsrRules } from './bbsrRules'
import { mumbaiRules } from './mumbai'
import { shanghaiRules } from './shanghai'
import { sfRules } from './sf'

const RULES: Partial<Record<CityId, CityRules>> = { bbsr: bbsrRules, mum: mumbaiRules, sha: shanghaiRules, sf: sfRules }

export function rulesFor(city: CityId | undefined): CityRules | null {
  return (city && RULES[city]) || null
}
