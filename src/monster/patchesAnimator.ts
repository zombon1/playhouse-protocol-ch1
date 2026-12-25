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

  public update(
    dt: number,
    state: MonsterState,
    keyCollected = false,
    crouchFactor = 0
  ): void {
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

    // Default upright base reset for statue / dangling poses
    this.rig.hips.position.set(0, 1.75, 0);
    this.rig.hips.rotation.set(0, 0, 0);
    this.rig.neck.rotation.set(0, 0, 0);
    this.rig.leftLeg.hip.rotation.set(0, 0, 0);
    this.rig.leftLeg.knee.rotation.set(0, 0, 0);
    this.rig.rightLeg.hip.rotation.set(0, 0, 0);
    this.rig.rightLeg.knee.rotation.set(0, 0, 0);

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
      return;
    }

    if (state === 'FERAL_CHASE') {
      this.rig.powerKeyMesh.visible = false;
      const c = Math.max(0, Math.min(1, crouchFactor));
      const lerp = (a: number, b: number): number => a + (b - a) * c;
      const gallop = Math.sin(this.elapsed * (14.0 + c * 4.0));
      const gallopAlt = Math.cos(this.elapsed * (14.0 + c * 4.0));

      // Blend seamlessly from quadrupedal gallop into flat belly-crawl/slide under low jammed gates
      this.rig.hips.position.set(0, lerp(1.02 + Math.abs(gallop) * 0.12, 0.42 + Math.abs(gallop) * 0.04), 0);
      this.rig.hips.rotation.set(lerp(0.74 + gallop * 0.08, 1.28 + gallop * 0.04), 0, gallopAlt * (0.05 + c * 0.06));
      this.rig.torso.rotation.x = lerp(0.62 - gallop * 0.07, 0.26);
      this.rig.neck.rotation.x = lerp(-0.92, -1.32);
      this.rig.head.rotation.set(lerp(-0.2 + gallop * 0.06, -0.12), gallopAlt * 0.09, 0);
      this.rig.lowerJaw.rotation.x = 0.42 + Math.abs(gallop) * 0.22;
      this.rig.leftMandible.rotation.y = -0.14 - Math.abs(gallop) * 0.1;
      this.rig.rightMandible.rotation.y = 0.14 + Math.abs(gallop) * 0.1;

      this.rig.leftArm.shoulder.rotation.set(lerp(-1.35 + gallop * 0.62, -1.62 + gallop * 0.35), 0, lerp(0.16, 0.46));
      this.rig.leftArm.elbow.rotation.set(lerp(0.28 + Math.max(0, -gallop) * 0.42, 0.55), 0, 0);
      this.rig.rightArm.shoulder.rotation.set(lerp(-1.35 - gallop * 0.62, -1.62 - gallop * 0.35), 0, lerp(-0.16, -0.46));
      this.rig.rightArm.elbow.rotation.set(lerp(0.28 + Math.max(0, gallop) * 0.42, 0.55), 0, 0);

      this.rig.leftLeg.hip.rotation.set(lerp(-0.72 - gallop * 0.55, -0.25 - gallop * 0.3), 0, -c * 0.35);
      this.rig.leftLeg.knee.rotation.set(lerp(0.62 + Math.max(0, gallop) * 0.38, 0.35), 0, 0);
      this.rig.rightLeg.hip.rotation.set(lerp(-0.72 + gallop * 0.55, -0.25 + gallop * 0.3), 0, c * 0.35);
      this.rig.rightLeg.knee.rotation.set(lerp(0.62 + Math.max(0, -gallop) * 0.38, 0.35), 0, 0);
      this.rig.tail.rotation.y = gallopAlt * 0.38;

      this.setEyeGlow(2.0 + Math.abs(gallop) * 0.35);
      return;
    }

    if (state === 'DOOR_IMPACT') {
      this.rig.powerKeyMesh.visible = false;
      const slam = Math.sin(this.elapsed * 11.0);
      const impact = Math.max(0, slam);

      // Violent ramming & slamming forearms into the closed blast door
      this.rig.hips.position.set(0, 1.38 + impact * 0.12, impact * 0.18);
      this.rig.hips.rotation.set(0.32 + impact * 0.15, 0, 0);
      this.rig.torso.rotation.x = 0.26 + impact * 0.18;
      this.rig.neck.rotation.x = -0.35;
      this.rig.head.rotation.set(-0.1 + impact * 0.14, Math.sin(this.elapsed * 17) * 0.14, 0);
      this.rig.lowerJaw.rotation.x = 0.58 + impact * 0.24;
      this.rig.leftMandible.rotation.y = -0.22 - impact * 0.12;
      this.rig.rightMandible.rotation.y = 0.22 + impact * 0.12;

      this.rig.leftArm.shoulder.rotation.set(-1.55 - impact * 0.45, 0.15, -0.22);
      this.rig.leftArm.elbow.rotation.set(-0.35 + impact * 0.25, 0, 0);
      this.rig.rightArm.shoulder.rotation.set(-1.55 + impact * 0.35, -0.15, 0.22);
      this.rig.rightArm.elbow.rotation.set(-0.35 - impact * 0.2, 0, 0);

      this.setEyeGlow(2.2 + impact * 0.5);
      return;
    }

    if (state === 'CATWALK_FALL') {
      this.rig.powerKeyMesh.visible = false;
      const spin = this.elapsed * 7.5;
      const flail = Math.sin(this.elapsed * 22.0);
      const flailAlt = Math.cos(this.elapsed * 19.0);

      // Tumbling helplessly off the broken catwalk into the foggy abyss below
      this.rig.hips.position.set(0, 1.35, 0);
      this.rig.hips.rotation.set(0.95 + Math.sin(spin) * 0.55, flailAlt * 0.35, 0.45 + Math.cos(spin) * 0.55);
      this.rig.torso.rotation.x = -0.25 + flail * 0.22;
      this.rig.neck.rotation.x = -0.35 + flailAlt * 0.2;
      this.rig.head.rotation.set(-0.2 + flail * 0.18, flailAlt * 0.24, flail * 0.18);
      this.rig.lowerJaw.rotation.x = 0.82 + Math.abs(flail) * 0.28;
      this.rig.leftMandible.rotation.y = -0.32 - Math.abs(flail) * 0.14;
      this.rig.rightMandible.rotation.y = 0.32 + Math.abs(flail) * 0.14;

      this.rig.leftArm.shoulder.rotation.set(-2.1 + flail * 0.65, 0.3, -0.65 + flailAlt * 0.3);
      this.rig.leftArm.elbow.rotation.set(-0.4 + Math.abs(flail) * 0.3, 0, 0);
      this.rig.rightArm.shoulder.rotation.set(-2.1 - flail * 0.65, -0.3, 0.65 - flailAlt * 0.3);
      this.rig.rightArm.elbow.rotation.set(-0.4 + Math.abs(flailAlt) * 0.3, 0, 0);

      this.rig.leftLeg.hip.rotation.set(-0.6 + flailAlt * 0.55, 0, -0.25);
      this.rig.leftLeg.knee.rotation.set(0.55 + Math.abs(flail) * 0.45, 0, 0);
      this.rig.rightLeg.hip.rotation.set(-0.6 - flailAlt * 0.55, 0, 0.25);
      this.rig.rightLeg.knee.rotation.set(0.55 + Math.abs(flailAlt) * 0.45, 0, 0);
      this.rig.tail.rotation.y = flail * 0.65;

      this.setEyeGlow(2.8 + Math.abs(flail) * 0.6);
      return;
    }

    if (state === 'JUMPSCARE') {
      this.rig.powerKeyMesh.visible = false;
      const thrash = Math.sin(this.elapsed * 38.0);
      const thrashAlt = Math.cos(this.elapsed * 31.0);
      const chomp = Math.abs(Math.sin(this.elapsed * 14.0));

      // Predatory head-first bite lunge with unhinging split jaws & outstretched claws
      this.rig.hips.position.set(thrash * 0.03, 1.5 + thrashAlt * 0.04, 0);
      this.rig.hips.rotation.set(0.28, 0, thrash * 0.08);
      this.rig.torso.rotation.x = 0.26 + chomp * 0.08;
      this.rig.neck.rotation.x = -0.35;
      this.rig.head.rotation.set(-0.12 + thrash * 0.09, thrashAlt * 0.14, thrash * 0.14);
      this.rig.lowerJaw.rotation.x = 0.92 + chomp * 0.42;
      this.rig.leftMandible.rotation.y = -0.44 - chomp * 0.22;
      this.rig.rightMandible.rotation.y = 0.44 + chomp * 0.22;

      this.rig.leftArm.shoulder.rotation.set(-1.7 + thrash * 0.22, 0.42, -0.45);
      this.rig.leftArm.elbow.rotation.set(-0.3, 0, 0);
      this.rig.rightArm.shoulder.rotation.set(-1.7 - thrash * 0.22, -0.42, 0.45);
      this.rig.rightArm.elbow.rotation.set(-0.3, 0, 0);

      this.setEyeGlow(3.2 + chomp * 0.8);
    }
  }

  private setEyeGlow(intensity: number): void {
    for (const mat of this.rig.eyeMats) {
      mat.emissiveIntensity = intensity;
    }
  }
}
