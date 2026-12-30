"use client";

// Two-finger swipes on a trackpad. Libraries follow a finger or a held mouse button, but a trackpad
// sends wheel events instead, which have no release, so a swipe ends when they pause.
import { useCallback, useRef } from "react";

/** Where the fingers move. */
export type SwipeDirection = "left" | "right" | "up" | "down";

export type SwipeOptions = {
  /** The ways that do something. Empty switches the swipe off. */
  directions: SwipeDirection[];
  /** How far a swipe goes before it counts, in pixels. */
  threshold?: number;
  onSwipe: (direction: SwipeDirection, el: HTMLElement) => void;
  /** Runs as the fingers move, to drag something along. 0 puts it back. */
  follow?: (el: HTMLElement, distance: number, direction: SwipeDirection) => void;
};

// True when something under the pointer can still scroll that way, so the gesture is its own.
function scrolls(from: Element, root: Element, sideways: boolean, delta: number) {
  for (let el: Element | null = from; el; el = el === root ? null : el.parentElement) {
    const room = sideways ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    if (room <= 0 || !/auto|scroll/.test(getComputedStyle(el)[sideways ? "overflowX" : "overflowY"])) continue;
    const at = sideways ? el.scrollLeft : el.scrollTop;
    if (delta > 0 ? at < room - 1 : at > 0) return true;
  }
  return false;
}

// The swipe that last counted, shared by all: its momentum must not reach whatever is under the pointer
// next, such as the page behind a drawer that has just closed.
let spent: { direction: SwipeDirection; until: number } | undefined;

/** Returns a ref for the element that takes the swipe. */
export function useSwipe(options: SwipeOptions) {
  const latest = useRef(options);
  latest.current = options;
  // Kept outside the ref callback, so a render in the middle of a swipe loses nothing.
  const gesture = useRef<{ direction?: SwipeDirection; distance: number; scrolling: boolean; pause?: ReturnType<typeof setTimeout> }>({ distance: 0, scrolling: false });

  return useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const wheel = (event: WheelEvent) => {
      const { deltaX, deltaY, ctrlKey, defaultPrevented, target } = event;
      // A pinch also arrives as a wheel, and something inside may have taken this one.
      if (ctrlKey || defaultPrevented) return;
      const sideways = Math.abs(deltaX) > Math.abs(deltaY);
      const delta = sideways ? deltaX : deltaY;
      if (!delta) return;
      // With natural scrolling, fingers moving right give a negative delta.
      const direction: SwipeDirection = sideways ? (delta < 0 ? "right" : "left") : delta < 0 ? "down" : "up";
      if (spent?.direction === direction && performance.now() < spent.until) {
        spent.until = performance.now() + 150;
        event.preventDefault();
        return;
      }
      const { directions, threshold = 40, follow, onSwipe } = latest.current;
      const state = gesture.current;
      clearTimeout(state.pause);
      state.pause = setTimeout(() => {
        if (state.distance && state.direction) latest.current.follow?.(el, 0, state.direction);
        state.distance = 0;
        state.direction = undefined;
        state.scrolling = false;
      }, 150);
      // Content that was scrolling when the gesture began keeps it, momentum and all.
      if (target instanceof Element && scrolls(target, el, sideways, delta)) state.scrolling = true;
      if (state.scrolling) return;
      if (!directions.some((way) => (way === "left" || way === "right") === sideways)) return;
      // Keeps the page behind from scrolling, and the browser from going back.
      event.preventDefault();
      if (direction !== state.direction) {
        // Pulling back takes away from the swipe before it starts another the other way.
        const back = state.direction && (direction === "left" || direction === "right") === (state.direction === "left" || state.direction === "right");
        if (back && state.distance > Math.abs(delta)) {
          state.distance -= Math.abs(delta);
          follow?.(el, state.distance, state.direction!);
          return;
        }
        if (state.distance) follow?.(el, 0, state.direction!);
        state.distance = 0;
        state.direction = direction;
      }
      if (!directions.includes(direction)) return;
      state.distance += Math.abs(delta);
      follow?.(el, state.distance, direction);
      if (state.distance < threshold) return;
      state.distance = 0;
      spent = { direction, until: performance.now() + 150 };
      onSwipe(direction, el);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
}
