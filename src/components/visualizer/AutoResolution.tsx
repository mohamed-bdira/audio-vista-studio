import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

/**
 * Automatic resolution: draws fewer pixels while frames run slow, and goes
 * back up when there is room again.
 *
 * Every second it compares how long frames really took with the frame rate
 * it should manage: the frame-rate limit, or 60 when there is none (or the
 * screen's own rate, if that is slower). Two slow seconds in a row lower the
 * resolution a step; a few good seconds try a step back up. A step up that
 * turns out too slow at once makes it wait twice as long before the next try,
 * so it settles instead of flipping between two sizes.
 */

const STEP = 0.85; // each step, in width and height
const MIN_SCALE = 0.5; // never below half resolution
const WINDOW = 1; // seconds of frames per check
const WARMUP = 2; // seconds ignored at the start, while shaders are built
const SLOW = 1.2; // frames 20% over their time are slow
const GOOD = 1.1; // within 10% is fine
const SLOW_WINDOWS = 2; // slow checks in a row before going down
const FIRST_UP_WAIT = 4; // good seconds before trying a step up
const MAX_UP_WAIT = 60;
const FAILED_UP = 6; // going down within this long after going up: that step was too much
const SLOWEST_SCREEN = 1 / 45; // seconds; screens are taken to refresh at 45 Hz or faster

interface Resizable {
  setSize: (width: number, height: number) => void;
}

export const AutoResolution = ({
  enabled,
  baseDpr,
  fps,
  composer,
}: {
  enabled: boolean;
  /** The resolution the quality setting asks for, as a multiple of screen pixels. */
  baseDpr: number;
  /** Frame-rate limit in force, 0 for none. */
  fps: number;
  /** The glow pass, which only resizes itself when the window does. */
  composer: React.RefObject<Resizable | null>;
}) => {
  const setDpr = useThree((s) => s.setDpr);
  const dpr = useThree((s) => s.viewport.dpr);
  const size = useThree((s) => s.size);

  const state = useRef({
    scale: 1,
    elapsed: 0,
    frames: 0,
    time: 0,
    slowWindows: 0,
    goodTime: 0,
    upWait: FIRST_UP_WAIT,
    lastUp: -Infinity,
    fastestFrame: Infinity,
  }).current;

  // A new quality setting, or switched on or off: start again at full resolution.
  useEffect(() => {
    state.scale = 1;
    state.slowWindows = 0;
    state.goodTime = 0;
    state.upWait = FIRST_UP_WAIT;
    setDpr(baseDpr);
  }, [baseDpr, enabled, setDpr, state]);

  useEffect(() => {
    // A window resize puts the canvas back at the quality's resolution:
    // keep the level chosen here instead.
    const wanted = baseDpr * (enabled ? state.scale : 1);
    if (Math.abs(dpr - wanted) > 1e-3) {
      setDpr(wanted);
      return;
    }
    // Keep the glow pass at the same resolution as the scene.
    composer.current?.setSize(size.width, size.height);
  }, [dpr, size, composer, baseDpr, enabled, setDpr, state]);

  useFrame((_, delta) => {
    if (!enabled) return;
    // A long gap means it was paused or hidden, not slow: start the count afresh.
    if (delta > 0.25) {
      state.elapsed = 0;
      state.frames = 0;
      return;
    }
    state.time += delta;
    if (state.time < WARMUP) return;
    state.fastestFrame = Math.min(state.fastestFrame, delta);
    state.elapsed += delta;
    state.frames++;
    if (state.elapsed < WINDOW) return;

    const average = state.elapsed / state.frames;
    state.elapsed = 0;
    state.frames = 0;
    // The time a frame should take: the limit, or 60 a second, or the
    // screen's own refresh if that is slower.
    const target = Math.max(1 / (fps > 0 ? fps : 60), Math.min(state.fastestFrame, SLOWEST_SCREEN));

    let scale = state.scale;
    if (average > target * SLOW) {
      state.goodTime = 0;
      if (++state.slowWindows >= SLOW_WINDOWS && scale > MIN_SCALE) {
        state.slowWindows = 0;
        if (state.time - state.lastUp < FAILED_UP) state.upWait = Math.min(MAX_UP_WAIT, state.upWait * 2);
        scale = Math.max(MIN_SCALE, scale * STEP);
      }
    } else {
      state.slowWindows = 0;
      if (average <= target * GOOD) state.goodTime += WINDOW;
      if (state.goodTime >= state.upWait && scale < 1) {
        state.goodTime = 0;
        state.lastUp = state.time;
        scale = Math.min(1, scale / STEP);
      }
    }
    if (scale !== state.scale) {
      state.scale = scale;
      setDpr(baseDpr * scale);
    }
  });

  return null;
};
