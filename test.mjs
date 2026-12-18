// EMBER DUEL — deterministic checks. Runs in plain Node, no browser:
// the rules are pure functions, and the file checks read the entry itself.
//   node test.mjs
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRng } from './game/src/random.js';
import { buildDeck, drawCards, effectivePower, elementBeats, freshDrawPile, resolveDuel } from './game/src/deck.js';
import { badPlayerPick, choosePlay, goodPlayerPick, wantsUltimate } from './game/src/ai.js';
import { ADVANTAGE_BONUS, CHAIN_BONUS, ULT_COST } from './game/src/config.js';

const here = fileURLToPath(new URL('.', import.meta.url));
let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed += 1; console.log(`  ok ${name}`); }
  else { failed += 1; console.log(`FAIL ${name}`); }
}

console.log('EMBER DUEL deterministic tests');

// 1. Same seed -> identical RNG stream.
{
  const a = makeRng(7);
  const b = makeRng(7);
  const a1 = a();
  const b1 = b();
  const a2 = a();
  const b2 = b();
  check('same seed -> identical rng', a1 === b1 && a2 === b2 && a1 !== a2);
}
// 2. Deck: 40 cards, 9 per element, 4 energy.
{
  const deck = buildDeck();
  check('deck is 40 cards', deck.length === 40);
  const counts = {};
  for (const c of deck) counts[c.element] = (counts[c.element] || 0) + 1;
  check('9 per element, 4 energy', counts.ember === 9 && counts.leaf === 9 && counts.stone === 9 && counts.tide === 9 && counts.energy === 4);
}
// 3. The advantage cycle closes: ember>leaf>stone>tide>ember.
{
  check('cycle ember>leaf>stone>tide>ember',
    elementBeats('ember', 'leaf') && elementBeats('leaf', 'stone') &&
    elementBeats('stone', 'tide') && elementBeats('tide', 'ember'));
  check('no reverse advantage', !elementBeats('leaf', 'ember') && !elementBeats('ember', 'tide'));
  check('energy beats nothing', !elementBeats('energy', 'ember') && !elementBeats('ember', 'energy'));
}
// 4. Effective power: +3 on advantage, plain otherwise.
{
  check('advantage adds +3', effectivePower({ element: 'ember', power: 5 }, { element: 'leaf', power: 9 }) === 5 + ADVANTAGE_BONUS);
  check('no advantage is plain power', effectivePower({ element: 'ember', power: 5 }, { element: 'stone', power: 9 }) === 5);
  check('energy power is 0', effectivePower({ element: 'energy', power: 0 }, { element: 'ember', power: 9 }) === 0);
}
// 5. A duel: higher effective power wins and deals its power in damage.
{
  const r = resolveDuel({ element: 'ember', power: 6 }, { element: 'stone', power: 4 }, null, null);
  check('higher power wins', r.winner === 'you' && r.damage === 6);
}
// 6. Advantage flips a losing card: ember 4 (+3) beats leaf 6.
{
  const r = resolveDuel({ element: 'ember', power: 4 }, { element: 'leaf', power: 6 }, null, null);
  check('advantage flips the duel', r.winner === 'you' && r.damage === 4 && r.youEff === 7);
}
// 7. Equal effective power is a clash: no damage.
{
  const r = resolveDuel({ element: 'ember', power: 5 }, { element: 'stone', power: 5 }, null, null);
  check('tie is a clash, no damage', r.winner === 'tie' && r.damage === 0);
}
// 8. Repeating an element chains +2 damage.
{
  const r = resolveDuel({ element: 'tide', power: 3 }, { element: 'ember', power: 1 }, 'tide', null);
  check('chain adds +2', r.winner === 'you' && r.damage === 3 + CHAIN_BONUS && r.chain === CHAIN_BONUS);
  const r2 = resolveDuel({ element: 'tide', power: 3 }, { element: 'ember', power: 1 }, 'leaf', null);
  check('no chain without repeat', r2.damage === 3);
}
// 9. Energy rounds deal no damage, either side.
{
  const r = resolveDuel({ element: 'energy', power: 0 }, { element: 'ember', power: 9 }, null, null);
  check('energy round: no damage', r.kind === 'energy' && r.damage === 0);
  const r2 = resolveDuel({ element: 'energy', power: 0 }, { element: 'energy', power: 0 }, null, null);
  check('both-energy round: no damage', r2.kind === 'both-energy' && r2.damage === 0);
}
// 10. The rival counters the player's last element, spending the weakest counter.
{
  const rng = () => 0.9;
  const hand = [
    { element: 'ember', power: 8 },
    { element: 'stone', power: 2 },
    { element: 'stone', power: 7 },
    { element: 'leaf', power: 5 },
  ];
  const pick = choosePlay(hand, { playerPrevElement: 'stone', foeHp: 20 }, rng);
  check('rival counters last element, weakest first', pick.element === 'leaf' && pick.power === 5);
}
// 11. With no counter the rival plays its weakest card.
{
  const rng = () => 0.9;
  const hand = [
    { element: 'ember', power: 8 },
    { element: 'ember', power: 3 },
  ];
  const pick = choosePlay(hand, { playerPrevElement: 'ember', foeHp: 20 }, rng);
  check('no counter -> weakest card', pick.power === 3);
}
// 12. A hurt rival banks energy when the stream says so.
{
  const hand = [{ element: 'energy', power: 0 }, { element: 'ember', power: 2 }];
  const pick = choosePlay(hand, { playerPrevElement: null, foeHp: 5 }, () => 0.1);
  check('hurt rival banks energy', pick.element === 'energy');
}
// 13. Ultimate gating: needs 6 energy; fires when the player is nearly beaten.
{
  check('no ult below 6 energy', wantsUltimate({ foeEnergy: 5, playerHp: 4, foeHp: 20 }, () => 0.0) === false);
  check('ult when player is low', wantsUltimate({ foeEnergy: 6, playerHp: 8, foeHp: 20 }, () => 0.0) === true);
  check('ult when rival is low', wantsUltimate({ foeEnergy: 6, playerHp: 20, foeHp: 5 }, () => 0.0) === true);
}
// 14. Good autopilot never returns an energy card when a duel card exists (unless hurt).
{
  const hand = [{ element: 'energy', power: 0 }, { element: 'tide', power: 4 }];
  const pick = goodPlayerPick(hand, { playerEnergy: 0, foeHp: 20, playerHp: 20, foePrevElement: null }, () => 0.9);
  check('good autopilot duels, not banks', pick.element === 'tide');
}
// 15. Bad autopilot plays the weakest card.
{
  const hand = [{ element: 'ember', power: 8 }, { element: 'leaf', power: 2 }, { element: 'stone', power: 5 }];
  check('bad autopilot plays weakest', badPlayerPick(hand).power === 2);
}
// 16. Drawing reshuffles the discard pile when the draw pile runs dry.
{
  const pile = freshDrawPile(makeRng(3));
  const all = drawCards(pile, 40);
  pile.discard.push(...all);
  const more = drawCards(pile, 5);
  check('reshuffle deals from discard', more.length === 5 && pile.draw.length === 35);
}
// 17. No network references anywhere in the game.
{
  const files = ['game/index.html', 'game/src/config.js', 'game/src/random.js', 'game/src/deck.js', 'game/src/ai.js', 'game/src/audio.js', 'game/src/render.js', 'game/src/shots.js', 'game/src/main.js'];
  const bad = [];
  for (const f of files) {
    const src = readFileSync(join(here, f), 'utf8');
    if (/https?:\/\//.test(src) || /\bfetch\s*\(/.test(src) || /import\(\s*['"]/.test(src) || /(?:src|href)\s*=\s*["']\/\//.test(src)) bad.push(f);
  }
  check('no network references in game/', bad.length === 0);
}
// 18. Every source file the page loads exists.
{
  const files = ['game/index.html', 'game/src/config.js', 'game/src/random.js', 'game/src/deck.js', 'game/src/ai.js', 'game/src/audio.js', 'game/src/render.js', 'game/src/shots.js', 'game/src/main.js', 'main.ts', 'serve.ts', 'vendor/makefun-game.ts', 'LICENSE', 'shots.json'];
  check('all entry files exist', files.every((f) => existsSync(join(here, f))));
}
// 19. Screenshots: four real JPEGs, each within the gate's caps.
{
  const names = ['1-cover.jpg', '2-title.jpg', '3-victory.jpg', '4-defeat.jpg'];
  let ok = true;
  for (const n of names) {
    const p = join(here, 'screenshots', n);
    if (!existsSync(p)) { ok = false; break; }
    const buf = readFileSync(p);
    if (buf.length > 262144 || buf[0] !== 0xff || buf[1] !== 0xd8) { ok = false; break; }
    const dims = jpegDims(buf);
    if (!dims || dims.w > 1280 || dims.h < 480) { ok = false; break; }
  }
  check('4 screenshots, JPEG, in caps', ok);
}
/** Minimal JPEG size reader: scan markers for the SOF frame. */
function jpegDims(buf) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { h: (buf[i + 5] << 8) | buf[i + 6], w: (buf[i + 7] << 8) | buf[i + 8] };
    }
    const len = (buf[i + 2] << 8) | buf[i + 3];
    i += 2 + len;
  }
  return null;
}
// 20. The hand-in program writes a dossier.
{
  execSync('rm -rf out-test && mkdir -p out-test && MAKEFUN_OUTPUT_DIR=out-test node main.ts', { cwd: here, stdio: 'pipe' });
  const dossier = join(here, 'out-test', 'dossier.json');
  const ok = existsSync(dossier) && statSync(dossier).size > 1000;
  const gameOut = readdirSync(join(here, 'out-test', 'game'));
  check('main.ts writes dossier.json', ok && gameOut.includes('index.html'));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
