/**
 * Merchants (House rule: Item Economy; rules/shop.ts has the numbers). An NPC becomes a merchant from its sheet's
 * Merchant control (GM); from then on it opens on the Merchant sheet (sheets/merchant-sheet.ts), whose Shop tab is
 * this module's shop. Its items are its stock; the GM drops items on the sheet to stock it and edits quantity and
 * price in place. Crawlers buy, sell, negotiate (one Negotiation check a day, opposed by the merchant's INT) and pay
 * for services there, with no rights to the merchant: every trade runs on the active GM's client (socket.ts), which
 * checks it again: gold, purse, stock, what the merchant deals in, and whether the item can be sold at all.
 *
 * A Bopca Protector (the merchant's Bopca setting) keeps a safe room: food and drink, rooms, and from the fourth floor
 * Personal Spaces, their Levels and upgrades (the homebrew-personal-space pack). Haggling with a Bopca only lowers its
 * prices, to 25% off. Its name and its restaurant come from the safe-room-tables pack.
 */
import { gameDay } from '../game-day'
import { STATS } from '../config'
import { opposedDifficultyOf, penaltyModifiers, rollCheck } from '../dice/rolls'
import { markForAdvancement } from '../documents/item'
import { notForSale } from '../rules/item-economy'
import { unitValue } from '../rules/item-value'
import { BOPCA_MENUS, bopcaMenuFor } from '../rules/bopca-menus'
import {
  appraisalPrice,
  askPrice,
  BOPCA_HAGGLE_CAP,
  BOPCA_MENU,
  bopcaSells,
  bopcaShift,
  categoryOf,
  dealsIn,
  haggleFor,
  haggleShift,
  lessonPrice,
  merchantPurse,
  merchantState,
  MERCHANT_KINDS,
  negotiatedToday,
  purseLeft,
  repairPrice,
  repairSteps,
  SAFE_ROOM_SERVICES,
  sellOffer,
  SERVICE_KINDS,
  SHOP_CATEGORIES,
  spaceRefusal,
  SUCCESS_LEVELS,
  type MerchantState,
  type SafeRoomService,
} from '../rules/shop'
import { itemEconomyOn } from '../settings/item-economy'
import { factsFor, suggestFor } from '../actors/item-economy'
import { PHYSICAL_TYPES, seesValue } from '../actors/item-value'
import { createSpaceFor, currentSpace, membersOf, spacesEnabled, spacesOf } from '../actors/personal-space'
import { shopRelay } from '../socket'
import { merchantSheetClass } from '../sheets/merchant-registry'

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api
const t = (key: string, data?: Record<string, unknown>) => (data ? game.i18n.format(`CRAWLSPACE.Shop.${key}`, data) : game.i18n.localize(`CRAWLSPACE.Shop.${key}`))
const esc = (text: unknown) => foundry.utils.escapeHTML(String(text ?? ''))
const FLAG = 'merchant'
const SPACE_PACK = 'crawlspace.homebrew-personal-space'
const TABLE_PACK = 'crawlspace.safe-room-tables'

export type ShopOp = 'buy' | 'sell' | 'service' | 'haggle'
export type ShopRequest = {
  type: 'shop'
  op: ShopOp
  merchantUuid: string
  actorUuid: string
  userId: string
  itemId?: string
  quantity?: number
  service?: string
  outcome?: string
}

export const stateOf = (merchant: any): MerchantState => merchantState(merchant?.getFlag?.('crawlspace', FLAG))
export const isMerchant = (actor: any) => actor?.type === 'npc' && stateOf(actor).enabled
const goldOf = (actor: any) => Math.max(0, Math.floor(Number(actor?.system?.details?.gold) || 0))
const floorOf = (actor: any) => Math.max(1, Math.floor(Number(actor?.system?.details?.floor) || 1))
const quantityOf = (item: any) => Math.max(0, Math.floor(Number(item?.system?.quantity) || 0))
/** The merchant's floor for its purse: its own setting, or the crawler's. */
const purseFloor = (state: MerchantState, buyer: any) => state.floor || floorOf(buyer)
const isSpaceEntry = (item: any) => item?.type === 'spaceUpgrade'
/** What a merchant sells: goods, and (a Bopca's) Personal Space entries. */
const sellable = (item: any) => PHYSICAL_TYPES.includes(item.type) || isSpaceEntry(item)

/**
 * A Bopca's Personal Space entries aren't items on the merchant: it sells them straight from the Personal Space pack
 * (cached here once loaded), at the pack's prices unless the GM set its own (flag spacePrices).
 */
let spaceCatalog: any[] | null = null
let catalogLoading: Promise<any[]> | null = null
async function loadSpaceCatalog() {
  if (spaceCatalog) return spaceCatalog
  catalogLoading ??= (async () => {
    const pack = game.packs.get(SPACE_PACK)
    const entries: any[] = pack ? await pack.getDocuments().catch(() => []) : []
    spaceCatalog = entries.filter((entry: any) => isSpaceEntry(entry) && bopcaSells(entry.system))
    return spaceCatalog
  })()
  return catalogLoading
}
/** The space entries a merchant sells now (none until the pack is loaded; loading redraws its sheet). */
function spaceEntriesOf(merchant: any): any[] {
  if (!stateOf(merchant).bopca) return []
  if (!spaceCatalog) {
    void loadSpaceCatalog().then(() => merchant.sheet?.rendered && merchant.sheet.render({ parts: ['shop'] }))
    return []
  }
  return spaceCatalog
}
const spaceList = (state: MerchantState, entry: any) => state.spacePrices[entry.id] ?? listPrice(entry)

/**
 * What a merchant has on its person, to be looted if it comes to that: a few of its physical goods (flag carried),
 * not its whole stock. The NPC's stat block shows only these.
 */
export const isCarried = (item: any) => !!item?.getFlag?.('crawlspace', 'carried')
const CARRIED_MIN = 0.1
const CARRIED_SPREAD = 0.1
async function rollCarried(merchant: any) {
  const goods = merchant.items.filter((item: any) => PHYSICAL_TYPES.includes(item.type))
  if (!goods.length) return
  const target = Math.max(1, Math.floor(goods.length * (CARRIED_MIN + Math.random() * CARRIED_SPREAD)))
  const carried = goods.filter(isCarried).length
  const pick = goods.filter((item: any) => !isCarried(item)).sort(() => Math.random() - 0.5).slice(0, Math.max(0, target - carried))
  if (pick.length) await merchant.updateEmbeddedDocuments('Item', pick.map((item: any) => ({ _id: item.id, 'flags.crawlspace.carried': true })))
}

/** An item's list price: a space entry's price, or its gold value, or (unpriced) the Item Economy price. 0: can't be traded. */
export function listPrice(item: any) {
  if (isSpaceEntry(item)) return Math.max(0, Math.floor(Number(item.system?.price) || 0))
  const value = unitValue(item.system)
  if (value > 0) return value
  const suggestion = suggestFor(item)
  return suggestion.nfs ? 0 : suggestion.price
}

/** Why a merchant won't buy this item, or '' if it will. */
function refusal(item: any, state: MerchantState) {
  if (!PHYSICAL_TYPES.includes(item.type)) return 'NotGoods'
  if (item.type === 'tattoo' && item.system?.equipped) return 'Bound'
  if (notForSale(factsFor(item))) return 'NotForSale'
  if (!dealsIn(state, categoryOf(item))) return 'NotTheirTrade'
  if (listPrice(item) <= 0) return 'NoValue'
  return ''
}

/** The Personal Space this crawler owns (the one they're in first), or null. */
export function ownedSpace(crawler: any) {
  const owns = (space: any) => membersOf(space).some((member) => member.uuid === crawler.uuid && member.role === 'owner')
  const here = currentSpace(crawler)
  if (here && owns(here)) return here
  return spacesOf(crawler).find(owns) ?? null
}

const spaceFacts = (item: any, state?: MerchantState) => ({
  kind: String(item.system?.kind ?? ''),
  floor: Math.floor(Number(item.system?.floor) || 0),
  spaceLevel: Math.floor(Number(item.system?.spaceLevel) || 0),
  price: state ? spaceList(state, item) : listPrice(item),
})

/* ------------------------------------------------------------------ GM side ------------------------------------------------------------------ */

/** Tells the user who asked how it went: here, or on their client. */
function notice(user: any, key: string, data: Record<string, unknown> = {}, error = true) {
  if (user.id === game.user.id) return error ? ui.notifications.warn(t(key, data)) : ui.notifications.info(t(key, data))
  game.socket.emit('system.crawlspace', { type: 'shopNotice', userId: user.id, key, data, error })
}

async function card(merchant: any, actor: any, text: string) {
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: merchant }), content: `<p class="crawl-shop-card"><i class="fa-solid fa-coins"></i> ${text}</p>`, flags: { crawlspace: { kind: 'shop', actorUuid: actor.uuid } } })
}

/** Item data added to an actor's inventory: stacked onto an unequipped item of the same name and type. */
async function addItem(actor: any, data: any, quantity: number) {
  const match = actor.items.find((item: any) => item.name === data.name && item.type === data.type && !item.system.equipped && 'quantity' in item.system)
  if (match) return match.update({ 'system.quantity': quantityOf(match) + quantity })
  const copy = foundry.utils.deepClone(data)
  delete copy._id
  copy.system = { ...copy.system, equipped: false, ...('quantity' in (copy.system ?? {}) || PHYSICAL_TYPES.includes(copy.type) ? { quantity } : {}) }
  return actor.createEmbeddedDocuments('Item', [copy])
}

async function removeQuantity(item: any, quantity: number) {
  const left = quantityOf(item) - quantity
  if (left > 0) return item.update({ 'system.quantity': left })
  return item.delete()
}

async function charge(actor: any, price: number, user: any) {
  const gold = goldOf(actor)
  if (gold < price) {
    notice(user, 'NotEnoughGold', { name: actor.name, price: price.toLocaleString(), gold: gold.toLocaleString() })
    return false
  }
  await actor.update({ 'system.details.gold': gold - price })
  return true
}

/** A Personal Space entry bought from a Bopca: a new space, its next Level, or an upgrade installed in it. */
async function buySpace(merchant: any, actor: any, item: any, user: any, price: number) {
  if (!spacesEnabled()) return notice(user, 'SpacesOff')
  const facts = spaceFacts(item)
  const space = ownedSpace(actor)
  const reason = spaceRefusal(facts, floorOf(actor), space ? Math.floor(Number(space.system.level) || 1) : 0)
  if (reason) return notice(user, `SpaceRefuse.${reason}`, { name: item.name, floor: Math.max(4, facts.floor), level: facts.spaceLevel })
  if (!(await charge(actor, price, user))) return
  if (facts.kind === 'level' && facts.spaceLevel <= 1) await createSpaceFor(actor)
  else if (facts.kind === 'level') await space.update({ 'system.level': facts.spaceLevel, ...(space.system.conjoinedLevel !== null ? { 'system.levelLocked': true } : {}) })
  else {
    const copy = item.toObject()
    delete copy._id
    copy.system = { ...copy.system, owner: actor.uuid, installed: true, attachedTo: '' }
    await space.createEmbeddedDocuments('Item', [copy])
  }
  return card(merchant, actor, t('BoughtSpace', { actor: esc(actor.name), item: esc(item.name), gold: price.toLocaleString() }))
}

/** A shop request, on the active GM's client (or the GM's own). */
export async function performShop(request: ShopRequest) {
  const user = game.users.get(request.userId)
  if (!user) return
  const merchant: any = await fromUuid(request.merchantUuid).catch(() => null)
  const actor: any = await fromUuid(request.actorUuid).catch(() => null)
  if (merchant?.documentName !== 'Actor' || actor?.documentName !== 'Actor') return
  if (!user.isGM && !actor.testUserPermission(user, 'OWNER')) return
  if (!itemEconomyOn()) return notice(user, 'RuleOff')
  const state = stateOf(merchant)
  if (!state.enabled) return notice(user, 'Closed', { name: merchant.name })
  const today = gameDay()
  const shift = haggleFor(state, actor.id, today)
  const quantity = (max: number) => Math.min(max, Math.max(1, Math.floor(Number(request.quantity) || 1)))

  if (request.op === 'buy') {
    const item = merchant.items.get(request.itemId) ?? (state.bopca ? (await loadSpaceCatalog()).find((entry: any) => entry.id === request.itemId) : null)
    if (!item || !sellable(item)) return
    const list = isSpaceEntry(item) ? spaceList(state, item) : listPrice(item)
    if (list <= 0) return notice(user, 'NotForSale', { name: item.name })
    if (isSpaceEntry(item)) return buySpace(merchant, actor, item, user, askPrice(state, list, shift))
    const stock = state.unlimited ? 999 : quantityOf(item)
    if (stock < 1) return notice(user, 'SoldOut', { name: item.name })
    const count = quantity(stock)
    const total = askPrice(state, list, shift) * count
    if (!(await charge(actor, total, user))) return
    await addItem(actor, item.toObject(), count)
    if (!state.unlimited) await removeQuantity(item, count)
    return card(merchant, actor, t('Bought', { actor: esc(actor.name), item: esc(item.name), count, gold: total.toLocaleString() }))
  }

  if (request.op === 'sell') {
    const item = actor.items.get(request.itemId)
    if (!item) return
    const reason = refusal(item, state)
    if (reason) return notice(user, `Refuse.${reason}`, { name: item.name, merchant: merchant.name })
    const count = quantity(Math.max(1, quantityOf(item)))
    const total = sellOffer(listPrice(item), state.kind, shift) * count
    if (total <= 0) return notice(user, 'Refuse.NoValue', { name: item.name, merchant: merchant.name })
    const left = purseLeft(state.purse, today, purseFloor(state, actor), state.purseMax)
    if (total > left) return notice(user, 'PurseEmpty', { merchant: merchant.name, gold: left.toLocaleString() })
    const data = item.toObject()
    await actor.update({ 'system.details.gold': goldOf(actor) + total })
    await removeQuantity(item, count)
    await addItem(merchant, data, count)
    const spent = (state.purse.day === today ? state.purse.spent : 0) + total
    await merchant.setFlag('crawlspace', FLAG, { purse: { day: today, spent } })
    return card(merchant, actor, t('Sold', { actor: esc(actor.name), item: esc(item.name), count, gold: total.toLocaleString() }))
  }

  if (request.op === 'haggle') {
    if (negotiatedToday(state, actor.id, today)) return notice(user, 'AlreadyNegotiated', { merchant: merchant.name })
    const levels = SUCCESS_LEVELS[String(request.outcome)] ?? 0
    const next = state.bopca ? bopcaShift(levels) : haggleShift(levels)
    await merchant.update({ [`flags.crawlspace.${FLAG}.haggles.${actor.id}`]: { shift: next, day: today, outcome: String(request.outcome ?? '') } })
    const key = next > 0 ? 'HaggleWon' : next < 0 ? 'HaggleLost' : state.bopca ? 'HaggleBopca' : 'HaggleEven'
    return card(merchant, actor, t(key, { actor: esc(actor.name), merchant: esc(merchant.name), percent: Math.floor(Math.abs(next) * 100 + 1e-9) }))
  }

  if (request.op === 'service') {
    const service = String(request.service ?? '')
    if (service in SAFE_ROOM_SERVICES) {
      if (!state.services.safeRoom) return
      const base = SAFE_ROOM_SERVICES[service as SafeRoomService]
      const price = state.bopca ? askPrice(state, base, shift) : base
      if (!(await charge(actor, price, user))) return
      return card(merchant, actor, t('BoughtService', { actor: esc(actor.name), service: esc(t(`Service.${service}`)), gold: price }))
    }
    if (service === 'lesson') {
      if (!state.services.lessons) return
      const skill = actor.items.get(request.itemId)
      if (skill?.type !== 'skill') return
      const floor = floorOf(actor)
      if (Number(skill.getFlag('crawlspace', 'lessonFloor')) === floor) return notice(user, 'LessonDone', { name: skill.name })
      const rank = Math.floor(Number(skill.system.rank?.value) || 0) + 1
      const price = lessonPrice(rank)
      if (!(await charge(actor, price, user))) return
      await skill.update({ 'system.rank.value': rank, 'flags.crawlspace.lessonFloor': floor })
      return card(merchant, actor, t('Lesson', { actor: esc(actor.name), skill: esc(skill.name), rank, gold: price.toLocaleString() }))
    }
    if (service === 'repair') {
      if (!state.services.repair) return
      const item = actor.items.get(request.itemId)
      const steps = repairSteps(item?.system)
      if (!item || !steps) return
      const price = repairPrice(listPrice(item), steps)
      if (!(await charge(actor, price, user))) return
      await item.update({ 'system.broken': false, ...('drLost' in item.system ? { 'system.drLost': 0 } : {}) })
      return card(merchant, actor, t('Repaired', { actor: esc(actor.name), item: esc(item.name), gold: price.toLocaleString() }))
    }
    if (service === 'appraise') {
      if (!state.services.appraisal) return
      const item = actor.items.get(request.itemId)
      if (!item || !PHYSICAL_TYPES.includes(item.type)) return
      const price = appraisalPrice(listPrice(item))
      if (!(await charge(actor, price, user))) return
      await item.setFlag('crawlspace', 'appraised', true)
      return card(merchant, actor, t('Appraised', { actor: esc(actor.name), item: esc(item.name), gold: price.toLocaleString() }))
    }
  }
}

/** A shop request from this client: done here by a GM, otherwise sent to the active GM. */
export function shopAction(request: Omit<ShopRequest, 'type' | 'userId'>) {
  const full: ShopRequest = { ...request, type: 'shop', userId: game.user.id }
  if (game.user.isGM) return performShop(full)
  shopRelay(full)
}

/* ------------------------------------------------------------------ The shop (Merchant sheet's Shop tab) ------------------------------------------------------------------ */

/** The crawlers this user can shop for: their own (a GM: every crawler, player-owned first). */
export function buyersFor(user: any) {
  const crawlers = (game.actors ?? []).filter((actor: any) => actor.type === 'crawler')
  if (!user.isGM) return crawlers.filter((actor: any) => actor.testUserPermission(user, 'OWNER'))
  return [...crawlers.filter((actor: any) => actor.hasPlayerOwner), ...crawlers.filter((actor: any) => !actor.hasPlayerOwner)]
}

/** The crawler a user shops as by default: their character, or their first crawler. */
export const defaultBuyer = (user: any) => (user.character?.type === 'crawler' ? user.character.id : (buyersFor(user)[0]?.id ?? ''))

export type ShopTab = 'buy' | 'space' | 'sell' | 'services'

/** Everything the Shop tab shows, for this user shopping as `buyer` (or nobody). */
export function shopContext(merchant: any, buyer: any, tab: ShopTab) {
  const isGM = game.user.isGM
  const state = stateOf(merchant)
  const today = gameDay()
  const shift = buyer ? haggleFor(state, buyer.id, today) : 0
  const price = (list: number) => (list > 0 ? askPrice(state, list, shift).toLocaleString() : '—')
  const goods = merchant.items
    .filter((item: any) => PHYSICAL_TYPES.includes(item.type) && (state.unlimited || quantityOf(item) > 0 || isGM))
    .map((item: any) => ({ item, list: listPrice(item) }))
    .filter(({ list }: any) => list > 0 || isGM)
    .map(({ item, list }: any) => ({
      id: item.id,
      name: item.name,
      img: item.img,
      quantity: state.unlimited ? '∞' : quantityOf(item),
      stock: quantityOf(item),
      price: price(list),
      list: unitValue(item.system),
      max: state.unlimited ? 99 : Math.max(1, quantityOf(item)),
      forSale: list > 0 && (state.unlimited || quantityOf(item) > 0),
      carried: isCarried(item),
    }))
    .sort((a: any, b: any) => a.name.localeCompare(b.name))
  const space = buyer ? ownedSpace(buyer) : null
  const ownLevel = space ? Math.floor(Number(space.system.level) || 1) : 0
  const spaceRows = spaceEntriesOf(merchant)
    .map((item: any) => {
      const facts = spaceFacts(item, state)
      const reason = buyer ? spaceRefusal(facts, floorOf(buyer), ownLevel) : ''
      return {
        id: item.id,
        name: item.name,
        img: item.img,
        kind: facts.kind,
        tier: Math.floor(Number(item.system.tier) || 0),
        floor: Math.max(4, facts.floor),
        summary: item.system.summary ?? '',
        list: facts.price,
        price: price(facts.price),
        reason: reason ? t(`SpaceReason.${reason}`, { floor: Math.max(4, facts.floor), level: facts.spaceLevel }) : '',
        forSale: facts.price > 0 && !reason && !!buyer,
        locked: reason === 'Floor',
      }
    })
    .sort((a: any, b: any) => a.floor - b.floor || a.list - b.list || a.name.localeCompare(b.name))
  // Rows the shopper's floor can't reach yet stay hidden (the GM with no shopper sees them all).
  const shownRows = spaceRows.filter((row: any) => !row.locked)
  const groups = ['level', 'upgrade', 'attachment', 'tableUpgrade', 'other']
    .map((kind) => ({ kind, label: t(`SpaceKind.${kind}`), rows: shownRows.filter((row: any) => (groups0.includes(row.kind) ? row.kind : 'other') === kind) }))
    .filter((group) => group.rows.length)
  const sell = buyer
    ? buyer.items
        .filter((item: any) => PHYSICAL_TYPES.includes(item.type))
        .map((item: any) => {
          const reason = refusal(item, state)
          return { id: item.id, name: item.name, img: item.img, quantity: quantityOf(item), offer: reason ? '' : sellOffer(listPrice(item), state.kind, shift).toLocaleString(), reason: reason ? t(`Reason.${reason}`) : '', max: Math.max(1, quantityOf(item)) }
        })
        .sort((a: any, b: any) => Number(!!a.reason) - Number(!!b.reason) || a.name.localeCompare(b.name))
    : []
  const hasServices = SERVICE_KINDS.some((service) => state.services[service])
  const hasSpace = spaceRows.length > 0
  const tabs = (['buy', ...(hasSpace ? ['space'] : []), 'sell', ...(hasServices ? ['services'] : [])] as ShopTab[]).map((id) => ({ id, label: t(`Tab.${id}`), active: id === tab }))
  const shown = tabs.some((entry) => entry.active) ? tab : 'buy'
  if (shown !== tab) tabs[0].active = true
  const purseMax = merchantPurse(state.floor || (buyer ? floorOf(buyer) : 1), state.purseMax)
  return {
    isGM,
    ruleOn: itemEconomyOn(),
    enabled: state.enabled,
    bopca: state.bopca,
    restaurant: state.bopca && state.restaurant.name ? state.restaurant : null,
    spacesOff: hasSpace && !spacesEnabled(),
    kind: state.bopca ? t('Kind.bopca') : t(`Kind.${state.kind}`),
    trades: state.bopca ? t('BopcaTrades') : state.kind === 'general' ? t('Anything') : state.categories.map((category) => t(`Category.${category}`)).join(', ') || t('Nothing'),
    buyers: buyersFor(game.user).map((actor: any) => ({ id: actor.id, name: actor.name, selected: actor.id === buyer?.id })),
    buyer: buyer ? { name: buyer.name, gold: goldOf(buyer).toLocaleString(), floor: floorOf(buyer), space: space?.name ?? '', spaceLevel: ownLevel } : null,
    haggle: buyer ? { done: negotiatedToday(state, buyer.id, today), percent: Math.floor(Math.abs(shift) * 100 + 1e-9), better: shift > 0, worse: shift < 0, hint: state.bopca ? t('NegotiateBopcaHint', { cap: BOPCA_HAGGLE_CAP * 100 }) : t('NegotiateHint') } : null,
    purse: { left: purseLeft(state.purse, today, state.floor || (buyer ? floorOf(buyer) : 1), state.purseMax), max: purseMax, leftText: purseLeft(state.purse, today, state.floor || (buyer ? floorOf(buyer) : 1), state.purseMax).toLocaleString(), maxText: purseMax.toLocaleString() },
    tabs,
    shopTab: shown,
    goods,
    spaceGroups: groups,
    sell,
    services: buyer ? servicesFor(state, buyer, shift) : null,
  }
}
const groups0 = ['level', 'upgrade', 'attachment', 'tableUpgrade']

function servicesFor(state: MerchantState, buyer: any, shift: number) {
  const floor = floorOf(buyer)
  const physical = buyer.items.filter((item: any) => PHYSICAL_TYPES.includes(item.type))
  return {
    safeRoom: state.services.safeRoom ? Object.entries(SAFE_ROOM_SERVICES).map(([key, price]) => ({ key, label: t(`ServiceLabel.${key}`), price: state.bopca ? askPrice(state, price, shift) : price })) : null,
    lessons: state.services.lessons
      ? buyer.items
          .filter((item: any) => item.type === 'skill')
          .map((skill: any) => {
            const rank = Math.floor(Number(skill.system.rank?.value) || 0) + 1
            return { id: skill.id, name: skill.name, rank, price: lessonPrice(rank).toLocaleString(), done: Number(skill.getFlag('crawlspace', 'lessonFloor')) === floor }
          })
          .sort((a: any, b: any) => a.name.localeCompare(b.name))
      : null,
    repair: state.services.repair
      ? physical.filter((item: any) => repairSteps(item.system) > 0).map((item: any) => ({ id: item.id, name: item.name, steps: repairSteps(item.system), price: repairPrice(listPrice(item), repairSteps(item.system)).toLocaleString() }))
      : null,
    appraisal: state.services.appraisal
      ? physical.filter((item: any) => !item.getFlag('crawlspace', 'appraised') && !seesValue(item)).map((item: any) => ({ id: item.id, name: item.name, price: appraisalPrice(listPrice(item)).toLocaleString() }))
      : null,
  }
}

/** Negotiation (CHA), opposed by the merchant's INT; untrained, a plain CHA check. Once a day per crawler. Marks the skill. */
export async function negotiate(merchant: any, buyer: any) {
  if (!buyer?.isOwner) return
  const state = stateOf(merchant)
  if (negotiatedToday(state, buyer.id, gameDay())) return ui.notifications.warn(t('AlreadyNegotiated', { merchant: merchant.name }))
  const skill = buyer.items.find((item: any) => item.type === 'skill' && item.name.trim().toLowerCase() === 'negotiation')
  const cha = buyer.system.attributes?.cha
  const modifiers = skill ? skill.checkModifiers() : [{ label: STATS.cha.label, value: Number(cha?.mod) || 0 }, ...penaltyModifiers(buyer)]
  const result = await rollCheck(buyer, {
    label: t('NegotiateWith', { merchant: merchant.name }),
    kind: 'check',
    modifiers,
    sources: skill ? [skill.name] : ['CHA'],
    difficulty: opposedDifficultyOf(merchant, 'int', buyer),
  })
  if (!result?.outcome) return
  if (skill) await markForAdvancement([skill])
  return shopAction({ op: 'haggle', merchantUuid: merchant.uuid, actorUuid: buyer.uuid, outcome: result.outcome })
}

/** The GM stocks the shop: an item dropped on the merchant joins its stock (stacked); a space entry once. */
export async function stockItem(merchant: any, item: any) {
  if (!game.user.isGM || !item || item.parent === merchant || !sellable(item)) return false
  // A Bopca sells every Personal Space entry from the pack; they never become items on a merchant.
  if (isSpaceEntry(item)) return true
  await addItem(merchant, item.toObject(), Math.max(1, quantityOf(item)))
  await rollCarried(merchant)
  return true
}

/** The GM's edits in the Shop tab: an item's stock or price, or the purse left today. */
export async function editShop(merchant: any, field: string, value: number, itemId = '') {
  if (!game.user.isGM) return
  const amount = Math.max(0, Math.floor(Number(value) || 0))
  if (field === 'purse') {
    const state = stateOf(merchant)
    const max = merchantPurse(state.floor || 1, state.purseMax)
    return merchant.setFlag('crawlspace', FLAG, { purse: { day: gameDay(), spent: Math.max(0, max - amount) } })
  }
  const item = merchant.items.get(itemId)
  if (!item) {
    if (field === 'price' && spaceEntriesOf(merchant).some((entry: any) => entry.id === itemId)) return merchant.setFlag('crawlspace', FLAG, { spacePrices: { [itemId]: amount } })
    return
  }
  if (field === 'carried') return item.setFlag('crawlspace', 'carried', !isCarried(item))
  if (field === 'quantity') return item.update({ 'system.quantity': amount })
  if (field === 'price') return item.update({ [isSpaceEntry(item) ? 'system.price' : 'system.goldValue']: amount })
}

/* ------------------------------------------------------------------ Bopca and the safe room tables ------------------------------------------------------------------ */

/** A safe room table (a world copy flagged the same wins over the system's pack). */
async function safeRoomTable(kind: 'bopcaNames' | 'restaurants') {
  const flagged = (table: any) => table.getFlag?.('crawlspace', 'safeRoom') === kind
  const world = game.tables?.find(flagged)
  if (world) return world
  const pack = game.packs.get(TABLE_PACK)
  if (!pack) return null
  const tables = await pack.getDocuments()
  return tables.find(flagged) ?? null
}

/** One drawn result of a safe room table: its name, its words and flags. Null without the table. */
export async function rollSafeRoom(kind: 'bopcaNames' | 'restaurants') {
  const table: any = await safeRoomTable(kind)
  if (!table) {
    ui.notifications.warn(t('NoTable'))
    return null
  }
  const { results } = await table.roll()
  const result = results?.[0]
  if (!result) return null
  return { name: String(result.name ?? result.text ?? ''), description: String(result.description ?? ''), flags: result.flags?.crawlspace ?? {} }
}

/** A Bopca's shelves: its food and drink, and (Personal Spaces on) every space Level and upgrade it sells. Skips what's there. */
export async function stockBopca(merchant: any, foodLine?: string) {
  if (!game.user.isGM) return
  // The food and drink follow the restaurant (rules/bopca-menus.ts): a sushi place serves sushi. Restocking for a new
  // restaurant swaps out the old menu; anything the GM stocked by hand stays.
  const menu = bopcaMenuFor(foodLine ?? stateOf(merchant).restaurant.food)
  const wanted = new Set(menu.map(([name]) => name))
  const menuNames = new Set([...BOPCA_MENU, ...Object.values(BOPCA_MENUS).flat()].map(([name]) => name))
  const stale = merchant.items.filter((item: any) => item.type === 'consumable' && !wanted.has(item.name) && (item.getFlag('crawlspace', 'bopcaMenu') || menuNames.has(item.name)))
  if (stale.length) await merchant.deleteEmbeddedDocuments('Item', stale.map((item: any) => item.id))
  const have = new Set(merchant.items.map((item: any) => `${item.type}:${item.name}`))
  const food = menu.filter(([name]) => !have.has(`consumable:${name}`)).map(([name, gold, img]) => ({
    name,
    type: 'consumable',
    img,
    system: { goldValue: gold, quantity: 20, consumableType: 'food', description: `<p>${esc(t('BopcaFood'))}</p>` },
    flags: { crawlspace: { bopcaMenu: true } },
  }))
  // Personal Space entries come straight from the pack (spaceEntriesOf); copies an older version put on the merchant go.
  const oldSpaces = merchant.items.filter(isSpaceEntry).map((item: any) => item.id)
  if (oldSpaces.length) await merchant.deleteEmbeddedDocuments('Item', oldSpaces)
  if (food.length) await merchant.createEmbeddedDocuments('Item', food)
  await rollCarried(merchant)
  const spaces = spacesEnabled() ? (await loadSpaceCatalog()).length : 0
  return { food: food.length, spaces }
}

/** Turning a merchant into a Bopca: a safe room keeper's settings, its stock, and a restaurant if it has none. */
async function becomeBopca(merchant: any) {
  const state = stateOf(merchant)
  const restaurant = state.restaurant.name ? null : await rollSafeRoom('restaurants')
  await merchant.setFlag('crawlspace', FLAG, {
    enabled: true,
    bopca: true,
    kind: 'specialty',
    categories: [],
    unlimited: true,
    services: { ...state.services, safeRoom: true },
    ...(restaurant ? { restaurant: { name: restaurant.name, food: String(restaurant.flags.food ?? ''), vibe: String(restaurant.flags.vibe ?? '') } } : {}),
  })
  const stocked = await stockBopca(merchant)
  if (stocked) ui.notifications.info(t('BopcaStocked', { name: merchant.name, food: stocked.food, spaces: stocked.spaces }))
}

/* ------------------------------------------------------------------ Merchant settings ------------------------------------------------------------------ */

/** The GM's Merchant settings for an NPC: a form that scrolls, with Save pinned to the bottom. */
export class MerchantConfig extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS: any = {
    tag: 'form',
    classes: ['crawlspace', 'crawl-merchant-config'],
    position: { width: 500, height: 640 },
    window: { icon: 'fa-solid fa-store', resizable: true, contentClasses: ['standard-form'] },
    form: { handler: MerchantConfig.#onSubmit, closeOnSubmit: true },
    actions: { rollName: MerchantConfig.#onRollName, rollRestaurant: MerchantConfig.#onRollRestaurant, stockBopca: MerchantConfig.#onStockBopca },
  }

  static PARTS = {
    body: { template: 'systems/crawlspace/templates/apps/merchant-config.hbs', scrollable: [''] },
    footer: { template: 'templates/generic/form-footer.hbs' },
  }

  actor: any

  constructor(actor: any, options: any = {}) {
    super(options)
    this.actor = actor
  }

  static open(actor: any) {
    if (!game.user.isGM || actor?.type !== 'npc') return
    const id = `crawl-merchant-config-${actor.id}`
    const app = (foundry.applications.instances.get(id) as MerchantConfig | undefined) ?? new MerchantConfig(actor, { id })
    return app.render({ force: true })
  }

  get title() {
    return t('Config.Title', { name: this.actor.name })
  }

  async _prepareContext() {
    const state = stateOf(this.actor)
    return {
      ruleOn: itemEconomyOn(),
      spacesOn: spacesEnabled(),
      state,
      name: this.actor.name,
      kinds: MERCHANT_KINDS.map((kind) => ({ value: kind, label: t(`Kind.${kind}`), selected: kind === state.kind })),
      categories: SHOP_CATEGORIES.map((category) => ({ key: category, label: t(`Category.${category}`), checked: state.categories.includes(category) })),
      services: SERVICE_KINDS.map((service) => ({ key: service, label: t(`ServiceKind.${service}`), checked: state.services[service] })),
      buttons: [{ type: 'submit', icon: 'fa-solid fa-floppy-disk', label: 'CRAWLSPACE.Shop.Config.Save' }],
    }
  }

  static async #onSubmit(this: MerchantConfig, _event: Event, _form: HTMLFormElement, formData: any) {
    const data: any = foundry.utils.expandObject(formData.object)
    const was = stateOf(this.actor)
    const flag = {
      enabled: !!data.enabled,
      bopca: !!data.bopca,
      kind: MERCHANT_KINDS.includes(data.kind) ? data.kind : 'general',
      categories: SHOP_CATEGORIES.filter((category) => data.categories?.[category]),
      floor: Math.max(0, Math.floor(Number(data.floor) || 0)),
      purseMax: Math.max(0, Math.floor(Number(data.purseMax) || 0)),
      unlimited: !!data.unlimited,
      services: Object.fromEntries(SERVICE_KINDS.map((service) => [service, !!data.services?.[service]])),
      restaurant: { name: String(data.restaurant?.name ?? '').trim(), food: String(data.restaurant?.food ?? '').trim(), vibe: String(data.restaurant?.vibe ?? '').trim() },
    }
    const name = String(data.name ?? '').trim()
    await this.actor.update({ ...(name && name !== this.actor.name ? { name } : {}), [`flags.crawlspace.${FLAG}`]: flag })
    if (flag.bopca && !was.bopca) await becomeBopca(this.actor)
  }

  /** A Bopca name into the Name field (saved with the form). */
  static async #onRollName(this: MerchantConfig) {
    const result = await rollSafeRoom('bopcaNames')
    const input = (this.element as HTMLElement).querySelector<HTMLInputElement>('input[name=name]')
    if (result && input) input.value = result.name
  }

  static async #onRollRestaurant(this: MerchantConfig) {
    const result = await rollSafeRoom('restaurants')
    if (!result) return
    const root = this.element as HTMLElement
    const set = (name: string, value: unknown) => {
      const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`)
      if (input) input.value = String(value ?? '')
    }
    set('restaurant.name', result.name)
    set('restaurant.food', result.flags.food)
    set('restaurant.vibe', result.flags.vibe)
  }

  static async #onStockBopca(this: MerchantConfig) {
    // Use the restaurant as typed or rolled in this window, even before Save.
    const food = (this.element as HTMLElement).querySelector<HTMLInputElement>('input[name="restaurant.food"]')?.value
    const stocked = await stockBopca(this.actor, food)
    if (stocked) ui.notifications.info(t('BopcaStocked', { name: this.actor.name, food: stocked.food, spaces: stocked.spaces }))
  }
}

export const configureMerchant = (actor: any) => MerchantConfig.open(actor)

/* ------------------------------------------------------------------ Opening the shop ------------------------------------------------------------------ */


/** The merchant's sheet on its Shop tab, for anyone: a player needs no rights to the merchant. */
export function openMerchant(merchant: any) {
  if (!merchant) return
  const cls = merchantSheetClass()
  if (!cls) return merchant.sheet?.render({ force: true })
  let sheet: any = merchant.sheet instanceof cls ? merchant.sheet : null
  sheet ??= [...foundry.applications.instances.values()].find((app: any) => app instanceof cls && app.document === merchant) ?? new cls({ document: merchant })
  return sheet.render({ force: true, tab: 'shop' } as any)
}

/** Opens the shop on every player's screen, and posts a card with an Open button for later. */
export async function openShopForPlayers(merchant: any) {
  if (!game.user.isGM || !isMerchant(merchant)) return
  game.socket.emit('system.crawlspace', { type: 'shopOpen', merchantUuid: merchant.uuid })
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: merchant }),
    content: `<p class="crawl-shop-card"><i class="fa-solid fa-store"></i> ${esc(t('OpenCard', { name: merchant.name }))}</p><button type="button" data-crawl-shop="${esc(merchant.uuid)}"><i class="fa-solid fa-store"></i> ${esc(t('Open'))}</button>`,
    flags: { crawlspace: { kind: 'shopOpen', merchantUuid: merchant.uuid } },
  })
}

/** Broadcasts that arrive on every client: a notice for one user, or a shop to open. */
export async function shopBroadcast(message: any) {
  if (message?.type === 'shopNotice') {
    if (message.userId !== game.user.id) return
    const text = t(String(message.key), message.data ?? {})
    return message.error ? ui.notifications.warn(text) : ui.notifications.info(text)
  }
  if (message?.type === 'shopOpen' && !game.user.isGM && buyersFor(game.user).length) {
    const merchant: any = await fromUuid(message.merchantUuid).catch(() => null)
    if (isMerchant(merchant)) openMerchant(merchant)
  }
}

/** Open Merchant sheets whose shopper is this actor draw their Shop tab again (the merchant's own redraw on their own). */
function refreshBuyer(actor: any) {
  // A Personal Space changing (bought, levelled, upgraded) changes what a Bopca offers its members.
  const space = actor?.type === 'personalSpace'
  if (actor?.type !== 'crawler' && !space) return
  const cls = merchantSheetClass()
  if (!cls) return
  for (const app of foundry.applications.instances.values()) if (app instanceof cls && app.rendered && (space || (app as any).buyer === actor)) void app.render({ parts: ['shop'] } as any)
}

export function registerShop() {
  Hooks.on('getHeaderControlsActorSheetV2', (sheet: any, controls: any[]) => {
    const actor = sheet.actor
    if (actor?.type !== 'npc') return
    if (game.user.isGM) controls.push({ icon: 'fa-solid fa-store', label: 'CRAWLSPACE.Shop.Config.Control', action: 'crawlspaceMerchant', onClick: () => configureMerchant(actor) })
    if (isMerchant(actor)) {
      const cls = merchantSheetClass()
      if (!cls || !(sheet instanceof cls)) controls.push({ icon: 'fa-solid fa-cash-register', label: 'CRAWLSPACE.Shop.Open', action: 'crawlspaceShop', onClick: () => openMerchant(actor) })
      if (game.user.isGM) controls.push({ icon: 'fa-solid fa-bullhorn', label: 'CRAWLSPACE.Shop.OpenForPlayers', action: 'crawlspaceShopPlayers', onClick: () => openShopForPlayers(actor) })
    }
  })
  Hooks.on('renderChatMessageHTML', (_message: any, html: HTMLElement) => {
    html.querySelectorAll<HTMLButtonElement>('button[data-crawl-shop]').forEach((button) =>
      button.addEventListener('click', async () => {
        const merchant: any = await fromUuid(button.dataset.crawlShop ?? '').catch(() => null)
        if (isMerchant(merchant)) openMerchant(merchant)
      }),
    )
  })
  // Turning an NPC into a merchant (or back) changes the sheet it opens on.
  Hooks.on('updateActor', (actor: any, changes: any) => {
    if (actor.type === 'npc' && foundry.utils.hasProperty(changes, `flags.crawlspace.${FLAG}.enabled`)) void actor._onSheetChange?.()
    refreshBuyer(actor)
  })
  for (const hook of ['createItem', 'updateItem', 'deleteItem']) Hooks.on(hook, (item: any) => refreshBuyer(item.parent))
  for (const hook of ['createActor', 'deleteActor']) Hooks.on(hook, (actor: any) => refreshBuyer(actor))
}

export const shopApi = { open: openMerchant, configure: configureMerchant, openForPlayers: openShopForPlayers, stockBopca, rollSafeRoom }
