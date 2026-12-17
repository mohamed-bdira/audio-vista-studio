import { useEffect, useRef, useState } from 'react';

/**
 * Wallpaper Engine integration.
 *
 * Inside Wallpaper Engine, a web wallpaper cannot use the microphone. The
 * engine instead hands the page the system audio through
 * `window.wallpaperRegisterAudioListener`: about 30 times a second it calls
 * back with 128 floats, 64 bins for the left channel then 64 for the right,
 * ordered low to high frequency, roughly 0..1 (peaks can go above 1).
 *
 * This hook turns that into the same 64-bin Uint8Array (0-255) that the
 * existing Web Audio analyser produced. That array is filled in place every
 * frame and never triggers a React re-render: the 3D scene reads it in useFrame.
 */

type WEAudioListener = (audioArray: number[]) => void;

interface WEUserProperty<T> {
  value: T;
}

interface WEPropertyListener {
  applyUserProperties?: (props: Record<string, WEUserProperty<unknown>>) => void;
}

declare global {
  interface Window {
    wallpaperRegisterAudioListener?: (listener: WEAudioListener) => void;
    wallpaperPropertyListener?: WEPropertyListener;
  }
}

export interface WallpaperSettings {
  sensitivity: number;
  beatPulse: boolean;
  idleBreathing: boolean;
}

const BIN_COUNT = 64;
// Same feel as the analyser's smoothingTimeConstant of 0.8, applied per frame.
const SMOOTHING = 0.75;

export const isWallpaperEngine = () =>
  typeof window !== 'undefined' &&
  typeof window.wallpaperRegisterAudioListener === 'function';

export const useWallpaperEngine = () => {
  const [active, setActive] = useState(isWallpaperEngine);
  const frequencyData = useRef(new Uint8Array(BIN_COUNT)).current;
  const [settings, setSettings] = useState<WallpaperSettings>({
    sensitivity: 1.2,
    beatPulse: true,
    idleBreathing: true,
  });

  const targetRef = useRef(new Float32Array(BIN_COUNT));
  const currentRef = useRef(new Float32Array(BIN_COUNT));
  const sensitivityRef = useRef(settings.sensitivity);
  sensitivityRef.current = settings.sensitivity;

  // Properties from project.json, set by the user in Wallpaper Engine.
  // Registered right away: the engine sends them once the page has loaded.
  useEffect(() => {
    window.wallpaperPropertyListener = {
      applyUserProperties: (props) => {
        setSettings((prev) => ({
          sensitivity:
            props.sensitivity !== undefined ? Number(props.sensitivity.value) : prev.sensitivity,
          beatPulse: props.beatpulse !== undefined ? Boolean(props.beatpulse.value) : prev.beatPulse,
          idleBreathing:
            props.idlebreathing !== undefined
              ? Boolean(props.idlebreathing.value)
              : prev.idleBreathing,
        }));
      },
    };
  }, []);

  // The engine's functions may appear a moment after the scripts run.
  useEffect(() => {
    if (active) return;
    let tries = 0;
    const id = window.setInterval(() => {
      if (isWallpaperEngine()) {
        setActive(true);
        window.clearInterval(id);
      } else if (++tries > 20) {
        window.clearInterval(id);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active || !window.wallpaperRegisterAudioListener) return;

    window.wallpaperRegisterAudioListener((audio) => {
      const target = targetRef.current;
      const gain = sensitivityRef.current;
      for (let i = 0; i < BIN_COUNT; i++) {
        const left = audio[i] ?? 0;
        const right = audio[i + BIN_COUNT] ?? 0;
        target[i] = Math.min(1, ((left + right) / 2) * gain);
      }
    });

    // Ease toward the latest values every frame so 30 Hz input looks smooth.
    let frame: number;
    const tick = () => {
      const target = targetRef.current;
      const current = currentRef.current;
      for (let i = 0; i < BIN_COUNT; i++) {
        current[i] = current[i] * SMOOTHING + target[i] * (1 - SMOOTHING);
        frequencyData[i] = Math.round(current[i] * 255);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [active, frequencyData]);

  return { active, frequencyData, settings };
};
