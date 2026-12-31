# Notice

## The code

Candlehaven
Copyright (C) 2026 Lydia Garcia

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, version 3. It comes without any warranty. The full text is in [`LICENSE`](LICENSE).

The license covers what was made for this project: the source code, the documentation, the interface design and the icon. **It does not cover the Gloomhaven content described below.**

## Gloomhaven

Gloomhaven and all related properties, images and text are owned by [Cephalofair Games](https://cephalofair.com). All rights reserved.

Candlehaven is a personal, non-commercial fan project. It is not affiliated with, sponsored by or endorsed by Cephalofair Games, and nothing here grants permission to use their material. You need the board game to play.

If you represent a rights holder and want something changed or removed, please open an issue in this repository.

## Third-party material

Included in the app:

| Source | Use | License |
| --- | --- | --- |
| [Grenze Gotisch](https://fonts.google.com/specimen/Grenze+Gotisch), [Alegreya](https://fonts.google.com/specimen/Alegreya), [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans), [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible), bundled through the [Fontsource](https://fontsource.org) packages | Fonts | SIL Open Font License 1.1 |
| [Gloomhaven Secretariat](https://github.com/Lurkars/gloomhavensecretariat), folder `data/gh/` at commit `6806ccf9647efa49871504e159c3a1a54d007bd2` | Structured game data (classes, monsters, scenarios, items, chests, events, quests) and its Portuguese and English texts, converted by `scripts/import-data.mjs` into `src/data/gh/` | AGPL-3.0 for its source code; the game content belongs to Cephalofair Games |
| Gloomhaven scenario book, Portuguese edition | The goal of each scenario, one line each, typed in by hand in `src/data/goals.json` | All rights reserved: the content belongs to Cephalofair Games |
| [Creator Pack by Isaac Childres](https://boardgamegeek.com/thread/1733586/files-creation), taken from Gloomhaven Secretariat at the same commit, folder `src/assets/images/condition/` | The ten condition symbols and their colors, in `src/ui/condition-symbols.ts`. Changed: the diamond around each symbol was removed | CC BY-NC-SA 4.0 |
| Creator Pack by Isaac Childres, same source and commit, folder `src/assets/images/character/icons/` | The symbols of the classes, the six starting ones and those printed on the eleven closed boxes, in `src/ui/class-symbols.ts`. Changed: their colors were removed | CC BY-NC-SA 4.0 |
| Creator Pack by Isaac Childres, same source and commit, folder `src/assets/images/action/` | The symbols of the monster stats (move, attack, range, target, fly, shield, retaliate, pierce), in `src/ui/stat-symbols.ts`. Changed: their colors and the frame around pierce were removed | CC BY-NC-SA 4.0 |

Gloomhaven Secretariat builds on other community projects, credited in [its README](https://github.com/Lurkars/gloomhavensecretariat#copyright--license).
