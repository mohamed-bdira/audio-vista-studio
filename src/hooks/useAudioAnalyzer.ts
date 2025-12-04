import { useRef, useState, useCallback, useEffect } from 'react';

export interface AudioAnalyzerState {
  isPlaying: boolean;
  isLoaded: boolean;
  currentTime: number;
  duration: number;
  frequencyData: Uint8Array;
}

export const useAudioAnalyzer = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | MediaStreamAudioSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const startTimeRef = useRef<number>(0);
  const pauseTimeRef = useRef<number>(0);
  
  const [state, setState] = useState<AudioAnalyzerState>({
    isPlaying: false,
    isLoaded: false,
    currentTime: 0,
    duration: 0,
    frequencyData: new Uint8Array(64),
  });

  const initAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      analyzerRef.current = audioContextRef.current.createAnalyser();
      analyzerRef.current.fftSize = 128;
      analyzerRef.current.smoothingTimeConstant = 0.8;
      analyzerRef.current.connect(audioContextRef.current.destination);
    }
    return { audioContext: audioContextRef.current, analyzer: analyzerRef.current! };
  }, []);

  const loadAudioFile = useCallback(async (file: File) => {
    const { audioContext } = initAudioContext();
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      audioBufferRef.current = audioBuffer;
      pauseTimeRef.current = 0;
      
      setState(prev => ({
        ...prev,
        isLoaded: true,
        duration: audioBuffer.duration,
        currentTime: 0,
      }));
      
      return true;
    } catch (error) {
      console.error('Error loading audio file:', error);
      return false;
    }
  }, [initAudioContext]);

  const startMicrophone = useCallback(async () => {
    const { audioContext, analyzer } = initAudioContext();
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyzer);
      sourceRef.current = source;
      
      setState(prev => ({
        ...prev,
        isPlaying: true,
        isLoaded: true,
      }));
      
      return true;
    } catch (error) {
      console.error('Error accessing microphone:', error);
      return false;
    }
  }, [initAudioContext]);

  const play = useCallback(() => {
    if (!audioBufferRef.current || !audioContextRef.current || !analyzerRef.current) return;
    
    if (sourceRef.current) {
      sourceRef.current.disconnect();
    }
    
    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBufferRef.current;
    source.connect(analyzerRef.current);
    
    const offset = pauseTimeRef.current;
    source.start(0, offset);
    startTimeRef.current = audioContextRef.current.currentTime - offset;
    sourceRef.current = source;
    
    source.onended = () => {
      if (state.isPlaying) {
        setState(prev => ({ ...prev, isPlaying: false }));
        pauseTimeRef.current = 0;
      }
    };
    
    setState(prev => ({ ...prev, isPlaying: true }));
  }, [state.isPlaying]);

  const pause = useCallback(() => {
    if (sourceRef.current && audioContextRef.current) {
      pauseTimeRef.current = audioContextRef.current.currentTime - startTimeRef.current;
      (sourceRef.current as AudioBufferSourceNode).stop?.();
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    setState(prev => ({ ...prev, isPlaying: false }));
  }, []);

  const stop = useCallback(() => {
    if (sourceRef.current) {
      (sourceRef.current as AudioBufferSourceNode).stop?.();
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    pauseTimeRef.current = 0;
    setState(prev => ({ ...prev, isPlaying: false, currentTime: 0 }));
  }, []);

  const getFrequencyData = useCallback(() => {
    if (!analyzerRef.current) return new Uint8Array(64);
    
    const dataArray = new Uint8Array(analyzerRef.current.frequencyBinCount);
    analyzerRef.current.getByteFrequencyData(dataArray);
    return dataArray;
  }, []);

  useEffect(() => {
    let animationId: number;
    
    const updateTime = () => {
      if (state.isPlaying && audioContextRef.current && audioBufferRef.current) {
        const currentTime = audioContextRef.current.currentTime - startTimeRef.current;
        setState(prev => ({
          ...prev,
          currentTime: Math.min(currentTime, prev.duration),
          frequencyData: getFrequencyData(),
        }));
      } else if (state.isPlaying) {
        setState(prev => ({
          ...prev,
          frequencyData: getFrequencyData(),
        }));
      }
      animationId = requestAnimationFrame(updateTime);
    };
    
    animationId = requestAnimationFrame(updateTime);
    
    return () => cancelAnimationFrame(animationId);
  }, [state.isPlaying, getFrequencyData]);

  return {
    ...state,
    loadAudioFile,
    startMicrophone,
    play,
    pause,
    stop,
    getFrequencyData,
  };
};
