import { test } from 'node:test'
import assert from 'node:assert/strict'
import { roundLabel, surpriseActions, surpriseRoundOf } from '../src/rules/surprise.ts'
import { actionTotal, movementPattern } from '../src/rules/action-economy.ts'

test('no Surprise Round: rounds read as they are', () => {
  assert.equal(surpriseRoundOf({}), 0)
  assert.equal(surpriseRoundOf(null), 0)
  assert.deepEqual(roundLabel(1, 0), { surprise: false, round: 1 })
  assert.deepEqual(roundLabel(3, 0), { surprise: false, round: 3 })
})

test('the Surprise Round reads as itself and the round after it is round 1', () => {
  const surprise = surpriseRoundOf({ surpriseRound: 1 })
  assert.equal(surprise, 1)
  assert.deepEqual(roundLabel(1, surprise), { surprise: true, round: 0 })
  assert.deepEqual(roundLabel(2, surprise), { surprise: false, round: 1 })
  assert.deepEqual(roundLabel(5, surprise), { surprise: false, round: 4 })
})

test('a junk Surprise Round flag counts as none', () => {
  assert.equal(surpriseRoundOf({ surpriseRound: 'x' }), 0)
  assert.equal(surpriseRoundOf({ surpriseRound: -2 }), 0)
  assert.equal(surpriseRoundOf({ surpriseRound: 1.7 }), 1)
})

test('in the Surprise Round crawlers have one Action and mobs none', () => {
  assert.equal(surpriseActions('crawler'), 1)
  assert.equal(surpriseActions('mob'), 0)
})

test("a crawler's Surprise Round is one Step and one Move", () => {
  const pattern = movementPattern({ base: surpriseActions('crawler'), used: [], step: 10, move: 20, actionPhase: true })
  assert.equal(pattern.left, 1)
  assert.equal(actionTotal(surpriseActions('crawler')), 1)
  assert.equal(actionTotal(surpriseActions('mob')), 0)
  assert.deepEqual(
    pattern.segments.map((segment) => [segment.kind, segment.start, segment.end]),
    [
      ['step', 0, 10],
      ['move', 10, 30],
    ],
  )
})
