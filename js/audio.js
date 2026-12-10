// DCSC // UPTIME 1337 — Procedural Web Audio Chiptune & Datacenter SFX Synthesizer

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicEnabled = true;
    this.musicTimer = null;
    this.step = 0;
    this.isBossMusic = false;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.45;
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.72;
    this.sfxGain.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.22;
    this.musicGain.connect(this.masterGain);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTone(freq, duration, type = 'square', volume = 0.25, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, volume = 0.2, highpass = 600, delay = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpass, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  sfxJump() {
    this.playTone(230, 0.11, 'square', 0.18, 540);
  }

  sfxDoubleJump() {
    this.playTone(360, 0.1, 'triangle', 0.22, 860);
    this.playTone(540, 0.08, 'square', 0.12, 1080, 0.03);
  }

  sfxSlide() {
    this.playNoise(0.14, 0.14, 1400);
    this.playTone(180, 0.12, 'sawtooth', 0.1, 90);
  }

  sfxDash() {
    this.playNoise(0.16, 0.22, 1800);
    this.playTone(620, 0.15, 'sawtooth', 0.18, 170);
    this.playTone(940, 0.12, 'square', 0.12, 320, 0.02);
  }

  sfxShoot(mode = 'ping') {
    if (mode === 'sudo') {
      this.playTone(980, 0.08, 'sawtooth', 0.16, 260);
      this.playTone(1320, 0.06, 'square', 0.1, 480);
    } else if (mode === 'syn') {
      this.playNoise(0.08, 0.18, 1200);
      this.playTone(520, 0.09, 'sawtooth', 0.16, 140);
    } else if (mode === 'trace') {
      this.playTone(1380, 0.16, 'sawtooth', 0.2, 220);
      this.playTone(690, 0.14, 'triangle', 0.16, 110, 0.015);
    } else if (mode === 'ddos') {
      this.playTone(360, 0.12, 'triangle', 0.22, 120);
      this.playTone(240, 0.08, 'square', 0.12, 520, 0.03);
    } else {
      this.playTone(780, 0.075, 'square', 0.14, 240);
    }
  }

  sfxMortarBlast() {
    this.playNoise(0.18, 0.24, 380);
    this.playTone(190, 0.18, 'sawtooth', 0.22, 48);
  }

  sfxModUnlock() {
    const notes = [440, 659.25, 880, 1174.66];
    notes.forEach((n, i) => {
      this.playTone(n, 0.11, 'square', 0.17, null, i * 0.05);
    });
  }

  sfxGodMode() {
    // Classic ascending 8-bit cheat-code fanfare!
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1174.66, 1567.98];
    notes.forEach((n, i) => {
      this.playTone(n, 0.15, 'square', 0.22, null, i * 0.065);
      this.playTone(n * 0.5, 0.15, 'triangle', 0.16, null, i * 0.065);
    });
  }

  sfxBossTeleport() {
    this.playTone(240, 0.16, 'sine', 0.2, 920);
    this.playNoise(0.12, 0.14, 2400);
  }

  sfxWhipCrack() {
    // Crisp high-frequency fiber-optic whip snap + laser zing
    this.playNoise(0.11, 0.3, 2800);
    this.playTone(1480, 0.09, 'sawtooth', 0.2, 260);
    this.playTone(920, 0.07, 'triangle', 0.14, 1800, 0.02);
  }

  sfxOtterChomp() {
    // Cheeky squeak followed by downward fire-rate throttle tone
    this.playTone(880, 0.06, 'sine', 0.2, 1320);
    this.playTone(1240, 0.05, 'triangle', 0.16, 780, 0.05);
    this.playTone(340, 0.22, 'sawtooth', 0.18, 120, 0.09);
  }

  sfxRamSlam() {
    // Heavy DIMM-latch thud + metallic DDR5 gold-pin chime
    this.playNoise(0.14, 0.24, 650);
    this.playTone(165, 0.16, 'sawtooth', 0.22, 62);
    this.playTone(1180, 0.08, 'triangle', 0.14, 1560, 0.03);
  }

  sfxMatrixGlitch() {
    // Iconic digital glitch stutter + descending green-phosphor shimmer
    const glitchFreqs = [1320, 330, 1760, 440, 990, 220, 660];
    glitchFreqs.forEach((f, i) => {
      this.playTone(f, 0.055, i % 2 === 0 ? 'square' : 'sawtooth', 0.16, f * 0.72, i * 0.042);
    });
    this.playNoise(0.22, 0.18, 3200);
    this.playTone(220, 0.48, 'sine', 0.18, 110, 0.18);
  }

  sfxEnemyHit() {
    this.playTone(310, 0.055, 'square', 0.14, 160);
  }

  sfxEnemyKill() {
    this.playTone(420, 0.07, 'square', 0.18, 190);
    this.playTone(620, 0.11, 'triangle', 0.2, 920, 0.04);
    this.playNoise(0.09, 0.14, 900);
  }

  sfxRackFixed() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 0.11, 'triangle', 0.22, null, i * 0.055);
    });
  }

  sfxPickup(special = false) {
    const notes = special ? [440, 554.37, 659.25, 880, 1108.7] : [587.33, 880];
    notes.forEach((n, i) => {
      this.playTone(n, 0.1, 'square', 0.16, null, i * 0.05);
    });
  }

  sfxPlayerHit() {
    this.playNoise(0.24, 0.28, 300);
    this.playTone(210, 0.22, 'sawtooth', 0.26, 55);
    this.playTone(140, 0.25, 'square', 0.18, 42, 0.04);
  }

  sfxShieldBreak() {
    this.playTone(880, 0.18, 'triangle', 0.24, 220);
    this.playNoise(0.16, 0.2, 2200);
  }

  sfxBossAlarm() {
    for (let i = 0; i < 3; i++) {
      this.playTone(520, 0.14, 'sawtooth', 0.2, 340, i * 0.22);
    }
  }

  sfxBossDefeat() {
    this.playNoise(0.5, 0.28, 220);
    const fanfare = [392, 523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((n, i) => {
      this.playTone(n, 0.2, 'square', 0.18, null, 0.12 + i * 0.09);
    });
  }

  sfxGameOver() {
    const notes = [330, 293.66, 261.63, 196, 130.81];
    notes.forEach((n, i) => {
      this.playTone(n, 0.22, 'sawtooth', 0.2, n * 0.92, i * 0.14);
    });
  }

  startMusic(bossMode = false) {
    this.isBossMusic = bossMode;
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (!this.musicEnabled) return;

    const bpm = bossMode ? 148 : 126;
    const stepMs = (60 / bpm / 2) * 1000;

    const normalBass = [146.83, 146.83, 174.61, 146.83, 130.81, 130.81, 164.81, 130.81,
      116.54, 116.54, 146.83, 116.54, 110.0, 130.81, 146.83, 164.81];
    const normalArp = [587.33, 0, 698.46, 0, 523.25, 0, 659.25, 587.33,
      466.16, 0, 587.33, 0, 440.0, 523.25, 659.25, 0];

    const bossBass = [110, 110, 116.54, 110, 130.81, 110, 146.83, 130.81,
      110, 110, 164.81, 146.83, 130.81, 116.54, 110, 98];
    const bossArp = [440, 523.25, 466.16, 587.33, 440, 659.25, 587.33, 523.25];

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.muted || !this.musicEnabled || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const bassArr = this.isBossMusic ? bossBass : normalBass;
      const arpArr = this.isBossMusic ? bossArp : normalArp;

      const bassFreq = bassArr[this.step % bassArr.length];
      const arpFreq = arpArr[this.step % arpArr.length];

      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bassFreq / 2, now);
      const bFilter = this.ctx.createBiquadFilter();
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(this.isBossMusic ? 580 : 420, now);

      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(0.24, now + 0.01);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + (stepMs / 1000) * 0.85);

      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.musicGain);
      bOsc.start(now);
      bOsc.stop(now + stepMs / 1000);

      if (arpFreq > 0) {
        const aOsc = this.ctx.createOscillator();
        const aGain = this.ctx.createGain();
        aOsc.type = 'triangle';
        aOsc.frequency.setValueAtTime(arpFreq, now);
        aGain.gain.setValueAtTime(0.0001, now);
        aGain.gain.linearRampToValueAtTime(0.11, now + 0.01);
        aGain.gain.exponentialRampToValueAtTime(0.0001, now + (stepMs / 1000) * 0.7);
        aOsc.connect(aGain);
        aGain.connect(this.musicGain);
        aOsc.start(now);
        aOsc.stop(now + stepMs / 1000);
      }

      this.step++;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
