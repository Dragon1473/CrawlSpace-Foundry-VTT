import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addFavorUse, combatFavorAward, extraActionBlock, isChosenHuman, levelUpFavor, parseAiFavor, rerollBlock, usageCounts } from '../src/rules/ai-favor.ts'

test('parseAiFavor reads the book and homebrew wordings', () => {
  assert.deepEqual(parseAiFavor('Range: 10 feet AI Favor: 1 Limitations: Requires two hands.'), { value: 1, noDamageEffect: false })
  assert.deepEqual(parseAiFavor('Base Damage: 1d2 + Int Bludgeoning\nAI Favor: 2'), { value: 2, noDamageEffect: false })
  assert.deepEqual(parseAiFavor('AI Favor: 2 (only if no Damage Effect is used) Base Damage: 1d2'), { value: 2, noDamageEffect: true })
  assert.deepEqual(parseAiFavor('', '<p>Attack against Evade. AI Favor 1.</p>'), { value: 1, noDamageEffect: false })
  assert.deepEqual(parseAiFavor('<p>May use Bone Rattle. AI Favor 1 without a damage-effect skill.</p>'), { value: 1, noDamageEffect: true })
  assert.deepEqual(parseAiFavor('May use Hammer Palm. AI Favor 2 when attacking without a damage-effect skill.'), { value: 2, noDamageEffect: true })
  assert.deepEqual(parseAiFavor('No favor here.', null), { value: 0, noDamageEffect: false })
})

test('usageCounts: rated items count unless a Damage Effect spoils them', () => {
  assert.equal(usageCounts({ value: 2, noDamageEffect: false }, true), true)
  assert.equal(usageCounts({ value: 1, noDamageEffect: true }, true), false)
  assert.equal(usageCounts({ value: 1, noDamageEffect: true }, false), true)
  assert.equal(usageCounts({ value: 0 }, false), false)
  assert.equal(usageCounts(undefined, false), false)
})

test('addFavorUse counts each round once', () => {
  let uses = addFavorUse({}, 'spell:dirt-clod', { name: 'Dirt Clod', favor: 2 }, 1)
  uses = addFavorUse(uses, 'spell:dirt-clod', { name: 'Dirt Clod', favor: 2 }, 1)
  uses = addFavorUse(uses, 'spell:dirt-clod', { name: 'Dirt Clod', favor: 2 }, 3)
  assert.deepEqual(uses['spell:dirt-clod'].rounds, [1, 3])
})

test('combatFavorAward: more than half the rounds, at least three rounds', () => {
  const clod = { 'spell:dirt-clod': { name: 'Dirt Clod', favor: 2, rounds: [1, 3] } }
  assert.deepEqual(combatFavorAward(clod, 3), { key: 'spell:dirt-clod', name: 'Dirt Clod', favor: 2, roundsUsed: 2, rounds: 3 })
  assert.equal(combatFavorAward(clod, 4), null, 'half of the rounds is not a majority')
  assert.equal(combatFavorAward({ x: { name: 'X', favor: 1, rounds: [1, 2] } }, 2), null, 'two-round combats earn nothing')
  assert.equal(combatFavorAward({ x: { name: 'X', favor: 1, rounds: [1, 2] } }, 2, 1)?.favor, 1)
  assert.equal(combatFavorAward({ x: { name: 'X', favor: 1, rounds: [1, 2, 9] } }, 4), null, 'rounds past the end do not count')
  assert.equal(combatFavorAward(null, 5), null)
})

test('combatFavorAward: only the highest qualifying rating', () => {
  const uses = {
    dagger: { name: 'Dagger', favor: 1, rounds: [1, 2, 3] },
    clod: { name: 'Dirt Clod', favor: 2, rounds: [2, 3] },
    sling: { name: 'Slingshot', favor: 2, rounds: [1] },
  }
  assert.equal(combatFavorAward(uses, 3)?.name, 'Dirt Clod')
})

test('rerollBlock: never a Natural 1, once per roll, needs AI Favor', () => {
  assert.equal(rerollBlock({ natural: 12, favor: 1 }), null)
  assert.equal(rerollBlock({ natural: 1, favor: 3 }), 'natural1')
  assert.equal(rerollBlock({ natural: 12, favor: 0 }), 'noFavor')
  assert.equal(rerollBlock({ natural: 12, favor: 2, rerolled: true }), 'rerolled')
  assert.equal(rerollBlock({ natural: undefined, favor: 2 }), 'noD20')
})

test('extraActionBlock: once a round, needs AI Favor', () => {
  assert.equal(extraActionBlock({ favor: 1, boughtThisRound: 0 }), null)
  assert.equal(extraActionBlock({ favor: 0, boughtThisRound: 0 }), 'noFavor')
  assert.equal(extraActionBlock({ favor: 3, boughtThisRound: 1 }), 'bought')
})

test('isChosenHuman: the race picked on floor 3, not the starting human', () => {
  assert.equal(isChosenHuman({ raceItems: ['Human'], race: 'Human', floor: 3 }), true)
  assert.equal(isChosenHuman({ raceItems: [], race: 'Human', floor: 2 }), false)
  assert.equal(isChosenHuman({ raceItems: [], race: 'human', floor: 4 }), true)
  assert.equal(isChosenHuman({ raceItems: ['Bopca'], race: 'Bopca', floor: 5 }), false)
  assert.equal(levelUpFavor(4, 6), 2)
  assert.equal(levelUpFavor(6, 5), 0)
})
