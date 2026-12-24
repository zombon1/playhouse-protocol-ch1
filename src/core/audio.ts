export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.8;
  private scanOsc: OscillatorNode | null = null;
  private scanGain: GainNode | null = null;

  public setMasterVolume(volume: number): void {
    const clamped = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0.8));
    this.masterVolume = clamped;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(clamped, this.ctx.currentTime);
    }
  }

  public playGrabPackLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;

    // Pneumatic spring chirp
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.13);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(oscGain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    // Filtered air hiss
    this.playNoiseBurst(ctx, now, 0.14, 1400, 0.16);
  }

  public playGrabPackAttach(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playGrabPackRetract(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.22);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.Q.value = 2.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter).connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playGrabPackDock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.06);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public updateScanTone(active: boolean, progress: number): void {
    if (!active) {
      this.stopScanTone();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const clamped = Math.min(1, Math.max(0, progress));
    const targetFreq = 240 + clamped * 680;

    if (!this.scanOsc || !this.scanGain) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(targetFreq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      this.scanOsc = osc;
      this.scanGain = gain;
      return;
    }

    this.scanOsc.frequency.setTargetAtTime(targetFreq, now, 0.03);
  }

  public playScanComplete(): void {
    this.stopScanTone();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.11;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain).connect(this.masterGain as GainNode);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playScanCancel(): void {
    this.stopScanTone();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playShutterOpen(duration = 2.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const end = now + duration;

    // Heavy bolt unlatch thud
    const clunk = ctx.createOscillator();
    const clunkGain = ctx.createGain();
    clunk.type = 'sine';
    clunk.frequency.setValueAtTime(110, now);
    clunk.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    clunkGain.gain.setValueAtTime(0.38, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    clunk.connect(clunkGain).connect(this.masterGain);
    clunk.start(now);
    clunk.stop(now + 0.17);

    // Deep industrial motor & chain growl (low-pass filtered sawtooth)
    const motor = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const motorGain = ctx.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(46, now);
    motor.frequency.linearRampToValueAtTime(68, now + duration * 0.75);
    motor.frequency.linearRampToValueAtTime(54, end);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(210, now);
    lp.Q.value = 3.5;
    motorGain.gain.setValueAtTime(0.001, now);
    motorGain.gain.linearRampToValueAtTime(0.28, now + 0.12);
    motorGain.gain.setValueAtTime(0.24, Math.max(now + 0.15, end - 0.25));
    motorGain.gain.exponentialRampToValueAtTime(0.001, end);
    motor.connect(lp).connect(motorGain).connect(this.masterGain);
    motor.start(now);
    motor.stop(end + 0.02);

    // Sub-bass weight + gritty steel rail scrape
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(38, now);
    sub.frequency.linearRampToValueAtTime(48, end);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.26, now + 0.15);
    subGain.gain.exponentialRampToValueAtTime(0.001, end);
    sub.connect(subGain).connect(this.masterGain);
    sub.start(now);
    sub.stop(end + 0.02);

    this.playNoiseBurst(ctx, now, duration, 320, 0.2);
  }

  public playShutterLock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const slam = ctx.createOscillator();
    const gain = ctx.createGain();
    slam.type = 'sine';
    slam.frequency.setValueAtTime(92, now);
    slam.frequency.exponentialRampToValueAtTime(30, now + 0.22);
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    slam.connect(gain).connect(this.masterGain);
    slam.start(now);
    slam.stop(now + 0.26);

    this.playNoiseBurst(ctx, now, 0.16, 440, 0.24);
  }

  public playPowerOutage(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;

    // Heavy breaker trip clunk
    const clunk = ctx.createOscillator();
    const clunkGain = ctx.createGain();
    clunk.type = 'sine';
    clunk.frequency.setValueAtTime(125, now);
    clunk.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    clunkGain.gain.setValueAtTime(0.45, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    clunk.connect(clunkGain).connect(this.masterGain);
    clunk.start(now);
    clunk.stop(now + 0.24);

    // Descending facility transformer power-down hum
    const hum = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const humGain = ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(170, now + 0.04);
    hum.frequency.exponentialRampToValueAtTime(26, now + 1.35);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now + 0.04);
    lp.frequency.exponentialRampToValueAtTime(80, now + 1.35);
    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.linearRampToValueAtTime(0.28, now + 0.08);
    humGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    hum.connect(lp).connect(humGain).connect(this.masterGain);
    hum.start(now);
    hum.stop(now + 1.42);

    this.playNoiseBurst(ctx, now, 0.22, 1900, 0.18);
  }

  public playKeyYank(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const freqs = [1318.5, 1760, 2349.3];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain).connect(this.masterGain as GainNode);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  public playBlastDoorSlam(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    const gain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.32);
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    thud.connect(gain).connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.38);

    this.playNoiseBurst(ctx, now, 0.28, 520, 0.35);
  }

  public playDoorImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Metallic reverberant ram + low feral growl
    const bang = ctx.createOscillator();
    const gain = ctx.createGain();
    bang.type = 'sawtooth';
    bang.frequency.setValueAtTime(98, now);
    bang.frequency.exponentialRampToValueAtTime(34, now + 0.38);
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    bang.connect(gain).connect(this.masterGain);
    bang.start(now);
    bang.stop(now + 0.44);

    this.playNoiseBurst(ctx, now, 0.34, 780, 0.34);
  }

  public playNearMissSmash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Violent grate crunch + metallic snap + short snarl
    const snarl = ctx.createOscillator();
    const gain = ctx.createGain();
    snarl.type = 'sawtooth';
    snarl.frequency.setValueAtTime(280, now);
    snarl.frequency.exponentialRampToValueAtTime(85, now + 0.45);
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    snarl.connect(gain).connect(this.masterGain);
    snarl.start(now);
    snarl.stop(now + 0.5);

    this.playNoiseBurst(ctx, now, 0.36, 1650, 0.42);
  }

  public playJumpscareRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Layered feral screech + sub slam + white-noise static burst
    for (const [type, fStart, fEnd, vol] of [
      ['sawtooth', 540, 145, 0.42],
      ['square', 310, 92, 0.32],
      ['sine', 120, 26, 0.55],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + 0.95);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.08);
    }

    this.playNoiseBurst(ctx, now, 0.95, 1900, 0.45);
    this.playNoiseBurst(ctx, now + 0.95, 0.6, 2600, 0.32);
  }

  public playChaseFootstep(proximity = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const vol = 0.12 + Math.min(1, Math.max(0, proximity)) * 0.24;

    const thud = ctx.createOscillator();
    const gain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(95, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.08);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thud.connect(gain).connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.1);

    this.playNoiseBurst(ctx, now, 0.07, 680, vol * 0.65);
  }

  public dispose(): void {
    this.stopScanTone();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }

  private stopScanTone(): void {
    if (this.scanOsc) {
      try {
        this.scanOsc.stop();
      } catch {
        // Ignore if oscillator already stopped
      }
      this.scanOsc.disconnect();
      this.scanOsc = null;
    }
    if (this.scanGain) {
      this.scanGain.disconnect();
      this.scanGain = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    cutoffHz: number,
    volume: number
  ): void {
    if (!this.masterGain) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + duration);
  }
}
