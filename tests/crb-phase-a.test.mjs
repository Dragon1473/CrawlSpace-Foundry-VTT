import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applySlotDamage, attackOutcome } from '../src/rules/core.ts'
import {
  escalatedInjury,
  evadeEarnsEdge,
  evadeFailDamage,
  evadeFailTier,
  fatalDebuffDifficulty,
  injuriesOwed,
  injuryAfterCombat,
  wouldDropToZero,
} from '../src/rules/crb-rules.ts'

const slots = Array(10).fill(4)

test('A1: debuff damage bypasses DR but still meets resistances and immunities', () => {
  // 13 Fire against DR 5: normally 8 reaches health (2 slots); ignoring DR, 13 (3 slots).
  assert.equal(applySlotDamage(13, [], 0, 5, slots, { damageTypes: ['Fire'] }).slotsLost, 2)
  const dot = applySlotDamage(13, [], 0, 5, slots, { damageTypes: ['Fire'], ignoreDr: true })
  assert.equal(dot.slotsLost, 3)
  assert.equal(dot.drBlockedDamage, 0)
  // Resistance still halves it (13 → 6, one slot), immunity still zeroes it.
  const responses = [{ damageType: 'Fire', response: 'Resistance' }]
  assert.equal(applySlotDamage(13, [], 0, 5, slots, { damageTypes: ['Fire'], ignoreDr: true, responses }).slotsLost, 1)
  assert.equal(applySlotDamage(13, [], 0, 5, slots, { damageTypes: ['Fire'], ignoreDr: true, responses: [{ damageType: 'Fire', response: 'Immunity' }] }).slotsLost, 0)
})

test('A2: a Major Fail Evade adds the Floor, a Critical Fail doubles the damage', () => {
  assert.equal(evadeFailTier(attackOutcome(5, 16, 4)), 'major') // fails by 11
  assert.equal(evadeFailTier(attackOutcome(14, 16, 12)), null) // a Near Miss is a plain Fail
  assert.equal(evadeFailTier(attackOutcome(30, 16, 1)), 'critical') // a Natural 1 whatever the total
  assert.equal(evadeFailTier('Major Fail'), 'major')
  assert.deepEqual(evadeFailDamage('major', 4), { bonus: 4, multiplier: 1 })
  assert.deepEqual(evadeFailDamage('critical', 4), { bonus: 0, multiplier: 2 })
  assert.deepEqual(evadeFailDamage(null, 4), { bonus: 0, multiplier: 1 })
})

test('A2: failed Evades leave Minor or Major Injuries after combat, per crawler', () => {
  assert.equal(injuryAfterCombat('major'), 'minor-injury')
  assert.equal(injuryAfterCombat('critical'), 'major-injury')
  const owed = injuriesOwed([
    { targets: [{ actorUuid: 'A', name: 'Ann', response: { failTier: 'major' } }, { actorUuid: 'B', name: 'Bo', response: {} }] },
    { targets: [{ actorUuid: 'A', name: 'Ann', response: { failTier: 'critical' } }, { actorUuid: 'B', name: 'Bo' }] },
  ])
  assert.deepEqual([...owed.keys()], ['A'])
  assert.deepEqual(owed.get('A').injuries, ['minor-injury', 'major-injury'])
})

test('A3: an Amazing or Critical Evade earns Advantage on the next Attack against the mob', () => {
  assert.equal(evadeEarnsEdge(attackOutcome(26, 16, 15)), true) // succeeds by 10
  assert.equal(evadeEarnsEdge(attackOutcome(10, 16, 20)), true) // Natural 20
  assert.equal(evadeEarnsEdge(attackOutcome(20, 16, 14)), false)
})

test('A4: a second Minor or Major Injury becomes Long-Term; other debuffs do not escalate', () => {
  assert.equal(escalatedInjury('minor-injury'), 'long-term-minor-injury')
  assert.equal(escalatedInjury('major-injury'), 'long-term-major-injury')
  assert.equal(escalatedInjury('long-term-minor-injury'), null)
  assert.equal(escalatedInjury('burned'), null)
})

test('A6: the fatal debuff save is a Con check against 10 + Floor, only when the damage reaches 0%', () => {
  assert.equal(fatalDebuffDifficulty(4), 14)
  // Health runs 10–110 with 10 as 0%: from 30, two slots drop to 10 (Dying); one slot does not.
  assert.equal(wouldDropToZero(30, 2), true)
  assert.equal(wouldDropToZero(30, 1), false)
  // Already at 0% (Dying) is the Dying countdown's business, not the save's.
  assert.equal(wouldDropToZero(10, 1), false)
})
