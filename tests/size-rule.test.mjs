import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actorSizeClass, sharedSizeDamage, sizeClass, sizeEffect, SIZE_RULE_DEFAULT } from '../src/rules/size.ts'
import { netMode, targetDifficulty } from '../src/rules/mob-advantage.ts'
import { SETTING_GROUPS } from '../src/settings/groups.ts'

test('sizes read as 1–8 from numbers or names; blank counts as Medium', () => {
  assert.equal(sizeClass('1'), 1)
  assert.equal(sizeClass('Gargantuan'), 8)
  assert.equal(sizeClass('large'), 5)
  assert.equal(sizeClass('Huge (6)'), 6)
  assert.equal(sizeClass(''), 4)
  assert.equal(sizeClass(undefined), 4)
  assert.equal(sizeClass('12'), 8)
  assert.equal(sizeClass('5.9'), 5)
  assert.equal(actorSizeClass({ type: 'crawler', system: { details: { size: 'Tiny' } } }), 1)
  assert.equal(actorSizeClass({ type: 'mob', system: { size: '7' } }), 7)
  assert.equal(actorSizeClass({ type: 'npc', system: {} }), 4)
})

test('a target 4 or more classes larger gives Advantage; 4 or more smaller, Disadvantage', () => {
  assert.equal(SIZE_RULE_DEFAULT, 4)
  assert.deepEqual(sizeEffect(4, 8, 4, true), { difference: 4, mode: 'advantage', damage: 0 })
  assert.deepEqual(sizeEffect(4, 7, 4, true), { difference: 3, mode: 'normal', damage: 0 })
  assert.deepEqual(sizeEffect(8, 4, 4, false), { difference: -4, mode: 'disadvantage', damage: 0 })
  assert.equal(sizeEffect(5, 2, 4, true).mode, 'normal')
})

test('a big attacker’s Disadvantaged melee attack adds its size to the damage; ranged ones don’t', () => {
  assert.equal(sizeEffect(8, 2, 4, true).damage, 8)
  assert.equal(sizeEffect(8, 2, 4, false).damage, 0)
  assert.equal(sizeEffect(2, 8, 4, true).damage, 0)
})

test('the GM sets how many classes apart; 0 turns the rule off', () => {
  assert.equal(sizeEffect(4, 7, 3, true).mode, 'advantage')
  assert.equal(sizeEffect(4, 6, 2, true).mode, 'advantage')
  assert.equal(sizeEffect(4, 8, 5, true).mode, 'normal')
  assert.equal(sizeEffect(1, 8, 0, true).mode, 'normal')
})

test('size combines with other reasons: they cancel one for one', () => {
  // A crawler attacking a much bigger, Held (Advantage) target still rolls with Advantage; a Shit-Faced one cancels.
  assert.equal(netMode([sizeEffect(4, 8, 4, true).mode, 'advantage']), 'advantage')
  assert.equal(netMode([sizeEffect(4, 8, 4, true).mode, 'disadvantage']), 'normal')
  // A Gargantuan mob swinging at a Medium crawler: Difficulty 5 lower, so the crawler's Evade is free.
  assert.deepEqual(targetDifficulty(15, [], [sizeEffect(8, 4, 4, true).mode]), { mode: 'disadvantage', toHit: 10 })
  // A Tiny mob attacking a Large crawler: Difficulty 5 higher; the mob's own Disadvantage cancels it.
  assert.deepEqual(targetDifficulty(15, [], [sizeEffect(1, 5, 4, true).mode]), { mode: 'advantage', toHit: 20 })
  assert.deepEqual(targetDifficulty(15, ['disadvantage'], [sizeEffect(1, 5, 4, true).mode]), { mode: 'normal', toHit: 15 })
})

test('one damage roll adds the size bonus only when every target hit qualifies', () => {
  assert.equal(sharedSizeDamage([{ sizeDamage: 8 }]), 8)
  assert.equal(sharedSizeDamage([{ sizeDamage: 8 }, { sizeDamage: 8 }]), 8)
  assert.equal(sharedSizeDamage([{ sizeDamage: 8 }, { sizeDamage: 0 }]), 0)
  assert.equal(sharedSizeDamage([{}]), 0)
  assert.equal(sharedSizeDamage([]), 0)
})

test('the Size rule setting sits with the combat settings', () => {
  assert.ok(SETTING_GROUPS.find((group) => group.id === 'combat').keys.includes('sizeRuleThreshold'))
})
