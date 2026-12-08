export type AmbientAudioPreset = 'off' | 'rain' | 'brown' | 'hum' | 'chime_pad';

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeSource: AudioNode | null = null;
  private extraNodes: AudioNode[] = [];
  private padTimer: number | null = null;
  private currentPreset: AmbientAudioPreset = 'off';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  stop(): void {
    if (this.padTimer !== null) {
      window.clearInterval(this.padTimer);
      this.padTimer = null;
    }
    for (const node of this.extraNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore stop/disconnect errors
      }
    }
    this.extraNodes = [];
    if (this.activeSource) {
      try {
        if (
          'stop' in this.activeSource &&
          typeof (this.activeSource as AudioScheduledSourceNode).stop === 'function'
        ) {
          (this.activeSource as AudioScheduledSourceNode).stop();
        }
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
    this.currentPreset = 'off';
  }

  start(preset: AmbientAudioPreset, volume = 0.25): void {
    if (preset === 'off') {
      this.stop();
      return;
    }
    if (this.currentPreset === preset && this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(Math.max(0.02, Math.min(0.6, volume)), this.ctx.currentTime, 0.08);
      return;
    }

    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(Math.max(0.02, Math.min(0.55, volume)), ctx.currentTime + 0.6);
    master.connect(ctx.destination);
    this.masterGain = master;
    this.currentPreset = preset;

    if (preset === 'chime_pad') {
      // Soft calm warm chord pad (sine/triangle blend) for Calm Corner
      const freqs = [261.63, 329.63, 392.0]; // C major warm triad
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        g.gain.setValueAtTime(0.11, ctx.currentTime);
        osc.connect(g);
        g.connect(master);
        osc.start();
        this.extraNodes.push(osc, g);
      }
      // Subtle gentle bell pulse every 9 seconds
      const playSoftBell = () => {
        if (!this.ctx || !this.masterGain || this.currentPreset !== 'chime_pad') return;
        const bellOsc = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bellOsc.type = 'sine';
        bellOsc.frequency.setValueAtTime(523.25, this.ctx.currentTime);
        bellGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
        bellGain.gain.exponentialRampToValueAtTime(0.09, this.ctx.currentTime + 0.3);
        bellGain.gain.exponentialRampToValueAtTime(0.0005, this.ctx.currentTime + 3.4);
        bellOsc.connect(bellGain);
        bellGain.connect(this.masterGain);
        bellOsc.start();
        bellOsc.stop(this.ctx.currentTime + 3.5);
      };
      this.padTimer = window.setInterval(playSoftBell, 9000);
      return;
    }

    // Generate 3-second seamless noise buffer
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const output = buffer.getChannelData(0);

    if (preset === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 3.2;
      }
    } else if (preset === 'rain') {
      // Pink-ish noise for rain texture
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
    } else {
      // 'hum' — warm low brown drone + gentle room tone
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.015 * white) / 1.015;
        output[i] = lastOut * 2.4;
      }
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    if (preset === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, ctx.currentTime);
      filter.Q.setValueAtTime(0.55, ctx.currentTime);
    } else if (preset === 'brown') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, ctx.currentTime);
    } else {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(210, ctx.currentTime);
    }

    noise.connect(filter);
    filter.connect(master);
    noise.start();
    this.activeSource = noise;
    this.extraNodes.push(filter);
  }
}

export const ambientAudio = new AmbientAudioEngine();
