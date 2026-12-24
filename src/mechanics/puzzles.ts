export type KeypadColor = 'green' | 'pink' | 'yellow' | 'red';
export type KeypadState = 'LOCKED' | 'ERROR' | 'UNLOCKED';
export type KeypadEvent = 'press' | 'wrong' | 'unlock' | 'reset';

export const SECURITY_KEYPAD_CODE: readonly KeypadColor[] = [
  'green',
  'pink',
  'yellow',
  'red',
];

export interface ColorKeypadOptions {
  errorResetDelay?: number;
  onEvent?: (event: KeypadEvent, color?: KeypadColor) => void;
}

export class ColorKeypadPuzzle {
  public state: KeypadState = 'LOCKED';
  public readonly solution: readonly KeypadColor[];

  private entered: KeypadColor[] = [];
  private errorTimer = 0;
  private readonly errorResetDelay: number;
  private readonly onEvent?: (event: KeypadEvent, color?: KeypadColor) => void;

  constructor(
    solution: readonly KeypadColor[] = SECURITY_KEYPAD_CODE,
    options: ColorKeypadOptions = {}
  ) {
    this.solution = [...solution];
    this.errorResetDelay = options.errorResetDelay ?? 0.9;
    this.onEvent = options.onEvent;
  }

  public press(color: KeypadColor): KeypadState {
    if (this.state === 'UNLOCKED') {
      return this.state;
    }

    if (this.state === 'ERROR') {
      this.entered = [];
      this.errorTimer = 0;
      this.state = 'LOCKED';
    }

    this.entered.push(color);
    this.onEvent?.('press', color);

    if (this.entered.length >= this.solution.length) {
      const matched = this.solution.every((expected, idx) => this.entered[idx] === expected);
      if (matched) {
        this.state = 'UNLOCKED';
        this.onEvent?.('unlock', color);
      } else {
        this.state = 'ERROR';
        this.errorTimer = this.errorResetDelay;
        this.onEvent?.('wrong', color);
      }
    }

    return this.state;
  }

  public update(dt: number): void {
    if (this.state !== 'ERROR' || dt <= 0) return;

    this.errorTimer -= dt;
    if (this.errorTimer <= 0) {
      this.reset();
    }
  }

  public reset(force = false): void {
    if (this.state === 'UNLOCKED' && !force) return;
    this.entered = [];
    this.errorTimer = 0;
    this.state = 'LOCKED';
    this.onEvent?.('reset');
  }

  public unlock(): void {
    this.entered = [...this.solution];
    this.errorTimer = 0;
    this.state = 'UNLOCKED';
  }

  public isUnlocked(): boolean {
    return this.state === 'UNLOCKED';
  }

  public getEntered(): KeypadColor[] {
    return [...this.entered];
  }
}

export const CRANE_FUSE_IDS = [
  'crane-fuse-1',
  'crane-fuse-2',
  'crane-fuse-3',
  'crane-fuse-4',
] as const;

export type FuseId = (typeof CRANE_FUSE_IDS)[number];
export type FuseBoxState = 'COLLECTING' | 'READY' | 'CRANE_LOWERED';
export type FuseBoxEvent = 'collect' | 'insert' | 'all_collected' | 'crane_lowered' | 'reset';

export class FuseBoxPuzzle {
  public state: FuseBoxState = 'COLLECTING';
  public readonly requiredFuses: readonly string[];

  private readonly collected = new Set<string>();
  private readonly inserted = new Set<string>();
  private readonly requiredSet: ReadonlySet<string>;
  private readonly onEvent?: (event: FuseBoxEvent, fuseId?: string) => void;

  constructor(
    requiredFuses: readonly string[] = CRANE_FUSE_IDS,
    onEvent?: (event: FuseBoxEvent, fuseId?: string) => void
  ) {
    this.requiredFuses = [...requiredFuses];
    this.requiredSet = new Set(requiredFuses);
    this.onEvent = onEvent;
  }

  public collect(fuseId: string): boolean {
    if (this.state === 'CRANE_LOWERED') return false;
    if (!this.requiredSet.has(fuseId) || this.collected.has(fuseId)) return false;

    this.collected.add(fuseId);
    this.onEvent?.('collect', fuseId);

    if (this.collected.size >= this.requiredFuses.length) {
      this.state = 'READY';
      this.onEvent?.('all_collected', fuseId);
    }
    return true;
  }

  public insertCollectedFuses(): number {
    if (this.state === 'CRANE_LOWERED') return 0;
    let newlyInserted = 0;
    for (const id of this.collected) {
      if (!this.inserted.has(id)) {
        this.inserted.add(id);
        newlyInserted++;
      }
    }
    if (newlyInserted > 0) {
      this.onEvent?.('insert');
    }
    return newlyInserted;
  }

  public hasFuse(fuseId: string): boolean {
    return this.collected.has(fuseId);
  }

  public getCollectedCount(): number {
    return this.collected.size;
  }

  public getInsertedCount(): number {
    return this.inserted.size;
  }

  public getInsertedFuses(): ReadonlySet<string> {
    return this.inserted;
  }

  public getCollectedFuses(): string[] {
    return Array.from(this.collected);
  }

  public isAllCollected(): boolean {
    return this.collected.size >= this.requiredFuses.length;
  }

  public areAllInserted(): boolean {
    return this.inserted.size >= this.requiredFuses.length;
  }

  public lowerCrane(balconyPowerRestored = true, requireInserted = false): boolean {
    if (this.state !== 'READY' || !balconyPowerRestored) return false;
    if (requireInserted && !this.areAllInserted()) return false;
    this.state = 'CRANE_LOWERED';
    this.onEvent?.('crane_lowered');
    return true;
  }

  public complete(): void {
    for (const id of this.requiredFuses) {
      this.collected.add(id);
      this.inserted.add(id);
    }
    this.state = 'CRANE_LOWERED';
  }

  public reset(): void {
    this.collected.clear();
    this.inserted.clear();
    this.state = 'COLLECTING';
    this.onEvent?.('reset');
  }
}

export type MakeAFriendState =
  | 'UNPOWERED'
  | 'POWERED'
  | 'MOLDING'
  | 'PAINTING'
  | 'ASSEMBLED'
  | 'TOY_PLACED';

export type MakeAFriendLever = 'molding' | 'painting' | 'assembling';
export type MakeAFriendEvent =
  | 'powered'
  | 'molding'
  | 'painting'
  | 'assembled'
  | 'toy_picked_up'
  | 'toy_placed'
  | 'reset';

export class MakeAFriendPuzzle {
  public state: MakeAFriendState = 'UNPOWERED';
  public carryingToy = false;
  private readonly onEvent?: (event: MakeAFriendEvent) => void;

  constructor(onEvent?: (event: MakeAFriendEvent) => void) {
    this.onEvent = onEvent;
  }

  public powerOn(): boolean {
    if (this.state !== 'UNPOWERED') return false;
    this.state = 'POWERED';
    this.onEvent?.('powered');
    return true;
  }

  public pullLever(lever: MakeAFriendLever): MakeAFriendState {
    if (lever === 'molding' && this.state === 'POWERED') {
      this.state = 'MOLDING';
      this.onEvent?.('molding');
    } else if (lever === 'painting' && this.state === 'MOLDING') {
      this.state = 'PAINTING';
      this.onEvent?.('painting');
    } else if (lever === 'assembling' && this.state === 'PAINTING') {
      this.state = 'ASSEMBLED';
      this.onEvent?.('assembled');
    }
    return this.state;
  }

  public pickupToy(): boolean {
    if (this.state !== 'ASSEMBLED' || this.carryingToy) return false;
    this.carryingToy = true;
    this.onEvent?.('toy_picked_up');
    return true;
  }

  public placeToy(requireCarried = false): boolean {
    if (this.state !== 'ASSEMBLED') return false;
    if (requireCarried && !this.carryingToy) return false;
    this.carryingToy = false;
    this.state = 'TOY_PLACED';
    this.onEvent?.('toy_placed');
    return true;
  }

  public isToyPlaced(): boolean {
    return this.state === 'TOY_PLACED';
  }

  public complete(): void {
    this.carryingToy = false;
    this.state = 'TOY_PLACED';
  }

  public reset(): void {
    this.carryingToy = false;
    this.state = 'UNPOWERED';
    this.onEvent?.('reset');
  }
}
