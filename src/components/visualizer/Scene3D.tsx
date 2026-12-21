import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { AudioBars } from './AudioBars';
import { ParticleRing } from './ParticleRing';
import { CentralOrb } from './CentralOrb';
import { BeatRing } from './BeatRing';
import { FrameDriver } from './FrameDriver';
import { SpinClock } from './SpinClock';
import { Floor } from './Floor';
import { Backdrop } from './Backdrop';
import { AudioDynamicsUpdater, useAudioDynamics } from './audioDynamics';
import { DEFAULT_VISUAL_SETTINGS, toColorTheme, type VisualSettings } from './visualSettings';
import { Suspense, useMemo, useRef, type ElementRef } from 'react';
import { AutoResolution } from './AutoResolution';
import { StatsProbe } from './StatsOverlay';

interface Scene3DProps {
  frequencyData: Uint8Array;
  /** Brings frequencyData up to date; called once per frame drawn. */
  updateAudio?: (delta: number) => void;
  settings?: VisualSettings;
  /** Stop drawing entirely, e.g. while a full-screen game covers the desktop. */
  paused?: boolean;
  /** Wallpaper Engine's frame-rate limit, 0 for none. */
  fpsLimit?: number;
}

// Resolution per quality level, as a multiple of the screen's own pixels.
const qualityDpr = (quality: VisualSettings['quality']) =>
  quality === 'battery'
    ? 0.75
    : quality === 'sharp'
      ? Math.min(2, Math.max(1, window.devicePixelRatio || 1))
      : 1;
// Smoothing of edges inside the glow pass, in samples per pixel. It is the
// glow's biggest single cost (8 was the library's default), and when glow is
// on it is the only edge smoothing, since the scene is drawn into the glow pass.
const QUALITY_GLOW_SAMPLES: Record<VisualSettings['quality'], number> = {
  battery: 0,
  balanced: 4,
  sharp: 8,
};
const BATTERY_FPS = 30;
// The orb floats at mid-height among the bars, clear of the floor.
const ORB_HEIGHT = 1.3;

/** The lower of two frame-rate limits, where 0 means no limit. */
const lowerLimit = (a: number, b: number) => (a > 0 && b > 0 ? Math.min(a, b) : a || b);

export const Scene3D = ({
  frequencyData,
  updateAudio,
  settings = DEFAULT_VISUAL_SETTINGS,
  paused = false,
  fpsLimit = 0,
}: Scene3DProps) => {
  const dynamics = useAudioDynamics(settings.beatPulse, settings.idleBreathing);
  const [r, g, b] = settings.color;
  const theme = useMemo(() => toColorTheme(settings.theme, r, g, b), [settings.theme, r, g, b]);
  // Reflections draw the bars and orb twice, so Battery saver goes without.
  const reflections = settings.quality !== 'battery';
  const glow = settings.glow > 0;
  const baseDpr = qualityDpr(settings.quality);
  const frameLimit = lowerLimit(fpsLimit, settings.quality === 'battery' ? BATTERY_FPS : 0);
  const composerRef = useRef<ElementRef<typeof EffectComposer>>(null);

  return (
    <Canvas
      // With glow on, the scene is drawn into the glow pass, which smooths its
      // own edges, so the page's smoothing would be wasted work. That can only
      // be chosen when the canvas is made, hence a new canvas when glow turns on or off.
      key={glow ? 'glow' : 'plain'}
      className="w-full h-full"
      dpr={baseDpr}
      frameloop="never"
      // Opaque: the backdrop covers it, so the page needn't blend it over anything.
      gl={{ alpha: false, antialias: !glow }}
    >
      <FrameDriver fps={frameLimit} paused={paused} />
      <StatsProbe />
      <AutoResolution
        enabled={settings.autoResolution}
        baseDpr={baseDpr}
        fps={frameLimit}
        composer={composerRef}
      />
      {/* First, so beat and silence are worked out before anything reads them. */}
      <AudioDynamicsUpdater dynamics={dynamics} frequencyData={frequencyData} updateAudio={updateAudio} />
      <Backdrop frequencyData={frequencyData} theme={theme} />

      <PerspectiveCamera makeDefault position={[0, settings.cameraHeight, 10]} fov={60} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={true}
        minDistance={5}
        maxDistance={20}
        autoRotate={settings.spinSpeed > 0}
        autoRotateSpeed={settings.spinSpeed / 6}
      />
      <SpinClock speed={settings.spinSpeed / 6} />

      <Suspense fallback={null}>
        {/* Lighting */}
        <ambientLight intensity={0.2} />
        <pointLight position={[10, 10, 10]} intensity={1} color="#00ffff" />
        <pointLight position={[-10, -10, -10]} intensity={0.5} color="#ff00ff" />
        <pointLight position={[0, 5, 0]} intensity={0.8} color="#8800ff" />

        {/* Visualizer components. A new count rebuilds the part (key).
            With reflections, the orb and bars also draw themselves upside
            down under the see-through floor. */}
        <CentralOrb
          frequencyData={frequencyData}
          dynamics={dynamics}
          theme={theme}
          height={ORB_HEIGHT}
          reflection={reflections}
        />
        <AudioBars
          key={`bars-${settings.barCount}`}
          frequencyData={frequencyData}
          dynamics={dynamics}
          theme={theme}
          barCount={settings.barCount}
          barStyle={settings.barStyle}
          mirror={settings.mirror}
          peakCaps={settings.peakCaps}
          bassFocus={settings.bassFocus}
          reflection={reflections}
        />
        <BeatRing dynamics={dynamics} theme={theme} />
        {settings.particleCount > 0 && (
          <ParticleRing
            key={`particles-${settings.particleCount}`}
            frequencyData={frequencyData}
            theme={theme}
            particleCount={settings.particleCount}
          />
        )}

        {/* Soft round floor, see-through where there is a reflection under it. */}
        <Floor seeThrough={reflections} glow={glow} />
      </Suspense>

      {/* Bloom: bright colours bleed light, so bars, orb and particles glow like neon. */}
      {glow && (
        <EffectComposer ref={composerRef} multisampling={QUALITY_GLOW_SAMPLES[settings.quality]}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.35}
            luminanceSmoothing={0.3}
            intensity={settings.glow * 0.16}
            radius={0.6}
          />
        </EffectComposer>
      )}
    </Canvas>
  );
};
