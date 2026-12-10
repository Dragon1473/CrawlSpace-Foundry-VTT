/** The Surprise Round's numbering and Actions (combat/surprise.ts). Pure module. */

/** The combat round that is the Surprise Round, or 0 for none. */
export const surpriseRoundOf = (flags: { surpriseRound?: unknown } | null | undefined) => Math.max(0, Math.floor(Number(flags?.surpriseRound) || 0))

/** How a round reads: the Surprise Round itself, then Round 1, 2… counted from the round after it. */
export function roundLabel(round: number, surpriseRound: number) {
  if (surpriseRound > 0 && round === surpriseRound) return { surprise: true, round: 0 }
  return { surprise: false, round: surpriseRound > 0 && round > surpriseRound ? round - 1 : round }
}

/** In the Surprise Round each crawler-side combatant has one Action and the mobs none. */
export const surpriseActions = (side: 'crawler' | 'mob') => (side === 'crawler' ? 1 : 0)
