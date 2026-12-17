import { useEffect, useRef } from 'react';
import { useAudioAnalyzer } from '@/hooks/useAudioAnalyzer';
import { useWallpaperEngine } from '@/hooks/useWallpaperEngine';
import { Scene3D } from './Scene3D';
import { StatsOverlay } from './StatsOverlay';

export const AudioVisualizer = () => {
  // Inside Wallpaper Engine (or in demo mode) audio comes from there, not the microphone.
  const wallpaper = useWallpaperEngine();
  const mic = useAudioAnalyzer();
  const frequencyData = wallpaper.active ? wallpaper.frequencyData : mic.frequencyData;
  const updateAudio = wallpaper.active ? wallpaper.step : mic.step;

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

  // The backdrop and its glow are drawn inside the scene (see Backdrop).
  return (
    <div className="relative w-full h-screen bg-background overflow-hidden">
      <Scene3D
        frequencyData={frequencyData}
        updateAudio={updateAudio}
        settings={wallpaper.settings}
        paused={wallpaper.paused}
        fpsLimit={wallpaper.fpsLimit}
      />
      {wallpaper.settings.showStats && (
        <StatsOverlay fpsLimit={wallpaper.fpsLimit} autoResolution={wallpaper.settings.autoResolution} />
      )}
    </div>
  );
};
