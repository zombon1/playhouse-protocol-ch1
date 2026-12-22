import { MonsterState, ZoneId } from '../types/game';
import { PatchesRig } from './patchesModel';

export type RotundaMonsterEvent =
  | 'blackout'
  | 'key_collected'
  | 'power_restored'
  | 'vanished';

export type RotundaMonsterListener = (event: RotundaMonsterEvent) => void;

export class RotundaMonsterController {
  public state: MonsterState = 'STATUE';
  public blackoutActive = false;
  public powerKeyCollected = false;
  public powerRestored = false;

  private readonly onEvent?: RotundaMonsterListener;

  constructor(onEvent?: RotundaMonsterListener) {
    this.onEvent = onEvent;
  }

  public triggerGateBlackout(currentZone: ZoneId): boolean {
    if (currentZone !== 'zone2_rotunda') return false;
    if (this.blackoutActive || this.powerRestored || this.state !== 'STATUE') {
      return false;
    }

    this.blackoutActive = true;
    this.state = 'KEY_DANGLING';
    this.onEvent?.('blackout');
    return true;
  }

  public collectPowerKey(): boolean {
    if (this.state !== 'KEY_DANGLING' || this.powerKeyCollected) {
      return false;
    }

    this.powerKeyCollected = true;
    this.onEvent?.('key_collected');
    return true;
  }

  public restorePower(): boolean {
    if (this.powerRestored) return false;

    this.powerRestored = true;
    this.blackoutActive = false;
    this.onEvent?.('power_restored');

    if (this.state === 'STATUE' || this.state === 'KEY_DANGLING') {
      this.state = 'VANISHED';
      this.onEvent?.('vanished');
    }
    return true;
  }

  public syncFromFlags(flags: Record<string, boolean>): void {
    const restored = Boolean(flags.powerRestored);
    const blackout = Boolean(flags.rotundaBlackout);
    const keyCollected = Boolean(flags.powerKeyCollected);

    this.powerRestored = restored;
    this.powerKeyCollected = keyCollected;

    if (restored) {
      this.blackoutActive = false;
      this.state = 'VANISHED';
      return;
    }

    if (blackout) {
      this.blackoutActive = true;
      this.state = 'KEY_DANGLING';
      return;
    }

    this.blackoutActive = false;
    this.state = 'STATUE';
  }

  public reset(): void {
    this.state = 'STATUE';
    this.blackoutActive = false;
    this.powerKeyCollected = false;
    this.powerRestored = false;
  }
}

export class PatchesAnimator {
  private readonly rig: PatchesRig;
  private elapsed = 0;

  constructor(rig: PatchesRig) {
    this.rig = rig;
  }

  public update(dt: number, state: MonsterState, keyCollected = false): void {
    if (dt > 0) {
      this.elapsed += dt;
    }

    if (state === 'VANISHED') {
      this.rig.root.visible = false;
      this.rig.powerKeyMesh.visible = false;
      return;
    }

    this.rig.root.visible = true;
    const breath = Math.sin(this.elapsed * 1.45);
    const slowSway = Math.sin(this.elapsed * 0.7);

    // Subtle chest heave & tail sway for uncanny "living statue" feel
    this.rig.torso.position.y = 0.26 + breath * 0.025;
    this.rig.torso.rotation.x = 0.04 + breath * 0.015;
    this.rig.tail.rotation.y = slowSway * 0.14;

    if (state === 'STATUE') {
      this.rig.powerKeyMesh.visible = false;
      this.rig.head.rotation.set(0.06 + breath * 0.02, slowSway * 0.05, 0.04);
      this.rig.lowerJaw.rotation.x = 0.14 + Math.max(0, breath) * 0.05;
      this.rig.leftMandible.rotation.y = 0;
      this.rig.rightMandible.rotation.y = 0;

      // Mascot welcoming pose on pedestal
      this.rig.leftArm.shoulder.rotation.set(-0.35, 0, -0.32);
      this.rig.leftArm.elbow.rotation.set(-0.45, 0, 0);
      this.rig.rightArm.shoulder.rotation.set(-0.55, 0, 0.35);
      this.rig.rightArm.elbow.rotation.set(-0.6, 0, 0);

      this.setEyeGlow(0.35);
      return;
    }

    if (state === 'KEY_DANGLING') {
      this.rig.powerKeyMesh.visible = !keyCollected;
      this.rig.head.rotation.set(0.14 + breath * 0.03, -0.18 + slowSway * 0.06, -0.22);
      this.rig.lowerJaw.rotation.x = 0.32 + Math.max(0, breath) * 0.08;
      this.rig.leftMandible.rotation.y = -0.08;
      this.rig.rightMandible.rotation.y = 0.08;

      // Left arm lowered ominously; right arm raised forward dangling the Power Room key
      this.rig.leftArm.shoulder.rotation.set(-0.12, 0, -0.18);
      this.rig.leftArm.elbow.rotation.set(-0.25, 0, 0);
      this.rig.rightArm.shoulder.rotation.set(-1.35, -0.18, 0.22);
      this.rig.rightArm.elbow.rotation.set(-0.35, 0, 0);
      this.rig.powerKeyMesh.rotation.z = Math.sin(this.elapsed * 2.4) * 0.16;

      this.setEyeGlow(1.35 + Math.sin(this.elapsed * 3.1) * 0.25);
    }
  }

  private setEyeGlow(intensity: number): void {
    for (const mat of this.rig.eyeMats) {
      mat.emissiveIntensity = intensity;
    }
  }
}
