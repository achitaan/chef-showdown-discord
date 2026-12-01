// Procedural Web Audio API Music & Kitchen SFX Engine — zero external audio assets needed!
// Inspired by Chef Showdown's upbeat diner melodies, sizzling kitchen sounds, and victory jingle.

const RESTAURANT_SCALES = {
  burger_diner:   [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25], // Sunny C Major Pentatonic
  sushi_bar:      [293.66, 329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 783.99], // Crisp Izakaya D Pentatonic
  waffle_bistro:  [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99], // Bouncy Cafe F/D groove
  taco_cantina:   [329.63, 369.99, 415.30, 440.00, 493.88, 554.37, 659.25, 739.99], // Festive Cantina Fiesta groove
  pizzeria:       [246.94, 293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25], // Lively Italian tarantella vibe
  ramen_house:    [261.63, 293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46], // Warm Tokyo night noodle bar
  donut_bakery:   [349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99, 880.00], // Sweet bubbly patisserie chimes
  bbq_smokehouse: [220.00, 261.63, 293.66, 311.13, 329.63, 392.00, 440.00, 523.25], // Country bluesy backyard grill
  dim_sum:        [293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99], // Graceful teahouse pentatonic
  gelato_parlor:  [329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00], // Breezy seaside boardwalk swing
};

const MELODY_PATTERNS = {
  burger_diner:   [0, 2, 4, 5, 4, 2, 3, 1, 0, 4, 5, 7, 5, 4, 2, 0],
  sushi_bar:      [0, 3, 4, 5, 4, 3, 1, 2, 4, 5, 7, 5, 4, 2, 1, 0],
  waffle_bistro:  [2, 4, 5, 4, 2, 0, 1, 3, 4, 6, 5, 4, 3, 2, 1, 0],
  taco_cantina:   [0, 2, 4, 4, 5, 4, 2, 1, 0, 4, 6, 6, 7, 6, 4, 2],
  pizzeria:       [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 5, 3, 7, 5, 4, 2],
  ramen_house:    [0, 1, 3, 5, 4, 3, 2, 1, 3, 5, 6, 7, 5, 4, 2, 0],
  donut_bakery:   [0, 2, 4, 6, 5, 4, 2, 3, 4, 6, 7, 6, 5, 3, 2, 0],
  bbq_smokehouse: [0, 0, 2, 3, 4, 2, 0, 1, 2, 4, 5, 6, 5, 4, 2, 0],
  dim_sum:        [4, 5, 7, 5, 4, 2, 1, 0, 2, 4, 5, 4, 2, 3, 1, 0],
  gelato_parlor:  [0, 4, 2, 5, 4, 6, 5, 3, 2, 5, 4, 7, 6, 4, 2, 1],
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.currentRestaurant = 'burger_diner';
    this.rushHour = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.22 : 0;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.55 : 0;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.22 : 0, this.ctx.currentTime, 0.05);
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.55 : 0, this.ctx.currentTime, 0.05);
    }
  }

  startMusic(restaurantId = 'burger_diner', rushHour = false) {
    this.currentRestaurant = restaurantId;
    this.rushHour = rushHour;
    this.stopMusic();
    this.bgmStep = 0;

    const tickMusic = () => {
      if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') return;
      const scale = RESTAURANT_SCALES[this.currentRestaurant] || RESTAURANT_SCALES.burger_diner;
      const pattern = MELODY_PATTERNS[this.currentRestaurant] || MELODY_PATTERNS.burger_diner;
      const idx = this.bgmStep % pattern.length;
      const now = this.ctx.currentTime;

      // Play cheerful marimba/electric-piano lead note
      const note = scale[pattern[idx] % scale.length];
      this._tone(note, 'triangle', 0.14, 0.16, this.musicGain, now);

      // Walking bassline on even beats
      if (idx % 2 === 0) {
        const bass = scale[idx % 4 === 0 ? 0 : 3] * 0.5;
        this._tone(bass, 'sine', 0.22, 0.24, this.musicGain, now);
      }

      // Snappy percussion hi-hat tick (extra energetic in Rush Hour!)
      if (this.rushHour || idx % 2 === 1) {
        this._noiseBurst(0.025, 6500, this.rushHour ? 0.07 : 0.035, this.musicGain, now);
      }

      this.bgmStep += 1;
    };

    const bpm = this.rushHour ? 152 : 126;
    const stepMs = Math.round((60000 / bpm) / 2);
    this.bgmTimer = setInterval(tickMusic, stepMs);
  }

  setRushHour(active) {
    if (this.rushHour !== active) {
      this.rushHour = active;
      if (this.bgmTimer) {
        this.startMusic(this.currentRestaurant, active);
      }
    }
  }

  stopMusic() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _tone(freq, type, duration, volume, dest, startTime = null, endFreq = null) {
    if (!this.ctx || !dest) return;
    const now = startTime ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noiseBurst(duration, filterFreq, volume, dest, startTime = null) {
    if (!this.ctx || !dest) return;
    const now = startTime ?? this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
  }

  playPickup() {
    this.unlock();
    if (!this.sfxEnabled) return;
    this._tone(420, 'sine', 0.08, 0.25, this.sfxGain, null, 660);
  }

  playPlace() {
    this.unlock();
    if (!this.sfxEnabled) return;
    this._tone(260, 'triangle', 0.07, 0.22, this.sfxGain, null, 180);
  }

  playCombine() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(523.25, 'triangle', 0.09, 0.28, this.sfxGain, t);
    this._tone(783.99, 'triangle', 0.14, 0.30, this.sfxGain, t + 0.065);
  }

  playChop() {
    this.unlock();
    if (!this.sfxEnabled) return;
    this._noiseBurst(0.045, 1600, 0.25, this.sfxGain);
    this._tone(190, 'square', 0.04, 0.12, this.sfxGain, null, 110);
  }

  playSizzle() {
    this.unlock();
    if (!this.sfxEnabled) return;
    this._noiseBurst(0.24, 3800, 0.18, this.sfxGain);
  }

  playCookDone() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(1046.5, 'sine', 0.28, 0.32, this.sfxGain, t);
    this._tone(1567.98, 'sine', 0.35, 0.2, this.sfxGain, t + 0.02);
  }

  playServe(streak = 1) {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const pitchBoost = Math.min(1.5, 1 + (streak - 1) * 0.06);
    this._tone(587.33 * pitchBoost, 'triangle', 0.1, 0.32, this.sfxGain, t);
    this._tone(783.99 * pitchBoost, 'triangle', 0.12, 0.32, this.sfxGain, t + 0.07);
    this._tone(1046.5 * pitchBoost, 'sine', 0.22, 0.35, this.sfxGain, t + 0.14);
  }

  playBurnt() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(220, 'sawtooth', 0.22, 0.22, this.sfxGain, t, 110);
    this._noiseBurst(0.25, 900, 0.22, this.sfxGain, t);
  }

  playFireAlarm() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(880, 'square', 0.12, 0.2, this.sfxGain, t);
    this._tone(660, 'square', 0.14, 0.2, this.sfxGain, t + 0.14);
    this._tone(880, 'square', 0.14, 0.2, this.sfxGain, t + 0.3);
  }

  playExtinguish() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._noiseBurst(0.32, 2400, 0.28, this.sfxGain, t);
    this._tone(659.25, 'sine', 0.18, 0.24, this.sfxGain, t + 0.18, 987.77);
  }

  playCustomerAngry() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(240, 'sawtooth', 0.16, 0.2, this.sfxGain, t, 175);
    this._tone(165, 'sawtooth', 0.24, 0.22, this.sfxGain, t + 0.16, 115);
  }

  playTrash() {
    this.unlock();
    if (!this.sfxEnabled) return;
    this._tone(200, 'triangle', 0.12, 0.2, this.sfxGain, null, 95);
  }

  playDash() {
    this.unlock();
    if (!this.sfxEnabled) return;
    this._noiseBurst(0.11, 2200, 0.18, this.sfxGain);
    this._tone(320, 'sine', 0.11, 0.15, this.sfxGain, null, 580);
  }

  playCountdown(go = false) {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (go) {
      this._tone(523.25, 'triangle', 0.12, 0.35, this.sfxGain, t);
      this._tone(659.25, 'triangle', 0.12, 0.35, this.sfxGain, t + 0.08);
      this._tone(1046.5, 'triangle', 0.3, 0.38, this.sfxGain, t + 0.16);
    } else {
      this._tone(440, 'triangle', 0.12, 0.28, this.sfxGain, t);
    }
  }

  playRushHour() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 'sawtooth', 0.14, 0.18, this.sfxGain, t + i * 0.09);
    });
  }

  playPowerup() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this._tone(f, 'triangle', 0.12, 0.25, this.sfxGain, t + i * 0.06);
    });
  }

  playCashRegister() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(1318.5, 'sine', 0.08, 0.24, this.sfxGain, t);
    this._tone(1975.5, 'sine', 0.22, 0.30, this.sfxGain, t + 0.055);
  }

  playShowtimeFever() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone(f, 'triangle', 0.14, 0.28, this.sfxGain, t + i * 0.065);
    });
  }

  playVictory() {
    this.unlock();
    if (!this.sfxEnabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.33, 0.50, 0.62];
    const durs  = [0.12, 0.12, 0.12, 0.20, 0.12, 0.42];
    notes.forEach((f, i) => {
      this._tone(f, 'triangle', durs[i], 0.32, this.sfxGain, t + times[i]);
    });
  }
}
