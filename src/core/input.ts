export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  crouch: boolean;
  mouseDeltaX: number;
  mouseDeltaY: number;
  pointerLocked: boolean;
}

export class InputManager {
  private state: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    crouch: false,
    mouseDeltaX: 0,
    mouseDeltaY: 0,
    pointerLocked: false,
  };

  private canvas: HTMLCanvasElement;
  private onStatusChange?: (locked: boolean) => void;

  constructor(canvas: HTMLCanvasElement, onStatusChange?: (locked: boolean) => void) {
    this.canvas = canvas;
    this.onStatusChange = onStatusChange;
    this.bindEvents();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.setKey(e.code, true);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.setKey(e.code, false);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.state.pointerLocked) return;
    this.state.mouseDeltaX += e.movementX;
    this.state.mouseDeltaY += e.movementY;
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.canvas;
    this.state.pointerLocked = locked;
    if (!locked) {
      this.state.forward = false;
      this.state.backward = false;
      this.state.left = false;
      this.state.right = false;
      this.state.sprint = false;
      this.state.crouch = false;
      this.state.mouseDeltaX = 0;
      this.state.mouseDeltaY = 0;
    }
    this.onStatusChange?.(locked);
  };

  private onClick = (): void => {
    if (!this.state.pointerLocked && this.canvas.requestPointerLock) {
      this.canvas.requestPointerLock();
    }
  };

  private setKey(code: string, pressed: boolean): void {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.state.forward = pressed;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.state.backward = pressed;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.state.left = pressed;
        break;
      case 'KeyB':
      default:
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.state.right = pressed;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.state.sprint = pressed;
        break;
      case 'ControlLeft':
      case 'ControlRight':
      case 'KeyC':
        this.state.crouch = pressed;
        break;
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.addEventListener('click', this.onClick);
  }

  public consumeSnapshot(): InputState {
    const snapshot: InputState = { ...this.state };
    this.state.mouseDeltaX = 0;
    this.state.mouseDeltaY = 0;
    return snapshot;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('click', this.onClick);
  }
}
