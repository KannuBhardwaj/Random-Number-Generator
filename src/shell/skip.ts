// Shared "Skip to live demo" hook-up between the shell and each checkpoint's cutscene.
// A cutscene registers a skip handler while its video part is on screen; the shell shows one
// bottom-right Skip button whenever a handler is registered, and the button calls it.
// Once the cutscene hands over to the live demo, the chapter unregisters and the button goes away,
// so it never sits on top of the live-demo toast.
import { useEffect, useRef, useSyncExternalStore } from 'react';

let current: (() => void) | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());

export function useSkipHandler() {
  return useSyncExternalStore(
    cb => { subs.add(cb); return () => { subs.delete(cb); }; },
    () => current,
  );
}

/** Register `fn` as the skip action while `active` is true (the cutscene is playing or waiting to play). */
export function useSkipToLive(active: boolean, fn: () => void) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const h = () => ref.current();
    current = h; emit();
    return () => { if (current === h) { current = null; emit(); } };
  }, [active]);
}

/** Cutscenes start on their own unless the shell is about to jump them to the live demo. */
export const wantsAutoplay = () => (window as unknown as { __btbMode?: string }).__btbMode !== 'live';

/** the currently registered skip action (if a cutscene is on screen) */
export const currentSkip = () => current;
