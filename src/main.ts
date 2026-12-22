import * as THREE from 'three';
import { AudioEngine } from './core/audio';
import { InputManager } from './core/input';
import { PlayerController } from './core/player';
import { createGameRenderer } from './core/renderer';
import {
  GrabPack,
  GrabPackRig,
  raycastGrabTarget,
  ScannerController,
} from './mechanics/grabpack';
import { ColorKeypadPuzzle, KeypadColor } from './mechanics/puzzles';
import {
  BLUE_VHS_TAPE,
  GREEN_VHS_TAPE,
  VhsPlayerController,
  VhsVoiceSynth,
} from './mechanics/vhsPlayer';
import { PatchesAnimator, RotundaMonsterController } from './monster/patchesAnimator';
import { SettingsStore } from './state/settings';
import { GameStateStore } from './state/store';
import { SaveData } from './types/game';
import { HudController } from './ui/hud';
import { MenuController } from './ui/menus';
import { buildLobbyRoom } from './world/worldBuilder';

const LEFT_ANCHOR_OFFSET = new THREE.Vector3(-0.34, -0.26, -0.55);
const INTERACT_RANGE = 3.5;
const CENTER_NDC = new THREE.Vector2(0, 0);

function getInteractPrompt(
  id: string,
  vhs: VhsPlayerController,
  keypad: ColorKeypadPuzzle,
  grabPackEquipped: boolean
): string | null {
  switch (id) {
    case 'vhs-tape-green':
      return vhs.hasTape(GREEN_VHS_TAPE.id) ? null : '[E] Pick up Green VHS Tape';
    case 'vhs-tape-blue':
      return vhs.hasTape(BLUE_VHS_TAPE.id) ? null : '[E] Pick up Blue VHS Tape';
    case 'vcr-green':
      return vhs.hasTapeForColor('green') ? '[E] Play Green VHS Tape' : 'Green VCR (Need Green VHS Tape)';
    case 'vcr-blue':
      return vhs.hasTapeForColor('blue') ? '[E] Play Blue VHS Tape' : 'Blue VCR (Need Blue VHS Tape)';
    case 'grabpack-pickup':
      return grabPackEquipped ? null : '[E] Equip Blue Hand GrabPack';
    case 'keypad-green':
    case 'keypad-pink':
    case 'keypad-yellow':
    case 'keypad-red':
      return keypad.isUnlocked()
        ? null
        : `[E] Press ${id.replace('keypad-', '').toUpperCase()}`;
    default:
      return null;
  }
}

export function startApp(canvas: HTMLCanvasElement): () => void {
  const statusBadge = document.getElementById('status-badge');
  const settingsStore = new SettingsStore();
  const gameStore = new GameStateStore();
  let currentSettings = settingsStore.get();

  const gameRenderer = createGameRenderer(canvas);
  gameRenderer.setFov(currentSettings.fov);
  gameRenderer.setMotionBlur(currentSettings.motionBlur);

  const audio = new AudioEngine();
  const vhsSynth = new VhsVoiceSynth();
  audio.setMasterVolume(currentSettings.masterVolume);
  vhsSynth.setVolume(currentSettings.masterVolume);

  const unsubscribeSettings = settingsStore.subscribe((next) => {
    currentSettings = next;
    gameRenderer.setFov(next.fov);
    gameRenderer.setMotionBlur(next.motionBlur);
    audio.setMasterVolume(next.masterVolume);
    vhsSynth.setVolume(next.masterVolume);
  });

  const lobby = buildLobbyRoom(gameRenderer.scene, (event) => {
    if (event === 'opening') audio.playShutterOpen(lobby.shutterDoor.openDuration);
    if (event === 'opened') audio.playShutterLock();
  });
  const player = new PlayerController({ x: 0, y: 1.7, z: 3.5 });
  const hud = new HudController();
  const raycaster = new THREE.Raycaster();
  const grabPackRig = new GrabPackRig(gameRenderer.scene);
  grabPackRig.setVisible(false);

  const patchesAnimator = new PatchesAnimator(lobby.zone2.patchesRig);
  const rotundaMonster = new RotundaMonsterController((event) => {
    if (event === 'blackout') {
      audio.playPowerOutage();
      gameStore.setFlag('rotundaBlackout', true);
      if (statusBadge) {
        statusBadge.textContent = 'POWER OUTAGE // CHECK THE STATUE PAW FOR THE POWER ROOM KEY';
      }
    } else if (event === 'key_collected') {
      audio.playKeyYank();
      gameStore.setFlag('powerKeyCollected', true);
      if (statusBadge) {
        statusBadge.textContent = 'POWER ROOM KEY ACQUIRED // RESTORE FACILITY POWER';
      }
    } else if (event === 'power_restored') {
      gameStore.setFlag('powerRestored', true);
    }
  });

  const grabPack = new GrabPack({}, (event) => {
    switch (event) {
      case 'launch':
        audio.playGrabPackLaunch();
        break;
      case 'attach':
        audio.playGrabPackAttach();
        if (grabPack.attachedTargetId === lobby.zone2.gateScannerId) {
          if (rotundaMonster.triggerGateBlackout(player.currentZone)) {
            grabPack.retract();
          }
        } else if (grabPack.attachedTargetId === lobby.zone2.powerKeyId) {
          if (rotundaMonster.collectPowerKey()) {
            grabPack.retract();
          }
        }
        break;
      case 'retract':
        audio.playGrabPackRetract();
        break;
      case 'dock':
        audio.playGrabPackDock();
        break;
    }
  });

  const scanner = new ScannerController(
    { targetId: lobby.scanner.targetId, requiredHand: 'blue', durationSeconds: 5 },
    (event) => {
      if (event === 'complete') {
        audio.playScanComplete();
        lobby.shutterDoor.open();
        gameStore.setFlag('lobbyShutterOpen', true);
      }
      if (event === 'reset') audio.playScanCancel();
    }
  );

  let grabPackEquipped = false;
  const keypad = new ColorKeypadPuzzle(undefined, {
    onEvent: (event) => {
      if (event === 'press') vhsSynth.playTone(520, 0.08, 'triangle');
      if (event === 'wrong') vhsSynth.playTone(165, 0.28, 'sawtooth');
      if (event === 'unlock') {
        vhsSynth.playTone(880, 0.22, 'sine');
        lobby.zone1.securityDoor.open();
        gameStore.setFlag('securityDoorOpen', true);
      }
    },
  });
  const vhsPlayer = new VhsPlayerController(undefined, (event) => {
    if (event === 'collect') vhsSynth.playTone(640, 0.1, 'triangle');
    if (event === 'start') vhsSynth.playTone(320, 0.14, 'square');
    if (event === 'missing_tape') vhsSynth.playTone(190, 0.16, 'sawtooth');
  });

  const raycastInteractable = (): string | null => {
    raycaster.setFromCamera(CENTER_NDC, gameRenderer.camera);
    raycaster.far = INTERACT_RANGE;
    const hits = raycaster.intersectObjects(lobby.zone1.interactables, false);
    for (const hit of hits) {
      if (hit.object.visible && hit.object.name) return hit.object.name;
    }
    return null;
  };

  const anchorWorld = new THREE.Vector3();
  const aimDir = new THREE.Vector3();

  const computeAnchorWorld = (): { x: number; y: number; z: number } => {
    gameRenderer.camera.updateMatrixWorld();
    anchorWorld.copy(LEFT_ANCHOR_OFFSET).applyMatrix4(gameRenderer.camera.matrixWorld);
    return { x: anchorWorld.x, y: anchorWorld.y, z: anchorWorld.z };
  };

  const requestLock = (): void => {
    if (canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
  };

  const applyCheckpoint = (save: SaveData, freshZone1 = false): void => {
    const cp = gameStore.getCheckpoint(save.currentZone);
    player.position.x = cp.position.x;
    player.position.y = cp.position.y;
    player.position.z = cp.position.z;
    player.yaw = cp.yaw;
    player.pitch = 0;
    player.currentZone = save.currentZone;
    grabPack.retract();

    const shutterOpen = !freshZone1 && (save.currentZone !== 'zone1_lobby' || Boolean(save.flags.lobbyShutterOpen));
    if (shutterOpen) {
      if (lobby.shutterDoor.state === 'CLOSED') {
        lobby.shutterDoor.open();
        lobby.shutterDoor.update(lobby.shutterDoor.openDuration);
      }
      scanner.complete();
    } else {
      lobby.shutterDoor.reset();
      scanner.reset();
    }

    const securityOpen = !freshZone1 && (save.currentZone !== 'zone1_lobby' || Boolean(save.flags.securityDoorOpen));
    if (securityOpen) {
      if (lobby.zone1.securityDoor.state === 'CLOSED') {
        lobby.zone1.securityDoor.open();
        lobby.zone1.securityDoor.update(lobby.zone1.securityDoor.openDuration);
      }
      keypad.unlock();
    } else {
      lobby.zone1.securityDoor.reset();
      keypad.reset(true);
    }

    grabPackEquipped = !freshZone1 && (Boolean(save.flags.grabPackEquipped) || save.currentZone !== 'zone1_lobby');
    grabPackRig.setVisible(grabPackEquipped);
    vhsPlayer.reset(freshZone1 ? [] : save.collectedTapes);
    lobby.zone1.setTapeCollected('green', vhsPlayer.hasTape(GREEN_VHS_TAPE.id));
    lobby.zone1.setTapeCollected('blue', vhsPlayer.hasTape(BLUE_VHS_TAPE.id));
    lobby.zone1.setGrabPackPickedUp(grabPackEquipped);
    if (freshZone1) {
      rotundaMonster.reset();
    } else {
      rotundaMonster.syncFromFlags(save.flags);
    }

    if (statusBadge) {
      statusBadge.textContent = `${cp.label} // WASD: MOVE | E: INTERACT | LMB: BLUE HAND | ESC: PAUSE`;
    }
  };

  const syncMenuSaveState = (): void => {
    const reached = gameStore.getReachedZones().map((zone) => ({
      zone,
      label: gameStore.getCheckpoint(zone).label,
    }));
    menu.setHasSave(gameStore.hasSave(), gameStore.getCheckpoint().label, reached);
  };

  const menu = new MenuController(settingsStore, {
    onContinue: () => {
      applyCheckpoint(gameStore.continueFromSave(), false);
      menu.setScreen('playing');
      requestLock();
    },
    onLoadCheckpoint: (zone) => {
      applyCheckpoint(gameStore.loadCheckpoint(zone), zone === 'zone1_lobby');
      menu.setScreen('playing');
      requestLock();
    },
    onPlay: () => {
      applyCheckpoint(gameStore.newGame(), true);
      syncMenuSaveState();
      menu.setScreen('playing');
      requestLock();
    },
    onResume: () => {
      menu.setScreen('playing');
      requestLock();
    },
    onReturnToTitle: () => {
      syncMenuSaveState();
    },
  });
  syncMenuSaveState();

  const input = new InputManager(canvas, (locked) => {
    if (locked) {
      menu.setScreen('playing');
    } else if (menu.getScreen() === 'playing') {
      menu.setScreen('paused');
      grabPack.retract();
    }

    if (statusBadge) {
      statusBadge.textContent = locked
        ? 'POINTER LOCKED // WASD: MOVE | LMB: BLUE HAND | ESC: PAUSE'
        : 'PAUSED // CLICK RESUME OR PRESS PLAY';
    }
  });

  const onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    if (!menu.isPlaying() || document.pointerLockElement !== canvas || !grabPackEquipped) return;

    const anchor = computeAnchorWorld();
    gameRenderer.camera.getWorldDirection(aimDir);
    const hit = raycastGrabTarget(
      raycaster,
      gameRenderer.camera,
      lobby.group.children,
      grabPack.maxReach
    );
    grabPack.fire(anchor, { x: aimDir.x, y: aimDir.y, z: aimDir.z }, hit);
  };

  const onMouseUp = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    grabPack.retract();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyE' && e.code !== 'KeyF') return;
    if (!menu.isPlaying() || document.pointerLockElement !== canvas) return;
    const id = raycastInteractable();
    if (!id) return;

    if (id === 'vhs-tape-green' && vhsPlayer.collectTape(GREEN_VHS_TAPE.id)) {
      gameStore.collectTape(GREEN_VHS_TAPE.id);
      lobby.zone1.setTapeCollected('green', true);
    } else if (id === 'vhs-tape-blue' && vhsPlayer.collectTape(BLUE_VHS_TAPE.id)) {
      gameStore.collectTape(BLUE_VHS_TAPE.id);
      lobby.zone1.setTapeCollected('blue', true);
    } else if (id === 'vcr-green') {
      vhsPlayer.insertIntoVcr('green');
    } else if (id === 'vcr-blue') {
      vhsPlayer.insertIntoVcr('blue');
    } else if (id.startsWith('keypad-') && !keypad.isUnlocked()) {
      keypad.press(id.replace('keypad-', '') as KeypadColor);
    } else if (id === 'grabpack-pickup' && !grabPackEquipped) {
      grabPackEquipped = true;
      gameStore.setFlag('grabPackEquipped', true);
      gameStore.unlockHand('left');
      lobby.zone1.setGrabPackPickedUp(true);
      vhsSynth.playTone(740, 0.16, 'triangle');
    }
  };

  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);

  let lastTime = performance.now();
  let animationFrameId = 0;

  const tick = (now: number): void => {
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    const snapshot = input.consumeSnapshot();
    const prevYaw = player.yaw;
    const prevPitch = player.pitch;

    if (menu.isPlaying()) {
      lobby.shutterDoor.update(dt);
      lobby.zone1.securityDoor.update(dt);
      keypad.update(dt);
      vhsPlayer.update(dt);
      player.update(
        dt,
        snapshot,
        lobby.colliders,
        currentSettings.mouseSensitivity,
        currentSettings.cameraShake
      );
      if (player.updateZone(lobby.zoneTriggers)) {
        const cp = gameStore.getCheckpoint(player.currentZone);
        if (gameStore.transitionZone(player.currentZone)) {
          hud.showAutoSave(cp.label);
          syncMenuSaveState();
        }
        if (statusBadge) {
          statusBadge.textContent = `${cp.label} // WASD: MOVE | LMB: BLUE HAND | ESC: PAUSE`;
        }
      }
    }

    const angularSpeed = menu.isPlaying()
      ? Math.hypot(player.yaw - prevYaw, player.pitch - prevPitch)
      : 0;

    gameRenderer.camera.position.set(
      player.position.x + player.cameraOffset.x,
      player.position.y + player.cameraOffset.y,
      player.position.z + player.cameraOffset.z
    );
    gameRenderer.camera.rotation.y = player.yaw;
    gameRenderer.camera.rotation.x = player.pitch;

    const anchor = computeAnchorWorld();
    if (menu.isPlaying()) {
      grabPack.update(dt, anchor);
      scanner.update(dt, grabPack, 'blue');
    } else {
      audio.updateScanTone(false, 0);
    }
    grabPackRig.setVisible(grabPackEquipped);
    grabPackRig.sync(grabPack, anchor, gameRenderer.camera);
    patchesAnimator.update(menu.isPlaying() ? dt : 0, rotundaMonster.state, rotundaMonster.powerKeyCollected);
    lobby.zone2.setBlackout(rotundaMonster.blackoutActive);
    lobby.zone2.setGateScannerVisual(
      rotundaMonster.powerRestored ? 'POWERED' : rotundaMonster.blackoutActive ? 'BLACKOUT' : 'IDLE'
    );
    lobby.scanner.setVisualState(scanner.state, scanner.progress);
    audio.updateScanTone(menu.isPlaying() && scanner.state === 'SCANNING', scanner.progress);

    const inRange =
      menu.isPlaying() &&
      grabPackEquipped &&
      grabPack.state === 'IDLE' &&
      raycastGrabTarget(
        raycaster,
        gameRenderer.camera,
        lobby.group.children,
        grabPack.maxReach
      ) !== null;
    hud.setGrabPackEquipped(grabPackEquipped);
    hud.update(grabPack.state, grabPack.cableLength, grabPack.maxReach, inRange);
    hud.updateScanProgress(
      scanner.state,
      scanner.progress,
      grabPack.state === 'ATTACHED' && grabPack.attachedTargetId === scanner.targetId
    );
    lobby.zone1.setKeypadVisual(keypad.state, keypad.getEntered().length);
    lobby.zone1.setCrtPlaying('green', vhsPlayer.state === 'PLAYING' && vhsPlayer.activeVcrColor === 'green');
    lobby.zone1.setCrtPlaying('blue', vhsPlayer.state === 'PLAYING' && vhsPlayer.activeVcrColor === 'blue');
    const hoveredId = menu.isPlaying() ? raycastInteractable() : null;
    hud.setInteractPrompt(hoveredId ? getInteractPrompt(hoveredId, vhsPlayer, keypad, grabPackEquipped) : null);
    const subtitle = vhsPlayer.getCurrentSubtitle();
    hud.updateVhsOverlay(
      vhsPlayer.state === 'PLAYING' ? (vhsPlayer.activeTape?.title ?? null) : null,
      subtitle,
      vhsPlayer.getProgress()
    );
    vhsSynth.syncSubtitleVoice(menu.isPlaying() ? subtitle : null);

    gameRenderer.render(angularSpeed);
    animationFrameId = requestAnimationFrame(tick);
  };

  animationFrameId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(animationFrameId);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('keydown', onKeyDown);
    unsubscribeSettings();
    grabPackRig.dispose();
    hud.dispose();
    vhsSynth.dispose();
    audio.dispose();
    menu.dispose();
    input.dispose();
    gameRenderer.dispose();
  };
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  startApp(canvas);
}

if (typeof window !== 'undefined') {
  bootstrap();
}
