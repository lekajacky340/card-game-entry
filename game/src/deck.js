// EMBER DUEL — the deck and the duel rules. One job: build a fair deck and
// decide, from two played cards, who takes damage and how much. Pure
// functions only, so test.mjs can prove the rules without a browser.
import { ADVANTAGE_BONUS, CHAIN_BONUS, ELEMENTS, ENERGY } from './config.js';
import { shuffle } from './random.js';

export const DECK_SIZE = 40;
export const ENERGY_CARDS = 4;

/** A card: { id, element, power }. Energy cards have power 0. */
export function buildDeck() {
  const deck = [];
  let id = 0;
  for (const key of Object.keys(ELEMENTS)) {
    for (let power = 1; power <= 9; power += 1) {
      deck.push({ id: `c${id}`, element: key, power });
      id += 1;
    }
  }
  for (let i = 0; i < ENERGY_CARDS; i += 1) {
    deck.push({ id: `c${id}`, element: 'energy', power: 0 });
    id += 1;
  }
  return deck;
}

/** Fresh shuffled draw pile plus an empty discard pile. */
export function freshDrawPile(rng) {
  return { draw: shuffle(buildDeck(), rng), discard: [] };
}

/** Draw `n` cards, reshuffling the discard pile when the draw pile runs dry. */
export function drawCards(pile, n) {
  const out = [];
  for (let i = 0; i < n; i += 1) {
    if (pile.draw.length === 0) {
      if (pile.discard.length === 0) break;
      pile.draw = shuffle(pile.discard.splice(0), pile.rng || Math.random);
    }
    out.push(pile.draw.pop());
  }
  return out;
}

/** True when element `a` beats element `b` on the cycle. Energy beats nothing. */
export function elementBeats(a, b) {
  if (a === 'energy' || b === 'energy') return false;
  return ELEMENTS[a].beats === b;
}

/** A card's fighting strength against a foe card: power, +3 on advantage. */
export function effectivePower(card, foeCard) {
  if (card.element === 'energy') return 0;
  return card.power + (elementBeats(card.element, foeCard.element) ? ADVANTAGE_BONUS : 0);
}

/** +2 when a duellist repeats the element they played last round. */
export function chainBonus(card, prevElement) {
  if (card.element === 'energy') return 0;
  return prevElement !== null && card.element === prevElement ? CHAIN_BONUS : 0;
}

/**
 * Decide one round. Returns an object the renderer and the log both read:
 *   kind: 'duel' | 'energy' | 'both-energy'
 *   winner: 'you' | 'foe' | 'tie' | null (null when no duel happened)
 *   damage: HP the loser takes (0 on a tie or an energy round)
 *   youEff / foeEff: the effective powers shown in the arena
 *   line: one plain-English sentence for the table log
 */
export function resolveDuel(you, foe, youPrev, foePrev) {
  const youEnergy = you.element === 'energy';
  const foeEnergy = foe.element === 'energy';
  if (youEnergy && foeEnergy) {
    return { kind: 'both-energy', winner: null, damage: 0, youEff: 0, foeEff: 0, line: 'Both bank energy — the embers gather.' };
  }
  if (youEnergy) {
    return { kind: 'energy', winner: null, damage: 0, youEff: 0, foeEff: 0, line: 'You bank energy. The rival waits.' };
  }
  if (foeEnergy) {
    return { kind: 'energy', winner: null, damage: 0, youEff: 0, foeEff: 0, line: 'The rival banks energy. You wait.' };
  }
  const youEff = effectivePower(you, foe);
  const foeEff = effectivePower(foe, you);
  if (youEff === foeEff) {
    return { kind: 'duel', winner: 'tie', damage: 0, youEff, foeEff, line: `Clash! ${youEff} vs ${foeEff} — sparks, no damage.` };
  }
  const winner = youEff > foeEff ? 'you' : 'foe';
  const winCard = winner === 'you' ? you : foe;
  const loseCard = winner === 'you' ? foe : you;
  const winPrev = winner === 'you' ? youPrev : foePrev;
  const bonus = chainBonus(winCard, winPrev);
  const damage = winCard.power + bonus;
  const winEff = winner === 'you' ? youEff : foeEff;
  const loseEff = winner === 'you' ? foeEff : youEff;
  const adv = elementBeats(winCard.element, loseCard.element);
  // The banner shows the effective powers, so the maths is on the table:
  // LEAF beats STONE 9–5 means the +3 decided the trick; damage is the card.
  const verb = adv
    ? `${ELEMENTS[winCard.element].name} beats ${ELEMENTS[loseCard.element].name}`
    : `${ELEMENTS[winCard.element].name} overpowers ${ELEMENTS[loseCard.element].name}`;
  const chain = bonus > 0 ? ` (chain +${bonus})` : '';
  const line = winner === 'you'
    ? `${verb} ${winEff}–${loseEff}! You deal ${damage}${chain}.`
    : `${verb} ${winEff}–${loseEff}! The rival deals ${damage}${chain}.`;
  return { kind: 'duel', winner, damage, youEff, foeEff, chain: bonus, line };
}

/** Human name of a card for logs and the dossier outline. */
export function cardName(card) {
  if (card.element === 'energy') return 'ENERGY ⚡';
  return `${ELEMENTS[card.element].name} ${card.power}`;
}

/** The element's display record (colour, shape, name) for a card. */
export function elementOf(card) {
  return card.element === 'energy' ? ENERGY : ELEMENTS[card.element];
}
