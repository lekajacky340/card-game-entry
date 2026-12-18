// EMBER DUEL — the rival's brain. One job: pick a card (or the ultimate)
// by a strategy the player can read and counter. The rival never sees the
// player's current pick, only the history — so varying elements dodges it.
import { ELEMENTS, ULT_COST } from './config.js';
import { elementBeats } from './deck.js';

/**
 * Does the rival fire the ultimate now? Charged (6+ energy) and either the
 * player is one ultimate from defeat, or the rival is nearly beaten and
 * must swing. `rng` keeps the call from being perfectly predictable.
 */
export function wantsUltimate(state, rng) {
  if (state.foeEnergy < ULT_COST) return false;
  if (state.playerHp <= 10) return rng() < 0.7;
  if (state.foeHp <= 6) return rng() < 0.8;
  return rng() < 0.15;
}

/**
 * Pick the rival's card for this round.
 *   1. Counter the player's last element when a counter is held — and
 *      spend the weakest counter, so strong cards stay for later.
 *   2. With no counter, play the weakest card and save the big ones.
 *   3. When badly hurt and holding energy, bank it half the time to
 *      charge the ultimate instead of duelling.
 * `hand` is the rival's current hand; `state` carries the history.
 * Returns the chosen card object from `hand`.
 */
export function choosePlay(hand, state, rng) {
  const nonEnergy = hand.filter((c) => c.element !== 'energy');
  const energyCards = hand.filter((c) => c.element === 'energy');

  if (state.foeHp <= 6 && energyCards.length > 0 && rng() < 0.5) {
    return energyCards[0];
  }
  if (nonEnergy.length === 0) return energyCards[0];

  const last = state.playerPrevElement;
  if (last !== null) {
    const counters = nonEnergy.filter((c) => elementBeats(c.element, last));
    if (counters.length > 0) {
      counters.sort((a, b) => a.power - b.power);
      return counters[0];
    }
  }
  const sorted = [...nonEnergy].sort((a, b) => a.power - b.power);
  return sorted[0];
}

/**
 * The "good player" autopilot the screenshot stager uses: counter the
 * rival's last element with the weakest counter, else play the strongest
 * card; bank energy when hurt, fire the ultimate when charged and ahead.
 * Returns { ult: true } or a card object from `hand`.
 */
export function goodPlayerPick(hand, state, rng) {
  if (state.playerEnergy >= ULT_COST && (state.foeHp <= 10 || state.playerHp <= 6)) {
    return { ult: true };
  }
  const nonEnergy = hand.filter((c) => c.element !== 'energy');
  const energyCards = hand.filter((c) => c.element === 'energy');
  if (state.playerHp <= 6 && energyCards.length > 0 && rng() < 0.5) return energyCards[0];
  if (nonEnergy.length === 0) return energyCards[0];
  const last = state.foePrevElement;
  if (last !== null) {
    const counters = nonEnergy.filter((c) => elementBeats(c.element, last));
    if (counters.length > 0) {
      counters.sort((a, b) => a.power - b.power);
      return counters[0];
    }
  }
  const sorted = [...nonEnergy].sort((a, b) => b.power - a.power);
  return sorted[0];
}

/** The "bad player" autopilot for the defeat screenshot: weakest card, never banks. */
export function badPlayerPick(hand) {
  const nonEnergy = hand.filter((c) => c.element !== 'energy');
  if (nonEnergy.length === 0) return hand[0];
  const sorted = [...nonEnergy].sort((a, b) => a.power - b.power);
  return sorted[0];
}
