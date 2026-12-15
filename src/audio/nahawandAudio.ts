import type { TeacherAudioSlotId } from '../game/nahawandData';
import { getRoomAudioUrl, getTeacherAudioUrl } from './teacherAudioStore';

export type NahawandPhraseKey =
  | 'asal_sifat'
  | 'harakat_full'
  | 'harakat_1'
  | 'harakat_2'
  | 'harakat_3'
  | 'harakat_4'
  | 'harakat_5'
  | 'burdah_salalim'
  | 'pentas_final'
  | 'maqam_scale';

interface NoteStep {
  midi: number;
  dur: number;
  vibrato?: number;
  glideFromPrev?: boolean;
}

// Maqam Nahawand on C4 (MIDI 60): C(60), D(62), Eb(63), F(65), G(67), Ab(68), Bb(70), B(71), C5(72), D5(74), Eb5(75)
const PHRASES: Record<NahawandPhraseKey, NoteStep[]> = {
  maqam_scale: [
    { midi: 60, dur: 0.42 },
    { midi: 62, dur: 0.36 },
    { midi: 63, dur: 0.42 },
    { midi: 65, dur: 0.38 },
    { midi: 67, dur: 0.48 },
    { midi: 68, dur: 0.38 },
    { midi: 71, dur: 0.42 },
    { midi: 72, dur: 0.65, vibrato: 6 },
  ],
  asal_sifat: [
    { midi: 60, dur: 0.45 },
    { midi: 62, dur: 0.32 },
    { midi: 63, dur: 0.52, vibrato: 4 },
    { midi: 65, dur: 0.4 },
    { midi: 63, dur: 0.35, glideFromPrev: true },
    { midi: 62, dur: 0.35 },
    { midi: 60, dur: 0.72, vibrato: 5 },
  ],
  // Harakat 1: Qarar (low foundational rest)
  harakat_1: [
    { midi: 60, dur: 0.52 },
    { midi: 62, dur: 0.36 },
    { midi: 63, dur: 0.5 },
    { midi: 62, dur: 0.32 },
    { midi: 60, dur: 0.72, vibrato: 4 },
  ],
  // Harakat 2: Nawa (middle register gentle rise)
  harakat_2: [
    { midi: 63, dur: 0.38 },
    { midi: 65, dur: 0.42 },
    { midi: 67, dur: 0.58, vibrato: 5 },
    { midi: 65, dur: 0.36 },
    { midi: 63, dur: 0.56 },
  ],
  // Harakat 3: Jawab (high expressive climax)
  harakat_3: [
    { midi: 67, dur: 0.36 },
    { midi: 68, dur: 0.38 },
    { midi: 72, dur: 0.66, vibrato: 7 },
    { midi: 70, dur: 0.4 },
    { midi: 68, dur: 0.4 },
    { midi: 67, dur: 0.65 },
  ],
  // Harakat 4: Jawab al-Jawab (upper peak + Burdah ornament)
  harakat_4: [
    { midi: 72, dur: 0.4 },
    { midi: 74, dur: 0.52, vibrato: 8 },
    { midi: 75, dur: 0.45, vibrato: 7 },
    { midi: 74, dur: 0.36 },
    { midi: 72, dur: 0.62, vibrato: 6 },
    { midi: 68, dur: 0.48 },
  ],
  // Harakat 5: Penutup (Salalim Nuzul descending to Qarar)
  harakat_5: [
    { midi: 68, dur: 0.36 },
    { midi: 67, dur: 0.38 },
    { midi: 65, dur: 0.36 },
    { midi: 63, dur: 0.4 },
    { midi: 62, dur: 0.36 },
    { midi: 60, dur: 0.9, vibrato: 5 },
  ],
  harakat_full: [
    { midi: 60, dur: 0.35 },
    { midi: 63, dur: 0.35 },
    { midi: 67, dur: 0.42 },
    { midi: 72, dur: 0.55, vibrato: 6 },
    { midi: 74, dur: 0.45, vibrato: 6 },
    { midi: 72, dur: 0.36 },
    { midi: 68, dur: 0.34 },
    { midi: 67, dur: 0.34 },
    { midi: 65, dur: 0.32 },
    { midi: 63, dur: 0.34 },
    { midi: 60, dur: 0.78, vibrato: 4 },
  ],
  burdah_salalim: [
    { midi: 72, dur: 0.35 },
    { midi: 70, dur: 0.32 },
    { midi: 68, dur: 0.32 },
    { midi: 67, dur: 0.36 },
    { midi: 65, dur: 0.32 },
    { midi: 63, dur: 0.58, vibrato: 9 },
    { midi: 62, dur: 0.28 },
    { midi: 60, dur: 0.75, vibrato: 5 },
  ],
  pentas_final: [
    { midi: 60, dur: 0.36 },
    { midi: 63, dur: 0.36 },
    { midi: 67, dur: 0.45 },
    { midi: 72, dur: 0.6, vibrato: 6 },
    { midi: 71, dur: 0.32 },
    { midi: 72, dur: 0.5 },
    { midi: 68, dur: 0.35 },
    { midi: 67, dur: 0.42 },
    { midi: 63, dur: 0.4 },
    { midi: 60, dur: 0.9, vibrato: 4 },
  ],
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class NahawandAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private activeNodes: AudioNode[] = [];
  private activeStopTimers: number[] = [];
  private activeHtmlAudio: HTMLAudioElement | null = null;

  // Gentle coastal ambient ocean surf + soft bird/chime engine
  private ambientRunning = false;
  private ambientMasterGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientChirpTimer = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.stopPhrase();
      this.stopAmbient();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public startAmbient(): void {
    if (this.muted || this.ambientRunning) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.ambientRunning = true;
    const now = ctx.currentTime;

    // Master gentle ambient bus
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(1.0, now + 1.2);
    master.connect(ctx.destination);
    this.ambientMasterGain = master;

    // Soft pink-filtered noise buffer for rolling coastal ocean surf
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 4;
    const noiseBuf = ctx.createBuffer(1, len, sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
    }

    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = noiseBuf;
    surfSrc.loop = true;

    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.setValueAtTime(360, now);
    surfFilter.Q.setValueAtTime(0.7, now);

    const surfGain = ctx.createGain();
    surfGain.gain.setValueAtTime(0.055, now);

    // Slow breathing LFO (~7.5s per wave cycle)
    const waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.setValueAtTime(0.13, now);
    const lfoFilterGain = ctx.createGain();
    lfoFilterGain.gain.setValueAtTime(190, now);
    const lfoAmpGain = ctx.createGain();
    lfoAmpGain.gain.setValueAtTime(0.025, now);

    waveLfo.connect(lfoFilterGain);
    lfoFilterGain.connect(surfFilter.frequency);
    waveLfo.connect(lfoAmpGain);
    lfoAmpGain.connect(surfGain.gain);

    surfSrc.connect(surfFilter);
    surfFilter.connect(surfGain);
    surfGain.connect(master);

    surfSrc.start(now);
    waveLfo.start(now);
    this.ambientNodes.push(surfSrc, surfFilter, surfGain, waveLfo, lfoFilterGain, lfoAmpGain, master);

    // Occasional gentle coastal bird chirps & soft Nahawand breeze chimes
    this.ambientChirpTimer = window.setInterval(() => {
      if (this.muted || !this.ambientRunning || !this.ctx || !this.ambientMasterGain) return;
      if (this.activeNodes.length > 0 || this.activeHtmlAudio) return; // Don't overlap lesson audio

      const t = this.ctx.currentTime + 0.03;
      if (Math.random() < 0.65) {
        // Soft distant coastal bird chirp
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const base = 1850 + Math.random() * 550;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.24, t + 0.07);
        osc.frequency.exponentialRampToValueAtTime(base * 0.94, t + 0.14);
        g.gain.setValueAtTime(0.0008, t);
        g.gain.linearRampToValueAtTime(0.022, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
        osc.connect(g);
        g.connect(this.ambientMasterGain);
        osc.start(t);
        osc.stop(t + 0.18);
      } else {
        // Ultra-gentle Nahawand wind chime (C5, Eb5, G5)
        const chimeNotes = [523.25, 622.25, 783.99];
        const f = chimeNotes[Math.floor(Math.random() * chimeNotes.length)];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0008, t);
        g.gain.linearRampToValueAtTime(0.018, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0004, t + 1.1);
        osc.connect(g);
        g.connect(this.ambientMasterGain);
        osc.start(t);
        osc.stop(t + 1.15);
      }
    }, 4200);
  }

  public stopAmbient(): void {
    this.ambientRunning = false;
    window.clearInterval(this.ambientChirpTimer);
    this.ambientChirpTimer = 0;
    for (const node of this.ambientNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.ambientNodes = [];
    this.ambientMasterGain = null;
  }

  public stopPhrase(): void {
    for (const id of this.activeStopTimers) {
      window.clearTimeout(id);
    }
    this.activeStopTimers = [];
    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];

    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }

    if (this.ambientMasterGain && this.ctx) {
      this.ambientMasterGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.25);
    }
  }

  public async playSlotOrFallback(
    slotId: TeacherAudioSlotId,
    fallbackKey: NahawandPhraseKey,
    onDone?: () => void,
    roomCode?: string | null,
  ): Promise<'teacher' | 'synth'> {
    this.stopPhrase();
    if (this.muted) {
      if (onDone) {
        const t = window.setTimeout(onDone, 900);
        this.activeStopTimers.push(t);
      }
      return 'synth';
    }

    if (this.ambientMasterGain && this.ctx) {
      this.ambientMasterGain.gain.setTargetAtTime(0.2, this.ctx.currentTime, 0.15);
    }

    let customUrl: string | null = null;
    if (roomCode) {
      customUrl = await getRoomAudioUrl(roomCode, slotId);
    }
    if (!customUrl) {
      customUrl = await getTeacherAudioUrl(slotId);
    }
    if (customUrl) {
      const audio = new Audio(customUrl);
      this.activeHtmlAudio = audio;
      audio.onended = () => {
        if (this.activeHtmlAudio === audio) {
          this.activeHtmlAudio = null;
        }
        if (this.ambientMasterGain && this.ctx) {
          this.ambientMasterGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.25);
        }
        onDone?.();
      };
      audio.onerror = () => {
        if (this.activeHtmlAudio === audio) {
          this.activeHtmlAudio = null;
        }
        this.playPhrase(fallbackKey, onDone);
      };
      try {
        await audio.play();
        return 'teacher';
      } catch {
        this.activeHtmlAudio = null;
        this.playPhrase(fallbackKey, onDone);
        return 'synth';
      }
    }

    this.playPhrase(fallbackKey, onDone);
    return 'synth';
  }

  public playPhrase(key: NahawandPhraseKey, onDone?: () => void): number {
    this.stopPhrase();
    const notes = PHRASES[key];
    const totalMs = Math.round(notes.reduce((acc, n) => acc + n.dur, 0) * 1000);

    if (this.muted) {
      if (onDone) {
        const t = window.setTimeout(onDone, Math.min(totalMs, 1400));
        this.activeStopTimers.push(t);
      }
      return totalMs;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      if (onDone) {
        const t = window.setTimeout(onDone, 600);
        this.activeStopTimers.push(t);
      }
      return 600;
    }

    if (this.ambientMasterGain) {
      this.ambientMasterGain.gain.setTargetAtTime(0.2, ctx.currentTime, 0.15);
    }

    const now = ctx.currentTime + 0.04;
    let tCursor = now;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.24, now);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1650, now);
    lowpass.Q.setValueAtTime(1.4, now);
    masterGain.connect(lowpass);
    lowpass.connect(ctx.destination);
    this.activeNodes.push(masterGain, lowpass);

    let prevFreq = midiToFreq(notes[0].midi);

    notes.forEach((step) => {
      const freq = midiToFreq(step.midi);
      const oscMain = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const noteGain = ctx.createGain();

      oscMain.type = 'triangle';
      oscHarm.type = 'sine';

      if (step.glideFromPrev) {
        oscMain.frequency.setValueAtTime(prevFreq, tCursor);
        oscMain.frequency.exponentialRampToValueAtTime(
          freq,
          tCursor + Math.min(0.14, step.dur * 0.4),
        );
        oscHarm.frequency.setValueAtTime(prevFreq * 2, tCursor);
        oscHarm.frequency.exponentialRampToValueAtTime(
          freq * 2,
          tCursor + Math.min(0.14, step.dur * 0.4),
        );
      } else {
        oscMain.frequency.setValueAtTime(freq, tCursor);
        oscHarm.frequency.setValueAtTime(freq * 2, tCursor);
      }

      if (step.vibrato && step.vibrato > 0) {
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.setValueAtTime(5.6, tCursor);
        lfoGain.gain.setValueAtTime(step.vibrato, tCursor);
        lfo.connect(lfoGain);
        lfoGain.connect(oscMain.frequency);
        lfo.start(tCursor + 0.08);
        lfo.stop(tCursor + step.dur);
        this.activeNodes.push(lfo, lfoGain);
      }

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.22, tCursor);

      noteGain.gain.setValueAtTime(0.001, tCursor);
      noteGain.gain.linearRampToValueAtTime(0.95, tCursor + 0.06);
      noteGain.gain.setValueAtTime(0.85, tCursor + step.dur - 0.08);
      noteGain.gain.exponentialRampToValueAtTime(0.001, tCursor + step.dur);

      oscMain.connect(noteGain);
      oscHarm.connect(harmGain);
      harmGain.connect(noteGain);
      noteGain.connect(masterGain);

      oscMain.start(tCursor);
      oscHarm.start(tCursor);
      oscMain.stop(tCursor + step.dur + 0.02);
      oscHarm.stop(tCursor + step.dur + 0.02);

      this.activeNodes.push(oscMain, oscHarm, harmGain, noteGain);
      prevFreq = freq;
      tCursor += step.dur;
    });

    if (onDone) {
      const doneTimer = window.setTimeout(onDone, totalMs + 60);
      this.activeStopTimers.push(doneTimer);
    }

    return totalMs;
  }

  public playSfx(
    type: 'pickup' | 'step' | 'jump' | 'success' | 'error' | 'victory' | 'greet',
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'greet') {
      const freqs = [392.0, 523.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        g.gain.setValueAtTime(0.001, now + idx * 0.08);
        g.gain.linearRampToValueAtTime(0.09, now + idx * 0.08 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.26);
      });
    } else if (type === 'pickup') {
      const freqs = [523.25, 659.25, 783.99];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * (0.97 + Math.random() * 0.06), now + idx * 0.06);
        g.gain.setValueAtTime(0.001, now + idx * 0.06);
        g.gain.linearRampToValueAtTime(0.16, now + idx * 0.06 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.26);
      });
    } else if (type === 'step') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.06);
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'jump') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'success') {
      const freqs = [392.0, 466.16, 523.25, 622.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        g.gain.setValueAtTime(0.001, now + idx * 0.08);
        g.gain.linearRampToValueAtTime(0.18, now + idx * 0.08 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.38);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.4);
      });
    } else if (type === 'error') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.18);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === 'victory') {
      this.playPhrase('pentas_final');
    }
  }
}

export const nahawandAudio = new NahawandAudioEngine();
