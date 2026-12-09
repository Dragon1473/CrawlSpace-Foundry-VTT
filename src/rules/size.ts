/**
 * The Size attack modifier (core rules, Additional Combat Modifiers). An attacker facing a target a set number of
 * size classes larger (4 by default; the GM Screen gives a different number, so it is a world setting) has
 * Advantage; facing one that many classes smaller, Disadvantage. A big attacker who hits a little target with a
 * Melee Attack that this Disadvantage applied to adds its own size value to the damage. Crawlers roll the
 * Advantage or Disadvantage; a Mob's attack moves its Difficulty 5 instead (rules/mob-advantage.ts), and a crawler
 * facing a Disadvantaged Mob attack gets its free Evade. Pure module; sizes run 1 (Tiny) to 8 (Gargantuan).
 */

export const SIZE_RULE_DEFAULT = 4

const NAMES = ['tiny', 'small', 'petite', 'medium', 'large', 'huge', 'colossal', 'gargantuan']

/** A size's value 1–8 from a number ("5"), a name ("Large") or "Large (5)"; blank or unreadable counts as Medium (4). */
export function sizeClass(size: unknown): number {
  const text = String(size ?? '').trim().toLowerCase()
  const named = NAMES.findIndex((name) => text.startsWith(name))
  if (named >= 0) return named + 1
  const number = Math.floor(Number(text))
  return Number.isFinite(number) && number > 0 ? Math.min(8, number) : 4
}

/** Where an actor keeps its size: a crawler in its details, everyone else on its system (NPCs have none: Medium). */
export const actorSizeClass = (actor: any) => sizeClass(actor?.system?.details?.size ?? actor?.system?.size)

export type SizeEffect = {
  /** The target's size minus the attacker's: positive when the target is larger. */
  difference: number
  mode: 'normal' | 'advantage' | 'disadvantage'
  /** The damage a hit adds: the attacker's size, for a Melee Attack this rule Disadvantaged; else 0. */
  damage: number
}

/** The Size rule for one attacker and one target. `threshold` 0 (or less) turns the rule off. */
export function sizeEffect(attackerSize: number, targetSize: number, threshold: number, melee: boolean): SizeEffect {
  const difference = Math.floor(targetSize) - Math.floor(attackerSize)
  const apart = Math.floor(threshold)
  if (!(apart > 0) || Math.abs(difference) < apart) return { difference, mode: 'normal', damage: 0 }
  if (difference > 0) return { difference, mode: 'advantage', damage: 0 }
  return { difference, mode: 'disadvantage', damage: melee ? Math.floor(attackerSize) : 0 }
}

/**
 * The damage the Size rule adds to one damage roll shared by every target hit: the attacker's size when each of
 * them qualifies, else nothing (one roll can't add it for some targets and not others).
 */
export function sharedSizeDamage(hits: { sizeDamage?: number }[]): number {
  if (!hits.length) return 0
  const bonus = Math.floor(Number(hits[0].sizeDamage) || 0)
  return bonus > 0 && hits.every((hit) => Math.floor(Number(hit.sizeDamage) || 0) === bonus) ? bonus : 0
}
