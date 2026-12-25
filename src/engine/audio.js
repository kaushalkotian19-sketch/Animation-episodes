/**
 * Audio & Lip-Sync Engine:
 * - Loads real MP3/WAV dialogue & SFX cues from public/episodes/ep01/ or drag-and-drop overrides
 * - Falls back automatically to atmospheric Web Audio horror synths if any file is missing
 * - Routes dialogue (real OR synth fallback) through a dedicated AnalyserNode so RMS amplitude
 *   swaps character mouth_closed / mouth_open sprites smoothly with hysteresis
 * - Exposes a MediaStreamAudioDestinationNode track so MediaRecorder exports video WITH audio
 */

export class AudioLipSyncEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.dialogueGain = null;
    this.sfxGain = null;
    this.dialogueAnalyser = null;
    this.mediaDest = null;
    this.timeData = null;

    this.rawBuffers = new Map(); // relPath -> ArrayBuffer (can arrive before AudioContext unlock)
    this.decodedBuffers = new Map(); // relPath -> AudioBuffer

    this.muted = false;
    this.mouthOpenThreshold = 0.085;
    this.currentAmplitude = 0;
    this.isMouthOpen = false;
    this.mouthHoldFrames = 0;

    this.activeAmbient = null;
    this.activeNodes = new Set();
    this.triggeredCueIds = new Set();
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.85;

    this.dialogueGain = this.ctx.createGain();
    this.dialogueGain.gain.value = 1.0;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.72;

    this.dialogueAnalyser = this.ctx.createAnalyser();
    this.dialogueAnalyser.fftSize = 512;
    this.dialogueAnalyser.smoothingTimeConstant = 0.42;
    this.timeData = new Float32Array(this.dialogueAnalyser.fftSize);

    this.mediaDest = this.ctx.createMediaStreamDestination();

    // Dialogue -> Analyser -> Master -> Speakers + Recorder
    this.dialogueGain.connect(this.dialogueAnalyser);
    this.dialogueAnalyser.connect(this.masterGain);

    // SFX -> Master -> Speakers + Recorder (never pollutes lip-sync analyser!)
    this.sfxGain.connect(this.masterGain);

    this.masterGain.connect(this.ctx.destination);
    this.masterGain.connect(this.mediaDest);

    // Decode any ArrayBuffers preloaded before user gesture
    for (const [key, ab] of this.rawBuffers.entries()) {
      if (!this.decodedBuffers.has(key)) {
        this.decodeOne(key, ab);
      }
    }

    return this.ctx;
  }

  async registerBuffer(relPath, arrayBuffer) {
    // Store a clean copy because decodeAudioData detaches buffers
    const copy = arrayBuffer.slice(0);
    this.rawBuffers.set(relPath, copy);
    if (this.ctx) {
      await this.decodeOne(relPath, copy);
    }
  }

  async decodeOne(relPath, arrayBuffer) {
    if (!this.ctx) return;
    try {
      const cloned = arrayBuffer.slice(0);
      const audioBuf = await this.ctx.decodeAudioData(cloned);
      this.decodedBuffers.set(relPath, audioBuf);
    } catch {
      this.decodedBuffers.delete(relPath);
    }
  }

  removeBuffer(relPath) {
    this.rawBuffers.delete(relPath);
    this.decodedBuffers.delete(relPath);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  setMouthThreshold(val) {
    this.mouthOpenThreshold = Math.max(0.01, Math.min(0.45, Number(val) || 0.085));
  }

  getAudioStreamTrack() {
    this.ensureContext();
    return this.mediaDest?.stream?.getAudioTracks?.()[0] || null;
  }

  resetTriggers() {
    this.triggeredCueIds.clear();
  }

  stopAllOneShots() {
    for (const node of this.activeNodes) {
      try {
        node.stop?.();
        node.disconnect?.();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeNodes.clear();
  }

  startAmbient(ambientDef) {
    const ctx = this.ensureContext();
    if (!ctx || this.activeAmbient) return;

    const gainNode = ctx.createGain();
    const targetGain = ambientDef?.gain ?? 0.18;
    gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(0.001, targetGain * 0.55), ctx.currentTime + 1.2);
    gainNode.connect(this.sfxGain);

    const relPath = ambientDef?.src;
    const buffer = relPath ? this.decodedBuffers.get(relPath) : null;

    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gainNode);
      src.start();
      this.activeAmbient = { stop: () => { try { src.stop(); gainNode.disconnect(); } catch {} } };
      return;
    }

    // Fallback: eerie detuned sub-bass room drone
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscA.frequency.value = 46;
    oscB.type = 'triangle';
    oscB.frequency.value = 46.85;

    filter.type = 'lowpass';
    filter.frequency.value = 140;
    filter.Q.value = 4.2;

    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gainNode);

    oscA.start();
    oscB.start();
    lfo.start();

    this.activeAmbient = {
      stop: () => {
        try {
          oscA.stop();
          oscB.stop();
          lfo.stop();
          gainNode.disconnect();
        } catch {}
      }
    };
  }

  stopAmbient() {
    if (this.activeAmbient) {
      this.activeAmbient.stop();
      this.activeAmbient = null;
    }
  }

  /**
   * Check and fire any dialogue or SFX cues entering the current timeline window.
   */
  syncTimeline(shot, localTime, isPlaying) {
    if (!isPlaying || !shot) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Dialogue cues
    for (const d of shot.dialogue || []) {
      const key = `dlg_${shot.id}_${d.id}`;
      if (!this.triggeredCueIds.has(key) && localTime >= d.start && localTime < d.end - 0.12) {
        this.triggeredCueIds.add(key);
        const offset = Math.max(0, localTime - d.start);
        const remaining = Math.max(0.2, d.end - localTime);
        this.playDialogue(d, offset, remaining);
      }
    }

    // SFX cues
    for (const sfx of shot.sfx || []) {
      const key = `sfx_${shot.id}_${sfx.id}`;
      if (!this.triggeredCueIds.has(key) && localTime >= sfx.at && localTime <= sfx.at + 0.35) {
        this.triggeredCueIds.add(key);
        this.playSfx(sfx);
      }
    }
  }

  playDialogue(dialogue, offset = 0, duration = 2.5) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const buf = dialogue.audio ? this.decodedBuffers.get(dialogue.audio) : null;
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.dialogueGain);
      const startAt = Math.min(offset, Math.max(0, buf.duration - 0.05));
      src.start(ctx.currentTime, startAt);
      this.activeNodes.add(src);
      src.onended = () => this.activeNodes.delete(src);
      return;
    }

    // Fallback: eerie formant-filtered syllabic whisper cadence so AnalyserNode lip-sync
    // animates cleanly even before MP3/WAV voiceover files are uploaded!
    const now = ctx.currentTime;
    const pitch = dialogue.synthPitch || 175;
    const text = dialogue.text || '......';
    const tokens = text.split(/\s+/).filter(Boolean);
    const step = Math.max(0.11, duration / Math.max(1, tokens.length * 1.45));

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch, now);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 620;
    formant.Q.value = 3.2;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);

    let cursor = now + 0.03;
    const endTime = now + duration;
    tokens.forEach((word, idx) => {
      const syllables = Math.max(1, Math.min(3, Math.ceil(word.length / 4)));
      for (let s = 0; s < syllables; s++) {
        if (cursor >= endTime - 0.08) break;
        const len = Math.min(step * 0.72, endTime - cursor - 0.02);
        const fShift = 440 + ((word.charCodeAt(s % word.length) * 19) % 720);
        const pDrift = pitch * (0.94 + Math.sin(idx * 1.7 + s) * 0.07);
        osc.frequency.setTargetAtTime(pDrift, cursor, 0.02);
        formant.frequency.setTargetAtTime(fShift, cursor, 0.02);
        env.gain.setTargetAtTime(0.24, cursor, 0.015);
        env.gain.setTargetAtTime(0.008, cursor + len * 0.78, 0.025);
        cursor += step;
      }
      if (/[.,!?…]/.test(word)) {
        cursor += step * 0.45;
      }
    });

    env.gain.setTargetAtTime(0.0001, endTime, 0.04);

    osc.connect(formant);
    formant.connect(env);
    env.connect(this.dialogueGain);

    osc.start(now);
    osc.stop(endTime + 0.1);
    this.activeNodes.add(osc);
    osc.onended = () => {
      this.activeNodes.delete(osc);
      try { env.disconnect(); formant.disconnect(); } catch {}
    };
  }

  playSfx(sfx) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const buf = sfx.audio ? this.decodedBuffers.get(sfx.audio) : null;
    if (buf) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = sfx.gain ?? 0.5;
      src.buffer = buf;
      src.connect(g);
      g.connect(this.sfxGain);
      src.start();
      this.activeNodes.add(src);
      src.onended = () => this.activeNodes.delete(src);
      return;
    }

    this.triggerHorrorSynth(sfx.fallbackSynth || 'stinger', sfx.gain ?? 0.35, sfx.duration ?? 1.4);
  }

  /**
   * Procedural Web Audio horror SFX synth fallbacks.
   */
  triggerHorrorSynth(type, gainLevel = 0.35, duration = 1.4) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const track = (node) => {
      this.activeNodes.add(node);
      node.onended = () => this.activeNodes.delete(node);
    };

    if (type === 'footstep') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      g.gain.setValueAtTime(gainLevel * 0.85, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.18);
      track(osc);
      return;
    }

    if (type === 'heartbeat') {
      [0, 0.24].forEach((delay, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const peak = idx === 0 ? gainLevel : gainLevel * 0.72;
        osc.frequency.setValueAtTime(idx === 0 ? 64 : 54, now + delay);
        osc.frequency.exponentialRampToValueAtTime(28, now + delay + 0.18);
        g.gain.setValueAtTime(0.001, now + delay);
        g.gain.linearRampToValueAtTime(peak, now + delay + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.24);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + delay);
        osc.stop(now + delay + 0.26);
        track(osc);
      });
      return;
    }

    if (type === 'chalk_burst') {
      const bufSize = Math.floor(ctx.sampleRate * duration);
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + duration);
      filter.Q.value = 0.85;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainLevel * 0.9, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + duration + 0.05);
      track(src);
      return;
    }

    if (type === 'mirror_ripple') {
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const g = ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(280, now);
      carrier.frequency.exponentialRampToValueAtTime(145, now + duration);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(6.5, now);
      modGain.gain.value = 48;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainLevel * 0.45, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(g);
      g.connect(this.sfxGain);

      carrier.start(now);
      mod.start(now);
      carrier.stop(now + duration + 0.05);
      mod.stop(now + duration + 0.05);
      track(carrier);
      return;
    }

    if (type === 'ink_blackout') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, now);
      filter.frequency.exponentialRampToValueAtTime(55, now + duration);

      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + duration);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainLevel * 0.72, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.05);
      track(osc);
      return;
    }

    if (type === 'pass_glow') {
      const notes = [523.25, 659.25, 987.77];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.001, now + i * 0.08);
        g.gain.linearRampToValueAtTime(gainLevel * 0.22, now + i * 0.08 + 0.3);
        g.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + i * 0.08);
        osc.stop(now + duration + 0.05);
        track(osc);
      });
      return;
    }

    // Default horror dissonance stinger
    [110, 116.54, 233.08, 466.16].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.96, now + duration);
      filter.type = 'bandpass';
      filter.frequency.value = 340 + idx * 240;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainLevel * 0.28, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.05);
      track(osc);
    });
  }

  /**
   * Preview a specific audio cue (real buffer if uploaded, otherwise horror synth).
   */
  previewAudioItem(item) {
    this.ensureContext();
    if (!item) return;
    const buf = this.decodedBuffers.get(item.relPath);
    if (buf && this.ctx) {
      const src = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      g.gain.value = 0.72;
      src.buffer = buf;
      src.connect(g);
      g.connect(item.category.includes('Dialogue') ? this.dialogueGain : this.sfxGain);
      src.start();
      this.activeNodes.add(src);
      src.onended = () => this.activeNodes.delete(src);
    } else if (item.fallbackSynth) {
      this.triggerHorrorSynth(item.fallbackSynth, 0.35, 1.5);
    } else {
      this.playDialogue({ text: item.sublabel || 'testing lip sync', synthPitch: 175 }, 0, 1.8);
    }
  }

  /**
   * Computes live RMS amplitude from AnalyserNode to drive mouth_closed / mouth_open swaps.
   */
  sampleLipSync() {
    if (!this.dialogueAnalyser || !this.timeData) {
      this.currentAmplitude *= 0.85;
      this.isMouthOpen = false;
      return { amplitude: this.currentAmplitude, isMouthOpen: false };
    }

    this.dialogueAnalyser.getFloatTimeDomainData(this.timeData);
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = this.timeData[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    // Boost slightly for responsive anime mouth flaps
    this.currentAmplitude = rms * 2.1;

    if (this.currentAmplitude >= this.mouthOpenThreshold) {
      this.isMouthOpen = true;
      this.mouthHoldFrames = 3;
    } else if (this.mouthHoldFrames > 0) {
      this.mouthHoldFrames -= 1;
    } else {
      this.isMouthOpen = false;
    }

    return {
      amplitude: Math.min(1, this.currentAmplitude),
      isMouthOpen: this.isMouthOpen
    };
  }

  dispose() {
    this.stopAllOneShots();
    this.stopAmbient();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
