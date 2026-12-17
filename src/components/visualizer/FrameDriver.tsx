import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { frameStats } from './frameStats';

/**
 * Drives a Canvas set to frameloop="never": draws a frame on each display
 * refresh, but no more often than `fps` allows (0: every refresh), and not at
 * all while `paused`. While paused nothing is drawn or animated, so the
 * wallpaper costs next to nothing under a full-screen game.
 *
 * ("demand" would not do: the camera's auto-spin asks for a new frame every
 * time it moves, so the scene would keep drawing by itself.)
 */
export const FrameDriver = ({ fps, paused }: { fps: number; paused: boolean }) => {
  const advance = useThree((state) => state.advance);

  useEffect(() => {
    if (paused) return;
    const interval = fps > 0 ? 1000 / fps : 0;
    // When the next frame is due. Frames are due on a fixed timeline, not
    // counted from when the last one happened to be drawn: the screen only
    // offers whole refreshes, so counting from the last one would lose the
    // remainder every time (a 60 limit on a 75 Hz screen gave 37 fps).
    let due = 0;
    let frame: number;
    const tick = (now: number) => {
      // A little slack, so a 60 limit on a 60 Hz screen doesn't drop frames.
      if (now >= due - 2) {
        // Next one an interval later, unless we have fallen far behind (a
        // slow frame, or the tab was hidden): then start afresh from now.
        due = now - due > interval ? now + interval : due + interval;
        // With frameloop "never", the scene's clock runs on this timestamp, in seconds.
        const start = performance.now();
        advance(now / 1000, true);
        const work = performance.now() - start;
        // For the performance readout.
        frameStats.frames++;
        frameStats.workMs += work;
        frameStats.worstWorkMs = Math.max(frameStats.worstWorkMs, work);
        if (frameStats.lastFrameAt) frameStats.worstGapMs = Math.max(frameStats.worstGapMs, now - frameStats.lastFrameAt);
        frameStats.lastFrameAt = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      frameStats.lastFrameAt = 0;
    };
  }, [fps, paused, advance]);

  return null;
};
