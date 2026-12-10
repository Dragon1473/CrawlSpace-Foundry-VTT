/**
 * Which items added to an actor join a stack it already has instead of becoming a new item (sheets/actor-sheets.ts
 * drops, which the Compendium Browser's Add button uses too). Kept free of Foundry so it can be tested.
 *
 * Consumables, ammunition, loot, materials and empty loot boxes stack when the type and name match (and the
 * compendium source, when both items know theirs). Weapons, armor, tattoos and the rest stay separate items.
 */

export const STACKABLE_TYPES = ['consumable', 'ammunition', 'loot', 'material', 'lootBox']

export interface StackItem {
  type: string
  name: string
  system?: { quantity?: unknown; equipped?: unknown; tier?: unknown; loot?: unknown }
  /** The compendium entry it came from, if known. */
  source?: string
}

export const isStackableType = (type: string) => STACKABLE_TYPES.includes(type)

/** How many one item counts for when stacked: its quantity, at least 1. */
export const stackQuantity = (item: StackItem) => Math.max(1, Math.floor(Number(item.system?.quantity) || 0))

const hasLoot = (loot: unknown) => !!loot && typeof loot === 'object' && Object.keys(loot).length > 0
const nameKey = (name: string) => String(name ?? '').trim().toLowerCase()

/** Whether `incoming` joins `existing`'s stack. Equipped items and loot boxes with sealed contents never do. */
export function canStack(existing: StackItem, incoming: StackItem) {
  if (!isStackableType(incoming.type) || existing.type !== incoming.type) return false
  if (!nameKey(incoming.name) || nameKey(existing.name) !== nameKey(incoming.name)) return false
  if (existing.system?.equipped) return false
  if (existing.source && incoming.source && existing.source !== incoming.source) return false
  if (incoming.type === 'lootBox') {
    if (hasLoot(existing.system?.loot) || hasLoot(incoming.system?.loot)) return false
    if (String(existing.system?.tier ?? '') !== String(incoming.system?.tier ?? '')) return false
  }
  return true
}

export interface StackPlan {
  /** Existing items (by index into `existing`) and their new quantity. */
  updates: { index: number; quantity: number }[]
  /** Incoming items (by index into `incoming`) to create, with the quantity each is created at. */
  creates: { index: number; quantity: number }[]
}

/**
 * Where each incoming item goes: onto a matching existing stack, onto an earlier incoming item of the same batch,
 * or in as a new item. Non-stackable items are always created as they are.
 */
export function planStacking(existing: StackItem[], incoming: StackItem[]): StackPlan {
  const updates = new Map<number, number>()
  const creates: { index: number; quantity: number }[] = []
  incoming.forEach((item, index) => {
    if (!isStackableType(item.type)) return creates.push({ index, quantity: Number(item.system?.quantity) || 0 })
    const amount = stackQuantity(item)
    const onto = existing.findIndex((other) => canStack(other, item))
    if (onto >= 0) return updates.set(onto, (updates.get(onto) ?? Math.max(0, Math.floor(Number(existing[onto].system?.quantity) || 0))) + amount)
    const pending = creates.find((entry) => canStack(incoming[entry.index], item))
    if (pending) pending.quantity += amount
    else creates.push({ index, quantity: amount })
  })
  return { updates: [...updates].map(([index, quantity]) => ({ index, quantity })), creates }
}
