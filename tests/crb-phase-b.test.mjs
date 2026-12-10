import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bossLevels,
  calledPlayUse,
  canIntervene,
  crawlerKillLevels,
  escalatingSteps,
  fallingDice,
  helpDie,
  isNearMiss,
  isStatSources,
  paceMode,
  parseDifficulties,
  partyCheckResult,
  potionTooSoon,
  tooManyExternalBuffs,
  travelEnduranceChecks,
} from '../src/rules/crb-rules.ts'
import { DEBUFFS } from '../src/rules/debuffs.ts'

test('B1: a Fail by 1 or 2 is a Near Miss; Intervene helps failed non-Stat checks, never a Natural 1', () => {
  assert.equal(isNearMiss(14, 15), true)
  assert.equal(isNearMiss(13, 15), true)
  assert.equal(isNearMiss(12, 15), false)
  assert.equal(isNearMiss(15, 15), false)
  assert.equal(isNearMiss(14, 15, 1), false)
  assert.equal(isNearMiss(14, null), false)
  assert.equal(canIntervene({ success: false, natural: 7 }), true)
  assert.equal(canIntervene({ success: false, natural: 1 }), false)
  assert.equal(canIntervene({ success: false, natural: 7, statCheck: true }), false)
  assert.equal(canIntervene({ success: true, natural: 12 }), false)
  assert.equal(isStatSources(['CON', 'Constitution']), true)
  assert.equal(isStatSources(['Perception']), false)
})

test('B2: a Called Play goes to the damage when the Check succeeds without it', () => {
  assert.equal(calledPlayUse(18, 4, 15), 'check') // 14 alone falls short: the play counts on the check
  assert.equal(calledPlayUse(20, 4, 15), 'damage')
  assert.equal(calledPlayUse(17, 4, 15), 'check')
  assert.equal(calledPlayUse(12, 4, 30, 20), 'damage')
})

test('B3: Help is 1d6 with Ranks, 1d2 without', () => {
  assert.equal(helpDie(3), '1d6')
  assert.equal(helpDie(0), '1d2')
})

test('B6: Party Checks pass on half or more; Amazing lifts a failure, Major Fail drops a success', () => {
  const r = (outcome) => ({ name: 'x', outcome })
  assert.equal(partyCheckResult([r('Hit'), r('Miss'), r('Miss'), r('Hit')]).success, true)
  assert.equal(partyCheckResult([r('Hit'), r('Miss'), r('Miss')]).success, false)
  // An Amazing success turns one failure around: 2 of 3.
  assert.equal(partyCheckResult([r('Amazing hit'), r('Miss'), r('Miss')]).successes, 2)
  // A Major Fail drags one success down.
  assert.deepEqual(partyCheckResult([r('Hit'), r('Hit'), r('Major miss')]).successes, 1)
  assert.equal(partyCheckResult([r('Hit'), r(null)]).complete, false)
  assert.deepEqual(parseDifficulties('22, 12; 17 17'), [12, 17, 22])
  assert.deepEqual(escalatingSteps(18, [12, 17, 22]), [12, 17])
  assert.deepEqual(escalatingSteps(30, [12, 17, 22], 1), [])
  assert.deepEqual(escalatingSteps(5, [12, 17], 20), [12, 17])
})

test('B5 / D3: a second potion the next round brings Potion Sickness, a 2-round Poisoned-style debuff', () => {
  assert.equal(potionTooSoon({ combat: 'c', round: 2 }, 'c', 3), true)
  assert.equal(potionTooSoon({ combat: 'c', round: 2 }, 'c', 2), true)
  assert.equal(potionTooSoon({ combat: 'c', round: 2 }, 'c', 4), false)
  assert.equal(potionTooSoon({ combat: 'old', round: 2 }, 'c', 3), false)
  assert.equal(potionTooSoon(null, 'c', 1), false)
  const sickness = DEBUFFS.find((debuff) => debuff.id === 'potion-sickness')
  assert.equal(sickness.durationSeconds, 20)
  assert.equal(sickness.stackable, false)
  assert.deepEqual(sickness.cleanup, { formula: '1d8+F', types: ['Poison'] })
})

test('B10: level awards for Bosses by tier and for crawler kills (1d6 ± the gap, 1 to 15)', () => {
  assert.equal(bossLevels('Neighborhood'), 1)
  assert.equal(bossLevels('Floor'), 6)
  assert.equal(crawlerKillLevels(4, 10, 20), 14)
  assert.equal(crawlerKillLevels(6, 10, 30), 15)
  assert.equal(crawlerKillLevels(3, 20, 10), 1)
  assert.equal(crawlerKillLevels(5, 12, 10), 3)
})

test('B11: more than three External Buffs is over the Rule of Three', () => {
  assert.equal(tooManyExternalBuffs(3), false)
  assert.equal(tooManyExternalBuffs(4), true)
})

test('B13: falling is 1d6 per 10 ft, at most 20d6', () => {
  assert.equal(fallingDice(5), 0)
  assert.equal(fallingDice(35), 3)
  assert.equal(fallingDice(500), 20)
})

test('B15: travel pace modes and Endurance checks past 10 hours', () => {
  assert.equal(paceMode('fast', ['Perception']), 'disadvantage')
  assert.equal(paceMode('slow', ['Survival']), 'advantage')
  assert.equal(paceMode('fast', ['Lockpicking']), null)
  assert.equal(paceMode('normal', ['Perception']), null)
  assert.equal(travelEnduranceChecks(8, 4), 1) // 12 h: one check at hour 12
  assert.equal(travelEnduranceChecks(10, 1), 0)
  assert.equal(travelEnduranceChecks(12, 4), 2) // 16 h: checks at 14 and 16
})
