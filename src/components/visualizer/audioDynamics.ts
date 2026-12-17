import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';

/**
 * Beat and silence tracking, shared by the scene's parts.
 *
 * Updated once per frame by <AudioDynamicsUpdater>, which Scene3D mounts
 * before the other parts so they read this frame's values.
 */
export interface AudioDynamics {
  /** 1 on a beat, then decays to 0 over roughly half a second. */
  pulse: number;
  /** Goes up by one on every beat; the beat ring watches it. */
  beatCount: number;
  /** 0 while music plays, eases to 1 after a couple of seconds of silence. */
  idle: number;
  /** Slow 0..1..0 breathing cycle, for idle motion. */
  breath: number;
  /** Settings: turn either effect off. */
  beatPulseEnabled: boolean;
  idleBreathingEnabled: boolean;
  // Internal state
  bassAverage: number;
  sinceBeat: number;
  silentFor: number;
}

const BASS_BINS = 6; // lowest bins carry the kick
const BEAT_RATIO = 1.35; // bass must jump this far above its recent average
const BEAT_FLOOR = 0.25; // and be at least this loud
const MIN_BEAT_GAP = 0.28; // seconds, so one kick fires once
const SILENCE_LEVEL = 0.03;
const SILENCE_DELAY = 2; // seconds of silence before idle starts
const BREATH_PERIOD = 5; // seconds per breath

export const useAudioDynamics = (beatPulseEnabled: boolean, idleBreathingEnabled: boolean) => {
  const dynamics = useMemo<AudioDynamics>(
    () => ({
      pulse: 0,
      beatCount: 0,
      idle: 0,
      breath: 0,
      beatPulseEnabled: true,
      idleBreathingEnabled: true,
      bassAverage: 0,
      sinceBeat: 0,
      silentFor: 0,
    }),
    [],
  );
  dynamics.beatPulseEnabled = beatPulseEnabled;
  dynamics.idleBreathingEnabled = idleBreathingEnabled;
  return dynamics;
};

export const updateAudioDynamics = (
  d: AudioDynamics,
  frequencyData: Uint8Array,
  delta: number,
  time: number,
) => {
  const dt = Math.min(delta, 0.1); // a stalled frame shouldn't jump everything

  let bass = 0;
  for (let i = 0; i < BASS_BINS; i++) bass += frequencyData[i];
  bass /= BASS_BINS * 255;

  let level = 0;
  for (let i = 0; i < frequencyData.length; i++) level += frequencyData[i];
  level /= frequencyData.length * 255;

  // Beat: bass jumps clearly above its running average.
  d.sinceBeat += dt;
  if (
    d.beatPulseEnabled &&
    bass > BEAT_FLOOR &&
    bass > d.bassAverage * BEAT_RATIO &&
    d.sinceBeat > MIN_BEAT_GAP
  ) {
    d.pulse = 1;
    d.beatCount++;
    d.sinceBeat = 0;
  }
  d.bassAverage += (bass - d.bassAverage) * Math.min(1, dt * 2.5);
  d.pulse *= Math.exp(-dt * 6);
  if (!d.beatPulseEnabled) d.pulse = 0;

  // Idle: ease in after a stretch of silence, ease out fast when music returns.
  d.silentFor = level < SILENCE_LEVEL ? d.silentFor + dt : 0;
  const idleTarget = d.idleBreathingEnabled && d.silentFor > SILENCE_DELAY ? 1 : 0;
  const rate = idleTarget > d.idle ? 0.8 : 4;
  d.idle += (idleTarget - d.idle) * Math.min(1, dt * rate);

  d.breath = 0.5 - 0.5 * Math.cos((time * Math.PI * 2) / BREATH_PERIOD);
};

/**
 * Mount first inside the Canvas so it updates before the parts that read it.
 * Each frame: bring the audio up to date, then work out beat and silence.
 */
export const AudioDynamicsUpdater = ({
  dynamics,
  frequencyData,
  updateAudio,
}: {
  dynamics: AudioDynamics;
  frequencyData: Uint8Array;
  updateAudio?: (delta: number) => void;
}) => {
  useFrame(({ clock }, delta) => {
    updateAudio?.(delta);
    updateAudioDynamics(dynamics, frequencyData, delta, clock.getElapsedTime());
  });
  return null;
};
