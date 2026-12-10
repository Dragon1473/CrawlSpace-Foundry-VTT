import test from 'node:test'
import assert from 'node:assert/strict'
import { canStack, planStacking } from '../src/rules/item-stacking.ts'

const potion = (quantity = 1, extra = {}) => ({ type: 'consumable', name: 'Healing Potion', system: { quantity }, ...extra })
const sword = () => ({ type: 'weapon', name: 'Sword', system: { quantity: 1 } })

test('a matching consumable stacks; weapons never do', () => {
  assert.equal(canStack(potion(2), potion()), true)
  assert.equal(canStack({ ...potion(), name: ' healing potion ' }, potion()), true)
  assert.equal(canStack(sword(), sword()), false)
  assert.equal(canStack(potion(), { ...potion(), name: 'Mana Potion' }), false)
  assert.equal(canStack({ ...potion(), type: 'loot' }, potion()), false)
})

test('different compendium sources or an equipped stack stay apart', () => {
  assert.equal(canStack(potion(1, { source: 'Compendium.a.Item.x' }), potion(1, { source: 'Compendium.a.Item.y' })), false)
  assert.equal(canStack(potion(1, { source: 'Compendium.a.Item.x' }), potion(1)), true)
  assert.equal(canStack({ ...potion(), system: { quantity: 1, equipped: true } }, potion()), false)
})

test('loot boxes stack only when empty and the same tier', () => {
  const box = (tier, loot = null) => ({ type: 'lootBox', name: 'Bronze Box', system: { quantity: 1, tier, loot } })
  assert.equal(canStack(box('Bronze'), box('Bronze')), true)
  assert.equal(canStack(box('Bronze'), box('Silver')), false)
  assert.equal(canStack(box('Bronze', { gold: 5 }), box('Bronze')), false)
})

test('repeated single imports add to the existing quantity', () => {
  assert.deepEqual(planStacking([sword(), potion(3)], [potion(2)]), { updates: [{ index: 1, quantity: 5 }], creates: [] })
  assert.deepEqual(planStacking([potion(0)], [potion(0)]), { updates: [{ index: 0, quantity: 1 }], creates: [] })
})

test('a batch stacks onto the actor and onto itself; weapons stay separate', () => {
  const plan = planStacking([potion(1)], [potion(), potion(), sword(), sword(), { ...potion(), name: 'Mana Potion' }, { ...potion(2), name: 'Mana Potion' }])
  assert.deepEqual(plan.updates, [{ index: 0, quantity: 3 }])
  assert.deepEqual(plan.creates, [
    { index: 2, quantity: 1 },
    { index: 3, quantity: 1 },
    { index: 4, quantity: 3 },
  ])
})
