export const LOCKED_GAMEPLAY_KEYS: readonly string[] = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyC',
  'ControlLeft',
  'ControlRight',
];

interface KeyboardLockApi {
  lock?: (keyCodes?: string[]) => Promise<void>;
  unlock?: () => void;
}

interface NavigatorWithKeyboard extends Navigator {
  keyboard?: KeyboardLockApi;
}

export interface BrowserGuardOptions {
  shouldWarnOnUnload: () => boolean;
  fullscreenTarget?: HTMLElement;
  onFullscreenChange?: (isFullscreen: boolean) => void;
}

export class BrowserGuard {
  private readonly shouldWarnOnUnload: () => boolean;
  private readonly fullscreenTarget: HTMLElement;
  private readonly onFullscreenChangeCb?: (isFullscreen: boolean) => void;
  private disposed = false;

  constructor(options: BrowserGuardOptions) {
    this.shouldWarnOnUnload = options.shouldWarnOnUnload;
    this.fullscreenTarget = options.fullscreenTarget ?? document.documentElement;
    this.onFullscreenChangeCb = options.onFullscreenChange;

    window.addEventListener('beforeunload', this.onBeforeUnload);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
  }

  public isFullscreen(): boolean {
    return Boolean(document.fullscreenElement);
  }

  public async enterFullscreen(): Promise<boolean> {
    if (this.disposed) return false;
    if (this.isFullscreen()) {
      await this.lockGameplayKeys();
      return true;
    }
    const requestFn = this.fullscreenTarget.requestFullscreen;
    if (typeof requestFn !== 'function') return false;
    try {
      await requestFn.call(this.fullscreenTarget);
      await this.lockGameplayKeys();
      return true;
    } catch {
      return false;
    }
  }

  public async exitFullscreen(): Promise<void> {
    this.unlockGameplayKeys();
    if (!this.isFullscreen() || typeof document.exitFullscreen !== 'function') return;
    try {
      await document.exitFullscreen();
    } catch {
      // Ignore fullscreen exit errors gracefully
    }
  }

  public async toggleFullscreen(): Promise<boolean> {
    if (this.isFullscreen()) {
      await this.exitFullscreen();
      return false;
    }
    return this.enterFullscreen();
  }

  public async lockGameplayKeys(): Promise<boolean> {
    const keyboard = (navigator as NavigatorWithKeyboard).keyboard;
    if (!keyboard || typeof keyboard.lock !== 'function') return false;
    try {
      await keyboard.lock([...LOCKED_GAMEPLAY_KEYS]);
      return true;
    } catch {
      return false;
    }
  }

  public unlockGameplayKeys(): void {
    const keyboard = (navigator as NavigatorWithKeyboard).keyboard;
    if (!keyboard || typeof keyboard.unlock !== 'function') return;
    try {
      keyboard.unlock();
    } catch {
      // Ignore keyboard unlock errors gracefully
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unlockGameplayKeys();
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
  }

  private onBeforeUnload = (e: BeforeUnloadEvent): void => {
    if (!this.shouldWarnOnUnload()) return;
    e.preventDefault();
    e.returnValue = '';
  };

  private onFullscreenChange = (): void => {
    const active = this.isFullscreen();
    if (active) {
      void this.lockGameplayKeys();
    } else {
      this.unlockGameplayKeys();
    }
    this.onFullscreenChangeCb?.(active);
  };
}
