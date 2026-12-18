# card-game-entry

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/lekajacky340/card-game-entry/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/lekajacky340/card-game-entry/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

EMBER DUEL is an original elemental card duel, built for make.fun's
best-card-game-20261218-0000 bounty. Two sides, 20 lives each, five cards
in hand, one card a round: higher power wins the trick, and the elements
run a cycle — EMBER beats LEAF, LEAF beats STONE, STONE beats TIDE, TIDE
beats EMBER — worth +3 power. Repeat your element and the damage chains
+2. Bank ENERGY cards to charge the ULTIMATE (6 energy, 10 damage).

The rival, Cinder, plays a strategy you can read and counter: it counters
your last element with its weakest counter, banks energy when it is hurt,
and fires its ultimate when you are nearly beaten. Vary your elements and
the counter misses.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or open `game/index.html`
directly — the game runs from its own static files with no network request.

Click a card or press 1–5 to play, U for the ultimate, M to mute, R to
restart. Space starts from the title screen.

## Tests

```sh
node test.mjs
```

Deterministic rule tests plus entry checks (no network references, four
screenshots inside the gate's caps, main.ts writes a dossier).

## Layout

- `game/src/config.js` — constants: elements, costs, layout
- `game/src/random.js` — seeded RNG and shuffle
- `game/src/deck.js` — the deck and the duel rules (pure functions)
- `game/src/ai.js` — the rival's readable strategy
- `game/src/audio.js` — synthesized WebAudio effects, no audio files
- `game/src/render.js` — all canvas drawing: table, cards, title, end screens
- `game/src/shots.js` — the staged screenshot scenes (`?shot=`)
- `game/src/main.js` — state, loop, input, duel phases
