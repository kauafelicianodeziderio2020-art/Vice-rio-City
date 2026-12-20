export interface MoveAxes {
  x: number;
  z: number;
}

export interface OrbitDelta {
  dx: number;
  dy: number;
}

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Tab',
  'F3',
]);

/**
 * Unified keyboard, mouse-drag orbit, wheel, and combat aiming/fire input hub
 * with edge-triggered `justPressed` actions, focus-loss key cleanup, and zero
 * per-frame allocations.
 */
export class InputManager {
  private readonly held = new Set<string>();
  private readonly justPressed = new Set<string>();
  private wheelDelta = 0;
  private orbitDx = 0;
  private orbitDy = 0;
  private dragging = false;
  private lmbDown = false;
  private lmbJustPressed = false;
  private rmbDown = false;
  private lmbDragDist = 0;
  private armedMode = false;
  private pointerLocked = false;
  private pointerLockAllowed = false;
  private mobileMode = false;
  private mouseSensitivity = 1.0;
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualSprint = false;
  private virtualAim = false;
  private virtualFire = false;
  private virtualFireJustPressed = false;
  private readonly virtualHeld = new Set<string>();
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointerId: number | null = null;
  private attached = false;
  private readonly axes: MoveAxes = { x: 0, z: 0 };
  private readonly orbitOut: OrbitDelta = { dx: 0, dy: 0 };
  private targetEl: HTMLElement | null = null;
  private onPointerLockChangeCb: ((locked: boolean) => void) | null = null;

  public setArmedMode(armed: boolean): void {
    this.armedMode = armed;
  }

  public setMobileMode(enabled: boolean): void {
    this.mobileMode = enabled;
    if (enabled) {
      if (this.pointerLocked) {
        this.exitPointerLock();
      }
      this.dragging = false;
      this.lmbDown = false;
      this.rmbDown = false;
      this.activePointerId = null;
    } else {
      this.resetVirtualInputs();
    }
  }

  public setVirtualMoveAxes(x: number, z: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveZ = Math.max(-1, Math.min(1, z));
  }

  public setVirtualSprinting(active: boolean): void {
    this.virtualSprint = active;
  }

  public setVirtualAiming(active: boolean): void {
    this.virtualAim = active;
  }

  public setVirtualFiring(active: boolean): void {
    if (active && !this.virtualFire) {
      this.virtualFireJustPressed = true;
    }
    this.virtualFire = active;
  }

  public setVirtualHeld(code: string, held: boolean): void {
    if (held) {
      this.virtualHeld.add(code);
    } else {
      this.virtualHeld.delete(code);
    }
  }

  public triggerVirtualPress(code: string): void {
    this.justPressed.add(code);
  }

  public addVirtualOrbitDelta(dx: number, dy: number): void {
    const scale = (this.virtualAim && this.armedMode ? 0.58 : 1.0) * this.mouseSensitivity;
    this.orbitDx += dx * scale;
    this.orbitDy += dy * scale;
  }

  public resetVirtualInputs(): void {
    this.virtualMoveX = 0;
    this.virtualMoveZ = 0;
    this.virtualSprint = false;
    this.virtualAim = false;
    this.virtualFire = false;
    this.virtualFireJustPressed = false;
    this.virtualHeld.clear();
  }

  public setPointerLockAllowed(allowed: boolean): void {
    this.pointerLockAllowed = allowed;
    if ((!allowed || this.mobileMode) && this.pointerLocked) {
      this.exitPointerLock();
    }
  }

  public setMouseSensitivity(value: number): void {
    this.mouseSensitivity = Math.max(0.25, Math.min(2.5, value));
  }

  public getMouseSensitivity(): number {
    return this.mouseSensitivity;
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public onPointerLockChange(cb: (locked: boolean) => void): void {
    this.onPointerLockChangeCb = cb;
  }

  public requestPointerLock(): void {
    if (!this.targetEl || !this.pointerLockAllowed || this.mobileMode) return;
    if (document.pointerLockElement === this.targetEl) return;
    const active = document.activeElement as HTMLElement | null;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable)
    ) {
      return;
    }
    try {
      const fn = this.targetEl.requestPointerLock as (() => Promise<void> | void) | undefined;
      const result = fn?.call(this.targetEl);
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch(() => {
          // Silently ignore browser gesture/headless rejections — drag fallback remains active
        });
      }
    } catch {
      // Silently ignore environments without Pointer Lock gesture
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore exit errors
    }
  }

  public attach(targetEl: HTMLElement): void {
    if (this.attached) return;
    this.attached = true;
    this.targetEl = targetEl;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    targetEl.addEventListener('wheel', this.handleWheel, { passive: false });
    targetEl.addEventListener('pointerdown', this.handlePointerDown);
    targetEl.addEventListener('mousedown', this.handleMouseDown);
    targetEl.addEventListener('contextmenu', this.handleContextMenu);
  }

  public detach(): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    this.targetEl?.removeEventListener('wheel', this.handleWheel);
    this.targetEl?.removeEventListener('pointerdown', this.handlePointerDown);
    this.targetEl?.removeEventListener('mousedown', this.handleMouseDown);
    this.targetEl?.removeEventListener('contextmenu', this.handleContextMenu);
    this.targetEl = null;
    this.clearAll();
  }

  public clearAll(): void {
    this.held.clear();
    this.justPressed.clear();
    this.resetVirtualInputs();
    this.wheelDelta = 0;
    this.orbitDx = 0;
    this.orbitDy = 0;
    this.dragging = false;
    this.lmbDown = false;
    this.lmbJustPressed = false;
    this.rmbDown = false;
    this.lmbDragDist = 0;
    this.activePointerId = null;
  }

  public isHeld(code: string): boolean {
    return this.held.has(code) || this.virtualHeld.has(code);
  }

  public isRightMouseHeld(): boolean {
    return this.rmbDown || this.virtualAim;
  }

  public isLeftMouseHeld(): boolean {
    return this.lmbDown || this.virtualFire;
  }

  public consumeLeftClick(): boolean {
    const clicked = this.lmbJustPressed || this.virtualFireJustPressed;
    this.lmbJustPressed = false;
    this.virtualFireJustPressed = false;
    return clicked;
  }

  public isDragging(): boolean {
    return this.dragging;
  }

  public consumePress(code: string): boolean {
    if (!this.justPressed.has(code)) return false;
    this.justPressed.delete(code);
    return true;
  }

  public consumeWheelDelta(): number {
    const delta = this.wheelDelta;
    this.wheelDelta = 0;
    return delta;
  }

  public consumeOrbitDelta(): OrbitDelta {
    this.orbitOut.dx = this.orbitDx;
    this.orbitOut.dy = this.orbitDy;
    this.orbitDx = 0;
    this.orbitDy = 0;
    return this.orbitOut;
  }

  public clearEdges(): void {
    this.justPressed.clear();
    this.lmbJustPressed = false;
    this.virtualFireJustPressed = false;
  }

  public getMoveAxes(): MoveAxes {
    let kx = 0;
    let kz = 0;
    if (this.held.has('KeyA') || this.held.has('ArrowLeft')) kx -= 1;
    if (this.held.has('KeyD') || this.held.has('ArrowRight')) kx += 1;
    if (this.held.has('KeyW') || this.held.has('ArrowUp')) kz -= 1;
    if (this.held.has('KeyS') || this.held.has('ArrowDown')) kz += 1;
    const vMag = Math.hypot(this.virtualMoveX, this.virtualMoveZ);
    const kMag = Math.hypot(kx, kz);
    if (vMag > 0.001 && vMag >= kMag * 0.5) {
      this.axes.x = this.virtualMoveX;
      this.axes.z = this.virtualMoveZ;
    } else {
      this.axes.x = kx;
      this.axes.z = kz;
    }
    return this.axes;
  }

  public isSprinting(): boolean {
    return this.held.has('ShiftLeft') || this.held.has('ShiftRight') || this.virtualSprint;
  }

  public isZoomInHeld(): boolean {
    return this.held.has('Equal') || this.held.has('NumpadAdd');
  }

  public isZoomOutHeld(): boolean {
    return this.held.has('Minus') || this.held.has('NumpadSubtract');
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault();
    }

    if (!this.held.has(event.code)) {
      this.justPressed.add(event.code);
    }
    this.held.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.held.delete(event.code);
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 28 : 1;
    this.wheelDelta += event.deltaY * scale;
  };

  private readonly handleMouseDown = (event: MouseEvent): void => {
    if (this.mobileMode) return;
    // W3C Pointer Events do NOT emit a second pointerdown when LMB is pressed
    // while RMB is already held on the same mouse pointer! Handle the chord here.
    if (event.button === 0) {
      if (!this.lmbDown) {
        this.lmbJustPressed = true;
      }
      this.lmbDown = true;
      if (this.pointerLockAllowed && !this.pointerLocked) {
        this.requestPointerLock();
      }
    } else if (event.button === 2) {
      this.rmbDown = true;
    }
  };

  private readonly handleMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.lmbDown = false;
    } else if (event.button === 2) {
      this.rmbDown = false;
    }
    if (!this.lmbDown && !this.rmbDown) {
      this.dragging = false;
      this.activePointerId = null;
    }
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    // In mobile mode, touch input is handled exclusively by MobileControls overlays
    // so swiping to look never accidentally triggers gunfire.
    if (this.mobileMode && event.pointerType === 'touch') return;
    // Request Pointer Lock when clicking canvas during gameplay (never blocks menus/inputs)
    if (this.pointerLockAllowed && !this.pointerLocked && !this.mobileMode && event.button === 0) {
      this.requestPointerLock();
    }
    if (event.button === 2) {
      this.rmbDown = true;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      this.activePointerId = event.pointerId;
      this.dragging = true;
      return;
    }
    if (event.button === 0) {
      if (!this.lmbDown) {
        this.lmbJustPressed = true;
      }
      this.lmbDown = true;
      this.lmbDragDist = 0;
      if (this.activePointerId === null) {
        this.activePointerId = event.pointerId;
        this.lastPointerX = event.clientX;
        this.lastPointerY = event.clientY;
        // When unarmed & unlocked, left-drag orbits immediately; when locked or armed+no-aim, move directly tracks
        this.dragging = !this.armedMode;
      }
    } else if (event.button === 1 && this.activePointerId === null) {
      this.activePointerId = event.pointerId;
      this.dragging = true;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    // Keep LMB/RMB state synchronized only outside Pointer Lock when OS reports active buttons.
    // Chromium emits bogus pointermove(button=-1, buttons=0) right after Pointer Lock activates,
    // which would otherwise wipe held RMB (aim) and LMB (fire) during aim+shoot chords!
    if (!this.pointerLocked && typeof event.buttons === 'number' && event.buttons > 0) {
      const bitLmb = (event.buttons & 1) !== 0;
      const bitRmb = (event.buttons & 2) !== 0;
      if (bitLmb && !this.lmbDown) {
        this.lmbJustPressed = true;
      }
      this.lmbDown = bitLmb;
      this.rmbDown = bitRmb;
    }

    // Continuous 3D Pointer Lock camera tracking (no drag required, no window edges!)
    if (this.pointerLocked) {
      const mdx = event.movementX || 0;
      const mdy = event.movementY || 0;
      if (Math.abs(mdx) > 220 || Math.abs(mdy) > 220) return; // Discard OS warp spike
      const scale = (this.rmbDown && this.armedMode ? 0.58 : 1.0) * this.mouseSensitivity;
      this.orbitDx += mdx * scale;
      this.orbitDy += mdy * scale;
      return;
    }

    if (event.pointerId !== this.activePointerId) return;
    const dx = event.clientX - this.lastPointerX;
    const dy = event.clientY - this.lastPointerY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;

    if (this.lmbDown && !this.rmbDown && this.armedMode) {
      this.lmbDragDist += Math.hypot(dx, dy);
      if (this.lmbDragDist > 12) {
        this.dragging = true;
      }
    }

    if (this.dragging) {
      const scale = (this.rmbDown && this.armedMode ? 0.55 : 1.0) * this.mouseSensitivity;
      this.orbitDx += dx * scale;
      this.orbitDy += dy * scale;
    }
  };

  private readonly handlePointerLockChange = (): void => {
    const locked = Boolean(this.targetEl && document.pointerLockElement === this.targetEl);
    this.pointerLocked = locked;
    this.orbitDx = 0;
    this.orbitDy = 0;
    this.onPointerLockChangeCb?.(locked);
  };

  private readonly handlePointerLockError = (): void => {
    this.pointerLocked = false;
    this.onPointerLockChangeCb?.(false);
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (typeof event.buttons === 'number') {
      this.lmbDown = (event.buttons & 1) !== 0;
      this.rmbDown = (event.buttons & 2) !== 0;
    } else {
      if (event.button === 2) {
        this.rmbDown = false;
      }
      if (event.button === 0) {
        this.lmbDown = false;
      }
    }
    if (event.pointerId === this.activePointerId && !this.lmbDown && !this.rmbDown) {
      this.dragging = false;
      this.activePointerId = null;
    }
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private readonly handleBlur = (): void => {
    this.clearAll();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAll();
    }
  };
}

