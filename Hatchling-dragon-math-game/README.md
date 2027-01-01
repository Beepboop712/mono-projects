# Hatchling Dragon Math Game

The Hatchling is a 3D open-world math adventure for children aged 8 to 12. The player raises a baby dragon whose breath powers are the math tools: it splits and fuses logs to mend bridges with fractions, forges rows of crystals with factors and multiples, turns a beam of light through measured angles, grows and shrinks tile patterns with ratios and percent, levels a balance to solve equations, cuts and freezes floes of ice to work in decimals, and leaps along piers marked like number lines to add and subtract. There are seven isles, each with five dens, an Elder to wake, a village and a trader's stall, played at a math level from 1 to 5. Built with plain JavaScript, Three.js and the Web Audio API.

> Portfolio project and playable prototype. So far it has been checked in a desktop browser only: not on a real tablet, not in Safari, and nobody has judged the sound by ear.

**Play it:** https://beepboop712.github.io/mono-projects/Hatchling-dragon-math-game/hatchling-app/ . It works offline after the first visit and can be added to a tablet's home screen.

![A new game on Meadow Isle: the child and the hatchling beside the nest, a path leading inland past a trader's stall, with the name, the objective, the scales and the sparks along the top](docs/screenshot-isle.jpg)

![The first den, Halfway Crossing: a stone bridge with a hole in its deck, a log to split, and the tool bench with Split into 2, 3 or 4, Fuse, Break apart and Place in the hole](docs/screenshot-den.jpg)

![Cockle Pier on Longstrand: a pier planked like a number line from 300 to 700, the hatchling standing on 360, a dark lantern hanging at 590, and the tool bench with jump tiles of +100 and +10, the leap so far, and Leap](docs/screenshot-pier.jpg)

## Features

- **Seven isles, one math strand each**: fractions, whole numbers, angles, ratios and percent, equations, decimals, and adding and subtracting on a number line. More isles are on the way: the rules and the problems of two (plots for area and perimeter, cairns of stones for graphs and averages) are written and checked in `hatchling/js`, and cannot be played yet. Black roads between the isles rise when the first Elder wakes.
- **Math done with the hands**: a den is a broken bridge, a ring of lanterns, a tiled court, a balance or a pier of dark lanterns, and the child fixes it by cutting, forging, turning, scaling, lifting or leaping. There are no quiz questions.
- **Five math levels**: level 1 is about an 8-year-old's math and level 5 about a 13-year-old's. The level sets where the numbers start; they move one level up after a gold scale and one down after a bronze.
- **Safe to try things**: moves that cannot be made are refused without counting as a miss, and a wrong cut can be mended, because equal lengths count as equal (8/40 joins fifths).
- **Three kinds of help**: a nudge, dragon sight, then a worked example. Gold, silver and bronze scales record how each den was solved.
- **Villages**: 42 villagers who give the way to the next den in the isle's own math, describe a craft that uses the den's idea, or tell one of 84 wonders about numbers and shapes.
- **Sparks to spend**: 58 things at the traders' stalls (clothes, glider leaves, things for the dragon, fire colours, familiars, things for the nest). Nothing sold makes the math easier and there is no real money.
- **A nest to furnish**, a journal with notes for grown-ups, and up to four saved games on one device.
- **No long walk twice**: from the journal the hatchling leads the way back to any isle the child has already set foot on, and to the nest.
- **Dens can be played again**: every problem is written at five levels of numbers, and a first visit shows one. A finished den can be replayed from its stone with another level's numbers, for a mark per level in the journal. Replays never change scales, sparks or the dragon.
- **An ending**: when every Elder is awake the Elders gather over the nest, the hatchling's wings turn gold, a closing card sums up the journey, and the dragon then carries the child to any isle. The game goes on afterwards.
- **Sound effects and music made by the game itself**: there are no audio files.
- **Keyboard and mouse, or touch**: a thumb stick and two buttons appear on a touch screen.
- **An offline web app**: one command turns the game into a page that can be installed on a tablet and played with no network.

## Tech Stack

- Plain JavaScript, HTML and CSS: 30 scripts loaded in order, no bundler and no packages to install
- Three.js r128 for the 3D view
- Web Audio API for the sound effects and the generated music
- A service worker and a web app manifest for installing and playing offline
- Node.js for the logic checks, Python 3 (standard library only) for the web app build

## Getting Started

Play the game from its source. This page loads Three.js and the fonts from the internet:

```bash
python3 -m http.server 8787 --directory hatchling
```

Then open http://localhost:8787/ .

Or serve the offline web app, which asks no other host for anything:

```bash
python3 -m http.server 8788 --directory hatchling-app
```

Then open http://localhost:8788/ .

After changing the game in `hatchling/`, build the web app again:

```bash
python3 hatchling/tools/build_app.py
```

### Quality checks

```bash
node hatchling/test/check_logic.js
node hatchling/test/check_frost.js
node hatchling/test/check_strand.js
```

The first script ends with "all logic checks passed". It solves the dens with the same rules the game uses and reports, among other things: 6 lantern rings in 55 variants with 69 carved angles measured against their labels, 6 tile courts in 65 variants, 6 balances in 65 variants, 42 villagers whose 896 spoken directions are all walkable, a shop of 58 things costing 1116 sparks against 1113 that can be earned, the heights and slopes of the paths on all seven isles, a print of the ground of the six older isles that must not change when an isle is added, when the ending is owed and what its closing card adds up, and the rules for saved games.

`check_frost.js` solves Frostfell's 6 ice dens in all 65 variants with legal moves only and no miss, and ends with "all frost checks passed". `check_strand.js` does the same for Longstrand's 6 piers: 65 variants solved in 75 leaps with no miss, and 135 wrong leaps missed and mended. Two more scripts, `check_downs.js` and `check_moor.js`, check the rules and problems of the two isles that cannot be played yet.

The workflow in `.github/workflows/hatchling.yml` runs every one of these checks on Node 22 and 24, builds the web app, and fails if `hatchling-app/` is not exactly what the build makes.

The web app was also checked by hand in a desktop Chromium preview on 21 December 2026: it boots with no console errors and no requests to other hosts, a hatched game is still there after a reload, it opens with the server stopped, and the touch layout fits 1024 by 768, 768 by 1024 and 375 by 812. The full list is in [hatchling-app/README.md](hatchling-app/README.md).

## Project Structure

```
Hatchling-dragon-math-game/
├── hatchling/                  # the game: the only source
│   ├── index.html
│   ├── game.css
│   ├── js/                     # 30 scripts that the page loads, and 4 that it does not load yet
│   │   ├── frac.js, ring.js, ratio.js, balance.js, line.js   # the rules of the five kinds of den
│   │   ├── dens.js, wood.js, sand.js, jungle.js, frost.js, strand.js   # the math route: every den and its five levels
│   │   ├── isles.js                                   # what is said about each isle as the game goes along
│   │   ├── plot.js, downs.js, cairn.js, moor.js       # rules and problems for two isles to come, not loaded yet
│   │   ├── terrain.js, world.js, actors.js            # the isles, what stands on them, the child and the dragon
│   │   ├── puzzle.js, beam.js, court.js, weigh.js, leap.js   # playing a den
│   │   ├── ui.js, music.js, shop.js, nest.js, folk.js # panels, music, stalls, the nest, villagers
│   │   ├── ending.js                                  # the Gathering that closes the game, and the rides after it
│   │   ├── replay.js                                  # playing a finished den again with another level's numbers
│   │   └── util.js, cloud.js, main.js                 # helpers, saved games, the game loop
│   ├── test/                   # check_logic.js, and one check script for each isle after the fifth
│   └── tools/
│       ├── build_app.py        # builds hatchling-app/ from hatchling/
│       ├── make_icons.py       # draws the app icon in eight sizes
│       ├── app/                # files only the web app has: app.css, app.js, sw.js, icons
│       └── vendor/             # Three.js r128 and the two fonts, with their licences
├── hatchling-app/              # the built web app (generated: do not edit)
└── docs/                       # screenshots
```

## The Math Route

Each isle teaches one strand through one breath power. The grade ranges are rough and come from the game's own notes for grown-ups.

| Isle | Breath power | Strand | What the dens ask for | Roughly US grades |
| --- | --- | --- | --- | --- |
| Meadow Isle | Split and Fuse | Fractions as lengths | Equal parts, counting parts, equivalent fractions, fractions bigger than one, adding unlike fractions | 3 to 5 |
| Cinder Isle | Forge | How whole numbers are built | Multiplication as equal rows, division as fair shares, common factors, prime numbers, common multiples | 3 to 6 |
| Lantern Wood | Beam | The geometry of turning | Quarter turns and right angles, measuring a turn in degrees, angles on a line and round a point, the angles of a triangle, mirrors, sharing a full turn | 3 to 8 |
| Saffron Sands | Scale | Ratios and percent | A ratio as a repeating pattern, the same mix in bigger numbers, how many for each one, percent as so many in every hundred, a percent of a number, the missing number in a proportion | 4 to 7 |
| Jade Jungle | Balance | Unknown numbers and equations | A hidden number, equal shares, two steps, unknowns on both sides, brackets | 4 to 8 |
| Frostfell | Frost | Decimals and place value | Tenths, tenths past one whole, hundredths, a decimal and a fraction that are the same length, adding decimals | 3 to 6 |
| Longstrand | Leap | Adding and subtracting on a number line | Counting on, counting back, leaping past a number and stepping back, how far apart two numbers are, the nearest round number, working backwards from where a journey ended | 2 to 7 |

Every den has five variants, one for each math level. On Meadow Isle and Cinder Isle the higher levels mean bigger numbers and more steps. On the other isles they also bring new ideas: degrees arrive at level 2 in Lantern Wood, percent is not mentioned at level 1 in Saffron Sands, from level 4 every balance in Jade Jungle is also written out as an equation with x, in Frostfell hundredths arrive at level 3 and eighths at level 5, and in Longstrand the numbers grow from tens and ones at level 1 to hundreds, thousands, tenths and hundredths, and at level 5 to numbers below zero.

## The Offline Web App

`hatchling-app/` is the same game prepared to run on its own. The build keeps local copies of Three.js and the fonts, adds a manifest, an icon and a service worker that keeps every file on the device, makes room for a tablet's notch and home bar, and switches off zooming and the long-press menu. The page refuses any request to another host, and it asks search engines not to list it. Saved games stay on the device.

To put it on a tablet, open the address above, then use Add to Home Screen (Share in Safari, the menu in Chrome). The title card says "Ready to play offline" once every file is on the device. Details, including what was and was not checked, are in [hatchling-app/README.md](hatchling-app/README.md).

## Known Limits

- It is a prototype. Nothing has been tried on a real tablet or in Safari yet, and the sound has only been checked to start, not listened to.
- Layouts have been checked at 1024 by 768, 768 by 1024 and 375 by 812, in a desktop preview only. A phone held sideways has no layout of its own: the game shows a card there that asks for the phone to be turned upright.
- The game was first made to run inside claude.ai, where saved games are kept with the signed-in account. `hatchling/index.html` still carries two elements and one tag that only mean something there. Outside claude.ai, saved games stay in the browser on one device and do not follow the player to another.
- The local fonts cover Latin letters. A name typed in another script is shown in the device's own font.

## Deployment

GitHub Pages serves this repository's `main` branch, so the web app is online at the address at the top of this page once a change is merged. To publish a change to the game, build the web app again and commit both `hatchling/` and `hatchling-app/`. A tablet that already has the game fetches the new build the next time it opens it online, and switches to it at the title screen, never in the middle of a game.

## How This Was Built

Built with AI assistance (Claude Code) over several pairing sessions. The author chose the concept, the look, the order in which the isles and features were added, and set rules from playtesting, such as that equal lengths must count as equal. The code, the scenery and characters (all drawn in code), the generated music, the app icon and the checks were written with the assistant. The world, its names and its sounds were made for this project. The logic checks were run before publishing and the web app was checked in a desktop browser, as described above.

## License

All rights reserved. The code is public so that it can be read; no licence is granted to reuse the game's own code, text or design.

Parts made by others keep their own licences: Three.js r128 (MIT), and the fonts Baloo 2 and Lilita One (SIL Open Font License 1.1). Their licence texts are in `hatchling-app/licenses/` and `hatchling/tools/vendor/`.
