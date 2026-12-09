/**
 * Merchants under the Item Economy house rule (from the fan supplement "Dungeon Crawler Carl RPG: Item Economy" by
 * flamepulse): who sells and buys what, at what price, how much gold a merchant has for buying, haggling with the
 * Negotiation skill, and the services a merchant can sell (safe room, lessons, repairs, appraisal).
 *
 * Pure module: no Foundry globals. The Foundry side is apps/shop.ts.
 */

export const MERCHANT_KINDS = ['specialty', 'general'] as const
export type MerchantKind = (typeof MERCHANT_KINDS)[number]
export const SHOP_CATEGORIES = ['weapons', 'armor', 'potions', 'magic', 'crafting', 'supplies'] as const
export type ShopCategory = (typeof SHOP_CATEGORIES)[number]

/** A specialty shop sells at list; a general store sells anything at triple. */
export const GENERAL_MARKUP = 3
/** What a merchant pays for an item, as a share of its list price. */
export const SELL_RATES: Record<MerchantKind, number> = { specialty: 0.5, general: 1 / 3 }
/** Haggling: 10% per success level, at most 30% either way, and never under 70% of list. */
export const HAGGLE_STEP = 0.1
export const HAGGLE_CAP = 0.3
export const PRICE_FLOOR = 0.7

/** Safe room services, in gold. */
export const SAFE_ROOM_SERVICES = { shower: 5, meal: 10, bed: 25 } as const
export type SafeRoomService = keyof typeof SAFE_ROOM_SERVICES
export const SERVICE_KINDS = ['safeRoom', 'lessons', 'repair', 'appraisal'] as const
export type ServiceKind = (typeof SERVICE_KINDS)[number]

/** The shop category an item belongs to, from its type and kind. */
export function categoryOf(item: { type: string; name?: string; system?: any }): ShopCategory {
  const system = item.system ?? {}
  switch (item.type) {
    case 'weapon':
    case 'ammunition':
      return 'weapons'
    case 'equipment':
    case 'tattoo':
      return 'armor'
    case 'material':
    case 'craftingTable':
      return 'crafting'
    case 'consumable': {
      const kind = String(system.consumableType ?? '').toLowerCase()
      if (kind === 'scroll' || String(system.spell?.name ?? '').trim() || /\b(scroll|tome|spell ?book)\b/i.test(String(item.name ?? ''))) return 'magic'
      if (kind === 'explosives') return 'weapons'
      if (kind === 'potion' || /potion|elixir|antidote/i.test(String(item.name ?? ''))) return 'potions'
      return 'supplies'
    }
    default:
      return 'supplies'
  }
}

/** A merchant's purse for buying from crawlers: 500 × Floor² gold a day, or the GM's own daily amount. */
export const merchantPurse = (floor: number, fixed = 0) => {
  const own = Math.max(0, Math.floor(Number(fixed) || 0))
  if (own > 0) return own
  const f = Math.max(1, Math.floor(Number(floor) || 1))
  return 500 * f * f
}

/** Gold the merchant has left today; a new day refills the purse. */
export function purseLeft(state: { day?: number; spent?: number } | null | undefined, today: number, floor: number, fixed = 0) {
  const spent = state && Math.floor(Number(state.day)) === Math.floor(today) ? Math.max(0, Math.floor(Number(state.spent) || 0)) : 0
  return Math.max(0, merchantPurse(floor, fixed) - spent)
}

/** Success levels of a Negotiation check, by its outcome (rules/core.ts outcomeLabel's check names). */
export const SUCCESS_LEVELS: Record<string, number> = {
  'Critical Fail': -2,
  'Major Fail': -1,
  Fail: 0,
  Success: 1,
  'Amazing Success': 2,
  'Critical Success': 3,
  // rules/core.ts AttackOutcome names, for callers that have those.
  'Crit miss': -2,
  'Major miss': -1,
  Miss: 0,
  Hit: 1,
  'Amazing hit': 2,
  'Critical hit': 3,
}

/** The price shift a negotiation earns: +0.1 per success level (better for the crawler), within ±0.3. */
export const haggleShift = (levels: number) => clampShift(Math.floor(Number(levels) || 0) * HAGGLE_STEP)
/** A shift kept within ±0.3, in whole tenths. */
export const clampShift = (shift: number) => Math.round(Math.min(HAGGLE_CAP, Math.max(-HAGGLE_CAP, Number(shift) || 0)) * 10) / 10

/** What the merchant asks for one unit: list (or triple at a general store), less the haggle, never under 70% of list. */
export function buyPrice(list: number, kind: MerchantKind, shift = 0) {
  const base = Math.max(0, Math.floor(Number(list) || 0))
  const asked = base * (kind === 'general' ? GENERAL_MARKUP : 1) * (1 - clampShift(shift))
  return Math.floor(Math.max(asked, base * PRICE_FLOOR))
}

/** What the merchant pays for one unit: half (specialty) or a third (general) of list, plus the haggle. */
export function sellOffer(list: number, kind: MerchantKind, shift = 0) {
  const base = Math.max(0, Math.floor(Number(list) || 0))
  return Math.floor(base * SELL_RATES[kind] * (1 + clampShift(shift)))
}

/** Whether a merchant deals in this category: a general store takes anything, a specialty shop only its own. */
export const dealsIn = (merchant: { kind: MerchantKind; categories?: string[] }, category: ShopCategory) =>
  merchant.kind === 'general' || (merchant.categories ?? []).includes(category)

/** A trainer's lesson: 100 × the new Rank. */
export const lessonPrice = (newRank: number) => 100 * Math.max(1, Math.floor(Number(newRank) || 1))
/** Repairs: 10% of list per damage step (a broken item is one step, each point of a shield's lost DR another). */
export function repairSteps(system: { broken?: boolean; drLost?: number } | null | undefined) {
  return (system?.broken ? 1 : 0) + Math.max(0, Math.floor(Number(system?.drLost) || 0))
}
export const repairPrice = (list: number, steps: number) => (steps > 0 ? Math.max(1, Math.floor(Math.max(0, Number(list) || 0) * 0.1 * steps)) : 0)
/** Identify or appraise an item: 5% of list, at least 1. */
export const appraisalPrice = (list: number) => Math.max(1, Math.floor(Math.max(0, Number(list) || 0) * 0.05))

/** A merchant's settings, kept in the NPC's flags (flags.crawlspace.merchant). */
export type MerchantState = {
  enabled: boolean
  kind: MerchantKind
  categories: ShopCategory[]
  /** Its floor for the purse; 0 uses the buyer's floor. */
  floor: number
  /** Its stock never runs out. */
  unlimited: boolean
  services: Record<ServiceKind, boolean>
  /** Gold a day for buying from crawlers; 0 uses 500 × Floor². */
  purseMax: number
  /** Today's purse: the day it was last used and the gold spent that day. */
  purse: { day: number; spent: number }
  /** A Bopca Protector: a safe room's keeper (food, drink, rooms, Personal Spaces; haggles only downward, to 25%). */
  bopca: boolean
  /** A Bopca's safe room: the restaurant it copies. */
  restaurant: { name: string; food: string; vibe: string }
  /** A Bopca's prices for Personal Space entries (by the pack entry's id) where the GM changed them. */
  spacePrices: Record<string, number>
  /** One negotiation a day per crawler (actor id): its shift and day. */
  haggles: Record<string, { shift: number; day: number; outcome?: string }>
}

export function merchantState(flag: any): MerchantState {
  const value = flag && typeof flag === 'object' ? flag : {}
  const kind: MerchantKind = MERCHANT_KINDS.includes(value.kind) ? value.kind : 'general'
  const services = Object.fromEntries(SERVICE_KINDS.map((service) => [service, !!value.services?.[service]])) as Record<ServiceKind, boolean>
  return {
    enabled: !!value.enabled,
    kind,
    categories: (Array.isArray(value.categories) ? value.categories : []).filter((category: string) => (SHOP_CATEGORIES as readonly string[]).includes(category)),
    floor: Math.max(0, Math.floor(Number(value.floor) || 0)),
    unlimited: !!value.unlimited,
    services,
    purseMax: Math.max(0, Math.floor(Number(value.purseMax) || 0)),
    purse: { day: Math.floor(Number(value.purse?.day) || 0), spent: Math.max(0, Math.floor(Number(value.purse?.spent) || 0)) },
    bopca: !!value.bopca,
    restaurant: { name: String(value.restaurant?.name ?? ''), food: String(value.restaurant?.food ?? ''), vibe: String(value.restaurant?.vibe ?? '') },
    haggles: value.haggles && typeof value.haggles === 'object' ? value.haggles : {},
    spacePrices: Object.fromEntries(
      Object.entries(value.spacePrices && typeof value.spacePrices === 'object' ? value.spacePrices : {})
        .map(([id, gold]) => [id, Math.max(0, Math.floor(Number(gold) || 0))] as [string, number]),
    ),
  }
}

/** Today's haggle for a crawler with this merchant (0 if they haven't negotiated today). */
export function haggleFor(state: MerchantState, actorId: string, today: number) {
  const entry = state.haggles[actorId]
  if (!entry || Math.floor(Number(entry.day)) !== Math.floor(today)) return 0
  return state.bopca ? bopcaClamp(entry.shift) : clampShift(entry.shift)
}
export const negotiatedToday = (state: MerchantState, actorId: string, today: number) => Math.floor(Number(state.haggles[actorId]?.day)) === Math.floor(today) && actorId in state.haggles

/* ------------------------------------------------------------- Bopca Protectors ------------------------------------------------------------- */

/** A Bopca's prices only come down: 10% a success level, at most 25%. */
export const BOPCA_HAGGLE_CAP = 0.25
/** Bopca Protectors sell Personal Spaces and their upgrades from this floor. */
export const BOPCA_SPACE_FLOOR = 4

export const bopcaClamp = (shift: number) => Math.min(BOPCA_HAGGLE_CAP, Math.max(0, Number(shift) || 0))
/** The discount a Negotiation check earns from a Bopca: never worse than list. */
export const bopcaShift = (levels: number) => bopcaClamp(Math.max(0, Math.floor(Number(levels) || 0)) * HAGGLE_STEP)

/** What this merchant asks for one unit: a Bopca's list less its discount, anyone else's buyPrice. */
export function askPrice(state: Pick<MerchantState, 'bopca' | 'kind'>, list: number, shift = 0) {
  const base = Math.max(0, Math.floor(Number(list) || 0))
  if (state.bopca) return Math.floor(base * (1 - bopcaClamp(shift)))
  return buyPrice(base, state.kind, shift)
}

/** Personal Space entries (spaceUpgrade kinds) a Bopca sells. */
export const BOPCA_SPACE_KINDS = ['level', 'upgrade', 'attachment', 'tableUpgrade'] as const

export type SpaceEntry = { kind: string; floor: number; spaceLevel: number; price: number }
export type SpaceRefusal = '' | 'Floor' | 'NeedSpace' | 'HaveSpace' | 'HaveLevel' | 'LevelOrder'

/**
 * Why a crawler can't buy this Personal Space entry from a Bopca, or ''. `ownLevel` is the Level of the space they own
 * (0: none). A new space is Level 1; each Level after it is bought in order; anything else needs a space to go in.
 */
export function spaceRefusal(entry: SpaceEntry, crawlerFloor: number, ownLevel: number): SpaceRefusal {
  const floor = Math.floor(Number(crawlerFloor) || 0)
  if (floor < Math.max(BOPCA_SPACE_FLOOR, Math.floor(Number(entry.floor) || 0))) return 'Floor'
  const own = Math.max(0, Math.floor(Number(ownLevel) || 0))
  if (entry.kind === 'level') {
    const level = Math.max(1, Math.floor(Number(entry.spaceLevel) || 1))
    if (level === 1) return own ? 'HaveSpace' : ''
    if (!own) return 'NeedSpace'
    if (own >= level) return 'HaveLevel'
    return own === level - 1 ? '' : 'LevelOrder'
  }
  return own ? '' : 'NeedSpace'
}

/** Whether a Personal Space entry belongs on a Bopca's shelf: one of its kinds, with a price. */
export const bopcaSells = (entry: { kind?: string; price?: number }) =>
  (BOPCA_SPACE_KINDS as readonly string[]).includes(String(entry.kind)) && Math.floor(Number(entry.price) || 0) > 0

/** A Bopca's food and drink: [name, gold, icon]. Safe room fare, cheap and endless. */
export const BOPCA_MENU: [string, number, string][] = [
  ['Value Burger', 5, 'icons/consumables/food/steak-cooked-grilled-brown.webp'],
  ['Fries', 3, 'icons/consumables/food/bread-toast-tan.webp'],
  ['Fried Chicken Bucket', 12, 'icons/consumables/food/drumstick-fried-brown.webp'],
  ['Breakfast Sandwich', 4, 'icons/consumables/food/cooked-potato-boiled-egg-peeled-white.webp'],
  ['Hot Dog', 3, 'icons/consumables/food/sausage-bratwurst-mustard-red-yellow.webp'],
  ['Bowl of Noodles', 6, 'icons/consumables/food/plate-pasta-noodles-white-red.webp'],
  ['Bottled Water', 1, 'icons/consumables/drinks/bottle-modern-capped.webp'],
  ['Soda', 2, 'icons/consumables/drinks/bottle-soda.webp'],
  ['Coffee', 2, 'icons/consumables/drinks/coffee.webp'],
  ['Milkshake', 4, 'icons/consumables/drinks/coconut-fruit-milk.webp'],
]
