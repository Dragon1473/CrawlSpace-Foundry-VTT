/**
 * Core Rulebook rules the CRB review added (pure, no Foundry globals, so tests can import them). Everything rounds
 * down.
 */
import type { AttackOutcome } from './core.ts'

/* ------------------------------------------------------------------ */
/*  Evade results (Degrees of Success in Combat)                       */
/* ------------------------------------------------------------------ */

/** A failed Evade's extra cost: a Major Fail adds the Floor to the damage, a Critical Fail doubles it. */
export type EvadeFailTier = 'major' | 'critical'

export function evadeFailTier(outcome: AttackOutcome | string | undefined): EvadeFailTier | null {
  if (outcome === 'Crit miss' || outcome === 'Critical Fail') return 'critical'
  if (outcome === 'Major miss' || outcome === 'Major Fail') return 'major'
  return null
}

/** An Amazing or Critical Evade gives Advantage on the crawler's next Attack against that mob. */
export function evadeEarnsEdge(outcome: AttackOutcome | string | undefined): boolean {
  return ['Amazing hit', 'Critical hit', 'Amazing Success', 'Critical Success'].includes(String(outcome))
}

/** The extra damage and multiplier a target's failed Evade adds to the attack's damage. */
export function evadeFailDamage(tier: EvadeFailTier | null | undefined, floor: number) {
  if (tier === 'critical') return { bonus: 0, multiplier: 2 }
  if (tier === 'major') return { bonus: Math.max(0, Math.floor(floor)), multiplier: 1 }
  return { bonus: 0, multiplier: 1 }
}

/** The injury a failed Evade leaves once the fight is over. */
export function injuryAfterCombat(tier: EvadeFailTier | null | undefined): 'minor-injury' | 'major-injury' | null {
  return tier === 'critical' ? 'major-injury' : tier === 'major' ? 'minor-injury' : null
}

export type DeclarationLike = { targets: { actorUuid: string; name: string; response?: { failTier?: EvadeFailTier | null } }[] }

/** Each crawler's injuries from the fight's failed Evades, by actor UUID. */
export function injuriesOwed(declarations: DeclarationLike[]) {
  const owed = new Map<string, { name: string; injuries: string[] }>()
  for (const declaration of declarations)
    for (const target of declaration.targets) {
      const injury = injuryAfterCombat(target.response?.failTier)
      if (!injury) continue
      const entry = owed.get(target.actorUuid) ?? { name: target.name, injuries: [] }
      entry.injuries.push(injury)
      owed.set(target.actorUuid, entry)
    }
  return owed
}

/* ------------------------------------------------------------------ */
/*  Injuries                                                           */
/* ------------------------------------------------------------------ */

/** Gaining an injury you already have turns it into its Long-Term version. */
const ESCALATION: Record<string, string> = {
  'minor-injury': 'long-term-minor-injury',
  'major-injury': 'long-term-major-injury',
}

export const escalatedInjury = (statusId: string): string | null => ESCALATION[statusId] ?? null

/* ------------------------------------------------------------------ */
/*  Debuff damage                                                      */
/* ------------------------------------------------------------------ */

/** The Con Stat Check a crawler makes before debuff damage would drop them to 0%: 10 + Floor. */
export const fatalDebuffDifficulty = (floor: number) => 10 + Math.max(0, Math.floor(floor))

/** Crawler health runs 10–110 with 10 as 0% (Dying): would this many slots lost take them there from above? */
export function wouldDropToZero(health: number, slotsLost: number) {
  return health > 10 && health - slotsLost * 10 <= 10
}

/* ------------------------------------------------------------------ */
/*  Near Miss and Intervene                                            */
/* ------------------------------------------------------------------ */

/** A Fail by 1 or 2 (not a Natural 1): the GM announces a Near Miss so an ally can Intervene. */
export function isNearMiss(total: number, difficulty: number | null | undefined, natural?: number) {
  if (difficulty == null || natural === 1 || natural === 20) return false
  const margin = total - difficulty
  return margin < 0 && margin >= -2
}

/**
 * Intervene can help any failed d20 Check except a Stat Check, and never a Natural 1 (a Critical Fail stands). Only
 * offered when the die could still turn the Fail into a Success: `missBy` (Difficulty − total) no more than `reach`
 * (the helper's die maximum, 6 for 1d6).
 */
export function canIntervene(options: { success: boolean; natural?: number; statCheck?: boolean; missBy?: number | null; reach?: number }) {
  if (options.success || options.natural === 1 || options.statCheck) return false
  return options.missBy == null || !Number.isFinite(options.missBy) || options.missBy <= (options.reach ?? 6)
}

/**
 * PvP initiative (d20 + DEX each round): highest first. Equal totals act at the same time (`tied`).
 */
export function pvpOrder<T extends { total: number }>(rolls: T[]): (T & { tied: boolean })[] {
  const sorted = [...rolls].sort((a, b) => b.total - a.total)
  return sorted.map((entry) => ({ ...entry, tied: sorted.filter((other) => other.total === entry.total).length > 1 }))
}

/** Tracker order in PvP: combatants with initiative first, highest first; 0 when it can't tell (fall back). */
export function comparePvpInitiative(a: number | null | undefined, b: number | null | undefined) {
  const has = (value: unknown) => value != null && Number.isFinite(Number(value))
  if (has(a) && has(b)) return Number(b) - Number(a)
  if (has(a)) return -1
  if (has(b)) return 1
  return 0
}

/** First Aid's extra healing: +1 slot for an Amazing Success, +2 for a Critical Success. */
export function healingDegreeBonus(outcome: string) {
  return outcome === 'Critical hit' ? 2 : outcome === 'Amazing hit' ? 1 : 0
}

/** The most a die formula like "1d6" or "2d4" can roll (6 when it can't be read). */
export function dieReach(formula: string) {
  const match = /^\s*(\d*)d(\d+)\s*$/i.exec(String(formula ?? ''))
  return match ? Math.max(1, Number(match[1] || 1)) * Number(match[2]) : 6
}

/** Sources that make a check a Stat Check (STR, DEX… with no skill). */
export const isStatSources = (sources: readonly string[] = []) => sources.some((name) => /^(STR|INT|CON|DEX|CHA)$/.test(String(name)))

/* ------------------------------------------------------------------ */
/*  Call a Play and Help                                               */
/* ------------------------------------------------------------------ */

/**
 * A Called Play's bonus: added to the ally's Check; if the Check succeeds without it, it goes to the damage instead.
 * Returns how the bonus is used against one Difficulty.
 */
export function calledPlayUse(total: number, bonus: number, difficulty: number, natural?: number): 'check' | 'damage' {
  if (natural === 20) return 'damage'
  if (natural === 1) return 'check'
  return total - bonus >= difficulty ? 'damage' : 'check'
}

/** Help before a non-combat Skill Check: 1d6 from a helper with Ranks in the skill, 1d2 without. */
export const helpDie = (helperRank: number) => (helperRank > 0 ? '1d6' : '1d2')

/* ------------------------------------------------------------------ */
/*  Party and Escalating Checks                                        */
/* ------------------------------------------------------------------ */

export type PartyRoll = { name: string; outcome: AttackOutcome | null }

/**
 * A Party Skill Check: the party succeeds when half or more succeed. Each Amazing Success or better turns one failed
 * Check into a Success; each Major Fail or worse turns one Success into a Failure.
 */
export function partyCheckResult(rolls: PartyRoll[]) {
  const rolled = rolls.filter((roll) => roll.outcome)
  const isSuccess = (outcome: AttackOutcome | null) => ['Hit', 'Amazing hit', 'Critical hit'].includes(String(outcome))
  let successes = rolled.filter((roll) => isSuccess(roll.outcome)).length
  let failures = rolled.length - successes
  const lifts = rolled.filter((roll) => roll.outcome === 'Amazing hit' || roll.outcome === 'Critical hit').length
  const drops = rolled.filter((roll) => roll.outcome === 'Major miss' || roll.outcome === 'Crit miss').length
  const lifted = Math.min(lifts, failures)
  successes += lifted
  failures -= lifted
  const dropped = Math.min(drops, successes)
  successes -= dropped
  failures += dropped
  const needed = Math.ceil(rolls.length / 2)
  return { successes, failures, needed, complete: rolled.length === rolls.length, success: successes >= needed && rolls.length > 0 }
}

/** An Escalating Check: the result earns every step it meets, best last. Difficulties come as "12, 17, 22". */
export function parseDifficulties(text: string): number[] {
  return [...new Set(String(text ?? '').split(/[,;/\s]+/).map((part) => Math.floor(Number(part))).filter((value) => Number.isFinite(value) && value > 0))].sort((a, b) => a - b)
}

export function escalatingSteps(total: number, difficulties: number[], natural?: number) {
  if (natural === 1) return []
  return difficulties.filter((difficulty) => natural === 20 || total >= difficulty)
}

/* ------------------------------------------------------------------ */
/*  Potions                                                            */
/* ------------------------------------------------------------------ */

/** One potion every other round in combat: another the very next round brings Potion Sickness. */
export function potionTooSoon(last: { combat: string; round: number } | null | undefined, combat: string, round: number) {
  return !!last && last.combat === combat && round - last.round < 2
}

/* ------------------------------------------------------------------ */
/*  Levels                                                             */
/* ------------------------------------------------------------------ */

/** Levels each party member gains for a Boss, by its tier. */
export const BOSS_LEVELS: Record<string, number> = { Neighborhood: 1, Borough: 2, City: 3, Province: 4, Country: 5, Floor: 6 }
export const bossLevels = (tier: string) => BOSS_LEVELS[tier] ?? 1

/** Killing a crawler: 1d6, plus the Level gap if the victim was higher (max 15 from one kill), minus it otherwise (min 1). */
export function crawlerKillLevels(roll: number, killerLevel: number, victimLevel: number) {
  const gap = Math.floor(victimLevel) - Math.floor(killerLevel)
  return gap > 0 ? Math.min(15, roll + gap) : Math.max(1, roll + gap)
}

/* ------------------------------------------------------------------ */
/*  Exploration                                                        */
/* ------------------------------------------------------------------ */

/** Falling: 1d6 Bludgeoning per 10 feet, up to 20d6 (none under 10 feet). */
export const fallingDice = (feet: number) => Math.min(20, Math.max(0, Math.floor(feet / 10)))

export type TravelPace = 'fast' | 'normal' | 'slow'

/** Travel pace: Fast gives Disadvantage on Perception and Survival, Slow gives Advantage. */
export function paceMode(pace: TravelPace | string, sources: readonly string[]): 'advantage' | 'disadvantage' | null {
  if (!sources.some((name) => /^(perception|survival)$/i.test(String(name)))) return null
  return pace === 'fast' ? 'disadvantage' : pace === 'slow' ? 'advantage' : null
}

/** Endurance checks owed for travel: one for every 2 hours past 10 in a day. */
export function travelEnduranceChecks(hoursBefore: number, hoursAdded: number) {
  const over = (hours: number) => Math.max(0, Math.floor((hours - 10) / 2))
  return over(hoursBefore + hoursAdded) - over(hoursBefore)
}

/** The Rule of Three: at most three External Buffs active. */
export const EXTERNAL_BUFF_LIMIT = 3
export const tooManyExternalBuffs = (active: number) => active > EXTERNAL_BUFF_LIMIT

/* ------------------------------------------------------------------ */
/*  Sheet and item helpers                                             */
/* ------------------------------------------------------------------ */

/** What a crawler can lift: Strength × 15 lb. */
export const liftingLimit = (strength: unknown) => Math.max(0, Math.floor(Number(strength) || 0)) * 15

/** A tome of unknown Rank: 1d6 − 1, at least 1. */
export const tomeRank = (roll: number) => Math.max(1, Math.floor(roll) - 1)

/** A Mob's Difficulty (an attack's to-hit, its Evade) less its debuffs' check penalties (Minor Injury −2…). */
export const mobPenalized = (base: number | null, penalty: unknown) => (base === null ? null : base + Math.min(0, Math.floor(Number(penalty) || 0)))

/** Ranks past 15 can be earned early, but count only from the Sixth Floor: the Rank whose benefits apply. */
export const RANK_BENEFIT_FLOOR = 6
export const rankBenefitCap = (cap: number, floor: unknown) => (Math.floor(Number(floor) || 0) >= RANK_BENEFIT_FLOOR ? cap : Math.min(cap, 15))
