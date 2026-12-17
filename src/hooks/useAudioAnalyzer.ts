import { useRef, useCallback, useEffect } from 'react';

/**
 * Microphone input for the browser version (Wallpaper Engine supplies its
 * own audio instead, see useWallpaperEngine).
 *
 * `frequencyData` is one array, filled in place by `step` once per frame. It
 * never triggers a React re-render: the 3D scene reads it inside useFrame.
 */
export const useAudioAnalyzer = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const frequencyData = useRef(new Uint8Array(64)).current;

  const startMicrophone = useCallback(async () => {
    try {
      if (!audioContextRef.current) {
        const context = new AudioContext();
        const analyzer = context.createAnalyser();
        analyzer.fftSize = 128; // 64 frequency bins
        analyzer.smoothingTimeConstant = 0.8;
        audioContextRef.current = context;
        analyzerRef.current = analyzer;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      audioContextRef.current.createMediaStreamSource(stream).connect(analyzerRef.current!);
      await audioContextRef.current.resume();
      return true;
    } catch (error) {
      console.error('Error accessing microphone:', error);
      return false;
    }
  }, []);

  // Called by the scene once per frame it draws.
  const step = useCallback(() => {
    analyzerRef.current?.getByteFrequencyData(frequencyData);
  }, [frequencyData]);

  useEffect(() => () => void audioContextRef.current?.close(), []);

  return { frequencyData, step, startMicrophone };
};
