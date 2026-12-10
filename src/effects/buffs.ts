/**
 * The standard buffs (rules/buffs.ts) at the table: their Internal/External tag on every copy, Sticky Feet's DEX
 * minutes, the damage types for Resistances & Immunities, and Damage Reflection's card. Being External, Damage
 * Reflection never fires by itself: the crawler's player chooses on the card.
 */
import { BUFFS, REFLECTION_MAX_STACKS, buffById, buffDescription, buffByName, buffDamageResponses, reflectionFires, reflectionThreshold, stickyFeetSeconds } from '../rules/buffs'
import { DAMAGE_TYPES } from '../config'
import { actorAction } from '../socket'

const t = (key: string, data?: Record<string, unknown>) => (data ? game.i18n.format(`CRAWLSPACE.Buff.${key}`, data) : game.i18n.localize(`CRAWLSPACE.Buff.${key}`))
const esc = (text: unknown) => foundry.utils.escapeHTML(String(text ?? ''))

/** The standard buff an effect is: by its status, else by its name. */
export const standardBuffOf = (effect: any) => [...(effect?.statuses ?? [])].map((id: string) => buffById(id)).find(Boolean) ?? buffByName(effect?.name)

/** Is this an External Buff (a standard one, or one tagged by hand)? */
export const isExternalBuff = (effect: any) => effect?.flags?.crawlspace?.buffKind === 'external' || standardBuffOf(effect)?.kind === 'external'

const activeWith = (actor: any, id: string) =>
  (actor?.effects ?? []).filter((effect: any) => !effect.disabled && !effect.isSuppressed && (effect.statuses?.has(id) || buffByName(effect.name)?.id === id))

/* ------------------------------------------------------------------ */
/*  Damage Reflection                                                  */
/* ------------------------------------------------------------------ */

/** After a hit: a crawler with Damage Reflection who lost enough slots gets a card to cost the attacker 1 slot. */
export async function offerDamageReflection(actor: any, slotsLost: number, attackerUuid?: string) {
  if (!attackerUuid || !(slotsLost > 0)) return
  const effects = activeWith(actor, 'damage-reflection').filter((effect: any) => reflectionFires(slotsLost, reflectionThreshold(effect.system?.stacks)))
  if (!effects.length) return
  const attacker: any = await fromUuid(attackerUuid)
  const source = attacker?.documentName === 'Actor' ? attacker : attacker?.actor
  if (!source || source === actor) return
  const effect = effects[0]
  const owners = game.users.filter((user: any) => user.isGM || actor.testUserPermission(user, 'OWNER')).map((user: any) => user.id)
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    whisper: owners,
    content: `<div class="crawl-card buff-reflect"><h4 class="card-title"><i class="fa-solid fa-shield-halved"></i> ${esc(t('ReflectTitle'))}</h4><p>${esc(t('ReflectAsk', { name: actor.name, slots: slotsLost, attacker: source.name }))}</p><div class="card-buttons"><button type="button" data-crawl-action="reflect-damage" data-actor="${esc(actor.uuid)}" data-attacker="${esc(source.uuid)}" data-effect="${esc(effect.id)}"><i class="fa-solid fa-reply"></i> ${esc(t('ReflectButton', { attacker: source.name }))}</button></div></div>`,
  })
}

/** The card's button: the buffed crawler's owner reflects 1 slot onto the attacker, once per card. */
export async function reflectDamage(message: any, button: HTMLElement) {
  const actor: any = await fromUuid(button.dataset.actor ?? '')
  if (!actor?.isOwner) return ui.notifications.warn(t('ReflectNotYours'))
  const effect = actor.effects.get(button.dataset.effect ?? '')
  if (!effect) return ui.notifications.warn(t('ReflectGone'))
  const used: string[] = effect.getFlag('crawlspace', 'reflected') ?? []
  if (used.includes(message.id)) return ui.notifications.warn(t('ReflectUsed'))
  const attacker: any = await fromUuid(button.dataset.attacker ?? '')
  if (!attacker) return
  await effect.setFlag('crawlspace', 'reflected', [...used.slice(-20), message.id])
  await actorAction(attacker, 'loseHealthSlots', 1, { attacker: actor.uuid })
  button.setAttribute('disabled', '')
}

/* ------------------------------------------------------------------ */
/*  Resistances & Immunities                                           */
/* ------------------------------------------------------------------ */

/** The player who put Resistances & Immunities on (from the token) picks Resistance or Immunity and the types. */
async function askResistance(effect: any) {
  const actor = effect.parent
  const types = (DAMAGE_TYPES as readonly string[]).map((type) => `<label class="checkbox"><input type="checkbox" name="type" value="${esc(type)}"> ${esc(type)}</label>`).join('')
  const answer: any = await foundry.applications.api.DialogV2.prompt({
    window: { title: t('ResistTitle', { name: actor?.name ?? '' }) },
    rejectClose: false,
    content: `<div class="form-group"><label>${esc(t('ResistKind'))}</label><select name="kind"><option value="Resistance">${esc(t('Resistance'))}</option><option value="Immunity">${esc(t('Immunity'))}</option></select></div><p class="hint">${esc(t('ResistHint'))}</p><div class="crawl-type-grid">${types}</div>`,
    ok: {
      label: t('ResistOk'),
      callback: (_event: Event, button: any) => ({
        kind: button.form.elements.kind.value,
        types: [...button.form.querySelectorAll('input[name="type"]:checked')].map((input: any) => input.value),
      }),
    },
  })
  if (!answer?.types?.length || !actor?.effects?.get(effect.id)) return
  await effect.update({ name: `${answer.kind} (${answer.types.join(', ')})` })
}

/* ------------------------------------------------------------------ */

export function registerBuffs() {
  Hooks.on('preCreateActiveEffect', (effect: any) => {
    const buff = standardBuffOf(effect)
    if (!buff) return
    const update: Record<string, unknown> = {}
    // Every copy says whether it is Internal or External (the Rule of Three counts External ones).
    if (!effect._source.flags?.crawlspace?.buffKind) update['flags.crawlspace.buffKind'] = buff.kind
    if (!effect._source.system?.conditionType) update['system.conditionType'] = 'buff'
    // Sticky Feet lasts DEX minutes.
    const actor = effect.parent?.documentName === 'Actor' ? effect.parent : null
    if (buff.id === 'sticky-feet' && actor && effect._source.duration?.value == null) {
      const dex = Number(actor.system?.attributes?.dex?.total ?? actor.system?.attributes?.dex?.value) || 0
      if (dex) update.duration = { value: stickyFeetSeconds(dex), units: 'seconds' }
    }
    if (Object.keys(update).length) effect.updateSource(update)
  })
  Hooks.on('createActiveEffect', (effect: any, _options: any, userId: string) => {
    if (userId !== game.user.id || effect.parent?.documentName !== 'Actor') return
    // Resistances & Immunities put on without its damage types: ask for them.
    if (standardBuffOf(effect)?.id === 'resistances-immunities' && !buffDamageResponses(effect.name).length) void askResistance(effect)
  })
}

/** The standard buffs as status effects (the token HUD's list), after the debuffs. */
export function buffStatusEffects() {
  return BUFFS.map((buff) => ({
    id: buff.id,
    name: buff.name,
    img: buff.img,
    // Set up at init, before translations load: the same English the debuffs use.
    description: buffDescription(buff),
    duration: buff.durationSeconds ? { value: buff.durationSeconds, units: 'seconds' } : undefined,
    flags: { crawlspace: { buffKind: buff.kind } },
    // Damage Reflection stacks: its stacks are the slots a hit must cost before it fires.
    system: { conditionType: 'buff', stacks: 1, ...(buff.id === 'damage-reflection' ? { maxStacks: REFLECTION_MAX_STACKS } : {}), cleanup: { formula: '', types: [] }, durationText: buff.duration },
  }))
}
