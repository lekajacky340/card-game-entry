// EMBER DUEL — the screenshot scenes behind ?shot=table|title|win|lose.
// Each one plays the real rules forward from a fresh world with a fixed
// seed, steered by an autopilot, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { HAND_SIZE, MAX_HP } from './config.js';
import { cardName, drawCards, resolveDuel } from './deck.js';
import { makeRng } from './random.js';
import { badPlayerPick, choosePlay, goodPlayerPick, wantsUltimate } from './ai.js';

/**
 * Play one round between two autopilots, mutating `game` exactly the way a
 * real round does (hands, piles, HP, energy, log), without animation.
 */
function simRound(game, youPick, foePick) {
  const you = typeof youPick === 'function' ? youPick(game) : youPick;
  const foe = typeof foePick === 'function' ? foePick(game) : foePick;
  if (you && you.ult) {
    game.player.energy -= 6;
    game.foe.hp = Math.max(0, game.foe.hp - 10);
    game.player.damage += 10;
    game.stats.rounds += 1;
    game.center = { youCard: null, foeCard: null, youIndex: -1, result: null, phase: 'idle', progress: 0, youFrom: null, foeFrom: null };
    game.lastLine = 'ULTIMATE! You unleash the Ember Nova for 10.';
    if (game.player.hp > 0 && game.foe.hp > 0) game.round += 1;
    return;
  }
  if (foe && foe.ult) {
    game.foe.energy -= 6;
    game.player.hp = Math.max(0, game.player.hp - 10);
    game.foe.damage += 10;
    game.stats.rounds += 1;
    game.center = { youCard: null, foeCard: null, youIndex: -1, result: null, phase: 'idle', progress: 0, youFrom: null, foeFrom: null };
    game.lastLine = 'ULTIMATE! Cinder unleashes the Ember Nova for 10.';
    if (game.player.hp > 0 && game.foe.hp > 0) game.round += 1;
    return;
  }
  const result = resolveDuel(you, foe, game.player.prevElement, game.foe.prevElement);
  game.center = { youCard: you, foeCard: foe, youIndex: -1, result, phase: 'settle', progress: 0, youFrom: null, foeFrom: null };
  // Banner carries the outcome; the log names the cards, never the same line twice.
  game.lastLine = `You played ${cardName(you)} · Cinder played ${cardName(foe)}`;
  if (result.kind === 'energy') {
    if (you.element === 'energy') game.player.energy = Math.min(9, game.player.energy + 3);
    if (foe.element === 'energy') game.foe.energy = Math.min(9, game.foe.energy + 3);
  } else if (result.kind === 'both-energy') {
    game.player.energy = Math.min(9, game.player.energy + 3);
    game.foe.energy = Math.min(9, game.foe.energy + 3);
  } else if (result.winner === 'you') {
    game.foe.hp = Math.max(0, game.foe.hp - result.damage);
    game.player.tricks += 1;
    game.player.damage += result.damage;
    game.stats.tricksYou += 1;
    game.stats.damageYou += result.damage;
  } else if (result.winner === 'foe') {
    game.player.hp = Math.max(0, game.player.hp - result.damage);
    game.foe.tricks += 1;
    game.foe.damage += result.damage;
    game.stats.tricksFoe += 1;
    game.stats.damageFoe += result.damage;
  }
  if (you.element !== 'energy') game.player.prevElement = you.element;
  if (foe.element !== 'energy') game.foe.prevElement = foe.element;
  game.player.pile.discard.push(you);
  game.foe.pile.discard.push(foe);
  game.player.hand.splice(game.player.hand.indexOf(you), 1);
  game.foe.hand.splice(game.foe.hand.indexOf(foe), 1);
  game.player.hand.push(...drawCards(game.player.pile, HAND_SIZE - game.player.hand.length));
  game.foe.hand.push(...drawCards(game.foe.pile, HAND_SIZE - game.foe.hand.length));
  game.stats.rounds += 1;
  // The round counter only advances while the duel continues, so the
  // table's ROUND and the end screen's Rounds always agree.
  if (game.player.hp > 0 && game.foe.hp > 0) game.round += 1;
}

function goodYou(game) {
  const pick = goodPlayerPick(game.player.hand, {
    playerEnergy: game.player.energy,
    foeHp: game.foe.hp,
    playerHp: game.player.hp,
    foePrevElement: game.foe.prevElement,
  }, game.rng);
  return pick;
}

function goodFoe(game) {
  if (wantsUltimate({ foeEnergy: game.foe.energy, playerHp: game.player.hp, foeHp: game.foe.hp }, game.rng)) {
    return { ult: true };
  }
  return choosePlay(game.foe.hand, {
    playerPrevElement: game.player.prevElement,
    foeHp: game.foe.hp,
  }, game.rng);
}

function badYou(game) {
  return badPlayerPick(game.player.hand);
}

/** Run rounds until someone hits 0 HP or the cap; returns 'you' | 'foe' | null. */
function playOut(game, youFn, foeFn, cap = 200) {
  for (let i = 0; i < cap; i += 1) {
    if (game.player.hp <= 0 || game.foe.hp <= 0) break;
    simRound(game, youFn, foeFn);
  }
  if (game.foe.hp <= 0 && game.player.hp > 0) return 'you';
  if (game.player.hp <= 0 && game.foe.hp > 0) return 'foe';
  return null;
}

/**
 * Set `game` to the named scene and leave it on a still frame the driver
 * can shoot: title, a mid-duel table, a victory, or a defeat.
 * A win/lose scene replays the duel from fresh seeds until the autopilots
 * really produce that outcome, so the panel never contradicts the table.
 */
export function stageShot(name, game, seed = 7) {
  game.screen = 'play';
  if (name === 'title') {
    game.rng = makeRng(seed);
    game.reset(0);
    game.rng = makeRng(seed);
    game.screen = 'title';
    return;
  }
  if (name === 'table') {
    game.rng = makeRng(seed);
    game.reset(0);
    game.rng = makeRng(seed);
    // Six real rounds in, both hands full, the last clash still on the table.
    for (let i = 0; i < 6; i += 1) {
      if (game.player.hp <= 0 || game.foe.hp <= 0) break;
      simRound(game, goodYou, goodFoe);
    }
    game.center.phase = 'settle';
    game.center.progress = 1;
    return;
  }
  const want = name === 'win' ? 'you' : 'foe';
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const s = seed + attempt * 13;
    game.rng = makeRng(s);
    game.reset(0);
    game.rng = makeRng(s);
    game.screen = 'play';
    const winner = playOut(game, want === 'you' ? goodYou : badYou, goodFoe);
    if (winner === want) {
      game.won = want === 'you';
      game.screen = 'over';
      return;
    }
  }
  // No seed in 25 produced the outcome: keep the last duel as it really
  // ended rather than staging a panel that contradicts the table.
  game.won = game.foe.hp <= 0 && game.player.hp > 0;
  game.screen = 'over';
}
