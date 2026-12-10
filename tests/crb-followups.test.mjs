import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canIntervene, comparePvpInitiative, dieReach, healingDegreeBonus, pvpOrder, travelEnduranceChecks } from '../src/rules/crb-rules.ts'
import { BUFFS, buffByName, buffDamageResponses, buffDescription, reflectionFires, reflectionThreshold, stickyFeetSeconds } from '../src/rules/buffs.ts'
import { DEBUFFS, missingNamedChanges } from '../src/rules/debuffs.ts'

test('Intervene is offered only when the die could still turn the Fail into a Success', () => {
  assert.equal(canIntervene({ success: false, natural: 9, missBy: 6, reach: 6 }), true)
  assert.equal(canIntervene({ success: false, natural: 9, missBy: 7, reach: 6 }), false)
  assert.equal(canIntervene({ success: false, natural: 9, missBy: 8, reach: 8 }), true)
  // No Difficulty known: still offered.
  assert.equal(canIntervene({ success: false, natural: 9, missBy: null }), true)
  assert.equal(canIntervene({ success: false, natural: 1, missBy: 1 }), false)
})

test('a die formula reaches its maximum', () => {
  assert.equal(dieReach('1d6'), 6)
  assert.equal(dieReach('1d8'), 8)
  assert.equal(dieReach('2d4'), 8)
  assert.equal(dieReach('d10'), 10)
  assert.equal(dieReach('1d6+2'), 6)
})

test('travel checks count across hours added one at a time', () => {
  let checks = 0
  for (let hours = 0; hours < 14; hours++) checks += travelEnduranceChecks(hours, 1)
  assert.equal(checks, 2)
})

test('PvP initiative: highest first, ties marked', () => {
  const order = pvpOrder([{ name: 'A', total: 8 }, { name: 'B', total: 15 }, { name: 'C', total: 8 }])
  assert.deepEqual(order.map((entry) => entry.name), ['B', 'A', 'C'])
  assert.deepEqual(order.map((entry) => entry.tied), [false, true, true])
  assert.ok(comparePvpInitiative(15, 8) < 0)
  assert.ok(comparePvpInitiative(null, 8) > 0)
  assert.equal(comparePvpInitiative(null, undefined), 0)
})

test('standard buffs: unique ids that do not clash with debuffs, each Internal or External', () => {
  const ids = BUFFS.map((buff) => buff.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const debuff of DEBUFFS) assert.ok(!ids.includes(debuff.id), debuff.id)
  assert.deepEqual(BUFFS.filter((buff) => buff.kind === 'external').map((buff) => buff.name), ['Damage Reflection', 'Resistances & Immunities', 'Safe Fall'])
  assert.match(buffDescription(buffByName('Safe Fall')), /External Buff/)
  assert.equal(buffByName('Damage Reflection (3)')?.id, 'damage-reflection')
})

test('named buffs keep their rules', () => {
  for (const name of ['Anti-Piercing', 'Invisible', 'Iron Skin Potion', 'Replenish Buff']) assert.ok(missingNamedChanges(name).length, name)
  assert.equal(missingNamedChanges('Good Sleep', [], { floor: 3 }).length, 5)
})

test('Damage Reflection needs as many slots as it has stacks', () => {
  assert.equal(reflectionThreshold(undefined), 1)
  assert.equal(reflectionThreshold(3), 3)
  assert.equal(reflectionFires(2, 3), false)
  assert.equal(reflectionFires(3, 3), true)
})

test('Resistances & Immunities read their damage types from the name', () => {
  assert.deepEqual(buffDamageResponses('Resistance (Fire)'), [{ damageType: 'Fire', response: 'Resistance' }])
  assert.deepEqual(buffDamageResponses('Immunity (poison, cold)'), [
    { damageType: 'Poison', response: 'Immunity' },
    { damageType: 'Cold', response: 'Immunity' },
  ])
  assert.deepEqual(buffDamageResponses('Resistances & Immunities'), [])
})

test('Sticky Feet lasts DEX minutes', () => {
  assert.equal(stickyFeetSeconds(7), 420)
  assert.equal(stickyFeetSeconds(-1), 0)
})

test('First Aid heals 1 more slot per degree past a Standard Success', () => {
  assert.equal(healingDegreeBonus('Hit'), 0)
  assert.equal(healingDegreeBonus('Amazing hit'), 1)
  assert.equal(healingDegreeBonus('Critical hit'), 2)
})
