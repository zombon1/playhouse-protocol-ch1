import { SETTINGS_BOUNDS, SettingsStore } from '../state/settings';
import { SettingsState, ZoneId } from '../types/game';

export type MenuScreen = 'title' | 'paused' | 'settings' | 'checkpoints' | 'playing' | 'victory';
export type JumpscareOverlayMode = 'hidden' | 'lunge' | 'static';

export interface CheckpointOption {
  zone: ZoneId;
  label: string;
}

export interface MenuCallbacks {
  onPlay: () => void;
  onContinue?: () => void;
  onLoadCheckpoint?: (zone: ZoneId) => void;
  onResume: () => void;
  onReturnToTitle?: () => void;
  onToggleFullscreen?: () => void;
}

const STYLE_ID = 'playhouse-menu-styles';

const MENU_CSS = `
#menu-overlay {
  position: fixed; inset: 0; z-index: 20;
  display: flex; align-items: center; justify-content: center;
  background: rgba(6, 8, 12, 0.78); backdrop-filter: blur(4px);
  font-family: 'Courier New', monospace; color: #e6edf3;
}
#menu-overlay.hidden { display: none; }
.menu-panel {
  width: min(440px, 92vw); padding: 28px; border-radius: 6px;
  background: rgba(16, 18, 26, 0.94); border: 1px solid #30363d;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
}
.menu-title { font-size: 22px; letter-spacing: 2px; color: #79c0ff; margin-bottom: 6px; }
.menu-subtitle { font-size: 12px; letter-spacing: 1.5px; color: #8b949e; margin-bottom: 24px; }
.menu-actions { display: flex; flex-direction: column; gap: 10px; }
.menu-btn {
  background: #161b22; color: #e6edf3; border: 1px solid #30363d; border-radius: 4px;
  padding: 11px 16px; font-family: inherit; font-size: 13px; letter-spacing: 1.2px;
  cursor: pointer; text-transform: uppercase;
}
.menu-btn:hover { background: #1f2937; border-color: #79c0ff; }
.menu-btn.primary { background: #1f4b7a; border-color: #58a6ff; }
.menu-btn.primary:hover { background: #275e96; }
.setting-row { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
.setting-header { display: flex; justify-content: space-between; font-size: 12px; letter-spacing: 1px; }
.setting-value { color: #79c0ff; }
.setting-row input[type="range"] { width: 100%; accent-color: #58a6ff; }
.setting-toggle {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 12px; letter-spacing: 1px; margin-bottom: 12px; cursor: pointer;
}
.setting-toggle input { width: 16px; height: 16px; accent-color: #58a6ff; }
.menu-row { display: flex; gap: 10px; margin-top: 18px; }
.menu-row .menu-btn { flex: 1; }
#jumpscare-overlay {
  position: fixed; inset: 0; z-index: 30; pointer-events: none;
  display: none; align-items: center; justify-content: center;
  font-family: 'Courier New', monospace;
}
#jumpscare-overlay.lunge {
  display: flex;
  background: radial-gradient(circle, rgba(160, 12, 12, 0.12) 22%, rgba(110, 4, 4, 0.82) 100%);
  box-shadow: inset 0 0 120px rgba(255, 25, 25, 0.85);
}
#jumpscare-overlay.static {
  display: flex;
  background:
    repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.14) 0px, rgba(0, 0, 0, 0.86) 2px, rgba(210, 220, 230, 0.18) 4px),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.08) 0px, rgba(0, 0, 0, 0.72) 3px);
}
.jumpscare-label {
  display: none; padding: 14px 22px; border: 1px solid #e74c3c; border-radius: 4px;
  background: rgba(12, 10, 14, 0.92); color: #ff8080; font-size: 14px; letter-spacing: 2px;
}
#jumpscare-overlay.static .jumpscare-label { display: block; }
.victory-quote {
  font-size: 13px; line-height: 1.55; color: #f0d7a7; padding: 12px 14px;
  border-left: 2px solid #d4a11e; background: rgba(212, 161, 30, 0.08);
  margin-bottom: 16px;
}
.victory-stats {
  font-size: 12px; letter-spacing: 1px; color: #8b949e; margin-bottom: 20px;
}
.menu-controls-hint {
  margin-top: 16px; padding-top: 12px; border-top: 1px solid #21262d;
  font-size: 11px; line-height: 1.5; letter-spacing: 0.8px; color: #8b949e;
  text-align: center;
}
`;

export class MenuController {
  private readonly store: SettingsStore;
  private readonly callbacks: MenuCallbacks;
  private readonly overlay: HTMLDivElement;
  private readonly jumpscareOverlay: HTMLDivElement;
  private readonly unsubscribe: () => void;
  private screen: MenuScreen = 'title';
  private returnScreen: 'title' | 'paused' = 'title';

  private sensInput!: HTMLInputElement;
  private sensValue!: HTMLSpanElement;
  private fovInput!: HTMLInputElement;
  private fovValue!: HTMLSpanElement;
  private volInput!: HTMLInputElement;
  private volValue!: HTMLSpanElement;
  private blurInput!: HTMLInputElement;
  private shakeInput!: HTMLInputElement;

  private titlePanel!: HTMLDivElement;
  private pausePanel!: HTMLDivElement;
  private settingsPanel!: HTMLDivElement;
  private checkpointsPanel!: HTMLDivElement;
  private checkpointsList!: HTMLDivElement;
  private victoryPanel!: HTMLDivElement;
  private victoryStats!: HTMLDivElement;
  private continueBtn!: HTMLButtonElement;
  private checkpointsBtn!: HTMLButtonElement;
  private playBtn!: HTMLButtonElement;
  private fullscreenButtons: HTMLButtonElement[] = [];

  constructor(store: SettingsStore, callbacks: MenuCallbacks) {
    this.store = store;
    this.callbacks = callbacks;
    this.injectStyles();
    this.overlay = document.createElement('div');
    this.overlay.id = 'menu-overlay';
    this.overlay.addEventListener('click', (e) => e.stopPropagation());
    this.buildPanels();
    document.body.appendChild(this.overlay);

    this.jumpscareOverlay = document.createElement('div');
    this.jumpscareOverlay.id = 'jumpscare-overlay';
    this.jumpscareOverlay.innerHTML = `<div class="jumpscare-label">SIGNAL LOST // REWINDING TO CHECKPOINT...</div>`;
    document.body.appendChild(this.jumpscareOverlay);

    this.syncControls(this.store.get());
    this.unsubscribe = this.store.subscribe((s) => this.syncControls(s));
    window.addEventListener('keydown', this.onKeyDown);
    this.setScreen('title');
  }

  public getScreen(): MenuScreen {
    return this.screen;
  }

  public isPlaying(): boolean {
    return this.screen === 'playing';
  }

  public setScreen(next: MenuScreen): void {
    this.screen = next;
    this.overlay.classList.toggle('hidden', next === 'playing');
    this.titlePanel.style.display = next === 'title' ? 'block' : 'none';
    this.pausePanel.style.display = next === 'paused' ? 'block' : 'none';
    this.settingsPanel.style.display = next === 'settings' ? 'block' : 'none';
    this.checkpointsPanel.style.display = next === 'checkpoints' ? 'block' : 'none';
    this.victoryPanel.style.display = next === 'victory' ? 'block' : 'none';
  }

  public showVictory(tapesCollected: number, totalTapes: number): void {
    this.victoryStats.textContent = `VHS TAPES RECOVERED: ${tapesCollected} / ${totalTapes}`;
    this.setScreen('victory');
  }

  public openSettings(from: 'title' | 'paused'): void {
    this.returnScreen = from;
    this.setScreen('settings');
  }

  public setHasSave(
    hasSave: boolean,
    zoneLabel?: string,
    reachedCheckpoints: CheckpointOption[] = []
  ): void {
    this.continueBtn.style.display = hasSave ? 'block' : 'none';
    this.continueBtn.textContent = zoneLabel ? `Continue (${zoneLabel})` : 'Continue';
    this.checkpointsBtn.style.display = hasSave && reachedCheckpoints.length > 0 ? 'block' : 'none';
    this.playBtn.textContent = hasSave ? 'New Game' : 'Play';
    this.playBtn.classList.toggle('primary', !hasSave);

    this.checkpointsList.innerHTML = '';
    for (const cp of reachedCheckpoints) {
      const btn = document.createElement('button');
      btn.className = 'menu-btn';
      btn.textContent = cp.label;
      btn.addEventListener('click', () => this.callbacks.onLoadCheckpoint?.(cp.zone));
      this.checkpointsList.appendChild(btn);
    }
  }

  public setJumpscareState(mode: JumpscareOverlayMode): void {
    this.jumpscareOverlay.classList.remove('lunge', 'static');
    if (mode !== 'hidden') {
      this.jumpscareOverlay.classList.add(mode);
    }
  }

  public setFullscreenState(isFullscreen: boolean): void {
    const label = isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen';
    for (const btn of this.fullscreenButtons) {
      btn.textContent = label;
    }
  }

  public dispose(): void {
    this.unsubscribe();
    window.removeEventListener('keydown', this.onKeyDown);
    this.overlay.remove();
    this.jumpscareOverlay.remove();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code !== 'Escape') return;
    if (this.screen === 'settings') {
      this.setScreen(this.returnScreen);
    } else if (this.screen === 'checkpoints') {
      this.setScreen('title');
    }
  };

  private injectStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = MENU_CSS;
    document.head.appendChild(style);
  }

  private buildPanels(): void {
    this.titlePanel = document.createElement('div');
    this.titlePanel.className = 'menu-panel';
    this.titlePanel.innerHTML = `
      <div class="menu-title">PLAYHOUSE PROTOCOL</div>
      <div class="menu-subtitle">CHAPTER 1 // RECEPTION LOBBY</div>
      <div class="menu-actions">
        <button class="menu-btn primary" data-action="continue" style="display: none">Continue</button>
        <button class="menu-btn" data-action="checkpoints" style="display: none">Load Checkpoint</button>
        <button class="menu-btn primary" data-action="play">Play</button>
        <button class="menu-btn" data-action="fullscreen">Enter Fullscreen</button>
        <button class="menu-btn" data-action="title-settings">Settings</button>
      </div>
      <div class="menu-controls-hint">WASD: MOVE · SHIFT: SPRINT · C: CROUCH · E: INTERACT · LMB/RMB: HANDS</div>
    `;

    this.pausePanel = document.createElement('div');
    this.pausePanel.className = 'menu-panel';
    this.pausePanel.innerHTML = `
      <div class="menu-title">PAUSED</div>
      <div class="menu-subtitle">PRESS RESUME TO LOCK POINTER</div>
      <div class="menu-actions">
        <button class="menu-btn primary" data-action="resume">Resume</button>
        <button class="menu-btn" data-action="fullscreen">Enter Fullscreen</button>
        <button class="menu-btn" data-action="pause-settings">Settings</button>
        <button class="menu-btn" data-action="to-title">Title Screen</button>
      </div>
      <div class="menu-controls-hint">WASD: MOVE · SHIFT: SPRINT · C: CROUCH · E: INTERACT · LMB/RMB: HANDS</div>
    `;

    this.settingsPanel = document.createElement('div');
    this.settingsPanel.className = 'menu-panel';
    this.settingsPanel.innerHTML = `
      <div class="menu-title">SETTINGS</div>
      <div class="menu-subtitle">SAVED AUTOMATICALLY</div>
      <div class="setting-row">
        <div class="setting-header"><span>MOUSE SENSITIVITY</span><span class="setting-value" id="val-sens"></span></div>
        <input id="inp-sens" type="range" min="${SETTINGS_BOUNDS.mouseSensitivity.min}" max="${SETTINGS_BOUNDS.mouseSensitivity.max}" step="0.05" />
      </div>
      <div class="setting-row">
        <div class="setting-header"><span>FIELD OF VIEW</span><span class="setting-value" id="val-fov"></span></div>
        <input id="inp-fov" type="range" min="${SETTINGS_BOUNDS.fov.min}" max="${SETTINGS_BOUNDS.fov.max}" step="1" />
      </div>
      <div class="setting-row">
        <div class="setting-header"><span>MASTER VOLUME</span><span class="setting-value" id="val-vol"></span></div>
        <input id="inp-vol" type="range" min="0" max="100" step="1" />
      </div>
      <label class="setting-toggle"><span>MOTION BLUR</span><input id="inp-blur" type="checkbox" /></label>
      <label class="setting-toggle"><span>CAMERA SHAKE</span><input id="inp-shake" type="checkbox" /></label>
      <div class="menu-row">
        <button class="menu-btn" data-action="reset">Reset Defaults</button>
        <button class="menu-btn primary" data-action="back">Back</button>
      </div>
    `;

    this.checkpointsPanel = document.createElement('div');
    this.checkpointsPanel.className = 'menu-panel';
    this.checkpointsPanel.innerHTML = `
      <div class="menu-title">CHECKPOINTS</div>
      <div class="menu-subtitle">SELECT A REACHED ZONE (PROGRESS PRESERVED)</div>
      <div class="menu-actions" id="checkpoints-list"></div>
      <div class="menu-row">
        <button class="menu-btn primary" data-action="checkpoints-back">Back</button>
      </div>
    `;

    this.victoryPanel = document.createElement('div');
    this.victoryPanel.className = 'menu-panel';
    this.victoryPanel.innerHTML = `
      <div class="menu-title" style="color: #f0c96a">CHAPTER 1 COMPLETE</div>
      <div class="menu-subtitle">PLAYHOUSE PROTOCOL // THE PARLOR DISPLAY CASE</div>
      <div class="victory-quote">"You opened my case... Now the real factory wakes up."</div>
      <div class="victory-stats" id="victory-stats">VHS TAPES RECOVERED: 0 / 3</div>
      <div class="menu-actions">
        <button class="menu-btn primary" data-action="victory-replay">Play Again</button>
        <button class="menu-btn" data-action="victory-title">Title Screen</button>
      </div>
    `;

    this.overlay.append(
      this.titlePanel,
      this.pausePanel,
      this.settingsPanel,
      this.checkpointsPanel,
      this.victoryPanel
    );
    this.bindPanelEvents();
  }

  private bindPanelEvents(): void {
    this.sensInput = this.settingsPanel.querySelector('#inp-sens') as HTMLInputElement;
    this.sensValue = this.settingsPanel.querySelector('#val-sens') as HTMLSpanElement;
    this.fovInput = this.settingsPanel.querySelector('#inp-fov') as HTMLInputElement;
    this.fovValue = this.settingsPanel.querySelector('#val-fov') as HTMLSpanElement;
    this.volInput = this.settingsPanel.querySelector('#inp-vol') as HTMLInputElement;
    this.volValue = this.settingsPanel.querySelector('#val-vol') as HTMLSpanElement;
    this.blurInput = this.settingsPanel.querySelector('#inp-blur') as HTMLInputElement;
    this.shakeInput = this.settingsPanel.querySelector('#inp-shake') as HTMLInputElement;

    this.continueBtn = this.titlePanel.querySelector('[data-action="continue"]') as HTMLButtonElement;
    this.checkpointsBtn = this.titlePanel.querySelector('[data-action="checkpoints"]') as HTMLButtonElement;
    this.playBtn = this.titlePanel.querySelector('[data-action="play"]') as HTMLButtonElement;
    this.checkpointsList = this.checkpointsPanel.querySelector('#checkpoints-list') as HTMLDivElement;
    this.victoryStats = this.victoryPanel.querySelector('#victory-stats') as HTMLDivElement;
    this.fullscreenButtons = Array.from(
      this.overlay.querySelectorAll('[data-action="fullscreen"]')
    ) as HTMLButtonElement[];
    for (const btn of this.fullscreenButtons) {
      btn.addEventListener('click', () => {
        this.callbacks.onToggleFullscreen?.();
      });
    }
    this.continueBtn.addEventListener('click', () => {
      this.callbacks.onContinue?.();
    });
    this.checkpointsBtn.addEventListener('click', () => {
      this.setScreen('checkpoints');
    });
    this.checkpointsPanel.querySelector('[data-action="checkpoints-back"]')?.addEventListener('click', () => {
      this.setScreen('title');
    });
    this.playBtn.addEventListener('click', () => {
      this.callbacks.onPlay();
    });
    this.titlePanel.querySelector('[data-action="title-settings"]')?.addEventListener('click', () => {
      this.openSettings('title');
    });
    this.pausePanel.querySelector('[data-action="resume"]')?.addEventListener('click', () => {
      this.callbacks.onResume();
    });
    this.pausePanel.querySelector('[data-action="pause-settings"]')?.addEventListener('click', () => {
      this.openSettings('paused');
    });
    this.pausePanel.querySelector('[data-action="to-title"]')?.addEventListener('click', () => {
      this.setScreen('title');
      this.callbacks.onReturnToTitle?.();
    });
    this.victoryPanel.querySelector('[data-action="victory-replay"]')?.addEventListener('click', () => {
      this.callbacks.onPlay();
    });
    this.victoryPanel.querySelector('[data-action="victory-title"]')?.addEventListener('click', () => {
      this.setScreen('title');
      this.callbacks.onReturnToTitle?.();
    });
    this.settingsPanel.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
      this.store.reset();
    });
    this.settingsPanel.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      this.setScreen(this.returnScreen);
    });

    this.sensInput.addEventListener('input', () => {
      this.store.update({ mouseSensitivity: Number(this.sensInput.value) });
    });
    this.fovInput.addEventListener('input', () => {
      this.store.update({ fov: Number(this.fovInput.value) });
    });
    this.volInput.addEventListener('input', () => {
      this.store.update({ masterVolume: Number(this.volInput.value) / 100 });
    });
    this.blurInput.addEventListener('change', () => {
      this.store.update({ motionBlur: this.blurInput.checked });
    });
    this.shakeInput.addEventListener('change', () => {
      this.store.update({ cameraShake: this.shakeInput.checked });
    });
  }

  private syncControls(s: SettingsState): void {
    this.sensInput.value = s.mouseSensitivity.toFixed(2);
    this.sensValue.textContent = `${s.mouseSensitivity.toFixed(2)}x`;
    this.fovInput.value = String(Math.round(s.fov));
    this.fovValue.textContent = `${Math.round(s.fov)}°`;
    const volPct = Math.round(s.masterVolume * 100);
    this.volInput.value = String(volPct);
    this.volValue.textContent = `${volPct}%`;
    this.blurInput.checked = s.motionBlur;
    this.shakeInput.checked = s.cameraShake;
  }
}
