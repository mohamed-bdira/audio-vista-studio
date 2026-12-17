import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { AudioBars } from './AudioBars';
import { ParticleRing } from './ParticleRing';
import { CentralOrb } from './CentralOrb';
import { BeatRing } from './BeatRing';
import { AudioDynamicsUpdater, useAudioDynamics } from './audioDynamics';
import { DEFAULT_VISUAL_SETTINGS, toColorTheme, type VisualSettings } from './visualSettings';
import { Suspense, useMemo } from 'react';

interface Scene3DProps {
  frequencyData: Uint8Array;
  settings?: VisualSettings;
}

export const Scene3D = ({ frequencyData, settings = DEFAULT_VISUAL_SETTINGS }: Scene3DProps) => {
  const dynamics = useAudioDynamics(settings.beatPulse, settings.idleBreathing);
  const [r, g, b] = settings.color;
  const theme = useMemo(() => toColorTheme(settings.theme, r, g, b), [settings.theme, r, g, b]);

  return (
    <Canvas className="w-full h-full" dpr={[1, 2]}>
      {/* First, so beat and silence are worked out before anything reads them. */}
      <AudioDynamicsUpdater dynamics={dynamics} frequencyData={frequencyData} />

      <PerspectiveCamera makeDefault position={[0, settings.cameraHeight, 10]} fov={60} />
      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={5}
        maxDistance={20}
        autoRotate={settings.spinSpeed > 0}
        autoRotateSpeed={settings.spinSpeed / 6}
      />

      <Suspense fallback={null}>
        {/* Lighting */}
        <ambientLight intensity={0.2} />
        <pointLight position={[10, 10, 10]} intensity={1} color="#00ffff" />
        <pointLight position={[-10, -10, -10]} intensity={0.5} color="#ff00ff" />
        <pointLight position={[0, 5, 0]} intensity={0.8} color="#8800ff" />

        {/* Visualizer components. A new count rebuilds the part (key). */}
        <CentralOrb frequencyData={frequencyData} dynamics={dynamics} theme={theme} />
        <AudioBars
          key={`bars-${settings.barCount}`}
          frequencyData={frequencyData}
          dynamics={dynamics}
          theme={theme}
          barCount={settings.barCount}
          mirror={settings.mirror}
          peakCaps={settings.peakCaps}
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

        {/* Ground reflection */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2, 0]}>
          <planeGeometry args={[50, 50]} />
          <meshStandardMaterial
            color="#000"
            metalness={0.9}
            roughness={0.1}
            transparent
            opacity={0.5}
          />
        </mesh>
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
