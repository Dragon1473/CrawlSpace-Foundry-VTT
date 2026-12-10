import { test } from 'node:test'
import assert from 'node:assert/strict'
import { liftingLimit, mobPenalized, tomeRank } from '../src/rules/crb-rules.ts'
import { mobDifficulty, targetDifficulty } from '../src/rules/mob-advantage.ts'
import { DEBUFFS } from '../src/rules/debuffs.ts'

test('C7: the lifting limit is Strength × 15 lb', () => {
  assert.equal(liftingLimit(10), 150)
  assert.equal(liftingLimit('7'), 105)
  assert.equal(liftingLimit(undefined), 0)
})

test('C8: a tome of unknown Rank is 1d6 − 1, at least 1', () => {
  assert.equal(tomeRank(1), 1)
  assert.equal(tomeRank(2), 1)
  assert.equal(tomeRank(6), 5)
})

test('C9: a Mob\'s debuff penalties lower its Difficulties; bonuses never raise them', () => {
  assert.equal(mobPenalized(15, -2), 13)
  assert.equal(mobPenalized(15, -7), 8)
  assert.equal(mobPenalized(15, 3), 15)
  assert.equal(mobPenalized(null, -2), null)
  // With Disadvantage on top: −5 more, and the target's free Evade comes from the Disadvantaged mode.
  assert.equal(mobDifficulty(mobPenalized(15, -2), 'disadvantage'), 8)
  assert.deepEqual(targetDifficulty(mobPenalized(15, -1), ['disadvantage'], []), { mode: 'disadvantage', toHit: 9 })
})

test('C9: every standard debuff that gives Disadvantage on Attacks does it through the attackMode roll mode', () => {
  // Mobs read attackMode changes (rules/mob-advantage.ts): −5 to-hit and the free Evade follow from it.
  const attackers = DEBUFFS.filter((debuff) => /attacks? .*with disadvantage|all your checks with disadvantage/i.test(debuff.effect))
  assert.ok(attackers.length > 0)
  for (const debuff of attackers)
    assert.ok(
      (debuff.changes ?? []).some((change) => change.key.startsWith('attackMode:') && change.value === 'disadvantage'),
      `${debuff.name} should carry an attack Disadvantage`,
    )
  // Every −X check penalty is a negative number, so it lowers a Mob's Difficulty.
  for (const debuff of DEBUFFS.filter((entry) => entry.checkPenalty)) assert.ok(debuff.checkPenalty < 0, debuff.name)
})
