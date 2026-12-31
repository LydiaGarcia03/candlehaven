<div align="center">

<img src="docs/icone/icon-192.png" alt="Candlehaven icon: a white candle with an amber flame" width="96" height="96">

# Candlehaven

**Your whole board game campaign in your pocket — without spoiling the story.**

Run the fights, level up the characters and keep track of the campaign on a phone,<br>
while the board, the miniatures and the surprises stay on the table.

[**Open the app →**](https://lydiagarcia03.github.io/candlehaven/)

![Status](https://img.shields.io/badge/status-in_development-f2b84b)
![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline_first-3d2c4c)
![Cost](https://img.shields.io/badge/running_cost-%240-2e7d32)
[![License](https://img.shields.io/badge/license-AGPL--3.0-8d7499)](LICENSE)

<br>

<img src="docs/app/capa.png" alt="Three Candlehaven screens: the campaign, with the scenario in progress, the characters and prosperity shown as candles; a fight, with the active character's health, the enemies and six candles for the elements; and a locked chest with a hold-to-open button" width="900">

<sub>Screens of the app, with made-up progress. The interface is in Brazilian Portuguese.</sub>

</div>

> **Status:** milestones 0 and 1 are done: the app is live, installs on a phone and works offline, and a single module guards the game data, with tests proving that nothing locked gets out. Milestone 2 (fights) is built and waiting for a full scenario played at the table before it is called done. Milestone 3 is done: campaigns, the unlocked scenarios, characters with their sheets, level ups, perks, hand cards, the item shop, the items taken into each scenario, the campaign chests, the end of a scenario with its rewards, and JSON backups. Milestone 4 is done: a campaign can be shared by link or QR code, changes reach the other phones live, friends can follow read-only or play along from their own phones, undo takes back only your own last tap, and a scenario ends when everyone with the app open agrees. Milestone 5 is done: a searchable quick reference of the general rules, which also opens over a fight and starts with what applies at that moment. Milestone 6 is done: conditions show as the game's symbols, and the character sheet, with the hand cards drawn like the printed ones, opens over a fight, and each enemy tile takes or gives back health with one tap on its sides. The character sheet also keeps track of the attack modifier deck, worked out from the marked perks. Milestone 7 is done: city and road events, donations, class boxes and envelopes, each revealed only once it is opened at the table, and characters who retire and leave something to the next one. This page describes what is being built, and the roadmap at the end shows what already exists.

---

## 🎲 What is Gloomhaven?

[Gloomhaven](https://en.wikipedia.org/wiki/Gloomhaven) is a cooperative board game in which a group of mercenaries plays a story over dozens of sessions. Characters gain levels and retire, the city grows, and sealed boxes and envelopes are opened along the way.

That makes for a lot of bookkeeping. A single fight tracks the health and conditions of every hero and enemy, the turn order and six magical elements that fade each round. Between fights there is experience, gold, items and the choices that unlock what comes next.

Candlehaven replaces the pen and paper. The hard part is that **the app has to know the entire game and never give away what the players haven't discovered yet.**

> The name is *candle* + *haven*: a lit refuge, as opposed to the gloom.

## ✨ What it's being built to do

<table>
<tr>
<td width="50%" valign="top">

### ⚔️ Fights in one tap
Health, conditions, turn order, experience and coins, always one tap away. Pick the scenario and the enemies come filled in for the party's level and size. Every change is saved at once and can be undone.

### 🔒 No spoilers, by design
A chest shows only its number until someone opens it at the table. The same goes for scenarios, classes, items, events and envelopes: hold to reveal, and the reward goes straight into the campaign.

### 🕯️ Candles that mean something
A strong element is a tall lit candle, a fading one burns halfway down, and an inert one is a stub. Progress towards the next level of prosperity is a row of candles waiting to be lit.

</td>
<td width="50%" valign="top">

### 📜 The campaign remembers
Characters, items, gold, reputation, prosperity and unlocked scenarios, updated as each fight ends. Personal quests stay hidden from whoever is sitting next to you.

### 👥 Play together, or just watch
Share the campaign with a link or a QR code. A friend can follow it live, read-only, or join in and change it from their own phone.

### 📴 Offline-first
Installs on the phone and works without internet. Data lives on the device, with a JSON backup. Sharing is optional, and changes made offline are sent once the connection is back.

</td>
</tr>
</table>

<div align="center">
<table>
<tr>
<td align="center" valign="top" width="25%">
<img src="docs/app/personagem.png" alt="The character sheet: level and experience, health, hand size and gold, perks as candles, items and a hidden personal quest" width="200">
<br><sub><b>A character</b> — with a secret quest</sub>
</td>
<td align="center" valign="top" width="25%">
<img src="docs/app/regras.png" alt="The rules open over a fight: the Poison condition explained, noting who has it now, with related rules" width="200">
<br><sub><b>The rules</b> — aware of the current fight</sub>
</td>
<td align="center" valign="top" width="25%">
<img src="docs/app/acompanhando.png" alt="The live view for a friend: a green candle marked live, the turn order, the elements and a list of what just happened" width="200">
<br><sub><b>Following live</b> — from another phone</sub>
</td>
<td align="center" valign="top" width="25%">
<img src="docs/app/configuracoes.png" alt="The settings: a live preview, four fonts, three text sizes, four candle colors and backup" width="200">
<br><sub><b>Settings</b> — fonts, sizes and colors</sub>
</td>
</tr>
</table>
</div>

### And also

- 🚪 **Doors and chests** — each scenario lists its rooms, which doors can be opened now and what to open first to reach the others.
- 📖 **Rules at hand** — a quick reference, searchable from inside a fight, that starts with the conditions in play.
- 🎯 **One-off scenarios** — the game's casual mode: play a single scenario, with new heroes or your campaign characters, without touching the campaign.
- 🔤 **Readable for everyone** — four fonts, one of them designed for low vision, and three text sizes.
- ↩️ **Undo** — for the tap that hit the wrong enemy.

## 🧭 How it works

| Question | Decision | Why |
| --- | --- | --- |
| How are spoilers kept out? | One module is the only door to the game data. For anything undiscovered it returns "locked" and an ID, nothing else | A screen can't leak what it never received. A lint rule blocks other imports, and tests will cover every kind of content |
| Where does the data live? | IndexedDB on the device, as the single source of truth | It has to work at a table with no signal, and closing the app mid-fight can't lose anything |
| How do phones stay in sync? | Local write first, then a queue to Firestore. Health and gold travel as differences, not totals | Two people tapping at the same time don't overwrite each other |
| Who can see a shared campaign? | Random invite links, roles (owner, player, viewer) and database security rules, with no sign-up | Joining takes seconds, and access can be revoked |
| When does it update? | Only when the user accepts | Nobody wants a new version in the middle of a fight |

**No account to create and no server to run.** Personal quests never leave the device, and shared campaigns carry only progress and IDs, not game content.

## 🛠️ Tech stack

- [Vite](https://vite.dev/) + [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) — styling, with the design tokens as CSS variables
- [Dexie](https://dexie.org/) — local storage (IndexedDB)
- [Zod](https://zod.dev/) — validation of backups and game data
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) — installable, offline-ready app
- [Firebase](https://firebase.google.com/) (Firestore and anonymous sign-in) — optional live sharing, loaded only when used
- [Vitest](https://vitest.dev/) + Testing Library — tests for the rules, the spoiler lock and the components
- GitHub Pages + GitHub Actions — hosting and deployment

## 📐 Design and documentation

The project was specified before the first line of code. The documents are in Portuguese:

- [`CLAUDE.md`](CLAUDE.md) — scope, architecture, data model and roadmap
- [`docs/design.md`](docs/design.md) — colors, typography, components and the behavior of each screen
- [`docs/regras.md`](docs/regras.md) — the game rules the app implements, and the glossary
- [`docs/compartilhamento.md`](docs/compartilhamento.md) — invites, security rules and sync

## 🚀 Getting started

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev       # development server
npm run check     # lint, tests, type check and production build: must pass before any change is done
npm run test:rules # Firestore security rules on the local emulator (needs Java 25+)
npm run build     # production build in dist/
npm run preview   # serves dist/ locally, with the service worker
```

Every push to `main` runs `npm run check` on GitHub Actions and publishes `dist/` to GitHub Pages.

The generated game data in `src/data/gh/` is committed, so the steps above are all you need. To regenerate it, clone the pinned commit of Gloomhaven Secretariat next to this repository and run the importer, which validates every file and every cross-reference and stops on any error:

```bash
git clone --filter=blob:none --no-checkout --sparse https://github.com/Lurkars/gloomhavensecretariat.git ../gloomhavensecretariat
git -C ../gloomhavensecretariat sparse-checkout set data/gh
git -C ../gloomhavensecretariat checkout 6806ccf9647efa49871504e159c3a1a54d007bd2
npm run import-data -- ../gloomhavensecretariat
```

Besides the fights and the campaign described in the status above, the app has the settings (font, text size, candle color, screen and vibration preferences, applied live and stored on the device), an *About* page with the credits, and a component showcase under *Configurações → Vitrine de componentes*.

## 💸 Keeping it free

Candlehaven is designed to run at **zero cost**:

- **Hosting** — GitHub Pages (free for public repositories).
- **Live sharing** — Firestore's free tier, with taps grouped to save writes. No card on file.
- **Everything else** — runs on the phone.

## 🗺️ Roadmap

- [x] **Design & specification** — visual identity, screens, rules, architecture
- [x] **0. Foundation** — project setup, theme and settings, installable PWA, automatic deployment
- [x] **1. Game data & spoiler lock** — data import, the single door to it and its tests
- [ ] **2. Fights** — a full scenario without paper *(built; waiting for a full game at the table)*
- [x] **3. Campaign & characters** — character sheets, shop, unlocked scenarios, scenario rewards, backup
- [x] **4. Sharing** — invites, live view, playing together
- [x] **5. Quick rules** — searchable reference, also over a fight
- [x] **6. Sheet & cards in the fight** — condition symbols, character sheet, hand cards, one-tap damage, and each character's modifier deck on the sheet
- [x] **7. City & road** — events, donations, envelopes, retirement
- [ ] **8. Polish** — whatever gets in the way during real sessions
- [ ] **9. Large screens** — layouts that use the width of tablets and desktops, keeping the phone layout as it is

## 📜 License and credits

The code is licensed under the [GNU AGPL v3](LICENSE): you may use, study and change it, and if you distribute or host a modified version, you must share its source under the same license. The license does not cover Gloomhaven content.

Candlehaven is an unofficial, non-commercial fan project, not affiliated with or endorsed by Cephalofair Games. Gloomhaven and all related properties, images and text are owned by [Cephalofair Games](https://cephalofair.com/). All rights reserved. You need the board game to play.

Game data comes from [Gloomhaven Secretariat](https://github.com/Lurkars/gloomhavensecretariat), a community project. Full credits are in [`NOTICE.md`](NOTICE.md).

<div align="center">
<br>
<sub>A personal project, built with the help of <a href="https://claude.ai">Claude</a>. 🕯️</sub>
</div>
