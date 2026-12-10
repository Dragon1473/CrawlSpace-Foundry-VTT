/**
 * The Surprise Round: crawlers who catch the mobs unaware act first, in a round of their own before round 1. It is
 * the combat's first round with `flags.crawlspace.surpriseRound` set to it. It skips the mob and reaction phases
 * (straight to the Crawler Action Phase, then Clean Up), each crawler-side combatant has one Action, and the mobs
 * none. The tracker calls it "Surprise Round" and numbers the rounds after it from 1.
 */
import { COMBAT_PHASES } from '../config'
import { roundLabel, surpriseRoundOf } from '../rules/surprise'

export const isSurpriseRound = (combat: any) => !!combat?.started && surpriseRoundOf(combat.flags?.crawlspace) === combat.round

/** "Surprise Round", or "Round N" counted from the first round after it. */
export const displayRound = (combat: any) => roundLabel(combat?.round ?? 0, surpriseRoundOf(combat?.flags?.crawlspace))

export const roundText = (combat: any) => {
  const label = displayRound(combat)
  return label.surprise ? game.i18n.localize('CRAWLSPACE.Combat.SurpriseRound') : game.i18n.format('COMBAT.Round', { round: label.round })
}

/** GM: make this combat's current (first) round a Surprise Round and go straight to the Crawler Action Phase. */
export async function startSurpriseRound(combat: any) {
  if (!game.user.isGM || !combat?.started) return
  await combat.update({ 'flags.crawlspace.surpriseRound': combat.round })
  await combat.setPhase(COMBAT_PHASES.findIndex((phase) => phase.id === 'crawlerAction'))
}
