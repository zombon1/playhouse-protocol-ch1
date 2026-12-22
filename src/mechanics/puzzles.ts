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
