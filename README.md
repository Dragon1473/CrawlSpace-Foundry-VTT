# CrawlSpace for Foundry VTT — DanKoz Development Fork

![Foundry VTT](https://img.shields.io/badge/Foundry_VTT-V14-blue)
![Upstream Baseline](https://img.shields.io/badge/Upstream-v0.9.9.39-blue)
![Baseline Tests](https://img.shields.io/badge/Baseline_Tests-606_Passing-brightgreen)
![License](https://img.shields.io/badge/License-CrawlSpace_Community-blue)
![Status](https://img.shields.io/badge/Status-Development-orange)

An unofficial development fork of [Mythaell's CrawlSpace for Foundry VTT](https://github.com/mythaell/CrawlSpace-Foundry-VTT).

## About This Fork

As a member of the Dungeon Crawler Carl tabletop RPG community and a tech enthusiast with some coding background, I created this fork as a way to support my group's (seemingly eternal) Game Master from a technical standpoint.

My goal is to explore enhancements, improve gameplay automation, resolve bugs, and expand the functionality available to Game Masters and players, ultimately allowing our GM to spend less time managing the technical aspects of the game and more time running it.

This project also serves as a hands-on software development learning experience, emphasizing test-driven development, regression testing, version control, and automated release management.

Where appropriate, improvements will be submitted to the original project for consideration and potential inclusion in future official releases.

## Current Development Status

| | |
|---|---|
| **Upstream Baseline** | v0.9.9.39 |
| **Compatibility** | Foundry VTT V14 |
| **Baseline Tests** | 606 passing |
| **TypeScript Validation** | Passed |
| **Production Build** | Passed |
| **Live Gameplay Validation** | Pending |

## Development History

The original experimental release, v0.9.8.49.2, explored improvements to inherent attack spell resolution and condition stack reduction.

Both areas have since received implementations in the upstream project. Development has therefore transitioned to the newer upstream baseline rather than maintaining redundant implementations.

| Enhancement | Status |
|---|---|
| Inherent Attack Spell resolution | Superseded by upstream |
| Reduce Condition Rule Element | Superseded by upstream, pending behavioral validation |
| Granted inherent spell descriptions | Planned |
| Embedded inherent spell drag-and-drop | Planned |
| Granted inherent spell hotlist integration | Planned |
| Grinding progress viewer and GM editor | Planned |

## Installation and Distribution

Users should install CrawlSpace through the [official upstream releases](https://github.com/mythaell/CrawlSpace-Foundry-VTT/releases).

Beginning with upstream v0.9.9.37, CrawlSpace is distributed under the CrawlSpace Community License. Future distribution of modified builds is subject to that license and any required permission from the original developer.

Earlier experimental releases are retained as historical development work under their applicable licensing terms.

## Repository Structure

| Branch | Purpose |
|---|---|
| `fork-home` | Public-facing fork documentation |
| `main` | Clean upstream mirror |
| `development` | Development foundation |
| `fix/*` | Independent bug fixes |
| `feature/*` | Independent enhancements |
| `release/*` | Historical experimental releases |
| `archive/*` | Preserved historical branch references |
| `sync/*` | Upstream synchronization branches |

## Local Development

The current development baseline has been validated using Node.js 24 and npm 11.

Upstream's release workflow uses Node.js 22.

    npm ci
    npm test
    npm run typecheck
    npm run build

## Acknowledgments

Full credit for the original CrawlSpace system belongs to Mythaell and the contributing CrawlSpace community.

This fork is intended to support the continued development of the system through independent testing, experimentation, and upstream contributions.

---

# Original Project Documentation


# CrawlSpace for Foundry VTT

A game system for **Foundry Virtual Tabletop V14** that plays CrawlSpace. It covers:

- health and shield slots;
- ranked skills and spells;
- typed damage with resistances;
- stacking debuffs;
- five-phase Mob/Crawler combat.

It also has the CrawlSpace app's party tools: crawler frames, upkeep and advancement, time and countdowns, grinding, awards, loot boxes and a character builder.

**Documentation is in the [wiki](https://github.com/mythaell/CrawlSpace-Foundry-VTT/wiki).**

## Install

In Foundry's setup screen:

1. Open **Game Systems** and choose **Install System**.
2. Paste this manifest URL and click **Install**:

```
https://github.com/mythaell/CrawlSpace-Foundry-VTT/releases/latest/download/system.json
```

Foundry checks the same URL for updates. Hosts that install systems from a manifest URL (Forge, Molten and others) work the same way. See [Installing](https://github.com/mythaell/CrawlSpace-Foundry-VTT/wiki/Installing).

The system ships with homebrew skills, spells and items, plus Actions and Interrupt Actions compendiums. Published book content is not included. Import your own from the CrawlSpace app instead: see [Importing from CrawlSpace](https://github.com/mythaell/CrawlSpace-Foundry-VTT/wiki/Importing-from-CrawlSpace).

## Features

- **Crawler sheet:**
  - health slots, shield slots and mana;
  - enhanced stats;
  - skills and spells with rank caps, cooldowns and advancement marks;
  - an Attacks table built from weapons, unarmed skills and attack spells;
  - hotlist, Actions and Interrupt Actions;
  - a paper doll for equipment;
  - pets, mounts and minions.
- **Mob, boss and NPC sheets:** stat budgets, attacks with areas and on-hit debuffs, and NPCs that borrow a mob's stat block.
- **Combat:** Foundry's tracker stepping through Mob Declaration, Crawler Reaction, Mob Resolution, Crawler Action and Clean Up. Mobs declare attacks; crawlers answer with Evade, Tank, Shield Block or Blade Clap.
- **Damage:** chat-card Apply, Heal and Undo. Damage passes through shields, Shield Block, DR, resistances and immunities.
- **Effects:** Active Effects edited through rule elements:
  - stat, rank, health, mana and DR bonuses;
  - resistances and immunities;
  - advantage and disadvantage;
  - triggers on hits, misses, crits and Clean Up;
  - auras, light and raised minions.
- **GM tools:**
  - party membership and crawler frames;
  - Party Upkeep (rests, safe-room, session and floor advancement, level up, stat points);
  - Time & Timers with the floor-collapse countdown;
  - grinding;
  - Crawler Awards;
  - loot boxes, auto-loot and the item generator;
  - grid calibration from a printed map.
- **Import:** CrawlSpace character, party and account exports. Importing again updates what was imported before.
- **Macros:** drag items, attacks and actions to the hotbar, or script with `game.crawlspace`.

## Development

```bash
npm install
npm run build
npm test
```

See [Development](https://github.com/mythaell/CrawlSpace-Foundry-VTT/wiki/Development) for packs, linking into Foundry, and releasing.

## Credits

Homebrew content in the system comes from the community. Thank you to:

- **TallJustin** (Crawler #7641; Discord: justinthegiant2): the Personal Space system and its tables (the Personal Space Upgrades and Personal Space Tables compendiums).
- **diffendice & Dungeon Anarchists**: the Homebrew Skill Flow Chart the Skill Creator follows.
- **Chorus of Sanctuary**: the 1000 Hobbies roll tables ([pointmongo.com](https://pointmongo.com)) in the Hobby Tables compendium.
- The community **"Earth Hobbies"** sheet: the Earth Hobbies (80) table.

Each homebrew addition can be turned off in the system settings (the Homebrew group).

## License

CrawlSpace is under the [CrawlSpace Community License](LICENSE), a free-use, source-available license:

- **Free to use** for yourself, your group and your community, including Game Masters who run paid games.
- **Change it for your own use**, and send contributions to this repository.
- **Not allowed without permission:** redistributing it outside the official releases, using it in a commercial product or service, or selling or sharing modified versions.
- **Commercial use** needs a separate license: open an issue in this repository to ask.

It covers the whole codebase. A few outside contributions keep their [MIT notice](LICENSE-MIT). The Quantico fonts are under the SIL Open Font License ([assets/fonts/OFL.txt](assets/fonts/OFL.txt)).
