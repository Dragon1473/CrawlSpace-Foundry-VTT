/**
 * Foundry side of the CRB review rules (rules/crb-rules.ts): the fatal debuff save, the Evade edge, and the injuries
 * a fight leaves behind.
 */
import { STATS, type StatKey } from '../config'
import { SUCCESS_OUTCOMES } from '../rules/core'
import { fatalDebuffDifficulty, injuriesOwed, type DeclarationLike } from '../rules/crb-rules'
import { opposedDifficultyOf, penaltyModifiers, rollCheck } from '../dice/rolls'
import { floorCheckDc } from '../rules/floor-checks'

/**
 * Put out Burned (a DEX Stat Check against 10 + Floor) or escape Held (Escape Artist, or STR without it, against the
 * targeted holder's STR Difficulty, else 10 + Floor). A success ends the condition.
 */
export async function escapeCondition(actor: any, effect: any): Promise<boolean | null> {
  const floor = Number(actor.system.details?.floor ?? actor.system.floor) || 0
  const burned = effect.statuses?.has('burned')
  let success: boolean
  if (burned) {
    const result = await rollStatCheck(actor, 'dex', { difficulty: floorCheckDc(floor, 'stat'), label: game.i18n.format('CRAWLSPACE.Escape.Extinguish', { name: effect.name }), fast: false })
    if (!result) return null
    success = result.success
  } else {
    const holder = [...game.user.targets].map((token: any) => token.actor).find((target: any) => target && target !== actor)
    const difficulty = holder ? opposedDifficultyOf(holder, 'str', actor) : floorCheckDc(floor, 'skill')
    const skill = actor.items.find((item: any) => item.type === 'skill' && /^escape artist$/i.test(item.name))
    const result = skill
      ? await rollCheck(actor, { label: game.i18n.format('CRAWLSPACE.Escape.Escape', { name: effect.name }), kind: 'check', modifiers: skill.checkModifiers(), sources: [skill.name], difficulty })
      : await rollCheck(actor, { label: game.i18n.format('CRAWLSPACE.Escape.Escape', { name: effect.name }), kind: 'check', modifiers: [{ label: STATS.str.label, value: Number(actor.system.attributes?.str?.mod) || 0, stat: 'str' }, ...penaltyModifiers(actor)], sources: [STATS.str.code, STATS.str.label], difficulty, flags: { statCheck: true } })
    if (!result) return null
    success = !!result.outcome && SUCCESS_OUTCOMES.includes(result.outcome)
  }
  if (success && actor.effects.get(effect.id)) await effect.delete()
  return success
}

/**
 * Extinguish and Escape as rows of the Actions table and the Action HUD while the actor is Burned or Held (its own
 * conditions, not an item's). Using one takes an Action in combat (apps/actions-config.ts runAction).
 */
export function escapeActionRows(actor: any) {
  return [...(actor?.effects ?? [])]
    .filter((effect: any) => !effect.disabled && (effect.statuses?.has('burned') || effect.statuses?.has('held')))
    .map((effect: any) => {
      const burned = effect.statuses.has('burned')
      return {
        id: `escape-${effect.id}`,
        kind: 'action',
        name: game.i18n.format(burned ? 'CRAWLSPACE.Escape.Extinguish' : 'CRAWLSPACE.Escape.Escape', { name: effect.name }),
        img: effect.img,
        notes: `<p>${foundry.utils.escapeHTML(game.i18n.localize(burned ? 'CRAWLSPACE.Escape.ExtinguishHint' : 'CRAWLSPACE.Escape.EscapeHint'))}</p>`,
        behavior: 'escapeCondition',
        effectId: effect.id,
        sourceId: '',
        skillId: '',
        formula: '',
        skills: '',
        auto: true,
      }
    })
}

/** A Stat Check against a Difficulty (a crawler's Con save, Extinguish): the outcome, or null when cancelled. */
export async function rollStatCheck(actor: any, stat: StatKey, options: { difficulty: number; label?: string; flavor?: string; fast?: boolean }) {
  const result = await rollCheck(actor, {
    label: options.label ?? game.i18n.format('CRAWLSPACE.Roll.StatCheck', { stat: STATS[stat].label }),
    flavor: options.flavor,
    kind: 'check',
    modifiers: [{ label: STATS[stat].label, value: Number(actor.system.attributes?.[stat]?.mod) || 0 }, ...penaltyModifiers(actor)],
    sources: [STATS[stat].code, STATS[stat].label],
    difficulty: options.difficulty,
    fast: options.fast ?? true,
    flags: { statCheck: true },
  })
  if (!result) return null
  return { outcome: result.outcome, success: !!result.outcome && SUCCESS_OUTCOMES.includes(result.outcome) }
}

/**
 * Debuff damage that would drop a crawler to 0%: a Con Stat Check against 10 + Floor, with no Action. On a Success
 * the debuff ends and the damage is avoided: returns the health card's line. Null means the damage lands.
 */
export async function fatalDebuffSave(actor: any, effectUuid: string): Promise<string | null> {
  const effect: any = fromUuidSync(effectUuid)
  if (!effect || effect.parent?.uuid !== actor.uuid) return null
  const floor = Number(actor.system.details?.floor ?? actor.system.floor) || 0
  const result = await rollStatCheck(actor, 'con', {
    difficulty: fatalDebuffDifficulty(floor),
    label: game.i18n.format('CRAWLSPACE.Debuff.FatalSave', { effect: effect.name }),
  })
  if (!result?.success) return null
  await effect.delete()
  return game.i18n.format('CRAWLSPACE.Debuff.FatalSaved', { name: actor.name, effect: effect.name })
}

/* ------------------------------------------------------------------ */
/*  Evade edge: Advantage on the next Attack against that mob          */
/* ------------------------------------------------------------------ */

const EDGE = 'evadeEdge'

export const evadeEdges = (actor: any): string[] => (actor?.getFlag?.('crawlspace', EDGE) as string[] | undefined) ?? []

/** Give or take back the edge against one mob (a rerolled Evade can change its result). */
export async function setEvadeEdge(actor: any, mobUuid: string, on: boolean) {
  if (!actor || !mobUuid) return
  const edges = new Set(evadeEdges(actor))
  if (on === edges.has(mobUuid)) return
  if (on) edges.add(mobUuid)
  else edges.delete(mobUuid)
  await actor.setFlag('crawlspace', EDGE, [...edges])
}

/** Does this attack get the edge: every target is a mob the attacker earned it against? */
export function hasEvadeEdge(actor: any, targets: any[]) {
  const edges = new Set(evadeEdges(actor))
  return targets.length > 0 && targets.every((target) => edges.has(target.uuid))
}

/** The attack was made: its edges are used up. */
export async function spendEvadeEdge(actor: any, targets: any[]) {
  const used = new Set(targets.map((target) => target.uuid))
  const edges = evadeEdges(actor).filter((uuid) => !used.has(uuid))
  if (edges.length === evadeEdges(actor).length) return
  if (edges.length) await actor.setFlag('crawlspace', EDGE, edges)
  else await actor.unsetFlag('crawlspace', EDGE)
}

/* ------------------------------------------------------------------ */
/*  After combat                                                       */
/* ------------------------------------------------------------------ */

/** Apply the injuries the fight left (each through addDebuff, so a second one becomes Long-Term). */
export async function applyInjuriesOwed(declarations: DeclarationLike[]) {
  const lines: string[] = []
  for (const [uuid, entry] of injuriesOwed(declarations)) {
    const actor: any = await fromUuid(uuid)
    if (!actor?.addDebuff) continue
    for (const injury of entry.injuries) await actor.addDebuff(injury)
    lines.push(`${entry.name}: ${entry.injuries.map((id) => game.i18n.localize(`CRAWLSPACE.Injury.${id}`)).join(', ')}`)
  }
  return lines
}

/** Combat over: the Evade edges go. */
export async function clearEvadeEdges(actors: any[]) {
  for (const actor of actors) if (evadeEdges(actor).length) await actor.unsetFlag('crawlspace', EDGE)
}
