import { roleForCode, type Role } from '../data/profiles';

export interface KeyEventPayload { code: string; role: Role; down: boolean; t: number; }
export type KeyHandler = (e: KeyEventPayload) => void;

/**
 * Input Bridge — Phase 1 (Web): ultra-fast window keydown/keyup.
 * Phase 2 (macOS native): swap this implementation with a Tauri/Rust
 * CGEventTap bridge exposing the same handler signature. See /macos-wrapper.
 */
export interface InputBridge {
  start: (h: KeyHandler) => void;
  stop: () => void;
}

export class WebKeyboardBridge implements InputBridge {
  private handler: KeyHandler | null = null;
  private onDown = (e: KeyboardEvent) => {
    if (e.repeat) return; // authentic single-downstroke feel
    this.handler?.({ code: e.code, role: roleForCode(e.code), down: true, t: performance.now() });
  };
  private onUp = (e: KeyboardEvent) => {
    this.handler?.({ code: e.code, role: roleForCode(e.code), down: false, t: performance.now() });
  };
  start(h: KeyHandler) {
    this.handler = h;
    window.addEventListener('keydown', this.onDown, { passive: true });
    window.addEventListener('keyup', this.onUp, { passive: true });
  }
  stop() {
    window.removeEventListener('keydown', this.onDown);
    window.removeEventListener('keyup', this.onUp);
    this.handler = null;
  }
}

/** Phase 2 stub — Tauri command bridge (implemented in Rust, see macos-wrapper/) */
export class TauriKeyboardBridge implements InputBridge {
  start(h: KeyHandler) {
    // In the Tauri build, Rust emits 'key-event' via CGEventTap and we
    // listen here instead of window events. Fallback to web bridge.
    new WebKeyboardBridge().start(h);
  }
  stop() { /* web fallback owns its own listeners */ }
}

export function createBridge(): InputBridge {
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  return isTauri ? new TauriKeyboardBridge() : new WebKeyboardBridge();
}
