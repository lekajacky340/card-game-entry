// EMBER DUEL — the game itself. One job: own the state, run the loop, take
// input, and step the duel through its phases. Rendering lives in render.js,
// rules in deck.js, the rival in ai.js, sound in audio.js.
import { ENERGY_GAIN, HAND_SIZE, MAX_HP, ULT_COST, ULT_DAMAGE } from './config.js';
import { drawCards, freshDrawPile, resolveDuel, cardName } from './deck.js';
import { makeRng } from './random.js';
import { choosePlay, wantsUltimate } from './ai.js';
import { drawGame } from './render.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';

const SLIDE_SECONDS = 0.45;
const CLASH_SECONDS = 0.55;
const SETTLE_SECONDS = 0.7;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sfx = new Sfx();
    this.rng = makeRng((Date.now() % 2147483647) || 7);
    this.screen = 'title';
    this.best = 0;
    this.hover = -1;
    this.won = null;
    this.reset(0);
    this.last = performance.now();
    this.loop = this.loop.bind(this);
  }

  reset(seed) {
    if (seed) this.rng = makeRng(seed);
    this.round = 1;
    this.player = this.freshSide('you');
    this.foe = this.freshSide('foe');
    this.center = { youCard: null, foeCard: null, youIndex: -1, result: null, phase: 'idle', progress: 0, youFrom: null, foeFrom: null };
    this.floaters = [];
    this.lastLine = '';
    this.stats = { rounds: 0, tricksYou: 0, tricksFoe: 0, damageYou: 0, damageFoe: 0 };
    this.won = null;
  }

  freshSide() {
    const pile = freshDrawPile(this.rng);
    return {
      hp: MAX_HP,
      energy: 0,
      prevElement: null,
      tricks: 0,
      damage: 0,
      pile,
      hand: drawCards(pile, HAND_SIZE),
    };
  }

  start() {
    this.reset(0);
    this.screen = 'play';
    this.sfx.ensure();
    this.sfx.click();
    this.lastLine = 'Round 1 — play a card.';
  }

  /** The rival's pick for this round (card or { ult: true }). */
  rivalPick() {
    if (wantsUltimate({ foeEnergy: this.foe.energy, playerHp: this.player.hp, foeHp: this.foe.hp }, this.rng)) {
      return { ult: true };
    }
    return choosePlay(this.foe.hand, {
      playerPrevElement: this.player.prevElement,
      foeHp: this.foe.hp,
    }, this.rng);
  }

  playCard(index) {
    if (this.screen !== 'play' || this.center.phase !== 'idle') return;
    const card = this.player.hand[index];
    if (!card) return;
    this.sfx.ensure();
    const foePick = this.rivalPick();
    if (foePick && foePick.ult) {
      this.fireUltimate('foe');
      return;
    }
    this.beginRound(card, index, foePick);
  }

  fireUltimate(who) {
    const side = who === 'you' ? this.player : this.foe;
    const other = who === 'you' ? this.foe : this.player;
    if (side.energy < ULT_COST || this.center.phase !== 'idle') return;
    side.energy -= ULT_COST;
    other.hp = Math.max(0, other.hp - ULT_DAMAGE);
    side.damage += ULT_DAMAGE;
    this.sfx.ult();
    this.floaters.push({ x: 640, y: 380, text: `-${ULT_DAMAGE}`, color: '#f2b705', t: 0, life: 1.1 });
    this.lastLine = who === 'you'
      ? `ULTIMATE! You unleash the Ember Nova for ${ULT_DAMAGE}.`
      : `ULTIMATE! Cinder unleashes the Ember Nova for ${ULT_DAMAGE}.`;
    this.stats.rounds += 1;
    if (this.player.hp <= 0 || this.foe.hp <= 0) {
      this.afterDamage();
      return;
    }
    this.round += 1;
  }

  beginRound(card, index, foeCard) {
    this.sfx.play();
    // Hand slot of the player's card, so the slide starts there.
    const pw = 148;
    const pgap = 14;
    const pTotal = 5 * pw + 4 * pgap;
    const youFrom = { x: (1280 - pTotal) / 2 + index * (pw + pgap), y: 560 };
    const aiW = 104;
    const aiGap = 12;
    const aiTotal = 5 * aiW + 4 * aiGap;
    const foeIndex = this.foe.hand.indexOf(foeCard);
    const foeFrom = { x: (1280 - aiTotal) / 2 + foeIndex * (aiW + aiGap), y: 108 };
    this.center = {
      youCard: card, foeCard, youIndex: index, result: null,
      phase: 'slide', progress: 0, youFrom, foeFrom,
    };
    this.player.hand.splice(index, 1);
    this.foe.hand.splice(foeIndex, 1);
  }

  resolveRound() {
    const { youCard, foeCard } = this.center;
    const result = resolveDuel(youCard, foeCard, this.player.prevElement, this.foe.prevElement);
    this.center.result = result;
    this.center.phase = 'clash';
    this.center.progress = 0;
    // Banner carries the outcome; the log names the cards, never the same line twice.
    this.lastLine = `You played ${cardName(youCard)} · Cinder played ${cardName(foeCard)}`;
    if (result.kind === 'energy') {
      this.sfx.energy();
      if (youCard.element === 'energy') this.player.energy = Math.min(9, this.player.energy + ENERGY_GAIN);
      if (foeCard.element === 'energy') this.foe.energy = Math.min(9, this.foe.energy + ENERGY_GAIN);
    } else if (result.kind === 'both-energy') {
      this.sfx.energy();
      this.player.energy = Math.min(9, this.player.energy + ENERGY_GAIN);
      this.foe.energy = Math.min(9, this.foe.energy + ENERGY_GAIN);
    } else {
      this.sfx.clash();
      if (result.winner === 'you') {
        this.foe.hp = Math.max(0, this.foe.hp - result.damage);
        this.player.tricks += 1;
        this.player.damage += result.damage;
        this.stats.tricksYou += 1;
        this.stats.damageYou += result.damage;
        this.floaters.push({ x: 640, y: 330, text: `-${result.damage}`, color: '#ff8a65', t: 0, life: 1.1 });
      } else if (result.winner === 'foe') {
        this.player.hp = Math.max(0, this.player.hp - result.damage);
        this.foe.tricks += 1;
        this.foe.damage += result.damage;
        this.stats.tricksFoe += 1;
        this.stats.damageFoe += result.damage;
        this.floaters.push({ x: 640, y: 330, text: `-${result.damage}`, color: '#ff8a65', t: 0, life: 1.1 });
      }
    }
    if (youCard.element !== 'energy') this.player.prevElement = youCard.element;
    if (foeCard.element !== 'energy') this.foe.prevElement = foeCard.element;
    this.player.pile.discard.push(youCard);
    this.foe.pile.discard.push(foeCard);
    this.stats.rounds += 1;
  }

  settleRound() {
    // Draw back up to five cards each, then back to input — or game over.
    // The round counter only advances while the duel continues, so the
    // table's ROUND and the end screen's Rounds always agree.
    const youDraw = drawCards(this.player.pile, HAND_SIZE - this.player.hand.length);
    const foeDraw = drawCards(this.foe.pile, HAND_SIZE - this.foe.hand.length);
    this.player.hand.push(...youDraw);
    this.foe.hand.push(...foeDraw);
    this.center = { youCard: null, foeCard: null, youIndex: -1, result: null, phase: 'idle', progress: 0, youFrom: null, foeFrom: null };
    if (this.player.hp <= 0 || this.foe.hp <= 0) {
      this.afterDamage();
      return;
    }
    this.round += 1;
  }

  afterDamage() {
    if (this.player.hp <= 0 || this.foe.hp <= 0) {
      this.won = this.foe.hp <= 0 && this.player.hp > 0;
      if (this.won) this.best = Math.max(this.best, this.stats.rounds);
      this.screen = 'over';
      if (this.won) this.sfx.win();
      else this.sfx.lose();
    }
  }

  update(dt) {
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < f.life);
    const c = this.center;
    if (c.phase === 'slide') {
      c.progress += dt / SLIDE_SECONDS;
      if (c.progress >= 1) {
        c.progress = 1;
        this.resolveRound();
      }
    } else if (c.phase === 'clash') {
      c.progress += dt / CLASH_SECONDS;
      if (c.progress >= 1) {
        c.phase = 'settle';
        c.progress = 0;
      }
    } else if (c.phase === 'settle') {
      c.progress += dt / SETTLE_SECONDS;
      if (c.progress >= 1) this.settleRound();
    }
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.screen === 'play') this.update(dt);
    drawGame(this.ctx, this);
    requestAnimationFrame(this.loop);
  }

  run() {
    requestAnimationFrame(this.loop);
  }

  // ---- input ----
  handHit(x, y) {
    const pw = 148;
    const pgap = 14;
    const pTotal = 5 * pw + 4 * pgap;
    const x0 = (1280 - pTotal) / 2;
    if (y < 560 || y > 560 + 208) return -1;
    const i = Math.floor((x - x0) / (pw + pgap));
    if (i < 0 || i > 4) return -1;
    if (x < x0 + i * (pw + pgap) || x > x0 + i * (pw + pgap) + pw) return -1;
    return i;
  }

  ultHit(x, y) {
    return x >= 1050 && x <= 1252 && y >= 344 && y <= 388;
  }

  onClick(x, y) {
    if (this.screen === 'title') {
      this.start();
      return;
    }
    if (this.screen === 'over') return;
    if (this.center.phase !== 'idle') return;
    if (this.ultHit(x, y)) {
      this.fireUltimate('you');
      return;
    }
    const i = this.handHit(x, y);
    if (i >= 0) this.playCard(i);
  }

  onKey(key) {
    if (key === ' ') {
      if (this.screen === 'title') this.start();
      return;
    }
    if (key === 'm' || key === 'M') {
      this.sfx.ensure();
      this.sfx.toggleMute();
      return;
    }
    if (key === 'r' || key === 'R') {
      if (this.screen === 'over' || this.screen === 'play') {
        this.reset(0);
        this.screen = 'play';
        this.lastLine = 'Round 1 — play a card.';
      }
      return;
    }
    if (this.screen !== 'play' || this.center.phase !== 'idle') return;
    if (key >= '1' && key <= '5') this.playCard(Number(key) - 1);
    if (key === 'u' || key === 'U') this.fireUltimate('you');
  }
}

// Boot: the page loads this module, and it starts itself. In a screenshot
// (`?shot=`) the named scene is staged instead of the title screen, then
// `window.__shotReady` tells the screenshot driver the frame is final.
export function boot() {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  window.__game = game;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 7);
  if (shot) {
    stageShot(shot, game, seed);
    drawGame(game.ctx, game);
    window.__shotReady = true;
  } else {
    game.run();
  }
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 800;
    game.onClick(x, y);
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 800;
    game.hover = game.handHit(x, y);
  });
  window.addEventListener('keydown', (e) => {
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
    game.onKey(e.key);
  });
  return game;
}

if (typeof document !== 'undefined') boot();
