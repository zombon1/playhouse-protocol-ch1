import { GrabPackState, ScannerState } from '../mechanics/grabpack';

const HUD_STYLE_ID = 'playhouse-hud-styles';
const SCAN_RING_RADIUS = 26;
const SCAN_RING_CIRCUMFERENCE = 2 * Math.PI * SCAN_RING_RADIUS;

const HUD_CSS = `
#grabpack-hud {
  position: fixed;
  left: 24px;
  bottom: 122px;
  z-index: 10;
  pointer-events: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 5px;
  background: rgba(14, 18, 26, 0.86);
  border: 1px solid #2b4a78;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  letter-spacing: 1px;
  color: #cfe4ff;
  transition: border-color 0.12s ease, box-shadow 0.12s ease;
}
#grabpack-hud.active {
  border-color: #58a6ff;
  box-shadow: 0 0 14px rgba(88, 166, 255, 0.35);
}
.hand-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #2f81f7;
  box-shadow: 0 0 8px rgba(47, 129, 247, 0.7);
}
.hand-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.hand-status {
  color: #79c0ff;
  font-size: 11px;
}
.crosshair.in-range {
  background: #58a6ff;
  width: 9px;
  height: 9px;
  box-shadow: 0 0 8px rgba(88, 166, 255, 0.85);
}
.crosshair.attached {
  background: #3fb950;
  width: 10px;
  height: 10px;
  box-shadow: 0 0 10px rgba(63, 185, 80, 0.9);
}
#scan-ring-hud {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 11;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.12s ease;
}
#scan-ring-hud.visible {
  opacity: 1;
}
.scan-ring-svg {
  width: 68px;
  height: 68px;
  transform: rotate(-90deg);
}
.scan-ring-track {
  fill: none;
  stroke: rgba(255, 255, 255, 0.18);
  stroke-width: 5;
}
.scan-ring-fill {
  fill: none;
  stroke: #58a6ff;
  stroke-width: 5;
  stroke-linecap: round;
  filter: drop-shadow(0 0 6px rgba(88, 166, 255, 0.85));
}
#scan-ring-hud.complete .scan-ring-fill {
  stroke: #3fb950;
  filter: drop-shadow(0 0 8px rgba(63, 185, 80, 0.9));
}
.scan-ring-label {
  padding: 3px 8px;
  border-radius: 4px;
  background: rgba(14, 18, 26, 0.85);
  border: 1px solid #2b4a78;
  font-family: 'Courier New', monospace;
  font-size: 11px;
  letter-spacing: 1px;
  color: #79c0ff;
  white-space: nowrap;
}
#scan-ring-hud.complete .scan-ring-label {
  border-color: #2ea043;
  color: #56d364;
}
#autosave-hud {
  position: fixed; right: 24px; bottom: 72px; z-index: 12; pointer-events: none;
  display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 5px;
  background: rgba(14, 18, 26, 0.9); border: 1px solid #2ea043;
  font-family: 'Courier New', monospace; font-size: 11px; letter-spacing: 1px; color: #56d364;
  opacity: 0; transform: translateY(6px); transition: opacity 0.2s ease, transform 0.2s ease;
}
#autosave-hud.visible { opacity: 1; transform: translateY(0); }
.autosave-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #3fb950; box-shadow: 0 0 8px rgba(63, 185, 80, 0.85);
}
#grabpack-hud.hidden { display: none; }
#grabpack-red-hud {
  position: fixed;
  left: 24px;
  bottom: 66px;
  z-index: 10;
  pointer-events: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 5px;
  background: rgba(14, 18, 26, 0.86);
  border: 1px solid #782b2b;
  font-family: 'Courier New', monospace;
  font-size: 12px;
  letter-spacing: 1px;
  color: #ffd6cf;
  transition: border-color 0.12s ease, box-shadow 0.12s ease;
}
#grabpack-red-hud.active {
  border-color: #ff6b6b;
  box-shadow: 0 0 14px rgba(255, 107, 107, 0.35);
}
#grabpack-red-hud.hidden { display: none; }
.hand-dot-red {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #e53935;
  box-shadow: 0 0 8px rgba(229, 57, 53, 0.75);
}
.hand-status-red {
  color: #ff9e9e;
  font-size: 11px;
}
#interact-prompt {
  display: none;
  position: fixed; top: calc(50% + 42px); left: 50%; transform: translateX(-50%);
  z-index: 12; pointer-events: none; padding: 6px 12px; border-radius: 4px;
  background: rgba(12, 16, 24, 0.88); border: 1px solid #58a6ff;
  font-family: 'Courier New', monospace; font-size: 12px; letter-spacing: 1px; color: #e6edf3;
  white-space: nowrap;
}
#interact-prompt.visible { display: block; }
#vhs-crt-hud {
  position: fixed; left: 50%; bottom: 26px; transform: translateX(-50%);
  z-index: 13; pointer-events: none; width: min(560px, 88vw); padding: 10px 16px;
  border-radius: 5px; border: 1px solid #3fb950;
  background: repeating-linear-gradient(0deg, rgba(10, 18, 14, 0.92) 0px, rgba(10, 18, 14, 0.92) 2px, rgba(20, 36, 26, 0.92) 3px);
  font-family: 'Courier New', monospace; color: #d8ffe2;
  opacity: 0; transition: opacity 0.18s ease;
}
#vhs-crt-hud.visible { opacity: 1; }
.vhs-title { font-size: 11px; letter-spacing: 1.5px; color: #56d364; margin-bottom: 4px; }
.vhs-subtitle { font-size: 13px; line-height: 1.4; min-height: 18px; }
.vhs-bar { margin-top: 8px; height: 3px; background: rgba(255, 255, 255, 0.16); border-radius: 2px; overflow: hidden; }
.vhs-bar-fill { height: 100%; width: 0%; background: #3fb950; transition: width 0.08s linear; }
#fps-hud {
  position: fixed;
  right: 24px;
  top: 24px;
  z-index: 10;
  pointer-events: none;
  padding: 8px 14px;
  border-radius: 4px;
  background: rgba(18, 18, 22, 0.85);
  border: 1px solid #333;
  font-family: 'Courier New', monospace;
  font-size: 13px;
  letter-spacing: 1px;
  color: #79c0ff;
}
`;

const STATE_LABELS: Record<GrabPackState, string> = {
  IDLE: 'READY',
  EXTENDING: 'LAUNCHING',
  ATTACHED: 'ATTACHED',
  RETRACTING: 'RETRACTING',
};

export class HudController {
  private readonly container: HTMLDivElement;
  private readonly statusEl: HTMLSpanElement;
  private readonly redContainer: HTMLDivElement;
  private readonly redStatusEl: HTMLSpanElement;
  private readonly scanContainer: HTMLDivElement;
  private readonly scanRingFill: SVGCircleElement;
  private readonly scanLabelEl: HTMLSpanElement;
  private readonly autoSaveEl: HTMLDivElement;
  private readonly autoSaveTextEl: HTMLSpanElement;
  private readonly interactPromptEl: HTMLDivElement;
  private readonly vhsOverlayEl: HTMLDivElement;
  private readonly vhsTitleEl: HTMLDivElement;
  private readonly vhsSubEl: HTMLDivElement;
  private readonly vhsFillEl: HTMLDivElement;
  private readonly fpsEl: HTMLDivElement;
  private fpsFrames = 0;
  private fpsLastSampleMs = 0;
  private autoSaveTimer: number | null = null;
  private readonly crosshair: HTMLElement | null;

  constructor() {
    this.injectStyles();
    this.crosshair = document.querySelector('.crosshair');

    this.container = document.createElement('div');
    this.container.id = 'grabpack-hud';
    this.container.innerHTML = `
      <span class="hand-dot"></span>
      <div class="hand-meta">
        <span>LMB // BLUE HAND</span>
        <span class="hand-status" id="grabpack-status">READY</span>
      </div>
    `;

    this.redContainer = document.createElement('div');
    this.redContainer.id = 'grabpack-red-hud';
    this.redContainer.classList.add('hidden');
    this.redContainer.innerHTML = `
      <span class="hand-dot-red"></span>
      <div class="hand-meta">
        <span>RMB // RED HAND</span>
        <span class="hand-status-red" id="grabpack-red-status">READY</span>
      </div>
    `;

    this.scanContainer = document.createElement('div');
    this.scanContainer.id = 'scan-ring-hud';
    this.scanContainer.innerHTML = `
      <svg class="scan-ring-svg" viewBox="0 0 68 68">
        <circle class="scan-ring-track" cx="34" cy="34" r="${SCAN_RING_RADIUS}"></circle>
        <circle
          class="scan-ring-fill"
          cx="34"
          cy="34"
          r="${SCAN_RING_RADIUS}"
          stroke-dasharray="${SCAN_RING_CIRCUMFERENCE.toFixed(2)}"
          stroke-dashoffset="${SCAN_RING_CIRCUMFERENCE.toFixed(2)}"
        ></circle>
      </svg>
      <span class="scan-ring-label">SCANNING 0%</span>
    `;

    this.autoSaveEl = document.createElement('div');
    this.autoSaveEl.id = 'autosave-hud';
    this.autoSaveEl.innerHTML = `<span class="autosave-dot"></span><span class="autosave-text">CHECKPOINT SAVED</span>`;

    this.interactPromptEl = document.createElement('div');
    this.interactPromptEl.id = 'interact-prompt';

    this.vhsOverlayEl = document.createElement('div');
    this.vhsOverlayEl.id = 'vhs-crt-hud';
    this.vhsOverlayEl.innerHTML = `
      <div class="vhs-title"></div>
      <div class="vhs-subtitle"></div>
      <div class="vhs-bar"><div class="vhs-bar-fill"></div></div>
    `;

    this.fpsEl = document.createElement('div');
    this.fpsEl.id = 'fps-hud';
    this.fpsEl.textContent = '-- FPS';

    const overlay = document.getElementById('hud-overlay') ?? document.body;
    overlay.appendChild(this.container);
    overlay.appendChild(this.redContainer);
    overlay.appendChild(this.scanContainer);
    overlay.appendChild(this.autoSaveEl);
    overlay.appendChild(this.interactPromptEl);
    overlay.appendChild(this.vhsOverlayEl);
    overlay.appendChild(this.fpsEl);
    this.statusEl = this.container.querySelector('#grabpack-status') as HTMLSpanElement;
    this.redStatusEl = this.redContainer.querySelector('#grabpack-red-status') as HTMLSpanElement;
    this.scanRingFill = this.scanContainer.querySelector('.scan-ring-fill') as SVGCircleElement;
    this.scanLabelEl = this.scanContainer.querySelector('.scan-ring-label') as HTMLSpanElement;
    this.autoSaveTextEl = this.autoSaveEl.querySelector('.autosave-text') as HTMLSpanElement;
    this.vhsTitleEl = this.vhsOverlayEl.querySelector('.vhs-title') as HTMLDivElement;
    this.vhsSubEl = this.vhsOverlayEl.querySelector('.vhs-subtitle') as HTMLDivElement;
    this.vhsFillEl = this.vhsOverlayEl.querySelector('.vhs-bar-fill') as HTMLDivElement;
  }

  public update(
    state: GrabPackState,
    cableLength: number,
    maxReach: number,
    inRange: boolean
  ): void {
    const label = STATE_LABELS[state];
    const lengthInfo =
      state === 'IDLE' ? '' : ` (${cableLength.toFixed(1)}m / ${maxReach}m)`;
    this.statusEl.textContent = `${label}${lengthInfo}`;
    this.container.classList.toggle('active', state !== 'IDLE');

    if (this.crosshair) {
      this.crosshair.classList.toggle('attached', state === 'ATTACHED');
      this.crosshair.classList.toggle('in-range', state === 'IDLE' && inRange);
    }
  }

  public updateScanProgress(
    state: ScannerState,
    progress: number,
    attachedToScanner: boolean
  ): void {
    const clamped = Math.min(1, Math.max(0, progress));
    const show = state === 'SCANNING' || (state === 'COMPLETED' && attachedToScanner);
    this.scanContainer.classList.toggle('visible', show);
    this.scanContainer.classList.toggle('complete', state === 'COMPLETED');

    const offset = SCAN_RING_CIRCUMFERENCE * (1 - (state === 'COMPLETED' ? 1 : clamped));
    this.scanRingFill.setAttribute('stroke-dashoffset', offset.toFixed(2));
    this.scanLabelEl.textContent =
      state === 'COMPLETED'
        ? 'SCAN COMPLETE'
        : `SCANNING ${Math.round(clamped * 100)}%`;
  }

  public showAutoSave(zoneLabel?: string, durationMs = 2600): void {
    this.autoSaveTextEl.textContent = zoneLabel
      ? `CHECKPOINT SAVED // ${zoneLabel}`
      : 'CHECKPOINT SAVED';
    this.autoSaveEl.classList.add('visible');
    if (this.autoSaveTimer !== null) {
      window.clearTimeout(this.autoSaveTimer);
    }
    this.autoSaveTimer = window.setTimeout(() => {
      this.autoSaveEl.classList.remove('visible');
      this.autoSaveTimer = null;
    }, durationMs);
  }

  public setGrabPackEquipped(equipped: boolean): void {
    this.container.classList.toggle('hidden', !equipped);
  }

  public setRightHandEquipped(equipped: boolean): void {
    this.redContainer.classList.toggle('hidden', !equipped);
  }

  public updateRightHand(
    state: GrabPackState,
    cableLength: number,
    maxReach: number,
    carryingToy = false
  ): void {
    if (carryingToy) {
      this.redStatusEl.textContent = 'HOLDING PLUSH TOY';
      this.redContainer.classList.add('active');
      return;
    }
    const label = STATE_LABELS[state];
    const lengthInfo = state === 'IDLE' ? '' : ` (${cableLength.toFixed(1)}m / ${maxReach}m)`;
    this.redStatusEl.textContent = `${label}${lengthInfo}`;
    this.redContainer.classList.toggle('active', state !== 'IDLE');
  }

  public setInteractPrompt(text: string | null): void {
    if (!text) {
      this.interactPromptEl.classList.remove('visible');
      this.interactPromptEl.textContent = '';
      return;
    }
    this.interactPromptEl.textContent = text;
    this.interactPromptEl.classList.add('visible');
  }

  public updateVhsOverlay(title: string | null, subtitle: string | null, progress: number): void {
    const visible = Boolean(title);
    this.vhsOverlayEl.classList.toggle('visible', visible);
    if (!visible) return;
    this.vhsTitleEl.textContent = title ?? '';
    this.vhsSubEl.textContent = subtitle ?? '';
    this.vhsFillEl.style.width = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
  }

  public updateFps(nowMs: number): void {
    if (this.fpsLastSampleMs === 0) {
      this.fpsLastSampleMs = nowMs;
      return;
    }
    this.fpsFrames += 1;
    const elapsed = nowMs - this.fpsLastSampleMs;
    if (elapsed >= 250) {
      const fps = Math.round((this.fpsFrames * 1000) / elapsed);
      this.fpsEl.textContent = `${fps} FPS`;
      this.fpsFrames = 0;
      this.fpsLastSampleMs = nowMs;
    }
  }

  public dispose(): void {
    if (this.autoSaveTimer !== null) {
      window.clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    this.container.remove();
    this.redContainer.remove();
    this.scanContainer.remove();
    this.autoSaveEl.remove();
    this.interactPromptEl.remove();
    this.vhsOverlayEl.remove();
    this.fpsEl.remove();
    if (this.crosshair) {
      this.crosshair.classList.remove('in-range', 'attached');
    }
  }

  private injectStyles(): void {
    if (document.getElementById(HUD_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = HUD_STYLE_ID;
    style.textContent = HUD_CSS;
    document.head.appendChild(style);
  }
}
