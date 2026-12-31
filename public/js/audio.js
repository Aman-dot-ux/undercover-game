/**
 * Offline Procedural Web Audio API Sound Synthesizer.
 * Generates all sound effects dynamically without loading any external sound files.
 */

class SoundEngine {
  constructor() {
    this.audioCtx = null;
    this.muted = localStorage.getItem('undercover_sound_muted') === 'true';
  }

  init() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('undercover_sound_muted', this.muted);
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  // Short tactile click
  playClick() {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const now = this.audioCtx.currentTime;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.05);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.05);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.05);
    } catch (e) {
      // Audio context might fail silently
    }
  }

  // Card flip whoosh
  playCardFlip() {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const now = this.audioCtx.currentTime;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(250, now);
      osc.frequency.exponentialRampToValueAtTime(500, now + 0.12);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.06);
      gain.gain.linearRampToValueAtTime(0, now + 0.15);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {}
  }

  // Discussion countdown tick
  playTick() {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const now = this.audioCtx.currentTime;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now); // A5

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.06);
    } catch (e) {}
  }

  // Vote cast pop
  playVote() {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const now = this.audioCtx.currentTime;

      osc.type = 'square';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.09);
    } catch (e) {}
  }

  // Dramatic elimination boom
  playElimination() {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const now = this.audioCtx.currentTime;

      // Sub-bass thump
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.6);

      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.7);
    } catch (e) {}
  }

  // Helper to schedule a sequence of notes
  _playSequence(notes, defaultType = 'triangle', volume = 0.2) {
    if (this.muted) return;
    this.init();
    if (!this.audioCtx) return;

    try {
      const now = this.audioCtx.currentTime;
      notes.forEach((n) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        const start = now + n.t;
        const dur = n.d || 0.25;

        osc.type = n.type || defaultType;
        osc.frequency.setValueAtTime(n.f, start);
        if (n.to) {
          osc.frequency.exponentialRampToValueAtTime(n.to, start + dur);
        }

        const peak = n.v != null ? n.v : volume;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(peak, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);

        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    } catch (e) {}
  }

  // Victory harmonic chime (generic fallback)
  playVictory() {
    this.playCivilianWin();
  }

  // Civilians Win: bright, heroic rising major fanfare
  playCivilianWin() {
    this._playSequence([
      { f: 523.25, t: 0.00, d: 0.16, type: 'triangle', v: 0.22 }, // C5
      { f: 659.25, t: 0.10, d: 0.16, type: 'triangle', v: 0.22 }, // E5
      { f: 783.99, t: 0.20, d: 0.18, type: 'triangle', v: 0.24 }, // G5
      { f: 1046.50, t: 0.32, d: 0.55, type: 'triangle', v: 0.26 }, // C6
      { f: 523.25, t: 0.32, d: 0.55, type: 'sine', v: 0.14 },     // C5 harmony
      { f: 783.99, t: 0.32, d: 0.55, type: 'sine', v: 0.14 }      // G5 harmony
    ]);
  }

  // Civilians Lost: gentle, somber descending minor notes
  playCivilianLoss() {
    this._playSequence([
      { f: 392.00, t: 0.00, d: 0.26, type: 'triangle', v: 0.22 }, // G4
      { f: 349.23, t: 0.22, d: 0.26, type: 'triangle', v: 0.21 }, // F4
      { f: 311.13, t: 0.44, d: 0.30, type: 'triangle', v: 0.20 }, // Eb4
      { f: 261.63, to: 240.00, t: 0.68, d: 0.60, type: 'sawtooth', v: 0.13 } // C4 slump
    ]);
  }

  // Undercover Win: sneaky, thrilling spy-mission sting
  playUndercoverWin() {
    this._playSequence([
      { f: 220.00, t: 0.00, d: 0.16, type: 'sawtooth', v: 0.16 }, // A3
      { f: 261.63, t: 0.14, d: 0.16, type: 'sawtooth', v: 0.16 }, // C4
      { f: 311.13, t: 0.28, d: 0.18, type: 'sawtooth', v: 0.18 }, // Eb4
      { f: 440.00, t: 0.44, d: 0.22, type: 'triangle', v: 0.24 }, // A4
      { f: 659.25, t: 0.58, d: 0.55, type: 'triangle', v: 0.25 }, // E5
      { f: 110.00, t: 0.58, d: 0.55, type: 'sawtooth', v: 0.13 }  // A2 spy bass
    ]);
  }

  // Undercover Lost (Caught!): dramatic busted descending alarm sting
  playUndercoverLoss() {
    this._playSequence([
      { f: 466.16, t: 0.00, d: 0.16, type: 'square', v: 0.13 },   // Bb4 alert
      { f: 392.00, t: 0.18, d: 0.16, type: 'square', v: 0.13 },   // G4 alert
      { f: 329.63, t: 0.36, d: 0.22, type: 'sawtooth', v: 0.16 }, // E4
      { f: 233.08, to: 130.81, t: 0.58, d: 0.65, type: 'sawtooth', v: 0.20 } // busted drop
    ]);
  }
}

export const sounds = new SoundEngine();
