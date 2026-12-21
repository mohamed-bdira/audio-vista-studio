import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_VISUAL_SETTINGS,
  type VisualSettings,
} from '@/components/visualizer/visualSettings';
import { startDemoAudio } from './demoAudio';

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
 * existing Web Audio analyser produced. That array is filled in place by
 * `step`, which the 3D scene calls once per frame, and never triggers a
 * React re-render.
 */

type WEAudioListener = (audioArray: number[]) => void;

interface WEUserProperty<T> {
  value: T;
}

interface WEPropertyListener {
  applyUserProperties?: (props: Record<string, WEUserProperty<unknown>>) => void;
  /** Wallpaper Engine's own settings; `fps` is its frame-rate limit (0: none). */
  applyGeneralProperties?: (props: { fps?: number }) => void;
  /** Sent when Wallpaper Engine pauses the wallpaper, e.g. under a full-screen game. */
  setPaused?: (paused: boolean) => void;
}

declare global {
  interface Window {
    wallpaperRegisterAudioListener?: (listener: WEAudioListener) => void;
    wallpaperPropertyListener?: WEPropertyListener;
  }
}

export interface WallpaperSettings extends VisualSettings {
  sensitivity: number;
  /** Scale to the recent loudest level, so quiet and loud tracks both fill the ring. */
  autoLevel: boolean;
  /** Show the performance readout in a corner. */
  showStats: boolean;
}

type Props = Record<string, WEUserProperty<unknown>>;

const num = (props: Props, key: string, fallback: number) =>
  props[key] !== undefined && Number.isFinite(Number(props[key].value))
    ? Number(props[key].value)
    : fallback;

const bool = (props: Props, key: string, fallback: boolean) =>
  props[key] !== undefined ? Boolean(props[key].value) : fallback;

// Wallpaper Engine sends colours as "r g b", each 0..1.
const rgb = (props: Props, key: string, fallback: [number, number, number]) => {
  const parts = String(props[key]?.value ?? '').trim().split(/\s+/).map(Number);
  return parts.length === 3 && parts.every(Number.isFinite)
    ? (parts as [number, number, number])
    : fallback;
};

/** Merge the properties Wallpaper Engine sent (often only the changed ones). */
const applyProps = (prev: WallpaperSettings, props: Props): WallpaperSettings => ({
  sensitivity: num(props, 'sensitivity', prev.sensitivity),
  autoLevel: bool(props, 'autolevel', prev.autoLevel),
  showStats: bool(props, 'showstats', prev.showStats),
  peakCaps: bool(props, 'peakcaps', prev.peakCaps),
  bassFocus: num(props, 'bassfocus', prev.bassFocus),
  theme:
    props.theme !== undefined
      ? props.theme.value === 'single'
        ? 'single'
        : 'rainbow'
      : prev.theme,
  color: rgb(props, 'schemecolor', prev.color),
  barCount: Math.round(num(props, 'barcount', prev.barCount)),
  barStyle:
    props.barstyle !== undefined
      ? props.barstyle.value === 'horizon'
        ? 'horizon'
        : 'upright'
      : prev.barStyle,
  mirror: bool(props, 'mirror', prev.mirror),
  spinSpeed: num(props, 'spinspeed', prev.spinSpeed),
  glow: num(props, 'glow', prev.glow),
  particleCount: Math.round(num(props, 'particles', prev.particleCount)),
  cameraHeight: num(props, 'cameraheight', prev.cameraHeight),
  quality:
    props.quality !== undefined
      ? props.quality.value === 'battery' || props.quality.value === 'sharp'
        ? props.quality.value
        : 'balanced'
      : prev.quality,
  autoResolution: bool(props, 'autoresolution', prev.autoResolution),
  beatPulse: bool(props, 'beatpulse', prev.beatPulse),
  idleBreathing: bool(props, 'idlebreathing', prev.idleBreathing),
});

const SWITCHES = new Set(['showstats', 'autoresolution', 'autolevel', 'mirror', 'peakcaps', 'beatpulse', 'idlebreathing']);

/**
 * Settings from the page address, with the same names as in project.json,
 * e.g. `?demo&theme=single&schemecolor=ff3366&barcount=96`. Colours can be
 * hex (without the #) or "r g b"; switches take true/false or 1/0.
 */
const urlProps = (): Props => {
  const props: Props = {};
  if (typeof window === 'undefined') return props;
  new URLSearchParams(window.location.search).forEach((raw, key) => {
    let value: unknown = raw;
    if (raw === 'true' || raw === 'false') value = raw === 'true';
    if (key === 'schemecolor' && /^#?[0-9a-f]{6}$/i.test(raw)) {
      const hex = raw.replace('#', '');
      value = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).join(' ');
    }
    // 1/0 for switches: Boolean('0') would be true.
    if (SWITCHES.has(key) && (raw === '1' || raw === '0')) value = raw === '1';
    props[key] = { value };
  });
  return props;
};

/** `?demo` in the address: play made-up music instead of listening. */
export const isDemo = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('demo');

const BIN_COUNT = 64;
// Bars rise fast and fall slowly: seconds for each to close most of the gap.
const RISE_TIME = 0.03;
const FALL_TIME = 0.18;
// Automatic level: aim the loudest recent bin at this height (0..1),
// forget a loud passage with this half-life, and never boost beyond MAX_BOOST.
const AUTO_TARGET = 0.8;
const AUTO_HALF_LIFE = 5;
const MAX_BOOST = 6;
const MIN_BOOST = 0.5;

export const isWallpaperEngine = () =>
  typeof window !== 'undefined' &&
  typeof window.wallpaperRegisterAudioListener === 'function';

export const useWallpaperEngine = () => {
  // Demo mode drives the same audio path with made-up music.
  const demo = useRef(isDemo()).current;
  const [active, setActive] = useState(() => demo || isWallpaperEngine());
  const frequencyData = useRef(new Uint8Array(BIN_COUNT)).current;
  const [paused, setPaused] = useState(false);
  // Wallpaper Engine's frame-rate limit. It only tells web wallpapers the
  // number; the scene has to keep to it itself. 0 means no limit.
  const [fpsLimit, setFpsLimit] = useState(0);
  const [settings, setSettings] = useState<WallpaperSettings>(() =>
    applyProps({ ...DEFAULT_VISUAL_SETTINGS, sensitivity: 1.2, autoLevel: true, showStats: false }, urlProps()),
  );

  const targetRef = useRef(new Float32Array(BIN_COUNT));
  const currentRef = useRef(new Float32Array(BIN_COUNT));
  const sensitivityRef = useRef(settings.sensitivity);
  sensitivityRef.current = settings.sensitivity;
  const autoLevelRef = useRef(settings.autoLevel);
  autoLevelRef.current = settings.autoLevel;
  const recentPeakRef = useRef(0);
  const lastCallbackRef = useRef(0);

  // Properties from project.json, set by the user in Wallpaper Engine.
  // Registered right away: the engine sends them once the page has loaded.
  useEffect(() => {
    window.wallpaperPropertyListener = {
      applyUserProperties: (props) => setSettings((prev) => applyProps(prev, props)),
      applyGeneralProperties: (props) => {
        if (props.fps !== undefined && Number.isFinite(Number(props.fps))) {
          setFpsLimit(Math.max(0, Number(props.fps)));
        }
      },
      setPaused: (isPaused) => setPaused(Boolean(isPaused)),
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
    if (!active) return;

    const onAudio = (audio: number[]) => {
      const target = targetRef.current;
      const now = performance.now();
      const dt = lastCallbackRef.current ? Math.min(0.2, (now - lastCallbackRef.current) / 1000) : 0;
      lastCallbackRef.current = now;

      let loudest = 0;
      for (let i = 0; i < BIN_COUNT; i++) {
        const left = audio[i] ?? 0;
        const right = audio[i + BIN_COUNT] ?? 0;
        target[i] = (left + right) / 2;
        loudest = Math.max(loudest, target[i]);
      }

      // Recent peak jumps up at once and fades slowly, so the level drops
      // straight away for a loud track and creeps back up for a quiet one.
      recentPeakRef.current = Math.max(
        loudest,
        recentPeakRef.current * Math.pow(0.5, dt / AUTO_HALF_LIFE),
      );
      const boost = autoLevelRef.current
        ? Math.min(MAX_BOOST, Math.max(MIN_BOOST, AUTO_TARGET / Math.max(recentPeakRef.current, 0.01)))
        : 1;

      // Sensitivity is a trim on top of the automatic level.
      const gain = sensitivityRef.current * boost;
      for (let i = 0; i < BIN_COUNT; i++) target[i] = Math.min(1, target[i] * gain);
    };
    // Wallpaper Engine has no way to unregister; the demo does.
    let stopDemo: (() => void) | undefined;
    if (demo) stopDemo = startDemoAudio(onAudio);
    else window.wallpaperRegisterAudioListener?.(onAudio);

    return () => stopDemo?.();
  }, [active, demo]);

  /**
   * Called by the scene once per frame it draws (so not at all while paused):
   * ease toward the latest values, so 30 Hz input looks smooth.
   */
  const step = useCallback(
    (delta: number) => {
      const dt = Math.min(0.1, Math.max(0, delta));
      const rise = 1 - Math.exp(-dt / RISE_TIME);
      const fall = 1 - Math.exp(-dt / FALL_TIME);
      const target = targetRef.current;
      const current = currentRef.current;
      for (let i = 0; i < BIN_COUNT; i++) {
        const k = target[i] > current[i] ? rise : fall;
        current[i] += (target[i] - current[i]) * k;
        frequencyData[i] = Math.round(current[i] * 255);
      }
    },
    [frequencyData],
  );

  return { active, frequencyData, step, settings, paused, fpsLimit };
};
