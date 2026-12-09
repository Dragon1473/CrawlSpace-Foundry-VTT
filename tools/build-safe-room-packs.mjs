/**
 * The safe room roll tables (homebrew, our own lists): Bopca Protector names and the fast-food restaurants safe rooms
 * copy. From src/rules/safe-room-lists.ts → packs-src/safe-room-tables/*.json (committed) → packs/safe-room-tables.
 *
 *   npm run packs:saferooms
 *
 * A Bopca merchant (apps/shop.ts) finds these by their `crawlspace.safeRoom` flag: 'bopcaNames' or 'restaurants'.
 */
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, compile, keyify, stamp, writeSource } from './lib.mjs'
import { stableId } from '../src/import/convert.ts'
import { BOPCA_NAMES, SAFE_ROOM_RESTAURANTS } from '../src/rules/safe-room-lists.ts'

const PACK = 'safe-room-tables'
const SRC = path.join(ROOT, 'packs-src', PACK)
const OUT = path.join(ROOT, 'packs', PACK)
if (fs.existsSync(OUT)) {
  try {
    fs.renameSync(OUT, `${OUT}.closed-check`)
    fs.renameSync(`${OUT}.closed-check`, OUT)
  } catch {
    throw new Error(`Foundry has ${PACK} open. Close the world using it and run this again. Nothing was changed.`)
  }
}
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'system.json'), 'utf8')).version

const table = (name, img, kind, description, rows) =>
  keyify(
    stamp(
      {
        _id: stableId(`${PACK}/${name}`),
        name,
        img,
        description,
        formula: `1d${rows.length}`,
        replacement: true,
        displayRoll: true,
        results: rows.map((row, index) => ({
          _id: stableId(`${PACK}/${name}/${index}`),
          type: 'text',
          name: row.name,
          img,
          description: row.description,
          range: [index + 1, index + 1],
          weight: 1,
          flags: { crawlspace: row.flags },
        })),
        flags: { crawlspace: { safeRoom: kind } },
      },
      version,
    ),
    'tables',
  )

const tables = [
  table(
    'Bopca Names',
    'icons/environment/people/commoner.webp',
    'bopcaNames',
    '<p>Two hundred and fifty names for Bopca Protectors, the surly keepers of full-service safe rooms: 125 male, 125 female. A Bopca merchant rolls one with the dice button beside its name in Merchant settings.</p>',
    BOPCA_NAMES.map(([name, gender]) => ({ name, description: gender === 'male' ? 'Male' : 'Female', flags: { gender } })),
  ),
  table(
    'Safe Room Restaurants',
    'icons/environment/settlement/tavern.webp',
    'restaurants',
    '<p>Two hundred and fifty fast-food restaurants from around the world, each with its food and a few words of vibe, for the restaurant a safe room copies. A Bopca merchant rolls one in Merchant settings.</p>',
    SAFE_ROOM_RESTAURANTS.map(([name, food, vibe]) => ({ name, description: `${food}. ${vibe}.`, flags: { food, vibe } })),
  ),
]

writeSource(SRC, tables)
await compile(SRC, OUT)
console.log(`${PACK}: ${tables.length} tables (${BOPCA_NAMES.length} names, ${SAFE_ROOM_RESTAURANTS.length} restaurants)`)
