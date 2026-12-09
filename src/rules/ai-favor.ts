/**
 * AI Favor rules (pure module; combat/ai-favor.ts applies them in play).
 *
 * - Skills and spells can carry an AI Favor rating ("AI Favor: 2"), sometimes only when no Damage Effect is used.
 *   A crawler who uses one in more than half of a combat's rounds (at least once in each round counted) gains that
 *   much AI Favor when the combat ends. As in the rules, the combat has to last at least three rounds, and only one
 *   rating is earned per combat: the highest that qualifies.
 * - A Human (the race picked on the third floor, not the crawler who walked in as one) gains 1 AI Favor a level.
 * - 1 AI Favor rerolls a d20 once per check, never a Natural 1.
 * - 1 AI Favor buys an extra (non-Attack) Action, once a round in combat.
 */

export type AiFavorRating = { value: number; noDamageEffect: boolean }

const plain = (text: unknown) =>
  String(text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')

const FAVOR_PATTERN = /\bA\.?\s?I\.?\s+Favou?r\s*:?\s*(\d+)([^.\n]*)/i
const NO_EFFECT_PATTERN = /\b(?:no|without\s+(?:a|any)?)\s*damage[\s-]effect/i

/**
 * The AI Favor rating a skill or spell's text gives ("AI Favor: 1 (only if no Damage Effect is used)", "AI Favor 2
 * when attacking without a damage-effect skill"); the first text that names one wins. None: 0.
 */
export function parseAiFavor(...texts: unknown[]): AiFavorRating {
  for (const text of texts) {
    const match = FAVOR_PATTERN.exec(plain(text))
    if (!match) continue
    return { value: Math.max(0, Math.floor(Number(match[1]) || 0)), noDamageEffect: NO_EFFECT_PATTERN.test(match[2] ?? '') }
  }
  return { value: 0, noDamageEffect: false }
}

/** Does this use count toward the item's AI Favor? Not when it has none, nor when a Damage Effect spoils it. */
export function usageCounts(rating: Partial<AiFavorRating> | null | undefined, damageEffectUsed: boolean) {
  const value = Math.floor(Number(rating?.value) || 0)
  if (value <= 0) return false
  return !(rating?.noDamageEffect && damageEffectUsed)
}

/** One crawler's record for a combat: per skill or spell (by key), its rating and the rounds it was used in. */
export type FavorUse = { name: string; favor: number; rounds: number[] }
export type FavorUses = Record<string, FavorUse>

/** The record with one more use in `round` (unchanged when that round is already counted). */
export function addFavorUse(uses: FavorUses | null | undefined, key: string, use: { name: string; favor: number }, round: number): FavorUses {
  const next: FavorUses = { ...(uses ?? {}) }
  const current = next[key]
  const rounds = new Set(current?.rounds ?? [])
  rounds.add(Math.floor(round))
  next[key] = { name: use.name, favor: Math.max(Math.floor(use.favor) || 0, current?.favor ?? 0), rounds: [...rounds].sort((a, b) => a - b) }
  return next
}

export const MIN_FAVOR_ROUNDS = 3

export type FavorAward = { key: string; name: string; favor: number; roundsUsed: number; rounds: number }

/**
 * What a crawler earns when a combat of `rounds` rounds ends: the highest-rated skill or spell used in more than half
 * of the rounds (2 of 3, 3 of 4…), or null. Combats shorter than three rounds earn nothing.
 */
export function combatFavorAward(uses: FavorUses | null | undefined, rounds: number, minRounds = MIN_FAVOR_ROUNDS): FavorAward | null {
  const total = Math.floor(Number(rounds) || 0)
  if (total < Math.max(1, minRounds)) return null
  let best: FavorAward | null = null
  for (const [key, use] of Object.entries(uses ?? {})) {
    const roundsUsed = new Set((use.rounds ?? []).filter((round) => round >= 1 && round <= total)).size
    const favor = Math.floor(Number(use.favor) || 0)
    if (favor <= 0 || roundsUsed * 2 <= total) continue
    if (!best || favor > best.favor || (favor === best.favor && roundsUsed > best.roundsUsed)) best = { key, name: use.name, favor, roundsUsed, rounds: total }
  }
  return best
}

export type RerollBlock = 'natural1' | 'noFavor' | 'rerolled' | 'noD20' | null

/** Why a d20 roll can't be rerolled with AI Favor, or null when it can. */
export function rerollBlock(input: { natural: number | undefined | null; favor: number; rerolled?: boolean }): RerollBlock {
  if (input.natural === undefined || input.natural === null) return 'noD20'
  if (input.rerolled) return 'rerolled'
  if (input.natural === 1) return 'natural1'
  if ((Math.floor(Number(input.favor) || 0)) < 1) return 'noFavor'
  return null
}

/** Why an extra Action can't be bought with AI Favor this round, or null when it can. */
export function extraActionBlock(input: { favor: number; boughtThisRound: number }): 'noFavor' | 'bought' | null {
  if ((Math.floor(Number(input.boughtThisRound) || 0)) >= 1) return 'bought'
  if ((Math.floor(Number(input.favor) || 0)) < 1) return 'noFavor'
  return null
}

const nameKey = (name: unknown) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/[^a-z]+/g, ' ')
    .trim()

/**
 * A Human by choice: a crawler with the Human race (its race item, or the race field on floor 3 or later). On floors
 * 1 and 2 every human crawler is still the Human they walked in as.
 */
export function isChosenHuman(input: { raceItems: unknown[]; race: unknown; floor: unknown }) {
  if (input.raceItems.some((name) => nameKey(name) === 'human')) return true
  return nameKey(input.race) === 'human' && (Math.floor(Number(input.floor)) || 1) >= 3
}

/** AI Favor a chosen Human gains going from one level to another: 1 a level gained. */
export function levelUpFavor(from: unknown, to: unknown) {
  return Math.max(0, Math.floor(Number(to) || 0) - Math.floor(Number(from) || 0))
}
