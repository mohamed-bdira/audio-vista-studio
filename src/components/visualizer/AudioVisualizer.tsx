import { useEffect, useMemo, useRef } from 'react';
import { useAudioAnalyzer } from '@/hooks/useAudioAnalyzer';
import { useWallpaperEngine } from '@/hooks/useWallpaperEngine';
import { Scene3D } from './Scene3D';
import { toColorTheme, type ColorTheme } from './visualSettings';

const glowBackground = (frequencyData: Uint8Array, theme: ColorTheme) => {
  const bassRange = Math.floor(frequencyData.length * 0.3);
  let bassSum = 0;
  let sum = 0;
  for (let i = 0; i < frequencyData.length; i++) {
    if (i < bassRange) bassSum += frequencyData[i];
    sum += frequencyData[i];
  }
  const bassAvg = bassSum / bassRange / 255;
  const avgIntensity = sum / frequencyData.length / 255;

  // Degrees: rainbow runs blue (quiet) to red (loud); one colour keeps its hue.
  const hue = theme.single ? theme.hue * 360 : 240 - bassAvg * 240;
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
  const { settings } = wallpaper;
  const [r, g, b] = settings.color;
  const theme = useMemo(() => toColorTheme(settings.theme, r, g, b), [settings.theme, r, g, b]);
  useEffect(() => {
    // Paused: leave the glow as it is and stop updating it.
    if (wallpaper.paused) return;
    let frame: number;
    const tick = () => {
      if (glowRef.current) glowRef.current.style.background = glowBackground(frequencyData, theme);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [frequencyData, theme, wallpaper.paused]);

  return (
    <div className="relative w-full h-screen bg-background overflow-hidden">
      <div ref={glowRef} className="absolute inset-0 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-background via-background/80 to-card/50" />
      <div className="absolute inset-0">
        <Scene3D
          frequencyData={frequencyData}
          settings={settings}
          paused={wallpaper.paused}
          fpsLimit={wallpaper.fpsLimit}
        />
      </div>
    </div>
  );
};
