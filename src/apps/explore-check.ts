/**
 * A search check for modules (CrawlSpace Atlas's dumpsters, salvage, points of interest and loot): the crawler's skill
 * by name, or a plain check when they don't have it, against the floor's skill Difficulty, like any other skill check.
 * Nothing new in the rules: the roll, the check card and advancement marking are the system's own.
 */
import { floorCheckDc } from '../rules/floor-checks'
import { SUCCESS_OUTCOMES } from '../rules/core'
import { penaltyModifiers, rollCheck } from '../dice/rolls'
import { markForAdvancement } from '../documents/item'

/** The actor's skill (or spell) of this name, ignoring case and spaces at the ends. */
export function findSkill(actor: any, name: string) {
  const wanted = String(name ?? '').trim().toLowerCase()
  if (!wanted) return null
  return actor?.items?.find((item: any) => ['skill', 'spell'].includes(item.type) && item.name.trim().toLowerCase() === wanted) ?? null
}

/** Rolls the check. Null when the roll was cancelled; else whether it succeeded, its total and outcome. */
export async function exploreCheck(actor: any, skillName: string, options: { label?: string; fast?: boolean } = {}) {
  if (!actor) return null
  const skill = findSkill(actor, skillName)
  const result: any = await rollCheck(actor, {
    label: options.label ?? (skill?.name || skillName || game.i18n.localize('CRAWLSPACE.Roll.Check')),
    kind: 'check',
    modifiers: skill ? skill.checkModifiers() : penaltyModifiers(actor),
    sources: skill ? [skill.name] : skillName ? [skillName] : [],
    fast: options.fast,
    difficulty: floorCheckDc(actor.system.details?.floor ?? actor.system.floor, 'skill'),
  } as any)
  if (!result) return null
  if (skill) await markForAdvancement([skill])
  return { success: !!result.outcome && SUCCESS_OUTCOMES.includes(result.outcome), total: result.roll?.total ?? 0, outcome: result.outcome, skill: skill?.name ?? '' }
}
