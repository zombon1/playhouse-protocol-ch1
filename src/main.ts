import * as THREE from 'three';
import { AudioEngine } from './core/audio';
import { BrowserGuard } from './core/browserGuard';
import { InputManager } from './core/input';
import { PlayerController } from './core/player';
import { createGameRenderer } from './core/renderer';
import {
  DualHandScannerController,
  GrabPack,
  GrabPackRig,
  raycastGrabTarget,
  ScannerController,
} from './mechanics/grabpack';
import {
  ColorKeypadPuzzle,
  CRANE_FUSE_IDS,
  FuseBoxPuzzle,
  KeypadColor,
  MakeAFriendPuzzle,
} from './mechanics/puzzles';
import {
  BLUE_VHS_TAPE,
  GREEN_VHS_TAPE,
  VhsPlayerController,
  VhsVoiceSynth,
  ZONE1_VHS_TAPES,
} from './mechanics/vhsPlayer';
import { CeilingVentScareController, WireCircuitSolver } from './mechanics/wireCircuit';
import {
  BLAST_DOOR_1_ID,
  BLAST_DOOR_2_ID,
  CATWALK_CRATE_LEFT_ID,
  CATWALK_CRATE_RIGHT_ID,
  CatwalkFinaleController,
  ChaseDirector,
  DEFAULT_CATWALK_CONFIG,
  DEFAULT_CHASE_CONFIG,
  Zone5AmbushController,
} from './monster/chaseDirector';
import { PatchesAnimator, RotundaMonsterController } from './monster/patchesAnimator';
import { SettingsStore } from './state/settings';
import { GameStateStore, ZONE_ORDER } from './state/store';
import { SaveData, ZoneId } from './types/game';
import { HudController } from './ui/hud';
import { MenuController } from './ui/menus';
import { buildLobbyRoom } from './world/worldBuilder';
import { createPlushieMesh } from './world/propsMid';
import {
  POWER_BREAKER_RECEPTOR_ID,
  POWER_LIVE_SOCKET_ID,
  POWER_ROOM_DOOR_LOCK_ID,
} from './world/zonesEarly';
import {
  ASSEMBLY_BREAKER_RECEPTOR_ID,
  ASSEMBLY_LEVER_ASSEMBLING_ID,
  ASSEMBLY_LEVER_MOLDING_ID,
  ASSEMBLY_LEVER_PAINTING_ID,
  ASSEMBLY_LIVE_SOCKET_ID,
  CRANE_BREAKER_RECEPTOR_ID,
  CRANE_FUSE_PANEL_ID,
  CRANE_LIVE_SOCKET_ID,
  DUAL_SCANNER_LEFT_ID,
  DUAL_SCANNER_RIGHT_ID,
  RED_HAND_PICKUP_ID,
  TOY_EXIT_PEDESTAL_ID,
  TOY_PICKUP_ID,
  ZONE5_EXIT_BUTTON_ID,
} from './world/zonesMid';
import {
  FINAL_VHS_TAPE,
  ZONE6_CATWALK_CRATE_Z,
  ZONE6_CATWALK_EXIT_Z,
  ZONE6_EXIT_Z,
  ZONE6_START_Z,
  ZONE6_VENT_CENTER_X,
  ZONE7_DISPLAY_CASE_ID,
  ZONE7_VCR_ID,
  ZONE7_VHS_TAPE_ID,
  Zone7EndingController,
} from './world/zonesFinale';

const LEFT_ANCHOR_OFFSET = new THREE.Vector3(-0.34, -0.26, -0.55);
const RIGHT_ANCHOR_OFFSET = new THREE.Vector3(0.34, -0.26, -0.55);
const HELD_PLUSHIE_OFFSET = new THREE.Vector3(0.34, -0.44, -0.62);
const INTERACT_RANGE = 3.5;
const CENTER_NDC = new THREE.Vector2(0, 0);
const FUSE_FLAG_MAP: Record<string, string> = {
  'crane-fuse-1': 'craneFuse1',
  'crane-fuse-2': 'craneFuse2',
  'crane-fuse-3': 'craneFuse3',
  'crane-fuse-4': 'craneFuse4',
};

function getInteractPrompt(
  id: string,
  vhs: VhsPlayerController,
  keypad: ColorKeypadPuzzle,
  grabPackEquipped: boolean,
  powerKeyCollected: boolean,
  powerDoorOpen: boolean,
  wireCircuit: WireCircuitSolver,
  zone4Circuit: WireCircuitSolver,
  zone5Circuit: WireCircuitSolver,
  fuseBox: FuseBoxPuzzle,
  rightHandEquipped: boolean,
  makeAFriend: MakeAFriendPuzzle,
  zone5Ambush: Zone5AmbushController,
  chaseDirector: ChaseDirector,
  catwalkFinale: CatwalkFinaleController,
  zone7Ending: Zone7EndingController
): string | null {
  switch (id) {
    case 'vhs-tape-green':
      return vhs.hasTape(GREEN_VHS_TAPE.id) ? null : '[E] Pick up Green VHS Tape';
    case 'vhs-tape-blue':
      return vhs.hasTape(BLUE_VHS_TAPE.id) ? null : '[E] Pick up Blue VHS Tape';
    case ZONE7_VHS_TAPE_ID:
      return vhs.hasTape(FINAL_VHS_TAPE.id) ? null : '[E] Pick up Final VHS Tape (EXP-1006)';
    case 'vcr-green':
      return vhs.hasTapeForColor('green') ? '[E] Play Green VHS Tape' : 'Green VCR (Need Green VHS Tape)';
    case 'vcr-blue':
      return vhs.hasTape(BLUE_VHS_TAPE.id) ? '[E] Play Blue VHS Tape' : 'Blue VCR (Need Blue VHS Tape)';
    case ZONE7_VCR_ID:
      return vhs.hasTape(FINAL_VHS_TAPE.id)
        ? '[E] Play Final VHS Tape'
        : 'Parlor VCR (Find the Final VHS Tape on the Side Table)';
    case ZONE7_DISPLAY_CASE_ID:
      return zone7Ending.displayCaseState === 'CLOSED'
        ? '[E] Open Illuminated Display Case'
        : null;
    case 'grabpack-pickup':
      return grabPackEquipped ? null : '[E] Equip Blue Hand GrabPack';
    case POWER_ROOM_DOOR_LOCK_ID:
      if (powerDoorOpen) return null;
      return powerKeyCollected ? '[E] Unlock Power Room' : 'Power Room Locked (Need Key from Rotunda)';
    case POWER_BREAKER_RECEPTOR_ID:
      if (wireCircuit.isCompleted()) return null;
      if (!wireCircuit.isLive()) return 'Breaker (Connect Live Socket with Blue Hand)';
      return wireCircuit.getWrappedPoleIds().length >= wireCircuit.config.poles.length
        ? '[E] Energize Power Breaker'
        : `Wrap All Conductive Poles (${wireCircuit.getWrappedPoleIds().length}/${wireCircuit.config.poles.length})`;
    case CRANE_BREAKER_RECEPTOR_ID:
      if (zone4Circuit.isCompleted()) return null;
      if (!zone4Circuit.isLive()) return 'Crane Breaker (Connect Live Socket with Blue Hand)';
      return zone4Circuit.getWrappedPoleIds().length >= zone4Circuit.config.poles.length
        ? '[E] Energize Crane Power Breaker'
        : `Wrap Crane Poles (${zone4Circuit.getWrappedPoleIds().length}/${zone4Circuit.config.poles.length})`;
    case CRANE_FUSE_PANEL_ID: {
      if (fuseBox.state === 'CRANE_LOWERED') return null;
      const inserted = fuseBox.getInsertedCount();
      const collected = fuseBox.getCollectedCount();
      if (collected > inserted) {
        return `[E] Insert Collected Fuses (${inserted}/4 -> ${collected}/4)`;
      }
      if (fuseBox.areAllInserted()) {
        return 'Fuse Box Full (4/4) — Restore Crane Power Circuit';
      }
      return `Crane Fuse Box (${inserted}/4 Inserted — Find All 4 Fuses)`;
    }
    case RED_HAND_PICKUP_ID:
      if (rightHandEquipped) return null;
      return fuseBox.state === 'CRANE_LOWERED'
        ? '[E] Equip Red Right Hand (RMB)'
        : `Crane Locked (${fuseBox.getInsertedCount()}/4 Fuses Inserted${zone4Circuit.isCompleted() ? ', Power OK' : ', Need Crane Power'})`;
    case ASSEMBLY_BREAKER_RECEPTOR_ID:
      if (zone5Circuit.isCompleted()) return null;
      if (!zone5Circuit.isLive()) return 'Assembly Breaker (Connect Live Socket with Blue Hand)';
      return zone5Circuit.getWrappedPoleIds().length >= zone5Circuit.config.poles.length
        ? '[E] Power Make-A-Friend Machine'
        : `Wrap Assembly Poles (${zone5Circuit.getWrappedPoleIds().length}/${zone5Circuit.config.poles.length})`;
    case ASSEMBLY_LEVER_MOLDING_ID:
      return makeAFriend.state === 'POWERED' ? '[E] Pull Molding Lever (1/3)' : null;
    case ASSEMBLY_LEVER_PAINTING_ID:
      return makeAFriend.state === 'MOLDING' ? '[E] Pull Painting Lever (2/3)' : null;
    case ASSEMBLY_LEVER_ASSEMBLING_ID:
      return makeAFriend.state === 'PAINTING' ? '[E] Pull Assembling Lever (3/3)' : null;
    case TOY_PICKUP_ID:
      return makeAFriend.state === 'ASSEMBLED' && !makeAFriend.carryingToy
        ? '[E] Pick up Finished Plush Toy'
        : null;
    case TOY_EXIT_PEDESTAL_ID:
      if (makeAFriend.isToyPlaced()) return null;
      if (makeAFriend.carryingToy) return '[E] Place Plush Toy on Exit Pedestal';
      return makeAFriend.state === 'ASSEMBLED'
        ? 'Pick up the Finished Plush Toy from the Machine Tray First'
        : 'Exit Pedestal (Assemble Plush Toy First)';
    case ZONE5_EXIT_BUTTON_ID:
      if (zone5Ambush.state === 'READY') return '[E / LMB / RMB] Press Conveyor Gate Button';
      if (zone5Ambush.state === 'LOCKED') return 'Gate Button Locked (Place Finished Plush Toy First)';
      return null;
    case BLAST_DOOR_1_ID:
    case BLAST_DOOR_2_ID: {
      const door = chaseDirector.getBlastDoorState(id);
      if (!door || door.state === 'SLAMMED') return null;
      return door.state === 'WINDOW_OPEN'
        ? '[LMB / RMB / E] SLAM BLAST DOOR!'
        : 'PASS THROUGH BLAST DOOR FIRST';
    }
    case CATWALK_CRATE_LEFT_ID:
    case CATWALK_CRATE_RIGHT_ID:
      return catwalkFinale.phase === 'WINDOW_ACTIVE'
        ? '[LMB + RMB] PULL BOTH OVERHEAD CRATE HANDLES!'
        : null;
    case 'keypad-green':
    case 'keypad-pink':
    case 'keypad-yellow':
    case 'keypad-red':
      return keypad.isUnlocked()
        ? null
        : `[E] Press ${id.replace('keypad-', '').toUpperCase()}`;
    default:
      if (id in FUSE_FLAG_MAP && !fuseBox.hasFuse(id)) {
        return `[E] Pick up Fuse Module (${fuseBox.getCollectedCount()}/4)`;
      }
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
  const grabPackRig = new GrabPackRig(gameRenderer.scene, 'blue');
  grabPackRig.setVisible(false);
  const rightGrabPackRig = new GrabPackRig(gameRenderer.scene, 'red');
  rightGrabPackRig.setVisible(false);
  const heldPlushie = createPlushieMesh();
  heldPlushie.scale.setScalar(0.85);
  heldPlushie.visible = false;
  gameRenderer.scene.add(heldPlushie);

  const patchesAnimator = new PatchesAnimator(lobby.zone2.patchesRig);
  const chasePatchesAnimator = new PatchesAnimator(lobby.zone6.chasePatchesRig);
  let chaseStepTimer = 0;
  let chaseLightTime = 0;
  let bulkheadBangTimer = 0;
  const respawnAtZone6Checkpoint = (): void => {
    const cp = gameStore.getCheckpoint('zone6_vent_chase');
    player.position.x = cp.position.x;
    player.position.y = cp.position.y;
    player.position.z = cp.position.z;
    player.yaw = cp.yaw;
    player.pitch = 0;
    player.isCrouching = false;
    player.height = 1.7;
    player.currentZone = 'zone5_assembly';
    grabPack.retract();
    rightGrabPack.retract();
    lobby.zone5.exitGate.reset();
    lobby.zone5.ventEscapeDoor.reset();
    zone5Ambush.reset(true);
    chaseDirector.resetToCheckpoint();
    catwalkFinale.reset();
    lobby.zone6.resetVisuals();
    menu.setJumpscareState('hidden');
    if (statusBadge) {
      statusBadge.textContent = 'ZONE 6 CHECKPOINT // PRESS THE GREEN CONVEYOR GATE BUTTON!';
    }
  };
  const catwalkFinale = new CatwalkFinaleController(DEFAULT_CATWALK_CONFIG, (event) => {
    if (event.type === 'window_started') {
      audio.playDoorImpact();
      audio.playPowerOutage();
      if (statusBadge) {
        statusBadge.textContent = 'BULKHEAD BREACHED! TURN AROUND & GRAB BOTH CRATE HANDLES (LMB + RMB) — 6.0s!';
      }
    } else if (event.type === 'crate_pulled') {
      audio.playBlastDoorSlam();
      audio.playPowerOutage();
      grabPack.retract();
      rightGrabPack.retract();
      // Keep the player safely on the North deck outside the collapsing breakaway gap
      if (player.position.z > ZONE6_CATWALK_CRATE_Z - 2.5) {
        player.position.z = ZONE6_CATWALK_CRATE_Z - 2.5;
      }
      gameStore.setFlag('catwalkCrateDropped', true);
      if (statusBadge) {
        statusBadge.textContent = 'CRATE DROPPED! PATCHES IS TUMBLING INTO THE ABYSS!';
      }
    } else if (event.type === 'fall_complete') {
      audio.playScanComplete();
      if (statusBadge) {
        statusBadge.textContent = 'PATCHES DEFEATED // PATH TO ZONE 7 PARLOR OPEN!';
      }
    } else if (event.type === 'jumpscare') {
      player.pitch = 0;
      audio.playJumpscareRoar();
      grabPack.retract();
      rightGrabPack.retract();
    } else if (event.type === 'respawn') {
      respawnAtZone6Checkpoint();
    }
  });
  const chaseDirector = new ChaseDirector(DEFAULT_CHASE_CONFIG, (event) => {
    if (event.type === 'chase_started') {
      chaseStepTimer = 0;
      audio.playDoorImpact();
      if (statusBadge) {
        statusBadge.textContent = 'RUN! PATCHES IS RIGHT BEHIND YOU — SHIFT TO SPRINT, C TO CROUCH!';
      }
    } else if (event.type === 'near_miss') {
      audio.playNearMissSmash();
    } else if (event.type === 'blast_door_window') {
      if (statusBadge) {
        statusBadge.textContent = 'GRABPACK HANDLE AHEAD! FIRE LMB/RMB TO SLAM BLAST DOOR!';
      }
    } else if (event.type === 'blast_door_slammed') {
      audio.playBlastDoorSlam();
      if (statusBadge) {
        statusBadge.textContent = event.blockedMonster
          ? 'BLAST DOOR SEALED // KEEP RUNNING — DUCK UNDER LOW GATE!'
          : 'TOO LATE! PATCHES ALREADY CLEARED THE BLAST DOOR — KEEP SPRINTING!';
      }
    } else if (event.type === 'door_impact') {
      audio.playDoorImpact();
    } else if (event.type === 'jumpscare') {
      player.pitch = 0;
      audio.playJumpscareRoar();
      grabPack.retract();
      rightGrabPack.retract();
    } else if (event.type === 'respawn') {
      respawnAtZone6Checkpoint();
    } else if (event.type === 'escaped') {
      gameStore.setFlag('zone6ChaseEscaped', true);
      bulkheadBangTimer = 0;
      audio.playBlastDoorSlam();
      if (statusBadge) {
        statusBadge.textContent = 'VENT SEALED! RUN ACROSS THE CATWALK TO THE ZONE 7 GATE!';
      }
    }
  });
  const zone5Ambush = new Zone5AmbushController((event) => {
    if (event === 'button_unlocked') {
      audio.playScanComplete();
      if (statusBadge) {
        statusBadge.textContent = 'TOY SCANNED // PRESS THE GREEN CONVEYOR GATE BUTTON TO OPEN EXIT';
      }
    } else if (event === 'ambush_started') {
      lobby.zone5.exitGate.open();
      lobby.zone5.ventEscapeDoor.open();
      audio.playPowerOutage();
      audio.playDoorImpact();
      if (statusBadge) {
        statusBadge.textContent = 'PATCHES IS CHARGING! TURN AROUND AND SPRINT TO THE ESCAPE VENT!';
      }
    } else if (event === 'ambush_jumpscare') {
      player.pitch = 0;
      audio.playJumpscareRoar();
      grabPack.retract();
      rightGrabPack.retract();
    } else if (event === 'ambush_respawn') {
      player.position.x = 0;
      player.position.y = 1.7;
      player.position.z = -59.5;
      player.yaw = 0;
      player.pitch = 0;
      player.isCrouching = false;
      player.height = 1.7;
      player.currentZone = 'zone5_assembly';
      lobby.zone5.exitGate.reset();
      lobby.zone5.ventEscapeDoor.reset();
      lobby.zone6.resetVisuals();
      menu.setJumpscareState('hidden');
      if (statusBadge) {
        statusBadge.textContent = 'CONVEYOR GATE READY // PRESS BUTTON AND SPRINT TO THE ESCAPE VENT!';
      }
    }
  });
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
      lobby.zone2.rotundaGate.open();
      if (statusBadge) {
        statusBadge.textContent = 'POWER RESTORED // RETURN TO THE ROTUNDA — MAIN GATE OPEN';
      }
    }
  });

  const wireCircuit = new WireCircuitSolver(lobby.zone3.circuitConfig, (event) => {
    if (event === 'connected_socket') {
      vhsSynth.playTone(440, 0.14, 'sawtooth');
      if (statusBadge) {
        statusBadge.textContent = 'CABLE ENERGIZED // WRAP BOTH CONDUCTIVE POLES TO THE BREAKER';
      }
    } else if (event === 'pole_wrapped') {
      vhsSynth.playTone(620, 0.12, 'triangle');
    } else if (event === 'tether_snapped') {
      audio.playScanCancel();
      grabPack.retract();
    } else if (event === 'completed') {
      audio.playScanComplete();
      rotundaMonster.restorePower();
      grabPack.retract();
    }
  });

  const ventScare = new CeilingVentScareController(1.6, (event) => {
    if (event === 'triggered') {
      audio.playPowerOutage();
      gameStore.setFlag('zone3VentScareDone', true);
    }
  });

  let stalkSlamPlayed = false;
  let craneLowerProgress = 0;

  const stalkScare = new CeilingVentScareController(3.2, (event) => {
    if (event === 'triggered') {
      stalkSlamPlayed = false;
      audio.playKeyYank();
      gameStore.setFlag('zone4StalkDone', true);
    }
  });

  const fuseBox = new FuseBoxPuzzle(CRANE_FUSE_IDS, (event, fuseId) => {
    if (event === 'collect' && fuseId && FUSE_FLAG_MAP[fuseId]) {
      gameStore.setFlag(FUSE_FLAG_MAP[fuseId], true);
      vhsSynth.playTone(580, 0.12, 'triangle');
    } else if (event === 'insert') {
      vhsSynth.playTone(680, 0.14, 'sine');
      if (fuseBox.areAllInserted()) {
        gameStore.setFlag('craneFusesInserted', true);
      }
    } else if (event === 'crane_lowered') {
      gameStore.setFlag('craneLowered', true);
      audio.playShutterOpen(2.2);
      if (statusBadge) {
        statusBadge.textContent = 'CRANE LOWERING // EQUIP THE RED RIGHT HAND (RMB)';
      }
    }
  });

  const zone4Circuit = new WireCircuitSolver(lobby.zone4.circuitConfig, (event) => {
    if (event === 'connected_socket') {
      vhsSynth.playTone(440, 0.14, 'sawtooth');
    } else if (event === 'pole_wrapped') {
      vhsSynth.playTone(620, 0.12, 'triangle');
    } else if (event === 'tether_snapped') {
      audio.playScanCancel();
      grabPack.retract();
    } else if (event === 'completed') {
      audio.playScanComplete();
      gameStore.setFlag('zone4PowerRestored', true);
      fuseBox.lowerCrane(true, true);
      grabPack.retract();
    }
  });

  const makeAFriend = new MakeAFriendPuzzle((event) => {
    if (event === 'powered') {
      audio.playScanComplete();
      if (statusBadge) statusBadge.textContent = 'ASSEMBLY MACHINE POWERED // PULL LEVERS 1 -> 2 -> 3';
    } else if (event === 'molding') {
      gameStore.setFlag('assemblyMolded', true);
      vhsSynth.playTone(420, 0.16, 'sawtooth');
    } else if (event === 'painting') {
      gameStore.setFlag('assemblyPainted', true);
      vhsSynth.playTone(540, 0.16, 'triangle');
    } else if (event === 'assembled') {
      gameStore.setFlag('assemblyCompleted', true);
      audio.playScanComplete();
      if (statusBadge) statusBadge.textContent = 'PLUSH TOY ASSEMBLED // PICK IT UP FROM THE OUTPUT TRAY';
    } else if (event === 'toy_picked_up') {
      rightGrabPack.retract();
      vhsSynth.playTone(660, 0.12, 'triangle');
      if (statusBadge) statusBadge.textContent = 'CARRYING PLUSH TOY // PLACE IT ON THE EXIT PEDESTAL';
    } else if (event === 'toy_placed') {
      gameStore.setFlag('assemblyToyPlaced', true);
      zone5Ambush.unlockButton();
      if (gameStore.transitionZone('zone6_vent_chase')) {
        const cp = gameStore.getCheckpoint('zone6_vent_chase');
        hud.showAutoSave(cp.label);
        syncMenuSaveState();
  if (urlCheckpoint) {
    applyCheckpoint(gameStore.loadCheckpoint(urlCheckpoint, true), urlCheckpoint === 'zone1_lobby');
    menu.setScreen('paused');
  }
      }
    }
  });

  const zone5Circuit = new WireCircuitSolver(lobby.zone5.circuitConfig, (event) => {
    if (event === 'connected_socket') {
      vhsSynth.playTone(440, 0.14, 'sawtooth');
    } else if (event === 'pole_wrapped') {
      vhsSynth.playTone(620, 0.12, 'triangle');
    } else if (event === 'tether_snapped') {
      audio.playScanCancel();
      grabPack.retract();
    } else if (event === 'completed') {
      gameStore.setFlag('zone5PowerRestored', true);
      makeAFriend.powerOn();
      grabPack.retract();
    }
  });

  const getActiveCircuit = (): WireCircuitSolver | null => {
    if (wireCircuit.isLive()) return wireCircuit;
    if (zone4Circuit.isLive()) return zone4Circuit;
    if (zone5Circuit.isLive()) return zone5Circuit;
    return null;
  };

  const rightGrabPack = new GrabPack({}, (event) => {
    if (event === 'launch') audio.playGrabPackLaunch();
    else if (event === 'attach') {
      audio.playGrabPackAttach();
      if (
        rightGrabPack.attachedTargetId === ZONE5_EXIT_BUTTON_ID &&
        zone5Ambush.pressGateButton()
      ) {
        rightGrabPack.retract();
      } else if (
        (rightGrabPack.attachedTargetId === BLAST_DOOR_1_ID ||
          rightGrabPack.attachedTargetId === BLAST_DOOR_2_ID) &&
        chaseDirector.slamBlastDoor(rightGrabPack.attachedTargetId)
      ) {
        rightGrabPack.retract();
      }
    } else if (event === 'retract') audio.playGrabPackRetract();
    else if (event === 'dock') audio.playGrabPackDock();
  });

  const dualScanner = new DualHandScannerController(
    { leftTargetId: DUAL_SCANNER_LEFT_ID, rightTargetId: DUAL_SCANNER_RIGHT_ID, durationSeconds: 3 },
    (event) => {
      if (event === 'complete') {
        audio.playScanComplete();
        lobby.zone4.hatchDoor.open();
        gameStore.setFlag('zone4HatchOpen', true);
      }
      if (event === 'reset') audio.playScanCancel();
    }
  );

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
        } else if (grabPack.attachedTargetId === POWER_LIVE_SOCKET_ID) {
          wireCircuit.connectSocket(POWER_LIVE_SOCKET_ID);
        } else if (grabPack.attachedTargetId === CRANE_LIVE_SOCKET_ID) {
          zone4Circuit.connectSocket(CRANE_LIVE_SOCKET_ID);
        } else if (grabPack.attachedTargetId === ASSEMBLY_LIVE_SOCKET_ID) {
          zone5Circuit.connectSocket(ASSEMBLY_LIVE_SOCKET_ID);
        } else if (
          grabPack.attachedTargetId === ZONE5_EXIT_BUTTON_ID &&
          zone5Ambush.pressGateButton()
        ) {
          grabPack.retract();
        } else if (
          (grabPack.attachedTargetId === BLAST_DOOR_1_ID ||
            grabPack.attachedTargetId === BLAST_DOOR_2_ID) &&
          chaseDirector.slamBlastDoor(grabPack.attachedTargetId)
        ) {
          grabPack.retract();
        }
        break;
      case 'retract':
        wireCircuit.disconnect();
        zone4Circuit.disconnect();
        zone5Circuit.disconnect();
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
  let rightHandEquipped = false;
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
  const vhsPlayer = new VhsPlayerController(
    [...ZONE1_VHS_TAPES, FINAL_VHS_TAPE],
    (event, tape) => {
      if (event === 'collect') vhsSynth.playTone(640, 0.1, 'triangle');
      if (event === 'start') {
        vhsSynth.playTone(320, 0.14, 'square');
        if (tape?.id === FINAL_VHS_TAPE.id) {
          gameStore.setFlag('finalTapePlayed', true);
        }
      }
      if (event === 'missing_tape') vhsSynth.playTone(190, 0.16, 'sawtooth');
    }
  );

  const zone7Ending = new Zone7EndingController({ openDuration: 2.2 }, (event) => {
    if (event === 'display_case_opened') {
      audio.playShutterOpen(2.2);
      gameStore.setFlag('displayCaseOpened', true);
      if (statusBadge) {
        statusBadge.textContent = 'DISPLAY CASE OPENING...';
      }
    } else if (event === 'chapter_complete') {
      audio.playScanComplete();
      gameStore.setFlag('chapter1Completed', true);
      if (document.pointerLockElement === canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }
      menu.showVictory(vhsPlayer.getCollectedTapes().length, 3);
      if (statusBadge) {
        statusBadge.textContent = 'CHAPTER 1 COMPLETE // PLAYHOUSE PROTOCOL';
      }
    }
  });

  const allInteractables = [
    ...lobby.zone1.interactables,
    ...lobby.zone3.interactables,
    ...lobby.zone4.interactables,
    ...lobby.zone5.interactables,
    ...lobby.zone6.interactables,
  ];

  const isObjectVisible = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };

  const raycastInteractable = (): string | null => {
    raycaster.setFromCamera(CENTER_NDC, gameRenderer.camera);
    raycaster.far = INTERACT_RANGE;
    const hits = raycaster.intersectObjects(allInteractables, true);
    for (const hit of hits) {
      if (hit.object.name && isObjectVisible(hit.object)) return hit.object.name;
    }
    return null;
  };

  const anchorWorld = new THREE.Vector3();
  const aimDir = new THREE.Vector3();
  const mouthWorld = new THREE.Vector3();
  const targetMouthWorld = new THREE.Vector3();

  const computeAnchorWorld = (offset = LEFT_ANCHOR_OFFSET): { x: number; y: number; z: number } => {
    gameRenderer.camera.updateMatrixWorld();
    anchorWorld.copy(offset).applyMatrix4(gameRenderer.camera.matrixWorld);
    return { x: anchorWorld.x, y: anchorWorld.y, z: anchorWorld.z };
  };

  let browserGuard: BrowserGuard | null = null;

  const requestLock = (): void => {
    void browserGuard?.enterFullscreen();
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
    player.isCrouching = false;
    player.height = 1.7;
    // Checkpoint 6 spawns in Zone 5 right in front of the unlocked Conveyor Gate button
    player.currentZone = save.currentZone === 'zone6_vent_chase' ? 'zone5_assembly' : save.currentZone;
    menu.setJumpscareState('hidden');
    grabPack.retract();
    grabPack.clearCableRoute();
    rightGrabPack.retract();
    rightGrabPack.clearCableRoute();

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
    rightHandEquipped =
      !freshZone1 &&
      (Boolean(save.flags.redHandCollected) ||
        save.hasRightHand ||
        save.currentZone === 'zone5_assembly' ||
        save.currentZone === 'zone6_vent_chase' ||
        save.currentZone === 'zone7_ending');
    grabPackRig.setVisible(grabPackEquipped);
    rightGrabPackRig.setVisible(rightHandEquipped);
    vhsPlayer.reset(freshZone1 ? [] : save.collectedTapes);
    lobby.zone1.setTapeCollected('green', vhsPlayer.hasTape(GREEN_VHS_TAPE.id));
    lobby.zone1.setTapeCollected('blue', vhsPlayer.hasTape(BLUE_VHS_TAPE.id));
    lobby.zone6.setZone7TapeCollected(vhsPlayer.hasTape(FINAL_VHS_TAPE.id));
    lobby.zone1.setGrabPackPickedUp(grabPackEquipped);
    if (freshZone1) {
      rotundaMonster.reset();
      lobby.zone2.rotundaGate.reset();
      lobby.zone3.powerDoor.reset();
      wireCircuit.reset();
      ventScare.reset();
      fuseBox.reset();
      zone4Circuit.reset();
      stalkScare.reset();
      stalkSlamPlayed = false;
      craneLowerProgress = 0;
      dualScanner.reset();
      lobby.zone4.hatchDoor.reset();
      zone5Circuit.reset();
      makeAFriend.reset();
      lobby.zone5.exitGate.reset();
      lobby.zone5.ventEscapeDoor.reset();
      zone5Ambush.reset(false);
      chaseDirector.resetToCheckpoint();
      catwalkFinale.reset();
      zone7Ending.reset();
      lobby.zone6.resetVisuals();
    } else {
      rotundaMonster.syncFromFlags(save.flags);
      const reachedZone4 =
        save.currentZone === 'zone4_crane' ||
        save.currentZone === 'zone5_assembly' ||
        save.currentZone === 'zone6_vent_chase' ||
        save.currentZone === 'zone7_ending';
      const reachedZone5 =
        save.currentZone === 'zone5_assembly' ||
        save.currentZone === 'zone6_vent_chase' ||
        save.currentZone === 'zone7_ending';
      const reachedZone6 =
        save.currentZone === 'zone6_vent_chase' ||
        save.currentZone === 'zone7_ending';

      if (rotundaMonster.powerRestored || reachedZone4) {
        if (lobby.zone2.rotundaGate.state === 'CLOSED') {
          lobby.zone2.rotundaGate.open();
          lobby.zone2.rotundaGate.update(lobby.zone2.rotundaGate.openDuration);
        }
      } else {
        lobby.zone2.rotundaGate.reset();
      }

      const powerDoorOpen = Boolean(save.flags.powerDoorOpen) || save.currentZone === 'zone3_power' || reachedZone4;
      if (powerDoorOpen) {
        if (lobby.zone3.powerDoor.state === 'CLOSED') {
          lobby.zone3.powerDoor.open();
          lobby.zone3.powerDoor.update(lobby.zone3.powerDoor.openDuration);
        }
      } else {
        lobby.zone3.powerDoor.reset();
      }
      if (rotundaMonster.powerRestored || reachedZone4) wireCircuit.complete();
      else wireCircuit.reset();
      if (save.flags.zone3VentScareDone || reachedZone4) ventScare.complete();
      else ventScare.reset();

      fuseBox.reset();
      if (save.flags.craneLowered || reachedZone5) {
        fuseBox.complete();
        craneLowerProgress = 1;
      } else {
        craneLowerProgress = 0;
        for (const [fuseId, flagKey] of Object.entries(FUSE_FLAG_MAP)) {
          if (save.flags[flagKey]) fuseBox.collect(fuseId);
        }
        if (save.flags.craneFusesInserted) {
          fuseBox.insertCollectedFuses();
        }
      }
      if (save.flags.zone4PowerRestored || reachedZone5) zone4Circuit.complete();
      else zone4Circuit.reset();
      if (save.flags.zone4StalkDone || reachedZone5) {
        stalkScare.complete();
        stalkSlamPlayed = true;
      } else {
        stalkScare.reset();
        stalkSlamPlayed = false;
        if (save.currentZone === 'zone4_crane') {
          stalkScare.trigger();
        }
      }

      if (save.flags.zone4HatchOpen || reachedZone5) {
        if (lobby.zone4.hatchDoor.state === 'CLOSED') {
          lobby.zone4.hatchDoor.open();
          lobby.zone4.hatchDoor.update(lobby.zone4.hatchDoor.openDuration);
        }
        dualScanner.complete();
      } else {
        lobby.zone4.hatchDoor.reset();
        dualScanner.reset();
      }

      if (save.flags.zone5PowerRestored || reachedZone6) zone5Circuit.complete();
      else zone5Circuit.reset();
      makeAFriend.reset();
      if (save.flags.assemblyToyPlaced || reachedZone6) {
        makeAFriend.complete();
      } else if (save.flags.zone5PowerRestored) {
        makeAFriend.powerOn();
        if (save.flags.assemblyMolded) makeAFriend.pullLever('molding');
        if (save.flags.assemblyPainted) makeAFriend.pullLever('painting');
        if (save.flags.assemblyCompleted) makeAFriend.pullLever('assembling');
      }
      lobby.zone5.exitGate.reset();
      lobby.zone5.ventEscapeDoor.reset();
      if (save.currentZone === 'zone7_ending') {
        lobby.zone5.exitGate.open();
        lobby.zone5.exitGate.update(lobby.zone5.exitGate.openDuration);
        lobby.zone5.ventEscapeDoor.open();
        lobby.zone5.ventEscapeDoor.update(lobby.zone5.ventEscapeDoor.openDuration);
        zone5Ambush.complete();
      } else {
        zone5Ambush.reset(makeAFriend.isToyPlaced() || save.currentZone === 'zone6_vent_chase');
      }

      lobby.zone6.resetVisuals();
      zone7Ending.syncFromFlags(save.flags);
      lobby.zone6.setZone7DisplayCaseOpen(zone7Ending.openProgress);
      if (save.currentZone === 'zone7_ending') {
        chaseDirector.complete();
        catwalkFinale.complete();
      } else {
        chaseDirector.resetToCheckpoint();
        if (save.flags.catwalkCrateDropped) {
          catwalkFinale.complete();
        } else {
          catwalkFinale.reset();
        }
      }
    }

    if (statusBadge) {
      statusBadge.textContent =
        save.currentZone === 'zone6_vent_chase'
          ? 'ZONE 6 CHECKPOINT // PRESS THE GREEN CONVEYOR GATE BUTTON TO START THE CHASE!'
          : `${cp.label} // WASD: MOVE | C: CROUCH | E: INTERACT | LMB: BLUE HAND | ESC: PAUSE`;
    }
  };

  const urlParams = new URLSearchParams(window.location.search);
  const rawCpParam = urlParams.get('checkpoint');
  const resolveUrlCheckpoint = (): ZoneId | null => {
    if (!rawCpParam) return null;
    const num = Number(rawCpParam);
    if (Number.isInteger(num) && num >= 1 && num <= ZONE_ORDER.length) {
      return ZONE_ORDER[num - 1];
    }
    return (ZONE_ORDER as readonly string[]).includes(rawCpParam) ? (rawCpParam as ZoneId) : null;
  };
  const urlCheckpoint = resolveUrlCheckpoint();
  const unlockAllCheckpoints =
    urlParams.get('unlockAll') === '1' || urlParams.get('debug') === '1' || urlCheckpoint !== null;

  const syncMenuSaveState = (): void => {
    const zones = unlockAllCheckpoints ? [...ZONE_ORDER] : gameStore.getReachedZones();
    const reached = zones.map((zone) => ({
      zone,
      label: gameStore.getCheckpoint(zone).label,
    }));
    menu.setHasSave(
      gameStore.hasSave() || unlockAllCheckpoints,
      gameStore.getCheckpoint().label,
      reached
    );
  };

  const menu = new MenuController(settingsStore, {
    onContinue: () => {
      applyCheckpoint(gameStore.continueFromSave(), false);
      menu.setScreen('playing');
      requestLock();
    },
    onLoadCheckpoint: (zone) => {
      applyCheckpoint(gameStore.loadCheckpoint(zone, unlockAllCheckpoints), zone === 'zone1_lobby');
      menu.setScreen('playing');
      requestLock();
    },
    onPlay: () => {
      applyCheckpoint(gameStore.newGame(), true);
      syncMenuSaveState();
  if (urlCheckpoint) {
    applyCheckpoint(gameStore.loadCheckpoint(urlCheckpoint, true), urlCheckpoint === 'zone1_lobby');
    menu.setScreen('paused');
  }
      menu.setScreen('playing');
      requestLock();
    },
    onResume: () => {
      menu.setScreen('playing');
      requestLock();
    },
    onReturnToTitle: () => {
      menu.setJumpscareState('hidden');
      zone5Ambush.reset(makeAFriend.isToyPlaced());
      chaseDirector.resetToCheckpoint();
      catwalkFinale.reset();
      syncMenuSaveState();
  if (urlCheckpoint) {
    applyCheckpoint(gameStore.loadCheckpoint(urlCheckpoint, true), urlCheckpoint === 'zone1_lobby');
    menu.setScreen('paused');
  }
    },
    onToggleFullscreen: () => {
      void browserGuard?.toggleFullscreen();
    },
  });
  browserGuard = new BrowserGuard({
    shouldWarnOnUnload: () => {
      const screen = menu.getScreen();
      return screen !== 'title' && screen !== 'victory';
    },
    onFullscreenChange: (active) => {
      menu.setFullscreenState(active);
    },
  });
  menu.setFullscreenState(browserGuard.isFullscreen());
  syncMenuSaveState();
  if (urlCheckpoint) {
    applyCheckpoint(gameStore.loadCheckpoint(urlCheckpoint, true), urlCheckpoint === 'zone1_lobby');
    menu.setScreen('paused');
  }

  const input = new InputManager(canvas, (locked) => {
    if (locked) {
      menu.setScreen('playing');
    } else if (menu.getScreen() === 'playing') {
      menu.setScreen('paused');
      grabPack.retract();
      rightGrabPack.retract();
    }

    if (statusBadge) {
      statusBadge.textContent = locked
        ? 'POINTER LOCKED // WASD: MOVE | C: CROUCH | LMB: BLUE HAND | ESC: PAUSE'
        : 'PAUSED // CLICK RESUME OR PRESS PLAY';
    }
  });

  const onMouseDown = (e: MouseEvent): void => {
    if (!menu.isPlaying() || document.pointerLockElement !== canvas) return;

    if (e.button === 2) {
      if (!rightHandEquipped || makeAFriend.carryingToy) return;
      const anchor = computeAnchorWorld(RIGHT_ANCHOR_OFFSET);
      gameRenderer.camera.getWorldDirection(aimDir);
      const hit = raycastGrabTarget(
        raycaster,
        gameRenderer.camera,
        lobby.group.children,
        rightGrabPack.maxReach
      );
      rightGrabPack.fire(anchor, { x: aimDir.x, y: aimDir.y, z: aimDir.z }, hit);
      return;
    }

    if (e.button !== 0 || !grabPackEquipped) return;

    const activeCircuit = getActiveCircuit();
    if (activeCircuit) {
      const target = raycastGrabTarget(
        raycaster,
        gameRenderer.camera,
        lobby.group.children,
        grabPack.maxReach
      );
      if (target?.targetId && activeCircuit.connectReceptor(target.targetId)) {
        return;
      }
      grabPack.retract();
      return;
    }

    const anchor = computeAnchorWorld(LEFT_ANCHOR_OFFSET);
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
    if (e.button === 2) {
      rightGrabPack.retract();
      return;
    }
    if (e.button !== 0) return;
    if (getActiveCircuit()) return;
    grabPack.retract();
  };

  const onContextMenu = (e: MouseEvent): void => {
    if (menu.isPlaying()) e.preventDefault();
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
    } else if (id === ZONE7_VHS_TAPE_ID && vhsPlayer.collectTape(FINAL_VHS_TAPE.id)) {
      gameStore.collectTape(FINAL_VHS_TAPE.id);
      lobby.zone6.setZone7TapeCollected(true);
    } else if (id === 'vcr-green') {
      vhsPlayer.insertIntoVcr('green');
    } else if (id === 'vcr-blue') {
      vhsPlayer.insertTapeById(BLUE_VHS_TAPE.id, BLUE_VHS_TAPE.color);
    } else if (id === ZONE7_VCR_ID) {
      vhsPlayer.insertTapeById(FINAL_VHS_TAPE.id, FINAL_VHS_TAPE.color);
    } else if (id === ZONE7_DISPLAY_CASE_ID) {
      zone7Ending.openDisplayCase();
    } else if (id.startsWith('keypad-') && !keypad.isUnlocked()) {
      keypad.press(id.replace('keypad-', '') as KeypadColor);
    } else if (id === 'grabpack-pickup' && !grabPackEquipped) {
      grabPackEquipped = true;
      gameStore.setFlag('grabPackEquipped', true);
      gameStore.unlockHand('left');
      lobby.zone1.setGrabPackPickedUp(true);
      vhsSynth.playTone(740, 0.16, 'triangle');
    } else if (
      id === POWER_ROOM_DOOR_LOCK_ID &&
      rotundaMonster.powerKeyCollected &&
      lobby.zone3.powerDoor.state === 'CLOSED'
    ) {
      lobby.zone3.powerDoor.open();
      gameStore.setFlag('powerDoorOpen', true);
      vhsSynth.playTone(780, 0.18, 'sine');
    } else if (id === POWER_BREAKER_RECEPTOR_ID && wireCircuit.isLive()) {
      wireCircuit.connectReceptor(POWER_BREAKER_RECEPTOR_ID);
    } else if (id in FUSE_FLAG_MAP && fuseBox.collect(id)) {
      if (statusBadge) {
        statusBadge.textContent = `FUSE COLLECTED (${fuseBox.getCollectedCount()}/4) // INSERT AT CRANE FUSE BOX`;
      }
    } else if (id === CRANE_FUSE_PANEL_ID) {
      if (fuseBox.insertCollectedFuses() > 0 && zone4Circuit.isCompleted()) {
        fuseBox.lowerCrane(true, true);
      }
    } else if (id === CRANE_BREAKER_RECEPTOR_ID && zone4Circuit.isLive()) {
      zone4Circuit.connectReceptor(CRANE_BREAKER_RECEPTOR_ID);
    } else if (
      id === RED_HAND_PICKUP_ID &&
      fuseBox.state === 'CRANE_LOWERED' &&
      craneLowerProgress >= 0.95 &&
      !rightHandEquipped
    ) {
      rightHandEquipped = true;
      gameStore.setFlag('redHandCollected', true);
      gameStore.unlockHand('right');
      vhsSynth.playTone(760, 0.18, 'triangle');
      if (statusBadge) {
        statusBadge.textContent = 'RED HAND EQUIPPED // USE LMB + RMB ON THE DUAL HATCH SCANNERS';
      }
    } else if (id === ASSEMBLY_BREAKER_RECEPTOR_ID && zone5Circuit.isLive()) {
      zone5Circuit.connectReceptor(ASSEMBLY_BREAKER_RECEPTOR_ID);
    } else if (id === ASSEMBLY_LEVER_MOLDING_ID) {
      makeAFriend.pullLever('molding');
    } else if (id === ASSEMBLY_LEVER_PAINTING_ID) {
      makeAFriend.pullLever('painting');
    } else if (id === ASSEMBLY_LEVER_ASSEMBLING_ID) {
      makeAFriend.pullLever('assembling');
    } else if (id === TOY_PICKUP_ID) {
      makeAFriend.pickupToy();
    } else if (id === TOY_EXIT_PEDESTAL_ID) {
      makeAFriend.placeToy(true);
    } else if (id === ZONE5_EXIT_BUTTON_ID) {
      zone5Ambush.pressGateButton();
    } else if (id === BLAST_DOOR_1_ID || id === BLAST_DOOR_2_ID) {
      chaseDirector.slamBlastDoor(id);
    }
  };

  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('contextmenu', onContextMenu);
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
      lobby.zone2.rotundaGate.update(dt);
      lobby.zone3.powerDoor.update(dt);
      lobby.zone4.hatchDoor.update(dt);
      lobby.zone5.exitGate.update(dt);
      lobby.zone5.ventEscapeDoor.update(dt);
      ventScare.update(dt);
      stalkScare.update(dt);
      if (stalkScare.state === 'ACTIVE' && stalkScare.progress >= 0.85 && !stalkSlamPlayed) {
        stalkSlamPlayed = true;
        audio.playShutterLock();
      }
      if (fuseBox.state === 'CRANE_LOWERED' && craneLowerProgress < 1) {
        craneLowerProgress = Math.min(1, craneLowerProgress + dt / 2.2);
        if (craneLowerProgress >= 1) audio.playShutterLock();
      }
      keypad.update(dt);
      vhsPlayer.update(dt);
      zone7Ending.update(dt);
      const anyJumpscare =
        chaseDirector.phase === 'JUMPSCARE' ||
        zone5Ambush.state === 'JUMPSCARE' ||
        catwalkFinale.phase === 'JUMPSCARE';
      if (!anyJumpscare) {
        player.update(
          dt,
          snapshot,
          lobby.colliders,
          currentSettings.mouseSensitivity,
          currentSettings.cameraShake
        );
      }
      if (player.updateZone(lobby.zoneTriggers)) {
        if (player.currentZone === 'zone3_power') {
          ventScare.trigger();
        } else if (player.currentZone === 'zone4_crane') {
          stalkScare.trigger();
        } else if (player.currentZone === 'zone6_vent_chase') {
          const handoffPos =
            zone5Ambush.state === 'ACTIVE' ? { ...zone5Ambush.monsterPosition } : undefined;
          zone5Ambush.enterVent();
          if (chaseDirector.phase === 'IDLE') {
            chaseDirector.start(handoffPos);
          }
        }
        const cp = gameStore.getCheckpoint(player.currentZone);
        if (gameStore.transitionZone(player.currentZone)) {
          hud.showAutoSave(cp.label);
          syncMenuSaveState();
  if (urlCheckpoint) {
    applyCheckpoint(gameStore.loadCheckpoint(urlCheckpoint, true), urlCheckpoint === 'zone1_lobby');
    menu.setScreen('paused');
  }
        }
        if (statusBadge && player.currentZone !== 'zone6_vent_chase') {
          statusBadge.textContent = `${cp.label} // WASD: MOVE | C: CROUCH | LMB/RMB: HANDS | ESC: PAUSE`;
        }
      }
      zone5Ambush.update(dt, { x: player.position.x, z: player.position.z });
      const ventProgress =
        player.position.z > ZONE6_START_Z && player.position.x >= 9.0
          ? -(Math.max(0, 12.0 - player.position.x) + Math.max(0, player.position.z - ZONE6_START_Z))
          : ZONE6_START_Z - player.position.z;
      chaseDirector.update(dt, ventProgress);
      // Only breach the vent exit bulkhead and start the catwalk finale once the player
      // has crossed onto the North catwalk deck past the breakaway section, so Patches
      // emerges continuously from behind the bulkhead instead of teleporting onto the player.
      if (
        chaseDirector.phase === 'ESCAPED' &&
        catwalkFinale.phase === 'IDLE' &&
        player.position.z <= ZONE6_CATWALK_CRATE_Z - 2.2
      ) {
        catwalkFinale.start();
      }
      const leftCrateTarget = grabPack.state === 'ATTACHED' ? grabPack.attachedTargetId : null;
      const rightCrateTarget = rightGrabPack.state === 'ATTACHED' ? rightGrabPack.attachedTargetId : null;
      catwalkFinale.update(dt, leftCrateTarget, rightCrateTarget);
      if (catwalkFinale.phase === 'WINDOW_ACTIVE' && statusBadge) {
        statusBadge.textContent = `BULKHEAD BREACHED! GRAB BOTH CRATE HANDLES (LMB + RMB) — ${catwalkFinale.windowRemaining.toFixed(1)}s!`;
      }
      if (
        catwalkFinale.zone7Unlocked &&
        player.position.z <= ZONE6_CATWALK_EXIT_Z &&
        gameStore.transitionZone('zone7_ending')
      ) {
        const cp = gameStore.getCheckpoint('zone7_ending');
        hud.showAutoSave(cp.label);
        syncMenuSaveState();
      }
      chaseLightTime += dt;
      if (
        (chaseDirector.phase === 'ACTIVE' && chaseDirector.monsterState === 'FERAL_CHASE') ||
        zone5Ambush.state === 'ACTIVE' ||
        catwalkFinale.phase === 'WINDOW_ACTIVE'
      ) {
        chaseStepTimer += dt;
        if (chaseStepTimer >= 0.28) {
          chaseStepTimer = 0;
          const dist =
            zone5Ambush.state === 'ACTIVE'
              ? Math.hypot(
                  player.position.x - zone5Ambush.monsterPosition.x,
                  player.position.z - zone5Ambush.monsterPosition.z
                )
              : catwalkFinale.phase === 'WINDOW_ACTIVE'
                ? 4.0
                : chaseDirector.getMonsterDistance();
          const prox = 1 - Math.min(1, dist / 18);
          audio.playChaseFootstep(prox);
        }
      } else if (chaseDirector.phase === 'ESCAPED' && catwalkFinale.phase === 'IDLE') {
        bulkheadBangTimer += dt;
        if (bulkheadBangTimer >= 2.25) {
          bulkheadBangTimer = 0;
          audio.playDoorImpact();
        }
      }
    }

    const isJumpscare =
      chaseDirector.phase === 'JUMPSCARE' ||
      zone5Ambush.state === 'JUMPSCARE' ||
      catwalkFinale.phase === 'JUMPSCARE';
    const jsProgress =
      chaseDirector.phase === 'JUMPSCARE'
        ? chaseDirector.jumpscareProgress
        : catwalkFinale.phase === 'JUMPSCARE'
          ? catwalkFinale.jumpscareProgress
          : zone5Ambush.jumpscareProgress;

    const angularSpeed = menu.isPlaying()
      ? Math.hypot(player.yaw - prevYaw, player.pitch - prevPitch)
      : 0;

    const rawShake = isJumpscare
      ? 1.0
      : Math.max(chaseDirector.cameraShakeIntensity, catwalkFinale.cameraShakeIntensity);
    const shakeMag = currentSettings.cameraShake ? rawShake * 0.14 : 0;
    const shakeX = shakeMag > 0 ? Math.sin(chaseLightTime * 57) * shakeMag : 0;
    const shakeY = shakeMag > 0 ? Math.cos(chaseLightTime * 63) * shakeMag : 0;

    gameRenderer.camera.position.set(
      player.position.x + player.cameraOffset.x + shakeX,
      player.position.y + player.cameraOffset.y + shakeY,
      player.position.z + player.cameraOffset.z
    );
    gameRenderer.camera.rotation.y = player.yaw;
    gameRenderer.camera.rotation.x = player.pitch;
    gameRenderer.camera.rotation.z =
      isJumpscare && jsProgress < 0.65 && currentSettings.cameraShake
        ? Math.sin(chaseLightTime * 52) * 0.14
        : 0;

    const anchor = computeAnchorWorld(LEFT_ANCHOR_OFFSET);
    const rightAnchor = computeAnchorWorld(RIGHT_ANCHOR_OFFSET);
    if (menu.isPlaying()) {
      const activeCircuit = getActiveCircuit();
      if (activeCircuit) {
        activeCircuit.update(anchor);
        grabPack.setCableRoute(activeCircuit.getPathWaypoints(), true);
      } else {
        grabPack.clearCableRoute();
      }
      grabPack.update(dt, anchor);
      rightGrabPack.update(dt, rightAnchor);
      scanner.update(dt, grabPack, 'blue');
      dualScanner.update(dt, grabPack, rightGrabPack, rightHandEquipped);
    } else {
      audio.updateScanTone(false, 0);
    }
    grabPackRig.setVisible(grabPackEquipped && !isJumpscare);
    grabPackRig.sync(grabPack, anchor, gameRenderer.camera);
    const showRedHand = rightHandEquipped && !makeAFriend.carryingToy && !isJumpscare;
    rightGrabPackRig.setVisible(showRedHand);
    rightGrabPackRig.sync(rightGrabPack, rightAnchor, gameRenderer.camera);
    heldPlushie.visible = makeAFriend.carryingToy && !isJumpscare;
    if (makeAFriend.carryingToy) {
      const heldPos = computeAnchorWorld(HELD_PLUSHIE_OFFSET);
      heldPlushie.position.set(heldPos.x, heldPos.y, heldPos.z);
      heldPlushie.quaternion.copy(gameRenderer.camera.quaternion);
      heldPlushie.rotateY(Math.PI - 0.3);
    }
    patchesAnimator.update(menu.isPlaying() ? dt : 0, rotundaMonster.state, rotundaMonster.powerKeyCollected);
    lobby.zone2.setBlackout(rotundaMonster.blackoutActive);
    lobby.zone2.setGateScannerVisual(
      rotundaMonster.powerRestored ? 'POWERED' : rotundaMonster.blackoutActive ? 'BLACKOUT' : 'IDLE'
    );
    for (const pole of lobby.zone3.circuitConfig.poles) {
      lobby.zone3.setPoleEnergized(pole.id, wireCircuit.isPoleWrapped(pole.id));
    }
    lobby.zone3.setPowerRestored(rotundaMonster.powerRestored);
    lobby.zone3.setScareProgress(ventScare.progress, ventScare.state === 'DONE');

    for (const fuseId of lobby.zone4.fuseIds) {
      lobby.zone4.setFuseCollected(fuseId, fuseBox.hasFuse(fuseId));
    }
    lobby.zone4.setFusesInserted(fuseBox.getInsertedFuses());
    for (const pole of lobby.zone4.circuitConfig.poles) {
      lobby.zone4.setPoleEnergized(pole.id, zone4Circuit.isPoleWrapped(pole.id));
    }
    lobby.zone4.setPowerRestored(zone4Circuit.isCompleted());
    lobby.zone4.setCraneLowerProgress(craneLowerProgress);
    lobby.zone4.setRedHandCollected(rightHandEquipped);
    lobby.zone4.setStalkProgress(stalkScare.progress, stalkScare.state === 'DONE');
    lobby.zone4.setDualScannerVisual(dualScanner.state, dualScanner.progress);

    for (const pole of lobby.zone5.circuitConfig.poles) {
      lobby.zone5.setPoleEnergized(pole.id, zone5Circuit.isPoleWrapped(pole.id));
    }
    lobby.zone5.setPowerRestored(zone5Circuit.isCompleted());
    lobby.zone5.setMachineState(makeAFriend.state, makeAFriend.carryingToy);
    lobby.zone5.setExitButtonState(
      zone5Ambush.state === 'READY'
        ? 'READY'
        : zone5Ambush.state === 'LOCKED'
          ? 'LOCKED'
          : 'PRESSED',
      chaseLightTime
    );
    lobby.zone5.setAmbushLights(zone5Ambush.state === 'ACTIVE', chaseLightTime);

    // Sync Zone 6 Vent Chase visuals, blast doors, near-miss scares, and single-monster jumpscare
    for (const doorCfg of chaseDirector.config.blastDoors) {
      const rt = chaseDirector.getBlastDoorState(doorCfg.id);
      if (rt) {
        lobby.zone6.setBlastDoorVisual(
          doorCfg.id,
          rt.state,
          rt.dentAmount,
          chaseDirector.activeImpactDoorId === doorCfg.id && chaseDirector.monsterState === 'DOOR_IMPACT'
        );
      }
    }
    for (const nmCfg of chaseDirector.config.nearMisses) {
      const rt = chaseDirector.getNearMissState(nmCfg.id);
      if (rt) {
        lobby.zone6.setNearMissVisual(nmCfg.id, rt.active, rt.progress);
      }
    }
    lobby.zone6.setExitBulkheadSealed(
      chaseDirector.phase === 'ESCAPED' && catwalkFinale.phase === 'IDLE',
      chaseLightTime
    );
    lobby.zone6.setCatwalkVisual(
      catwalkFinale.phase,
      catwalkFinale.fallProgress,
      catwalkFinale.windowRemaining,
      chaseLightTime
    );
    lobby.zone6.setEmergencyLightsPulse(chaseLightTime, chaseDirector.phase === 'ACTIVE');
    lobby.zone6.setZone7DisplayCaseOpen(zone7Ending.openProgress);
    lobby.zone6.setZone7SpotlightPulse(chaseLightTime, zone7Ending.displayCaseState !== 'CLOSED');

    if (isJumpscare) {
      const isStatic = jsProgress >= 0.65;
      menu.setJumpscareState(isStatic ? 'static' : 'lunge');
      if (isStatic) {
        if (lobby.zone6.chasePatchesRig.root.parent !== lobby.group) {
          lobby.group.add(lobby.zone6.chasePatchesRig.root);
        }
        if (lobby.zone6.jumpscareLight.parent !== lobby.group) {
          lobby.group.add(lobby.zone6.jumpscareLight);
        }
        gameRenderer.setJumpscareOverlay(false);
        lobby.zone6.chasePatchesRig.root.visible = false;
        lobby.zone6.jumpscareLight.intensity = 0;
      } else {
        const rigRoot = lobby.zone6.chasePatchesRig.root;
        // Render Patches and the strobe light in the dedicated depth-cleared overlay scene
        // so facing a wall or prop never occludes the jumpscare or washes out the screen.
        if (rigRoot.parent !== gameRenderer.jumpscareScene) {
          gameRenderer.jumpscareScene.add(rigRoot);
        }
        if (lobby.zone6.jumpscareLight.parent !== gameRenderer.jumpscareScene) {
          gameRenderer.jumpscareScene.add(lobby.zone6.jumpscareLight);
        }
        gameRenderer.setJumpscareOverlay(true);

        chasePatchesAnimator.update(menu.isPlaying() ? dt : 0, 'JUMPSCARE');
        gameRenderer.camera.updateMatrixWorld();
        gameRenderer.camera.getWorldDirection(aimDir);

        // Lock Patches' head & snapping split jaws dead-center in front of the camera lens
        rigRoot.position.set(
          gameRenderer.camera.position.x + aimDir.x * 1.2,
          gameRenderer.camera.position.y - 2.0,
          gameRenderer.camera.position.z + aimDir.z * 1.2
        );
        rigRoot.lookAt(
          gameRenderer.camera.position.x,
          rigRoot.position.y,
          gameRenderer.camera.position.z
        );
        rigRoot.updateMatrixWorld(true);

        mouthWorld.set(0, 0.08, 0.36);
        lobby.zone6.chasePatchesRig.head.localToWorld(mouthWorld);
        const lungeT = Math.min(1, jsProgress / 0.56);
        const lungeDist = 1.22 - lungeT * 0.66; // lunges straight into the camera: 1.22m -> 0.56m
        targetMouthWorld
          .copy(gameRenderer.camera.position)
          .addScaledVector(aimDir, lungeDist);
        rigRoot.position.add(targetMouthWorld.sub(mouthWorld));
        rigRoot.updateMatrixWorld(true);

        lobby.zone6.jumpscareLight.position
          .copy(gameRenderer.camera.position)
          .addScaledVector(aimDir, 0.25);
        lobby.zone6.jumpscareLight.color.setHex(
          Math.sin(chaseLightTime * 55) > 0 ? 0xff3b30 : 0xffeedd
        );
        lobby.zone6.jumpscareLight.intensity = 4.5 + Math.abs(Math.sin(chaseLightTime * 48)) * 4.5;
      }
    } else {
      if (lobby.zone6.chasePatchesRig.root.parent !== lobby.group) {
        lobby.group.add(lobby.zone6.chasePatchesRig.root);
      }
      if (lobby.zone6.jumpscareLight.parent !== lobby.group) {
        lobby.group.add(lobby.zone6.jumpscareLight);
      }
      gameRenderer.setJumpscareOverlay(false);
      menu.setJumpscareState('hidden');
      lobby.zone6.jumpscareLight.intensity = 0;
      if (zone5Ambush.state === 'ACTIVE') {
        chasePatchesAnimator.update(menu.isPlaying() ? dt : 0, 'FERAL_CHASE', false, 0);
        lobby.zone6.chasePatchesRig.root.position.set(
          zone5Ambush.monsterPosition.x,
          0,
          zone5Ambush.monsterPosition.z
        );
        lobby.zone6.chasePatchesRig.root.rotation.set(0, zone5Ambush.monsterYaw, 0);
      } else if (catwalkFinale.phase === 'WINDOW_ACTIVE') {
        chasePatchesAnimator.update(menu.isPlaying() ? dt : 0, 'FERAL_CHASE', false, 0);
        const t = 1 - catwalkFinale.windowRemaining / Math.max(0.01, catwalkFinale.config.windowDuration);
        // Emerge continuously from behind the breached vent bulkhead (ZONE6_EXIT_Z + 0.9)
        // straight onto the breakaway section under the crate — never teleporting ahead of the player
        const startZ = ZONE6_EXIT_Z + 0.9;
        const endZ = ZONE6_CATWALK_CRATE_Z - 0.8;
        const catwalkZ = startZ + t * (endZ - startZ);
        lobby.zone6.chasePatchesRig.root.visible = true;
        lobby.zone6.chasePatchesRig.root.position.set(ZONE6_VENT_CENTER_X, 0, catwalkZ);
        lobby.zone6.chasePatchesRig.root.rotation.set(0, Math.PI, 0);
      } else if (catwalkFinale.phase === 'FALLING') {
        chasePatchesAnimator.update(menu.isPlaying() ? dt : 0, 'CATWALK_FALL', false, 0);
        const p = catwalkFinale.fallProgress;
        const pipeBounce = Math.sin(Math.min(1, p * 2.4) * Math.PI) * 0.45;
        lobby.zone6.chasePatchesRig.root.visible = true;
        lobby.zone6.chasePatchesRig.root.position.set(
          ZONE6_VENT_CENTER_X + Math.sin(p * Math.PI * 2) * 0.55,
          -p * p * 14.5 + pipeBounce,
          ZONE6_CATWALK_CRATE_Z + p * 0.8
        );
        lobby.zone6.chasePatchesRig.root.rotation.set(p * 3.6, Math.PI + p * 2.2, p * 2.8);
      } else if (catwalkFinale.phase === 'CLEARED') {
        lobby.zone6.chasePatchesRig.root.visible = false;
      } else if (chaseDirector.phase === 'ACTIVE' || chaseDirector.phase === 'ESCAPED') {
        chasePatchesAnimator.update(
          menu.isPlaying() ? dt : 0,
          chaseDirector.monsterState,
          false,
          chaseDirector.phase === 'ESCAPED' ? 0 : chaseDirector.getMonsterCrouchFactor()
        );
        // Real Patches stays continuously visible — chasing in the vent or clawing the sealed exit bulkhead
        const pose = chaseDirector.getMonsterWorldPose();
        lobby.zone6.chasePatchesRig.root.visible = true;
        lobby.zone6.chasePatchesRig.root.position.set(pose.x, 0, pose.z);
        lobby.zone6.chasePatchesRig.root.rotation.set(0, pose.yaw, 0);
      } else {
        lobby.zone6.chasePatchesRig.root.visible = false;
      }
    }

    lobby.scanner.setVisualState(scanner.state, scanner.progress);
    const activeScan =
      dualScanner.state === 'SCANNING' ||
      (dualScanner.state === 'COMPLETED' &&
        grabPack.attachedTargetId === DUAL_SCANNER_LEFT_ID &&
        rightGrabPack.attachedTargetId === DUAL_SCANNER_RIGHT_ID)
        ? dualScanner
        : scanner;
    audio.updateScanTone(menu.isPlaying() && activeScan.state === 'SCANNING', activeScan.progress);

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
    hud.setRightHandEquipped(rightHandEquipped);
    hud.update(grabPack.state, grabPack.cableLength, grabPack.maxReach, inRange);
    hud.updateRightHand(
      rightGrabPack.state,
      rightGrabPack.cableLength,
      rightGrabPack.maxReach,
      makeAFriend.carryingToy
    );
    hud.updateScanProgress(
      activeScan.state,
      activeScan.progress,
      activeScan === dualScanner
        ? grabPack.attachedTargetId === DUAL_SCANNER_LEFT_ID &&
          rightGrabPack.attachedTargetId === DUAL_SCANNER_RIGHT_ID
        : grabPack.state === 'ATTACHED' && grabPack.attachedTargetId === scanner.targetId
    );
    lobby.zone1.setKeypadVisual(keypad.state, keypad.getEntered().length);
    lobby.zone1.setCrtPlaying('green', vhsPlayer.state === 'PLAYING' && vhsPlayer.activeVcrColor === 'green');
    lobby.zone1.setCrtPlaying('blue', vhsPlayer.state === 'PLAYING' && vhsPlayer.activeTape?.id === BLUE_VHS_TAPE.id);
    lobby.zone6.setZone7CrtPlaying(vhsPlayer.state === 'PLAYING' && vhsPlayer.activeTape?.id === FINAL_VHS_TAPE.id);
    const hoveredId = menu.isPlaying() && !isJumpscare ? raycastInteractable() : null;
    hud.setInteractPrompt(
      hoveredId
        ? getInteractPrompt(
            hoveredId,
            vhsPlayer,
            keypad,
            grabPackEquipped,
            rotundaMonster.powerKeyCollected,
            lobby.zone3.powerDoor.state !== 'CLOSED',
            wireCircuit,
            zone4Circuit,
            zone5Circuit,
            fuseBox,
            rightHandEquipped,
            makeAFriend,
            zone5Ambush,
            chaseDirector,
            catwalkFinale,
            zone7Ending
          )
        : null
    );
    const subtitle = vhsPlayer.getCurrentSubtitle();
    hud.updateVhsOverlay(
      vhsPlayer.state === 'PLAYING' ? (vhsPlayer.activeTape?.title ?? null) : null,
      subtitle,
      vhsPlayer.getProgress()
    );
    vhsSynth.syncSubtitleVoice(menu.isPlaying() ? subtitle : null);

    hud.updateFps(now);
    gameRenderer.render(angularSpeed);
    animationFrameId = requestAnimationFrame(tick);
  };

  animationFrameId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(animationFrameId);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('contextmenu', onContextMenu);
    window.removeEventListener('keydown', onKeyDown);
    unsubscribeSettings();
    grabPackRig.dispose();
    rightGrabPackRig.dispose();
    gameRenderer.scene.remove(heldPlushie);
    hud.dispose();
    vhsSynth.dispose();
    audio.dispose();
    browserGuard?.dispose();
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
