import { useEffect, useRef } from 'react';
import { useAudioAnalyzer } from '@/hooks/useAudioAnalyzer';
import { useWallpaperEngine } from '@/hooks/useWallpaperEngine';
import { Scene3D } from './Scene3D';

// Maps intensity (0-1) to rainbow hue: blue (low) → red (high)
const getFrequencyHue = (intensity: number): number => {
  return 240 - intensity * 240; // 240 (blue) to 0 (red)
};

const glowBackground = (frequencyData: Uint8Array) => {
  const bassRange = Math.floor(frequencyData.length * 0.3);
  let bassSum = 0;
  let sum = 0;
  for (let i = 0; i < frequencyData.length; i++) {
    if (i < bassRange) bassSum += frequencyData[i];
    sum += frequencyData[i];
  }
  const bassAvg = bassSum / bassRange / 255;
  const avgIntensity = sum / frequencyData.length / 255;

  const hue = getFrequencyHue(bassAvg);
  const opacity = 0.1 + avgIntensity * 0.25;
  const spread = 50 + avgIntensity * 20;

  return `radial-gradient(ellipse at center, hsl(${hue} 100% 50% / ${opacity}) 0%, hsl(${hue} 100% 30% / ${opacity * 0.5}) ${spread}%, transparent 70%)`;
};

export const AudioVisualizer = () => {
  // Inside Wallpaper Engine, audio comes from the engine, not the microphone.
  const wallpaper = useWallpaperEngine();
  const mic = useAudioAnalyzer();
  const frequencyData = wallpaper.active ? wallpaper.frequencyData : mic.frequencyData;

  // In a normal browser there are no controls: the first click starts the mic.
  const micStartedRef = useRef(false);
  const { startMicrophone } = mic;
  useEffect(() => {
    if (wallpaper.active) return;
    const start = () => {
      if (micStartedRef.current) return;
      micStartedRef.current = true;
      startMicrophone().then((ok) => {
        if (!ok) micStartedRef.current = false;
      });
    };
    window.addEventListener('pointerdown', start);
    return () => window.removeEventListener('pointerdown', start);
  }, [wallpaper.active, startMicrophone]);

  // Background glow that follows the bass, updated directly every frame.
  const glowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame: number;
    const tick = () => {
      if (glowRef.current) glowRef.current.style.background = glowBackground(frequencyData);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [frequencyData]);

  return (
    <div className="relative w-full h-screen bg-background overflow-hidden">
      <div ref={glowRef} className="absolute inset-0 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-background via-background/80 to-card/50" />
      <div className="absolute inset-0">
        <Scene3D
          frequencyData={frequencyData}
          beatPulse={wallpaper.settings.beatPulse}
          idleBreathing={wallpaper.settings.idleBreathing}
        />
      </div>
    </div>
  );
};
