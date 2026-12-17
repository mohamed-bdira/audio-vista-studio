/**
 * Running numbers for the performance readout (StatsOverlay). Written by the
 * frame loop, read once a second; a plain object so writing costs nothing.
 */
export const frameStats = {
  /** Frames drawn since the readout last looked. */
  frames: 0,
  /** Milliseconds the page spent preparing those frames (not the graphics card's share). */
  workMs: 0,
  /** Longest single frame's preparation, ms. */
  worstWorkMs: 0,
  /** Longest gap between two frames, ms. */
  worstGapMs: 0,
  lastFrameAt: 0,
  /** Current resolution, as a multiple of screen pixels. */
  dpr: 1,
  /** Pixels drawn per frame. */
  width: 0,
  height: 0,
  /** The graphics chip the browser reports. */
  gpu: '',
};
