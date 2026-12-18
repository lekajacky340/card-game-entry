// EMBER DUEL — synthesized sound. One job: every effect is a WebAudio
// oscillator, so the game ships no audio files and makes no network request.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create the context on the first user gesture (browsers demand it). */
  ensure() {
    if (this.ctx === null) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = undefined;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, gain, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Card slides out of the hand. */
  play() {
    this.tone(520, 0.09, 'triangle', 0.12);
    this.tone(780, 0.08, 'triangle', 0.08, 0.05);
  }

  /** Two cards clash in the arena. */
  clash() {
    this.tone(160, 0.18, 'sawtooth', 0.14);
    this.tone(90, 0.22, 'square', 0.1, 0.02);
  }

  /** An energy card is banked. */
  energy() {
    this.tone(660, 0.1, 'sine', 0.12);
    this.tone(990, 0.14, 'sine', 0.12, 0.08);
  }

  /** The ultimate fires. */
  ult() {
    this.tone(220, 0.16, 'sawtooth', 0.14);
    this.tone(330, 0.16, 'sawtooth', 0.14, 0.1);
    this.tone(440, 0.3, 'sawtooth', 0.14, 0.2);
  }

  /** A soft click for buttons and the title screen. */
  click() {
    this.tone(880, 0.05, 'sine', 0.08);
  }

  /** Victory flourish: a rising arpeggio. */
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, i * 0.11));
  }

  /** Defeat: a short falling line. */
  lose() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.12, i * 0.13));
  }
}
