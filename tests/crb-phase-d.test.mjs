import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyDamageResponses } from '../src/rules/core.ts'
import { rankBenefitCap } from '../src/rules/crb-rules.ts'
import { DEBUFFS } from '../src/rules/debuffs.ts'

const portion = (result, type) => result.portions.find((entry) => entry.damageType === type).damage

test('D10: the odd point of split damage goes to the type that hurts most', () => {
  // Plain split: the first type gets it.
  const plain = applyDamageResponses(7, ['Fire', 'Cold'], [])
  assert.equal(portion(plain, 'fire'), 4)
  assert.equal(portion(plain, 'cold'), 3)
  // Vulnerable to Cold: the odd point goes there and doubles.
  const vulnerable = applyDamageResponses(7, ['Fire', 'Cold'], [{ damageType: 'Cold', response: 'Vulnerability' }])
  assert.equal(portion(vulnerable, 'cold'), 8)
  assert.equal(vulnerable.damage, 11)
  // Resistant to Fire: the odd point avoids it.
  const resisted = applyDamageResponses(7, ['Fire', 'Cold'], [{ damageType: 'Fire', response: 'Resistance' }])
  assert.equal(portion(resisted, 'cold'), 4)
  assert.equal(portion(resisted, 'fire'), 1)
  // Immune to one: the point goes to the other.
  assert.equal(applyDamageResponses(5, ['Fire', 'Cold'], [{ damageType: 'Fire', response: 'Immunity' }]).damage, 3)
  // A single type is unchanged.
  assert.equal(applyDamageResponses(7, ['Fire'], []).damage, 7)
})

test('D9: Ranks past 15 are kept but work only from the Sixth Floor', () => {
  assert.equal(rankBenefitCap(20, 5), 15)
  assert.equal(rankBenefitCap(20, 6), 20)
  assert.equal(rankBenefitCap(15, 1), 15)
  assert.equal(rankBenefitCap(1, 1), 1)
})

test('D7: Fatigued stacks', () => {
  assert.equal(DEBUFFS.find((debuff) => debuff.id === 'fatigued').stackable, true)
})
