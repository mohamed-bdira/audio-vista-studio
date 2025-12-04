import { useRef, useState, useCallback, useEffect } from 'react';

export interface VADConfig {
  /** Threshold for detecting speech (0-255), default 30 */
  speechThreshold?: number;
  /** Duration of silence before triggering speech end (ms), default 1500 */
  silenceDuration?: number;
  /** Callback when speech starts */
  onSpeechStart?: () => void;
  /** Callback when speech ends */
  onSpeechEnd?: () => void;
}

export interface AudioAnalyzerState {
  isPlaying: boolean;
  isLoaded: boolean;
  currentTime: number;
  duration: number;
  frequencyData: Uint8Array;
  isSpeaking: boolean;
  audioLevel: number;
}

export const useAudioAnalyzer = (vadConfig?: VADConfig) => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | MediaStreamAudioSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const startTimeRef = useRef<number>(0);
  const pauseTimeRef = useRef<number>(0);
  
  // VAD refs
  const lastSpeechTimeRef = useRef<number>(Date.now());
  const wasSpeakingRef = useRef<boolean>(false);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  const speechThreshold = vadConfig?.speechThreshold ?? 30;
  const silenceDuration = vadConfig?.silenceDuration ?? 1500;
  
  const [state, setState] = useState<AudioAnalyzerState>({
    isPlaying: false,
    isLoaded: false,
    currentTime: 0,
    duration: 0,
    frequencyData: new Uint8Array(64),
    isSpeaking: false,
    audioLevel: 0,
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
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        } 
      });
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyzer);
      sourceRef.current = source;
      
      // Reset VAD state
      lastSpeechTimeRef.current = Date.now();
      wasSpeakingRef.current = false;
      
      setState(prev => ({
        ...prev,
        isPlaying: true,
        isLoaded: true,
        isSpeaking: false,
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
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    setState(prev => ({ ...prev, isPlaying: false, currentTime: 0, isSpeaking: false }));
  }, []);

  const getFrequencyData = useCallback(() => {
    if (!analyzerRef.current) return new Uint8Array(64);
    
    const dataArray = new Uint8Array(analyzerRef.current.frequencyBinCount);
    analyzerRef.current.getByteFrequencyData(dataArray);
    return dataArray;
  }, []);

  // Voice Activity Detection logic
  const processVAD = useCallback((frequencyData: Uint8Array) => {
    // Calculate average audio level (focus on voice frequencies: ~300Hz-3000Hz)
    const voiceStart = Math.floor(frequencyData.length * 0.1);
    const voiceEnd = Math.floor(frequencyData.length * 0.6);
    let sum = 0;
    for (let i = voiceStart; i < voiceEnd; i++) {
      sum += frequencyData[i];
    }
    const avgLevel = sum / (voiceEnd - voiceStart);
    
    const isCurrentlySpeaking = avgLevel > speechThreshold;
    const now = Date.now();
    
    if (isCurrentlySpeaking) {
      lastSpeechTimeRef.current = now;
      
      // Speech just started
      if (!wasSpeakingRef.current) {
        wasSpeakingRef.current = true;
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        vadConfig?.onSpeechStart?.();
        setState(prev => ({ ...prev, isSpeaking: true }));
      }
    } else if (wasSpeakingRef.current) {
      // Currently silent but was speaking
      const silentFor = now - lastSpeechTimeRef.current;
      
      if (silentFor >= silenceDuration && !silenceTimerRef.current) {
        // Trigger speech end
        wasSpeakingRef.current = false;
        vadConfig?.onSpeechEnd?.();
        setState(prev => ({ ...prev, isSpeaking: false }));
      }
    }
    
    return avgLevel;
  }, [speechThreshold, silenceDuration, vadConfig]);

  useEffect(() => {
    let animationId: number;
    
    const updateTime = () => {
      if (state.isPlaying && audioContextRef.current && audioBufferRef.current) {
        const currentTime = audioContextRef.current.currentTime - startTimeRef.current;
        const frequencyData = getFrequencyData();
        const audioLevel = processVAD(frequencyData);
        
        setState(prev => ({
          ...prev,
          currentTime: Math.min(currentTime, prev.duration),
          frequencyData,
          audioLevel,
        }));
      } else if (state.isPlaying) {
        const frequencyData = getFrequencyData();
        const audioLevel = processVAD(frequencyData);
        
        setState(prev => ({
          ...prev,
          frequencyData,
          audioLevel,
        }));
      }
      animationId = requestAnimationFrame(updateTime);
    };
    
    animationId = requestAnimationFrame(updateTime);
    
    return () => {
      cancelAnimationFrame(animationId);
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
    };
  }, [state.isPlaying, getFrequencyData, processVAD]);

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
