import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  appraisalPrice,
  buyPrice,
  categoryOf,
  dealsIn,
  haggleFor,
  haggleShift,
  lessonPrice,
  merchantPurse,
  merchantState,
  negotiatedToday,
  purseLeft,
  repairPrice,
  repairSteps,
  sellOffer,
  SUCCESS_LEVELS,
} from '../src/rules/shop.ts'

test('specialty shops sell at list, general stores at triple', () => {
  assert.equal(buyPrice(500, 'specialty'), 500)
  assert.equal(buyPrice(500, 'general'), 1500)
})

test('haggling moves the price 10% a success level, capped at 30%, never under 70% of list', () => {
  assert.equal(haggleShift(SUCCESS_LEVELS['Success']), 0.1)
  assert.equal(haggleShift(SUCCESS_LEVELS['Critical Success']), 0.3)
  assert.equal(haggleShift(5), 0.3)
  assert.equal(haggleShift(SUCCESS_LEVELS['Critical Fail']), -0.2)
  assert.equal(buyPrice(500, 'specialty', 0.2), 400)
  assert.equal(buyPrice(500, 'specialty', 0.9), 350)
  assert.equal(buyPrice(500, 'specialty', -0.2), 600)
  assert.equal(buyPrice(500, 'general', 0.3), 1050)
})

test('merchants buy at half (specialty) or a third (general), plus the haggle', () => {
  assert.equal(sellOffer(500, 'specialty'), 250)
  assert.equal(sellOffer(500, 'general'), 166)
  assert.equal(sellOffer(500, 'specialty', 0.1), 275)
  assert.equal(sellOffer(500, 'specialty', -0.1), 225)
})

test('a purse is 500 × Floor² a day and refills on a new day', () => {
  assert.equal(merchantPurse(3), 4500)
  assert.equal(merchantPurse(0), 500)
  assert.equal(purseLeft({ day: 4, spent: 1000 }, 4, 3), 3500)
  assert.equal(purseLeft({ day: 3, spent: 1000 }, 4, 3), 4500)
  assert.equal(purseLeft({ day: 4, spent: 9000 }, 4, 3), 0)
})

test('items fall into shop categories', () => {
  assert.equal(categoryOf({ type: 'weapon' }), 'weapons')
  assert.equal(categoryOf({ type: 'equipment' }), 'armor')
  assert.equal(categoryOf({ type: 'consumable', name: 'Healing Potion', system: { consumableType: 'potion' } }), 'potions')
  assert.equal(categoryOf({ type: 'consumable', name: 'Spell Scroll', system: { consumableType: 'scroll' } }), 'magic')
  assert.equal(categoryOf({ type: 'consumable', name: 'Dynamite', system: { consumableType: 'explosives' } }), 'weapons')
  assert.equal(categoryOf({ type: 'consumable', name: 'Torches', system: { consumableType: 'other' } }), 'supplies')
  assert.equal(categoryOf({ type: 'craftingTable' }), 'crafting')
  assert.equal(dealsIn({ kind: 'general' }, 'magic'), true)
  assert.equal(dealsIn({ kind: 'specialty', categories: ['potions'] }, 'magic'), false)
})

test('services: lessons, repairs, appraisal', () => {
  assert.equal(lessonPrice(4), 400)
  assert.equal(repairSteps({ broken: true, drLost: 2 }), 3)
  assert.equal(repairPrice(500, 3), 150)
  assert.equal(repairPrice(5, 1), 1)
  assert.equal(repairPrice(500, 0), 0)
  assert.equal(appraisalPrice(3500), 175)
  assert.equal(appraisalPrice(0), 1)
})

test('merchant state reads its flag safely; one negotiation a day', () => {
  const state = merchantState({ enabled: true, kind: 'specialty', categories: ['potions', 'nope'], haggles: { a1: { shift: 0.2, day: 5 } } })
  assert.deepEqual(state.categories, ['potions'])
  assert.equal(state.services.repair, false)
  assert.equal(haggleFor(state, 'a1', 5), 0.2)
  assert.equal(haggleFor(state, 'a1', 6), 0)
  assert.equal(negotiatedToday(state, 'a1', 5), true)
  assert.equal(negotiatedToday(state, 'a2', 5), false)
  assert.equal(merchantState(null).kind, 'general')
})

import { askPrice, bopcaShift, bopcaSells, BOPCA_MENU, spaceRefusal } from '../src/rules/shop.ts'
import { BOPCA_NAMES, SAFE_ROOM_RESTAURANTS } from '../src/rules/safe-room-lists.ts'

test('a Bopca only haggles down: 10% a success level, at most 25%, never worse than list', () => {
  assert.equal(bopcaShift(SUCCESS_LEVELS['Success']), 0.1)
  assert.equal(bopcaShift(SUCCESS_LEVELS['Amazing Success']), 0.2)
  assert.equal(bopcaShift(SUCCESS_LEVELS['Critical Success']), 0.25)
  assert.equal(bopcaShift(SUCCESS_LEVELS['Critical Fail']), 0)
  const bopca = { bopca: true, kind: 'specialty' }
  assert.equal(askPrice(bopca, 50000, 0.25), 37500)
  assert.equal(askPrice(bopca, 99, 0.1), 89) // rounded down
  assert.equal(askPrice(bopca, 100, -0.3), 100)
  assert.equal(askPrice({ bopca: false, kind: 'general' }, 100, 0), 300)
})

test("a Bopca's haggle is read back uncapped by the ±30% rounding", () => {
  const state = merchantState({ enabled: true, bopca: true, haggles: { a: { shift: 0.25, day: 3 } } })
  assert.equal(haggleFor(state, 'a', 3), 0.25)
  assert.equal(haggleFor(merchantState({ bopca: true, haggles: { a: { shift: -0.2, day: 3 } } }), 'a', 3), 0)
})

test('the merchant purse can be a fixed amount a day', () => {
  assert.equal(merchantPurse(3), 4500)
  assert.equal(merchantPurse(3, 1000), 1000)
  assert.equal(purseLeft({ day: 2, spent: 400 }, 2, 3, 1000), 600)
  assert.equal(merchantState({ purseMax: 250.9 }).purseMax, 250)
})

test('Personal Spaces from a Bopca: floor 4 on, a space first, Levels in order', () => {
  const space = { kind: 'level', floor: 4, spaceLevel: 1, price: 50000 }
  const level3 = { kind: 'level', floor: 4, spaceLevel: 3, price: 250000 }
  const upgrade = { kind: 'upgrade', floor: 6, spaceLevel: 0, price: 350000 }
  assert.equal(spaceRefusal(space, 3, 0), 'Floor')
  assert.equal(spaceRefusal(space, 4, 0), '')
  assert.equal(spaceRefusal(space, 4, 1), 'HaveSpace')
  assert.equal(spaceRefusal(level3, 5, 0), 'NeedSpace')
  assert.equal(spaceRefusal(level3, 5, 1), 'LevelOrder')
  assert.equal(spaceRefusal(level3, 5, 2), '')
  assert.equal(spaceRefusal(level3, 5, 3), 'HaveLevel')
  assert.equal(spaceRefusal(upgrade, 5, 2), 'Floor')
  assert.equal(spaceRefusal(upgrade, 6, 0), 'NeedSpace')
  assert.equal(spaceRefusal(upgrade, 6, 1), '')
  assert.equal(bopcaSells({ kind: 'guild', price: 500000 }), false)
  assert.equal(bopcaSells({ kind: 'coupon', price: 0 }), false)
  assert.equal(bopcaSells({ kind: 'attachment', price: 50000 }), true)
  assert.ok(BOPCA_MENU.every(([name, gold]) => name && gold > 0))
})

test('safe room tables: 250 Bopca names (125 each) and 250 restaurants with food and a short vibe', () => {
  assert.equal(BOPCA_NAMES.length, 250)
  assert.equal(BOPCA_NAMES.filter(([, gender]) => gender === 'male').length, 125)
  assert.equal(new Set(BOPCA_NAMES.map(([name]) => name)).size, 250)
  assert.equal(SAFE_ROOM_RESTAURANTS.length, 250)
  assert.equal(new Set(SAFE_ROOM_RESTAURANTS.map(([name]) => name)).size, 250)
  for (const [name, food, vibe] of SAFE_ROOM_RESTAURANTS) {
    assert.ok(name && food, name)
    const words = vibe.split(/\s+/).filter(Boolean).length
    assert.ok(words >= 1 && words <= 5, `${name}: ${vibe}`)
  }
})

import { BOPCA_MENUS, menuKind } from '../src/rules/bopca-menus.ts'

test('Bopca menus follow the restaurant food', () => {
  assert.equal(menuKind('Conveyor-belt sushi'), 'sushi')
  assert.equal(menuKind('Gyudon beef bowls'), 'japanese')
  assert.equal(menuKind('Korean fried chicken'), 'korean')
  assert.equal(menuKind('Flame-grilled burgers'), 'burgers')
  assert.equal(menuKind('Phở'), 'noodles')
  assert.equal(menuKind(''), 'burgers')
  for (const menu of Object.values(BOPCA_MENUS)) assert.ok(menu.length >= 6 && menu.every(([name, gold, img]) => name && gold > 0 && img.startsWith('icons/')))
  const unmatched = SAFE_ROOM_RESTAURANTS.filter(([, food]) => menuKind(food) === 'plates')
  assert.ok(unmatched.length <= 5, unmatched.map(([name]) => name).join(', '))
})
