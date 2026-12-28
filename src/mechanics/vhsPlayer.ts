export type VhsTapeColor = 'green' | 'blue';
export type VhsPlaybackState = 'IDLE' | 'PLAYING' | 'COMPLETED';
export type VhsEvent =
  | 'collect'
  | 'start'
  | 'complete'
  | 'stop'
  | 'wrong_color'
  | 'missing_tape';

export interface VhsSubtitleCue {
  start: number;
  end: number;
  text: string;
}

export interface VhsTapeDefinition {
  id: string;
  color: VhsTapeColor;
  title: string;
  duration: number;
  subtitles: readonly VhsSubtitleCue[];
}

export const GREEN_VHS_TAPE: VhsTapeDefinition = {
  id: 'vhs_green_intro',
  color: 'green',
  title: 'TAPE 01 // RECEPTION ORIENTATION',
  duration: 12,
  subtitles: [
    { start: 0, end: 4, text: 'Welcome back to the Playhouse Factory. Please check in at Reception.' },
    { start: 4, end: 8, text: 'Security is locked down — check the Gift Shop train cars from the front engine to the back for the color code.' },
    { start: 8, end: 12, text: 'Enter those four colors in order on the Security keypad to retrieve your equipment.' },
  ],
};

export const BLUE_VHS_TAPE: VhsTapeDefinition = {
  id: 'vhs_blue_grabpack',
  color: 'blue',
  title: 'TAPE 02 // GRABPACK SAFETY BRIEFING',
  duration: 12,
  subtitles: [
    { start: 0, end: 4, text: 'Introducing the GrabPack: a wearable backpack with extendable wire-guided hands.' },
    { start: 4, end: 8, text: 'Aim and hold Left Click to fire the Blue Hand at wall-mounted handprint scanners.' },
    { start: 8, end: 12, text: 'Hold the scan for five full seconds to raise the Lobby shutter into the Rotunda.' },
  ],
};

export const ZONE1_VHS_TAPES: readonly VhsTapeDefinition[] = [
  GREEN_VHS_TAPE,
  BLUE_VHS_TAPE,
];

export class VhsPlayerController {
  public state: VhsPlaybackState = 'IDLE';
  public activeTape: VhsTapeDefinition | null = null;
  public activeVcrColor: VhsTapeColor | null = null;
  public elapsed = 0;

  private readonly tapesById = new Map<string, VhsTapeDefinition>();
  private readonly collected = new Set<string>();
  private readonly played = new Set<string>();
  private readonly onEvent?: (event: VhsEvent, tape?: VhsTapeDefinition) => void;

  constructor(
    tapes: readonly VhsTapeDefinition[] = ZONE1_VHS_TAPES,
    onEvent?: (event: VhsEvent, tape?: VhsTapeDefinition) => void
  ) {
    for (const tape of tapes) {
      this.tapesById.set(tape.id, tape);
    }
    this.onEvent = onEvent;
  }

  public collectTape(tapeId: string): boolean {
    const tape = this.tapesById.get(tapeId);
    if (!tape || this.collected.has(tapeId)) return false;
    this.collected.add(tapeId);
    this.onEvent?.('collect', tape);
    return true;
  }

  public hasTape(tapeId: string): boolean {
    return this.collected.has(tapeId);
  }

  public hasTapeForColor(color: VhsTapeColor): boolean {
    for (const id of this.collected) {
      if (this.tapesById.get(id)?.color === color) return true;
    }
    return false;
  }

  public getCollectedTapes(): string[] {
    return Array.from(this.collected);
  }

  public insertIntoVcr(vcrColor: VhsTapeColor): boolean {
    for (const id of this.collected) {
      const tape = this.tapesById.get(id);
      if (tape && tape.color === vcrColor) {
        return this.startPlayback(tape, vcrColor);
      }
    }
    this.onEvent?.('missing_tape', undefined);
    return false;
  }

  public insertTapeById(tapeId: string, vcrColor: VhsTapeColor): boolean {
    const tape = this.tapesById.get(tapeId);
    if (!tape || !this.collected.has(tapeId)) {
      this.onEvent?.('missing_tape', undefined);
      return false;
    }
    if (tape.color !== vcrColor) {
      this.onEvent?.('wrong_color', tape);
      return false;
    }
    return this.startPlayback(tape, vcrColor);
  }

  public update(dt: number): void {
    if (this.state !== 'PLAYING' || !this.activeTape || dt <= 0) return;

    this.elapsed = Math.min(this.activeTape.duration, this.elapsed + dt);
    if (this.elapsed >= this.activeTape.duration) {
      this.state = 'COMPLETED';
      this.played.add(this.activeTape.id);
      this.onEvent?.('complete', this.activeTape);
    }
  }

  public stop(): void {
    if (this.state === 'IDLE') return;
    const prev = this.activeTape ?? undefined;
    this.state = 'IDLE';
    this.activeTape = null;
    this.activeVcrColor = null;
    this.elapsed = 0;
    this.onEvent?.('stop', prev);
  }

  public getCurrentSubtitle(): string | null {
    if (this.state !== 'PLAYING' || !this.activeTape) return null;
    for (const cue of this.activeTape.subtitles) {
      if (this.elapsed >= cue.start && this.elapsed < cue.end) {
        return cue.text;
      }
    }
    return null;
  }

  public getProgress(): number {
    if (!this.activeTape || this.activeTape.duration <= 0) return 0;
    return Math.min(1, Math.max(0, this.elapsed / this.activeTape.duration));
  }

  public reset(collectedIds: readonly string[] = []): void {
    this.state = 'IDLE';
    this.activeTape = null;
    this.activeVcrColor = null;
    this.elapsed = 0;
    this.collected.clear();
    this.played.clear();
    for (const id of collectedIds) {
      if (this.tapesById.has(id)) {
        this.collected.add(id);
      }
    }
  }

  private startPlayback(tape: VhsTapeDefinition, vcrColor: VhsTapeColor): boolean {
    this.activeTape = tape;
    this.activeVcrColor = vcrColor;
    this.elapsed = 0;
    this.state = 'PLAYING';
    this.onEvent?.('start', tape);
    return true;
  }
}

export class VhsVoiceSynth {
  private ctx: AudioContext | null = null;
  private volume = 0.8;
  private lastCueText: string | null = null;

  public setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0.8));
  }

  public playTone(freq: number, duration = 0.12, type: OscillatorType = 'square'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14 * this.volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public syncSubtitleVoice(subtitle: string | null): void {
    if (!subtitle) {
      this.lastCueText = null;
      return;
    }
    if (subtitle === this.lastCueText) return;
    this.lastCueText = subtitle;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const syllables = 6;
    for (let i = 0; i < syllables; i++) {
      const start = now + i * 0.16;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145 + ((i * 37) % 65), start);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750 + ((i * 190) % 500), start);
      filter.Q.value = 3.2;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09 * this.volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.14);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }
}
