import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

/**
 * The camera controls turn a fixed step per frame, so the spin would run
 * faster on a 144 Hz screen and slower under a frame-rate limit. This scales
 * the step by each frame's real duration, so one turn takes the same time at
 * any frame rate. Runs just before the controls update (priority -2 < -1).
 */
export const SpinClock = ({ speed }: { speed: number }) => {
  const controls = useThree((state) => state.controls) as OrbitControlsImpl | null;
  useFrame((_, delta) => {
    if (controls) controls.autoRotateSpeed = speed * Math.min(delta, 0.1) * 60;
  }, -2);
  return null;
};
