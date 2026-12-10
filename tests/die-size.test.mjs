import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actorDieFormula, dieChangeFor, parseDieChange, resizeDie, resizeFormula } from '../src/rules/die-size.ts'

test('a Die Size value sets a size or steps up and down', () => {
  assert.deepEqual(parseDieChange('d8'), { set: 8 })
  assert.deepEqual(parseDieChange(' D12 '), { set: 12 })
  assert.deepEqual(parseDieChange('1d10'), { set: 10 })
  assert.deepEqual(parseDieChange('+1'), { step: 1 })
  assert.deepEqual(parseDieChange('-2'), { step: -2 })
  assert.deepEqual(parseDieChange(2), { step: 2 })
  assert.equal(parseDieChange('0'), null)
  assert.equal(parseDieChange('big'), null)
  assert.equal(parseDieChange('d1'), null)
})

test('dice move along the ladder and stop at its ends', () => {
  assert.equal(resizeDie(6, { set: null, step: 1 }), 8)
  assert.equal(resizeDie(6, { set: null, step: -2 }), 2)
  assert.equal(resizeDie(12, { set: null, step: 3 }), 20)
  assert.equal(resizeDie(4, { set: null, step: -5 }), 2)
  assert.equal(resizeDie(6, { set: 8, step: 0 }), 8)
  assert.equal(resizeDie(6, { set: 8, step: 1 }), 10)
  // Off the ladder: the next size on it, or unchanged with none that way.
  assert.equal(resizeDie(3, { set: null, step: 1 }), 4)
  assert.equal(resizeDie(3, { set: null, step: -1 }), 2)
  assert.equal(resizeDie(100, { set: null, step: 1 }), 100)
  assert.equal(resizeDie(100, { set: null, step: -1 }), 20)
})

test('every dice term in a formula changes; stats, tokens and words do not', () => {
  const up = { set: null, step: 1 }
  assert.equal(resizeFormula('2d6kh', up), '2d8kh')
  assert.equal(resizeFormula('1d6+STR', up), '1d8+STR')
  assert.equal(resizeFormula('d4 + 2d10 - 1', up), 'd6 + 2d12 - 1')
  assert.equal(resizeFormula('1d6[fire]+@floor', up), '1d8[fire]+@floor')
  assert.equal(resizeFormula('Shield2 + 1d6', up), 'Shield2 + 1d8')
  assert.equal(resizeFormula('1d6', { set: 8, step: 0 }), '1d8')
  assert.equal(resizeFormula('1d6', { set: null, step: 0 }), '1d6')
})

test('effects apply to the rolls their targets name, All to every roll', () => {
  const belt = [{ target: 'Intervene, Call a Play', value: 'd8', source: 'Utility Belt' }]
  assert.deepEqual(dieChangeFor(belt, ['Call a Play']), { set: 8, step: 0, sources: ['Utility Belt'] })
  assert.deepEqual(dieChangeFor(belt, ['Damage', 'Longsword']), { set: null, step: 0, sources: [] })
  const many = [
    { target: 'All', value: '-1', source: 'Cursed' },
    { target: 'Damage', value: 'd6' },
    { target: 'damage', value: 'd10' },
    { target: 'Longsword', value: '+2' },
  ]
  assert.deepEqual(dieChangeFor(many, ['Damage', 'Longsword']), { set: 10, step: 1, sources: ['Cursed'] })
  assert.deepEqual(dieChangeFor(many, ['Help']), { set: null, step: -1, sources: ['Cursed'] })
})

test("an actor's Die Size effects resize the formulas it rolls", () => {
  const actor = { system: { dieSizes: [{ target: 'Intervene, Call a Play', value: 'd8' }] } }
  assert.equal(actorDieFormula(actor, '1d6', ['Intervene']), '1d8')
  assert.equal(actorDieFormula(actor, '2d6kh', ['Call a Play']), '2d8kh')
  assert.equal(actorDieFormula(actor, '1d6', ['Help']), '1d6')
  assert.equal(actorDieFormula(null, '1d6', ['Help']), '1d6')
})

test('the Die Size rule reads and writes its change', async () => {
  const { ruleById, ruleTypeOf } = await import('../src/effects/rules.ts')
  const rule = ruleById('dieSize')
  const change = rule.write({ target: ' Intervene, Call a Play ', value: 'd8' })
  assert.deepEqual(change, { key: 'Intervene, Call a Play', type: 'crawlspace.dieSize', value: 'd8', phase: 'initial' })
  assert.equal(ruleTypeOf(change).id, 'dieSize')
  assert.deepEqual(rule.read(change), { target: 'Intervene, Call a Play', value: 'd8' })
  assert.deepEqual(rule.write({ target: '', value: '' }), { key: 'All', type: 'crawlspace.dieSize', value: '+1', phase: 'initial' })
})

test('"This item" points at the item the rule is on, so only rolls with that copy change', async () => {
  const { ownTargets, itemRollName } = await import('../src/rules/die-size.ts')
  assert.equal(ownTargets('This item', 'abc123'), 'item:abc123')
  assert.equal(ownTargets('this item, Intervene', 'abc123'), 'item:abc123, Intervene')
  assert.equal(ownTargets('This item', null), '')
  assert.equal(ownTargets('', 'abc123'), 'All')
  const entries = [{ target: ownTargets('This item', 'sword1'), value: '+1' }]
  assert.deepEqual(dieChangeFor(entries, ['Damage', 'Longsword', itemRollName('sword1')]).step, 1)
  // Another Longsword (a different item) is untouched, even with the same name.
  assert.deepEqual(dieChangeFor(entries, ['Damage', 'Longsword', itemRollName('sword2')]).step, 0)
})
