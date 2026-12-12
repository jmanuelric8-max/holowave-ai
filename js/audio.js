/**
 * HoloWave AI — Sintetizador Espacial DSP con Web Audio API
 */

const SCALES = {
  pentatonic: {
    label: 'C Menor Pentatónica',
    notes: [
      { name: 'C3', freq: 130.81 }, { name: 'Eb3', freq: 155.56 }, { name: 'F3', freq: 174.61 },
      { name: 'G3', freq: 196.00 }, { name: 'Bb3', freq: 233.08 }, { name: 'C4', freq: 261.63 },
      { name: 'Eb4', freq: 311.13 }, { name: 'F4', freq: 349.23 }, { name: 'G4', freq: 392.00 },
      { name: 'Bb4', freq: 466.16 }, { name: 'C5', freq: 523.25 }, { name: 'Eb5', freq: 622.25 },
      { name: 'F5', freq: 698.46 }, { name: 'G5', freq: 783.99 }
    ]
  },
  dorian: {
    label: 'D Dórica Cósmica',
    notes: [
      { name: 'D3', freq: 146.83 }, { name: 'E3', freq: 164.81 }, { name: 'F3', freq: 174.61 },
      { name: 'G3', freq: 196.00 }, { name: 'A3', freq: 220.00 }, { name: 'B3', freq: 246.94 },
      { name: 'C4', freq: 261.63 }, { name: 'D4', freq: 293.66 }, { name: 'E4', freq: 329.63 },
      { name: 'F4', freq: 349.23 }, { name: 'G4', freq: 392.00 }, { name: 'A4', freq: 440.00 },
      { name: 'C5', freq: 523.25 }, { name: 'D5', freq: 587.33 }
    ]
  },
  lydian: {
    label: 'F Lidia Etérea',
    notes: [
      { name: 'F3', freq: 174.61 }, { name: 'G3', freq: 196.00 }, { name: 'A3', freq: 220.00 },
      { name: 'B3', freq: 246.94 }, { name: 'C4', freq: 261.63 }, { name: 'D4', freq: 293.66 },
      { name: 'E4', freq: 329.63 }, { name: 'F4', freq: 349.23 }, { name: 'G4', freq: 392.00 },
      { name: 'A4', freq: 440.00 }, { name: 'B4', freq: 493.88 }, { name: 'C5', freq: 523.25 },
      { name: 'E5', freq: 659.25 }, { name: 'F5', freq: 698.46 }
    ]
  }
};

export class SpatialSynth {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.scaleKey = 'pentatonic';
    this.freqData = null;
    this.currentNoteName = '—';
  }

  async toggle() {
    if (this.enabled) {
      this.stop();
      return false;
    }
    await this.start();
    return true;
  }

  async start() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.#buildGraph();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.enabled = true;
  }

  stop() {
    this.enabled = false;
    this.currentNoteName = '—';
    if (this.ctx && this.voiceGain) {
      this.voiceGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.05);
    }
  }

  setScale(key) {
    if (SCALES[key]) this.scaleKey = key;
  }

  #buildGraph() {
    const ctx = this.ctx;

    // Osciladores duales ligeramente desafinados + Sub-bajo
    this.osc1 = ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc1.detune.value = -7;

    this.osc2 = ctx.createOscillator();
    this.osc2.type = 'triangle';
    this.osc2.detune.value = 7;

    this.subOsc = ctx.createOscillator();
    this.subOsc.type = 'sine';

    // Ganancias de mezcla
    const osc1Gain = ctx.createGain();
    osc1Gain.gain.value = 0.25;
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.45;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;

    // Filtro resonante controlado por gestos
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 900;
    this.filter.Q.value = 4.2;

    this.voiceGain = ctx.createGain();
    this.voiceGain.gain.value = 0.0;

    // Delay cósmico con filtro en retroalimentación
    this.delay = ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.28;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1800;

    // Analizador FFT y salida maestra
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.55;

    // Conexiones
    this.osc1.connect(osc1Gain).connect(this.filter);
    this.osc2.connect(osc2Gain).connect(this.filter);
    this.subOsc.connect(subGain).connect(this.filter);

    this.filter.connect(this.voiceGain);

    // Ruta seca + ruta húmeda (delay)
    this.voiceGain.connect(this.analyser);
    this.voiceGain.connect(this.delay);
    this.delay.connect(delayFilter).connect(feedback).connect(this.delay);
    delayFilter.connect(this.analyser);

    this.analyser.connect(masterGain).connect(ctx.destination);

    this.osc1.start();
    this.osc2.start();
    this.subOsc.start();
  }

  triggerPulseChord() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Barrido brillante temporal en el filtro al disparar pulso 3D
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setValueAtTime(3200, now);
    this.filter.frequency.exponentialRampToValueAtTime(750, now + 0.65);
  }

  update(attractors) {
    if (!this.enabled || !this.ctx) return { note: '—', energy: 0 };

    const now = this.ctx.currentTime;
    if (!attractors || attractors.length === 0) {
      this.voiceGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.currentNoteName = 'En espera';
      return { note: 'En espera', energy: this.getEnergy() };
    }

    const primary = attractors[0];
    const secondary = attractors[1] || null;
    const scale = SCALES[this.scaleKey].notes;

    // Altura Y invertida: mano arriba = nota más aguda
    const normHeight = Math.max(0, Math.min(0.999, 1 - primary.y));
    const noteIdx = Math.floor(normHeight * scale.length);
    const chosen = scale[noteIdx];
    this.currentNoteName = chosen.name;

    this.osc1.frequency.setTargetAtTime(chosen.freq, now, 0.035);
    this.osc2.frequency.setTargetAtTime(chosen.freq, now, 0.035);
    this.subOsc.frequency.setTargetAtTime(chosen.freq * 0.5, now, 0.04);

    // Posición horizontal X + gesto modulan el filtro resonante
    const xPos = secondary ? secondary.x : primary.x;
    let cutoff = 280 + xPos * 2600;
    if (primary.gesture === 'pinch') cutoff += 1400;
    if (primary.gesture === 'fist') cutoff = 260;

    this.filter.frequency.setTargetAtTime(Math.min(4800, cutoff), now, 0.05);

    const targetGain = primary.gesture === 'fist' ? 0.14 : 0.34;
    this.voiceGain.gain.setTargetAtTime(targetGain, now, 0.05);

    return { note: chosen.name, energy: this.getEnergy() };
  }

  getEnergy() {
    if (!this.enabled || !this.analyser || !this.freqData) return 0;
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    const bins = Math.min(18, this.freqData.length);
    for (let i = 0; i < bins; i++) sum += this.freqData[i];
    return sum / (bins * 255);
  }

  drawSpectrum(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!this.enabled || !this.analyser || !this.freqData) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.fillRect(0, h / 2 - 1, w, 2);
      return;
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const barCount = 24;
    const gap = 2;
    const barW = (w - gap * (barCount - 1)) / barCount;

    for (let i = 0; i < barCount; i++) {
      const val = this.freqData[i] / 255;
      const barH = Math.max(2, val * h);
      const x = i * (barW + gap);
      ctx.fillStyle = val > 0.55 ? '#facc15' : '#22d3ee';
      ctx.fillRect(x, h - barH, barW, barH);
    }
  }
}