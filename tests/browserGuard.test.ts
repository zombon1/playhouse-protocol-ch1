import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserGuard, LOCKED_GAMEPLAY_KEYS } from '../src/core/browserGuard';

type EventHandler = (event: unknown) => void;

function createMockEnv() {
  const windowListeners = new Map<string, Set<EventHandler>>();
  const docListeners = new Map<string, Set<EventHandler>>();

  let fullscreenElement: object | null = null;
  const target = {
    requestFullscreen: vi.fn(async () => {
      fullscreenElement = target;
    }),
  };

  const lock = vi.fn(async () => undefined);
  const unlock = vi.fn();

  const mockWindow = {
    addEventListener: vi.fn((type: string, cb: EventHandler) => {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type)?.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: EventHandler) => {
      windowListeners.get(type)?.delete(cb);
    }),
  };

  const mockDocument = {
    get fullscreenElement() {
      return fullscreenElement;
    },
    documentElement: target,
    exitFullscreen: vi.fn(async () => {
      fullscreenElement = null;
    }),
    addEventListener: vi.fn((type: string, cb: EventHandler) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type)?.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: EventHandler) => {
      docListeners.get(type)?.delete(cb);
    }),
  };

  const mockNavigator = {
    keyboard: { lock, unlock },
  };

  vi.stubGlobal('window', mockWindow);
  vi.stubGlobal('document', mockDocument);
  vi.stubGlobal('navigator', mockNavigator);

  return {
    target,
    lock,
    unlock,
    mockWindow,
    mockDocument,
    dispatchWindow(type: string, event: unknown) {
      for (const cb of windowListeners.get(type) ?? []) cb(event);
    },
    dispatchDoc(type: string, event: unknown) {
      for (const cb of docListeners.get(type) ?? []) cb(event);
    },
    setFullscreen(active: boolean) {
      fullscreenElement = active ? target : null;
    },
  };
}

describe('BrowserGuard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prevents unload only when shouldWarnOnUnload returns true', () => {
    const env = createMockEnv();
    let active = false;
    const guard = new BrowserGuard({ shouldWarnOnUnload: () => active });

    const evtIdle = { preventDefault: vi.fn(), returnValue: undefined as unknown };
    env.dispatchWindow('beforeunload', evtIdle);
    expect(evtIdle.preventDefault).not.toHaveBeenCalled();

    active = true;
    const evtPlaying = { preventDefault: vi.fn(), returnValue: undefined as unknown };
    env.dispatchWindow('beforeunload', evtPlaying);
    expect(evtPlaying.preventDefault).toHaveBeenCalledTimes(1);
    expect(evtPlaying.returnValue).toBe('');

    guard.dispose();
  });

  it('enters fullscreen and locks gameplay keys without locking Escape', async () => {
    const env = createMockEnv();
    const guard = new BrowserGuard({ shouldWarnOnUnload: () => true });

    const entered = await guard.enterFullscreen();
    expect(entered).toBe(true);
    expect(env.target.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(env.lock).toHaveBeenCalledWith([...LOCKED_GAMEPLAY_KEYS]);
    expect(LOCKED_GAMEPLAY_KEYS).toContain('KeyW');
    expect(LOCKED_GAMEPLAY_KEYS).toContain('ControlLeft');
    expect(LOCKED_GAMEPLAY_KEYS).not.toContain('Escape');

    guard.dispose();
  });

  it('locks and unlocks keys on fullscreenchange and notifies callback', () => {
    const env = createMockEnv();
    const states: boolean[] = [];
    const guard = new BrowserGuard({
      shouldWarnOnUnload: () => true,
      onFullscreenChange: (active) => states.push(active),
    });

    env.setFullscreen(true);
    env.dispatchDoc('fullscreenchange', {});
    expect(env.lock).toHaveBeenCalledTimes(1);
    expect(states).toEqual([true]);

    env.setFullscreen(false);
    env.dispatchDoc('fullscreenchange', {});
    expect(env.unlock).toHaveBeenCalledTimes(1);
    expect(states).toEqual([true, false]);

    guard.dispose();
  });

  it('toggles fullscreen cleanly and handles unsupported/rejected fullscreen gracefully', async () => {
    const env = createMockEnv();
    const guard = new BrowserGuard({ shouldWarnOnUnload: () => false });

    expect(await guard.toggleFullscreen()).toBe(true);
    expect(guard.isFullscreen()).toBe(true);

    expect(await guard.toggleFullscreen()).toBe(false);
    expect(guard.isFullscreen()).toBe(false);
    expect(env.mockDocument.exitFullscreen).toHaveBeenCalledTimes(1);

    env.target.requestFullscreen.mockRejectedValueOnce(new Error('Blocked'));
    expect(await guard.enterFullscreen()).toBe(false);

    guard.dispose();
  });
});
