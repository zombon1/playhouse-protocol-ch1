import { GrabPackState, ScannerState } from '../mechanics/grabpack';

const HUD_STYLE_ID = 'playhouse-hud-styles';
const SCAN_RING_RADIUS = 26;
const SCAN_RING_CIRCUMFERENCE = 2 * Math.PI * SCAN_RING_RADIUS;

const HUD_CSS = `
#grabpack-hud {
  position: fixed;
  left: 24px;
  bottom: 72px;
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
  private readonly scanContainer: HTMLDivElement;
  private readonly scanRingFill: SVGCircleElement;
  private readonly scanLabelEl: HTMLSpanElement;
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

    const overlay = document.getElementById('hud-overlay') ?? document.body;
    overlay.appendChild(this.container);
    overlay.appendChild(this.scanContainer);
    this.statusEl = this.container.querySelector('#grabpack-status') as HTMLSpanElement;
    this.scanRingFill = this.scanContainer.querySelector('.scan-ring-fill') as SVGCircleElement;
    this.scanLabelEl = this.scanContainer.querySelector('.scan-ring-label') as HTMLSpanElement;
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

  public dispose(): void {
    this.container.remove();
    this.scanContainer.remove();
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
