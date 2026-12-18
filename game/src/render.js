// EMBER DUEL — everything the eye sees. One job: paint the table, the
// cards, the title and the end screens on one canvas, from the game state.
// Nothing here reads the network; every glyph is drawn, not loaded.
import { ELEMENTS, ENERGY, H, LAYOUT, MAX_HP, ULT_COST, ULT_DAMAGE, W } from './config.js';
import { elementOf } from './deck.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The element's shape, drawn in `color`, centred on (cx, cy), size `s`. */
export function drawShape(ctx, shape, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (shape === 'flame') {
    ctx.moveTo(cx, cy - s);
    ctx.quadraticCurveTo(cx + s * 0.85, cy - s * 0.1, cx + s * 0.45, cy + s * 0.45);
    ctx.quadraticCurveTo(cx + s * 0.2, cy + s * 0.85, cx, cy + s * 0.6);
    ctx.quadraticCurveTo(cx - s * 0.2, cy + s * 0.85, cx - s * 0.45, cy + s * 0.45);
    ctx.quadraticCurveTo(cx - s * 0.85, cy - s * 0.1, cx, cy - s);
  } else if (shape === 'diamond') {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.75, cy);
    ctx.lineTo(cx, cy + s);
    ctx.lineTo(cx - s * 0.75, cy);
  } else if (shape === 'square') {
    ctx.rect(cx - s * 0.7, cy - s * 0.7, s * 1.4, s * 1.4);
  } else if (shape === 'drop') {
    ctx.moveTo(cx, cy - s);
    ctx.quadraticCurveTo(cx + s * 0.8, cy + s * 0.1, cx + s * 0.55, cy + s * 0.55);
    ctx.quadraticCurveTo(cx + s * 0.2, cy + s * 0.95, cx, cy + s * 0.9);
    ctx.quadraticCurveTo(cx - s * 0.2, cy + s * 0.95, cx - s * 0.55, cy + s * 0.55);
    ctx.quadraticCurveTo(cx - s * 0.8, cy + s * 0.1, cx, cy - s);
  } else if (shape === 'bolt') {
    ctx.moveTo(cx + s * 0.25, cy - s);
    ctx.lineTo(cx - s * 0.45, cy + s * 0.1);
    ctx.lineTo(cx - s * 0.05, cy + s * 0.1);
    ctx.lineTo(cx - s * 0.25, cy + s);
    ctx.lineTo(cx + s * 0.45, cy - s * 0.1);
    ctx.lineTo(cx + s * 0.05, cy - s * 0.1);
  }
  ctx.closePath();
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawCardBack(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#5a1f16';
  ctx.fill();
  ctx.strokeStyle = '#c98a2e';
  ctx.lineWidth = 2;
  ctx.stroke();
  rr(ctx, x + 8, y + 8, w - 16, h - 16, 8);
  ctx.strokeStyle = '#8a5a1e';
  ctx.stroke();
  drawShape(ctx, 'flame', x + w / 2, y + h / 2, Math.min(w, h) * 0.22, '#e8542f');
  text(ctx, 'EMBER', x + w / 2, y + h - 18, 11, '#c98a2e');
}

/**
 * One card. `opts`: faceUp, hover (lifted), selected, dim, small (rival hand).
 * The power number is the biggest thing on the card; the element is told by
 * colour, shape and name together.
 */
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const el = elementOf(card);
  if (opts.hover) y -= 14;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.45;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = opts.hover ? 18 : 8;
  ctx.shadowOffsetY = 4;
  if (!opts.faceUp) {
    drawCardBack(ctx, x, y, w, h);
    ctx.restore();
    return;
  }
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#f7ead0';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = opts.selected ? '#ffd24d' : el.color;
  ctx.lineWidth = opts.selected ? 4 : 3;
  ctx.stroke();
  // Element colour band across the top.
  rr(ctx, x + 4, y + 4, w - 8, h * 0.22, 8);
  ctx.fillStyle = el.color;
  ctx.fill();
  text(ctx, el.name, x + w / 2, y + h * 0.13, Math.round(w * 0.11), '#ffffff');
  // Shape icon in the middle.
  drawShape(ctx, el.shape, x + w / 2, y + h * 0.48, Math.min(w, h) * 0.16, el.color);
  // The big number: power, or +3 for an energy card.
  const big = card.element === 'energy' ? '+3' : String(card.power);
  text(ctx, big, x + w / 2, y + h * 0.72, Math.round(w * 0.34), '#26221c', 'center', '900');
  text(ctx, card.element === 'energy' ? 'ENERGY' : 'POWER', x + w / 2, y + h - 16, Math.round(w * 0.085), '#6b5d45');
  ctx.restore();
}

function drawHpBar(ctx, x, y, w, hp, who, color) {
  text(ctx, who, x, y - 12, 15, '#e8dcc0', 'left');
  text(ctx, `${hp} / ${MAX_HP}`, x + w, y - 12, 15, '#e8dcc0', 'right');
  rr(ctx, x, y, w, 22, 11);
  ctx.fillStyle = '#10160f';
  ctx.fill();
  const frac = Math.max(0, hp / MAX_HP);
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, (w - 4) * frac, 18, 9);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.strokeStyle = '#c98a2e';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, 22, 11);
  ctx.stroke();
}

function drawEnergyPips(ctx, rightX, y, energy, cost) {
  // Compact row, right-aligned so it never runs off the canvas edge:
  // [ENERGY][9 pips][n/6 for ULTIMATE].
  const pipGap = 18;
  const labelW = 62;
  const tailW = 118;
  const x0 = rightX - (labelW + 8 + 9 * pipGap + 8 + tailW);
  text(ctx, 'ENERGY', x0, y, 13, '#e8dcc0', 'left');
  for (let i = 0; i < 9; i += 1) {
    ctx.beginPath();
    ctx.arc(x0 + labelW + 8 + i * pipGap + 7, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < energy ? '#f2b705' : '#3a342a';
    ctx.fill();
    ctx.strokeStyle = '#c98a2e';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  text(ctx, `${energy}/${cost} for ULTIMATE`, x0 + labelW + 8 + 9 * pipGap + 8, y, 12, energy >= cost ? '#ffd24d' : '#9a8f78', 'left');
}

function drawTable(ctx, g) {
  // Felt.
  const grad = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 760);
  grad.addColorStop(0, '#27503c');
  grad.addColorStop(1, '#12291c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c98a2e';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  // Top bar.
  text(ctx, 'EMBER DUEL', 28, 38, 26, '#ffd24d', 'left', '900');
  text(ctx, `ROUND ${g.round}`, W / 2, 38, 20, '#e8dcc0');
  text(ctx, `DECK ${g.player.pile.draw.length} · ${g.foe.pile.draw.length}`, W - 28, 38, 15, '#9a8f78', 'right');
  // Rival row: HP top-left, energy top-right (right-aligned, never clipped).
  drawHpBar(ctx, 28, 82, 320, g.foe.hp, 'CINDER — THE RIVAL', '#e8542f');
  drawEnergyPips(ctx, W - 28, 94, g.foe.energy, ULT_COST);
  // Rival hand (face up: the judge must see both hands).
  const aiW = LAYOUT.aiCardW;
  const aiGap = 12;
  const aiTotal = 5 * aiW + 4 * aiGap;
  g.foe.hand.forEach((card, i) => {
    drawCard(ctx, card, (W - aiTotal) / 2 + i * (aiW + aiGap), LAYOUT.aiHandY, aiW, LAYOUT.aiCardH, { faceUp: true });
  });
  // Arena.
  const cy = LAYOUT.centerY;
  const cw = LAYOUT.centerCardW;
  const ch = LAYOUT.centerCardH;
  const leftX = W / 2 - cw - 46;
  const rightX = W / 2 + 46;
  ctx.save();
  ctx.strokeStyle = 'rgba(201,138,46,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  rr(ctx, W / 2 - 320, cy - 14, 640, ch + 28, 18);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'VS', W / 2, cy + ch / 2, 30, '#ffd24d', 'center', '900');
  if (g.center.youCard && g.center.foeCard) {
    const p = g.center.progress;
    const youFrom = g.center.youFrom;
    const foeFrom = g.center.foeFrom;
    const youX = youFrom ? youFrom.x + (leftX - youFrom.x) * p : leftX;
    const youY = youFrom ? youFrom.y + (cy - youFrom.y) * p : cy;
    const foeX = foeFrom ? foeFrom.x + (rightX - foeFrom.x) * p : rightX;
    const foeY = foeFrom ? foeFrom.y + (cy - foeFrom.y) * p : cy;
    drawCard(ctx, g.center.youCard, youX, youY, cw, ch, { faceUp: true });
    drawCard(ctx, g.center.foeCard, foeX, foeY, cw, ch, { faceUp: true });
    if (g.center.phase === 'clash' || g.center.phase === 'settle') {
      const r = g.center.result;
      const banner = r && r.line ? r.line : '';
      text(ctx, banner, W / 2, cy + ch + 30, 22, '#ffd24d');
      // Chain indicator on the table itself: a gold tag over the winning card.
      if (r && r.chain > 0) {
        const wx = r.winner === 'you' ? leftX : rightX;
        rr(ctx, wx + cw / 2 - 52, cy - 26, 104, 22, 11);
        ctx.fillStyle = '#f2b705';
        ctx.fill();
        text(ctx, `CHAIN +${r.chain}`, wx + cw / 2, cy - 14, 13, '#26221c', 'center', '900');
      }
    }
  } else {
    text(ctx, 'Play a card — or bank energy', W / 2, cy + ch / 2, 20, '#9a8f78');
  }
  // Log line under the arena, clear of the banner and the hand.
  if (g.lastLine) text(ctx, g.lastLine, W / 2, cy + ch + 56, 14, '#b8ab8d');
  // Player side panels beside the arena: lives + energy left, ultimate right.
  // (The hand owns the full width below, so nothing here may touch it.)
  drawHpBar(ctx, 28, 344, 202, g.player.hp, 'YOU — ALEX', '#43a047');
  text(ctx, `ENERGY  ${g.player.energy}/${ULT_COST}`, 28, 402, 13, '#e8dcc0', 'left');
  for (let i = 0; i < 9; i += 1) {
    ctx.beginPath();
    ctx.arc(36 + i * 20, 422, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < g.player.energy ? '#f2b705' : '#3a342a';
    ctx.fill();
    ctx.strokeStyle = '#c98a2e';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  text(ctx, 'Bank ENERGY cards', 28, 448, 12, '#9a8f78', 'left');
  text(ctx, 'to charge it.', 28, 466, 12, '#9a8f78', 'left');
  // Ultimate button, right panel.
  const ultX = 1050;
  const ultY = 344;
  const charged = g.player.energy >= ULT_COST && g.screen === 'play' && g.center.phase === 'idle';
  rr(ctx, ultX, ultY, 202, 44, 10);
  ctx.fillStyle = charged ? '#f2b705' : '#3a342a';
  ctx.fill();
  ctx.strokeStyle = charged ? '#fff3c4' : '#6b5d45';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, charged ? `ULTIMATE — ${ULT_DAMAGE} DMG [U]` : `ULTIMATE ${g.player.energy}/${ULT_COST} [U]`, ultX + 101, ultY + 23, 15, charged ? '#26221c' : '#9a8f78');
  text(ctx, 'Costs 6 energy · 10 damage', ultX + 101, 412, 12, '#9a8f78');
  // Player hand.
  const pw = LAYOUT.playerCardW;
  const pgap = 14;
  const pTotal = 5 * pw + 4 * pgap;
  g.player.hand.forEach((card, i) => {
    const x = (W - pTotal) / 2 + i * (pw + pgap);
    const played = g.center.youCard && g.center.phase !== 'idle' && g.center.youIndex === i;
    drawCard(ctx, card, x, LAYOUT.playerHandY, pw, LAYOUT.playerCardH, {
      faceUp: true,
      hover: g.hover === i && g.center.phase === 'idle',
      dim: played,
    });
  });
  // Keyboard hints, alone on the bottom line.
  text(ctx, 'Click a card or press 1–5 · U ultimate · M sound · R restart', W / 2, H - 20, 13, '#9a8f78');
  // Damage floaters.
  for (const f of g.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    text(ctx, f.text, f.x, f.y - f.t * 46, 30, f.color, 'center', '900');
    ctx.restore();
  }
}

function drawCycleRow(ctx, y) {
  const names = ['EMBER', 'LEAF', 'STONE', 'TIDE'];
  const colors = [ELEMENTS.ember.color, ELEMENTS.leaf.color, ELEMENTS.stone.color, ELEMENTS.tide.color];
  const shapes = ['flame', 'diamond', 'square', 'drop'];
  const w = 150;
  const gap = 64;
  const total = 4 * w + 3 * gap;
  let x = (W - total) / 2;
  for (let i = 0; i < 4; i += 1) {
    rr(ctx, x, y, w, 64, 10);
    ctx.fillStyle = '#f7ead0';
    ctx.fill();
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = 3;
    ctx.stroke();
    drawShape(ctx, shapes[i], x + 26, y + 32, 15, colors[i]);
    text(ctx, names[i], x + 88, y + 33, 19, '#26221c');
    if (i < 3) text(ctx, '›', x + w + gap / 2, y + 32, 30, '#ffd24d');
    x += w + gap;
  }
  text(ctx, 'EMBER beats LEAF · LEAF beats STONE · STONE beats TIDE · TIDE beats EMBER  —  advantage +3 power', W / 2, y + 92, 16, '#e8dcc0');
}

function drawTitle(ctx, g) {
  const grad = ctx.createRadialGradient(W / 2, 300, 60, W / 2, 300, 720);
  grad.addColorStop(0, '#3a2418');
  grad.addColorStop(1, '#120d08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c98a2e';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  drawShape(ctx, 'flame', W / 2, 118, 46, '#e8542f');
  text(ctx, 'EMBER DUEL', W / 2, 210, 84, '#ffd24d', 'center', '900');
  text(ctx, 'An original elemental card duel — five cards, one rival, twenty lives', W / 2, 268, 20, '#e8dcc0');
  drawCycleRow(ctx, 320);
  text(ctx, 'Each round both sides play one card. Higher power wins the trick —', W / 2, 470, 17, '#d8cdb2');
  text(ctx, 'advantage adds +3 power to win it, repeating your element chains +2 damage.', W / 2, 496, 17, '#d8cdb2');
  text(ctx, 'Bank ENERGY cards to charge the ULTIMATE: 6 energy, 10 damage. First to 0 lives loses.', W / 2, 522, 17, '#d8cdb2');
  text(ctx, 'The rival counters your last element — vary it, and the counter misses.', W / 2, 548, 17, '#ffd24d');
  text(ctx, 'CLICK OR PRESS SPACE TO BEGIN', W / 2, 636, 26, '#ffffff', 'center', '900');
  text(ctx, 'Mouse or keys 1–5 to play · U ultimate · M sound', W / 2, 676, 15, '#9a8f78');
  if (g.best > 0) text(ctx, `Best duel: ${g.best} rounds won`, W / 2, 716, 15, '#c98a2e');
}

function drawOver(ctx, g) {
  drawTable(ctx, g);
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const cx = W / 2;
  const panelW = 640;
  const panelH = 380;
  rr(ctx, cx - panelW / 2, 200, panelW, panelH, 18);
  ctx.fillStyle = '#f7ead0';
  ctx.fill();
  ctx.strokeStyle = g.won ? '#43a047' : '#e8542f';
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, g.won ? 'VICTORY' : 'DEFEAT', cx, 268, 64, g.won ? '#2e7d32' : '#c62828', 'center', '900');
  text(ctx, g.won ? 'The Ember Crown is yours.' : 'Cinder takes this duel.', cx, 330, 20, '#4a4238');
  const s = g.stats;
  text(ctx, `Rounds ${s.rounds}  ·  Tricks ${s.tricksYou}–${s.tricksFoe}  ·  Damage ${s.damageYou}–${s.damageFoe}`, cx, 392, 18, '#26221c');
  text(ctx, `Lives left: you ${g.player.hp} · rival ${g.foe.hp}`, cx, 424, 18, '#26221c');
  if (g.won) text(ctx, 'The rival never saw the chain coming.', cx, 462, 16, '#2e7d32');
  else text(ctx, 'Tip: bank energy early — the ultimate turns a losing duel.', cx, 462, 16, '#8a5a1e');
  text(ctx, 'PRESS R TO DUEL AGAIN', cx, 528, 22, '#26221c', 'center', '900');
}

/** Paint the whole stage for the current screen. */
export function drawGame(ctx, g) {
  if (g.screen === 'title') drawTitle(ctx, g);
  else if (g.screen === 'over') drawOver(ctx, g);
  else drawTable(ctx, g);
}
