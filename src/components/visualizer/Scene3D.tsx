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
import { AudioDynamicsUpdater, useAudioDynamics } from './audioDynamics';
import { DEFAULT_VISUAL_SETTINGS, toColorTheme, type VisualSettings } from './visualSettings';
import { Suspense, useMemo } from 'react';

interface Scene3DProps {
  frequencyData: Uint8Array;
  settings?: VisualSettings;
  /** Stop drawing entirely, e.g. while a full-screen game covers the desktop. */
  paused?: boolean;
  /** Wallpaper Engine's frame-rate limit, 0 for none. */
  fpsLimit?: number;
}

// Resolution per quality level, as a multiple of the screen's own pixels.
const QUALITY_DPR: Record<VisualSettings['quality'], number | [number, number]> = {
  battery: 0.75,
  balanced: 1,
  sharp: [1, 2],
};
const BATTERY_FPS = 30;
// The orb floats at mid-height among the bars, clear of the floor.
const ORB_HEIGHT = 1.3;

/** The lower of two frame-rate limits, where 0 means no limit. */
const lowerLimit = (a: number, b: number) => (a > 0 && b > 0 ? Math.min(a, b) : a || b);

export const Scene3D = ({
  frequencyData,
  settings = DEFAULT_VISUAL_SETTINGS,
  paused = false,
  fpsLimit = 0,
}: Scene3DProps) => {
  const dynamics = useAudioDynamics(settings.beatPulse, settings.idleBreathing);
  const [r, g, b] = settings.color;
  const theme = useMemo(() => toColorTheme(settings.theme, r, g, b), [settings.theme, r, g, b]);
  // Reflections draw the bars and orb twice, so Battery saver goes without.
  const reflections = settings.quality !== 'battery';

  return (
    <Canvas className="w-full h-full" dpr={QUALITY_DPR[settings.quality]} frameloop="never">
      <FrameDriver
        fps={lowerLimit(fpsLimit, settings.quality === 'battery' ? BATTERY_FPS : 0)}
        paused={paused}
      />
      {/* First, so beat and silence are worked out before anything reads them. */}
      <AudioDynamicsUpdater dynamics={dynamics} frequencyData={frequencyData} />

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

        {/* Visualizer components. A new count rebuilds the part (key). */}
        <group position={[0, ORB_HEIGHT, 0]}>
          <CentralOrb frequencyData={frequencyData} dynamics={dynamics} theme={theme} />
        </group>
        <AudioBars
          key={`bars-${settings.barCount}`}
          frequencyData={frequencyData}
          dynamics={dynamics}
          theme={theme}
          barCount={settings.barCount}
          mirror={settings.mirror}
          peakCaps={settings.peakCaps}
          bassFocus={settings.bassFocus}
        />

        {/* Reflection: the bars and orb again, upside down under the see-through
            floor. Same inputs, so the copy moves exactly with the originals. */}
        {reflections && (
          <group scale={[1, -1, 1]}>
            <group position={[0, ORB_HEIGHT, 0]}>
              <CentralOrb frequencyData={frequencyData} dynamics={dynamics} theme={theme} />
            </group>
            <AudioBars
              key={`reflected-bars-${settings.barCount}`}
              frequencyData={frequencyData}
              dynamics={dynamics}
              theme={theme}
              barCount={settings.barCount}
              mirror={settings.mirror}
              peakCaps={settings.peakCaps}
              bassFocus={settings.bassFocus}
            />
          </group>
        )}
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
        <Floor seeThrough={reflections} glow={settings.glow > 0} />
      </Suspense>

      {/* Bloom: bright colours bleed light, so bars, orb and particles glow like neon. */}
      {settings.glow > 0 && (
        <EffectComposer>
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
