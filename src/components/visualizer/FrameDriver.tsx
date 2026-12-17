import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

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
    let last = 0;
    let frame: number;
    const tick = (now: number) => {
      // A little slack, so a 60 limit on a 60 Hz screen doesn't drop frames.
      if (now - last >= interval - 2) {
        last = now;
        // With frameloop "never", the scene's clock runs on this timestamp, in seconds.
        advance(now / 1000, true);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [fps, paused, advance]);

  return null;
};
