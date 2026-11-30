import { useCallback, useEffect, useRef, useState } from 'react';
import { safeFetchJson } from '../lib/safeFetchJson.ts';
import type { PresentationStyle } from '../types/news.ts';

export interface AudioPlaybackState {
  isPlaying: boolean;
  isPaused: boolean;
  isLoadingAudio: boolean;
  currentTimeSec: number;
  totalDurationSec: number;
  volume: number;
  playbackSpeed: 0.9 | 1 | 1.15 | 1.25;
  engineUsed: 'elevenlabs' | null;
  error: string | null;
}

interface PlayOptions {
  text: string;
  estimatedSeconds?: number;
  presentationStyle: PresentationStyle | string;
  language: string;
  preferredEngine?: 'elevenlabs';
  onEnded?: () => void;
}

export function useRadioAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onEndedCallbackRef = useRef<(() => void) | undefined>(undefined);
  const requestIdRef = useRef<number>(0);

  const [state, setState] = useState<AudioPlaybackState>({
    isPlaying: false,
    isPaused: false,
    isLoadingAudio: false,
    currentTimeSec: 0,
    totalDurationSec: 60,
    volume: 0.85,
    playbackSpeed: 1,
    engineUsed: null,
    error: null,
  });

  const clearAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAudio();
    };
  }, [clearAudio]);

  const playScript = useCallback(
    async (options: PlayOptions) => {
      const myReqId = ++requestIdRef.current;
      clearAudio();
      onEndedCallbackRef.current = options.onEnded;

      const estimated = Math.max(
        15,
        options.estimatedSeconds || Math.round((options.text.split(/\s+/).length / 135) * 60)
      );

      setState((prev) => ({
        ...prev,
        isLoadingAudio: true,
        isPlaying: false,
        isPaused: false,
        currentTimeSec: 0,
        totalDurationSec: estimated,
        engineUsed: null,
        error: null,
      }));

      try {
        const data = await safeFetchJson<{
          audioBase64?: string | null;
          mimeType?: string | null;
          engine?: 'elevenlabs' | null;
          error?: string;
        }>('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: options.text,
            presentationStyle: options.presentationStyle,
            language: options.language,
          }),
        });

        if (myReqId !== requestIdRef.current) return;

        if (!data.audioBase64) {
          throw new Error(
            data.error || 'ElevenLabs voice playback is unavailable. Check ELEVENLABS_API_KEY in Secrets.'
          );
        }

        const mime = data.mimeType || 'audio/mpeg';
        const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
        audio.volume = state.volume;
        audio.playbackRate = state.playbackSpeed;
        audioRef.current = audio;

        audio.onloadedmetadata = () => {
          if (myReqId !== requestIdRef.current) return;
          setState((prev) => ({
            ...prev,
            totalDurationSec: Number.isFinite(audio.duration) ? audio.duration : estimated,
          }));
        };

        audio.ontimeupdate = () => {
          if (myReqId !== requestIdRef.current) return;
          setState((prev) => ({
            ...prev,
            currentTimeSec: audio.currentTime,
            totalDurationSec:
              Number.isFinite(audio.duration) && audio.duration > 0
                ? audio.duration
                : prev.totalDurationSec,
          }));
        };

        audio.onended = () => {
          if (myReqId !== requestIdRef.current) return;
          setState((prev) => ({
            ...prev,
            isPlaying: false,
            isPaused: false,
            currentTimeSec: prev.totalDurationSec,
          }));
          const cb = onEndedCallbackRef.current;
          if (cb) cb();
        };

        await audio.play();
        if (myReqId !== requestIdRef.current) {
          audio.pause();
          return;
        }

        setState((prev) => ({
          ...prev,
          isPlaying: true,
          isPaused: false,
          isLoadingAudio: false,
          engineUsed: 'elevenlabs',
          error: null,
        }));
      } catch (err) {
        if (myReqId !== requestIdRef.current) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to play ElevenLabs audio.';
        setState((prev) => ({
          ...prev,
          isPlaying: false,
          isPaused: false,
          isLoadingAudio: false,
          engineUsed: null,
          error: message,
        }));
      }
    },
    [clearAudio, state.playbackSpeed, state.volume]
  );

  const pause = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    setState((prev) => ({ ...prev, isPaused: true, isPlaying: false }));
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current && audioRef.current.paused) {
      audioRef.current.play().catch(() => {});
      setState((prev) => ({ ...prev, isPaused: false, isPlaying: true }));
    }
  }, []);

  const stop = useCallback(() => {
    requestIdRef.current++;
    onEndedCallbackRef.current = undefined;
    clearAudio();
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isPaused: false,
      isLoadingAudio: false,
      currentTimeSec: 0,
    }));
  }, [clearAudio]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
    setState((prev) => ({ ...prev, volume: clamped }));
  }, []);

  const setPlaybackSpeed = useCallback((speed: 0.9 | 1 | 1.15 | 1.25) => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
    setState((prev) => ({ ...prev, playbackSpeed: speed }));
  }, []);

  const seekPercent = useCallback((pct: number) => {
    const clampedPct = Math.max(0, Math.min(1, pct));
    if (audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
      const target = clampedPct * audioRef.current.duration;
      audioRef.current.currentTime = target;
      setState((prev) => ({ ...prev, currentTimeSec: target }));
    }
  }, []);

  return {
    audioState: state,
    playScript,
    pause,
    resume,
    stop,
    setVolume,
    setPlaybackSpeed,
    seekPercent,
  };
}

// Encode Float32 PCM samples downsampled to 16kHz mono 16-bit WAV base64 for ElevenLabs Scribe STT
function encodeWav16kBase64(chunks: Float32Array[], inputSampleRate: number): string {
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const targetRate = 16000;
  const ratio = inputSampleRate / targetRate;
  const outLength = Math.max(1, Math.floor(merged.length / ratio));
  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);

  const writeString = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, outLength * 2, true);

  for (let i = 0; i < outLength; i++) {
    const srcIdx = Math.min(merged.length - 1, Math.floor(i * ratio));
    const clamped = Math.max(-1, Math.min(1, merged[srcIdx]));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export interface VoiceInputHook {
  isRecording: boolean;
  isTranscribing: boolean;
  audioLevels: number[];
  micError: string | null;
  startListening: (onTranscript: (text: string) => void, language?: string) => Promise<void>;
  stopListening: () => void;
}

export function useVoiceInput(): VoiceInputHook {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  const [micError, setMicError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const rafRef = useRef<number | null>(null);
  const onTranscriptRef = useRef<((text: string) => void) | null>(null);
  const languageRef = useRef<string>('English');
  const isRecordingRef = useRef<boolean>(false);

  const cleanupMedia = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setAudioLevels([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const finalizeAudioDictation = useCallback(async () => {
    const chunks = pcmChunksRef.current;
    const sampleRate = audioCtxRef.current?.sampleRate || 44100;
    isRecordingRef.current = false;
    cleanupMedia();
    setIsRecording(false);

    const totalSamples = chunks.reduce((acc, c) => acc + c.length, 0);
    if (totalSamples < Math.round(sampleRate * 0.25)) {
      setMicError('Recording was too short. Tap to Speak, ask your question, then tap Finish.');
      return;
    }

    setIsTranscribing(true);
    try {
      const wavBase64 = encodeWav16kBase64(chunks, sampleRate);
      const data = await safeFetchJson<{ transcript?: string; error?: string }>('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: wavBase64,
          mimeType: 'audio/wav',
          language: languageRef.current,
        }),
      });
      if (data.transcript && onTranscriptRef.current) {
        onTranscriptRef.current(data.transcript);
      } else {
        setMicError('No clear speech detected in recording.');
      }
    } catch (err) {
      setMicError(
        err instanceof Error
          ? err.message
          : 'Could not transcribe voice input with ElevenLabs.'
      );
    } finally {
      setIsTranscribing(false);
    }
  }, [cleanupMedia]);

  const stopListening = useCallback(() => {
    if (isRecordingRef.current) {
      finalizeAudioDictation();
    }
  }, [finalizeAudioDictation]);

  const startListening = useCallback(
    async (onTranscript: (text: string) => void, language = 'English') => {
      if (isRecordingRef.current) return;
      setMicError(null);
      onTranscriptRef.current = onTranscript;
      languageRef.current = language;
      pcmChunksRef.current = [];

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMicError('Microphone input is unavailable in this browser.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        audioCtxRef.current = audioCtx;

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        source.connect(analyser);

        const processor = audioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;
        processor.onaudioprocess = (ev) => {
          const inputData = ev.inputBuffer.getChannelData(0);
          pcmChunksRef.current.push(new Float32Array(inputData));
        };
        source.connect(processor);
        processor.connect(audioCtx.destination);

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const updateLevels = () => {
          analyser.getByteFrequencyData(freqData);
          const nextBars = Array.from({ length: 8 }, (_, idx) => {
            const val = freqData[idx % freqData.length] ?? 0;
            return Math.max(0.14, Math.min(1, val / 180));
          });
          setAudioLevels(nextBars);
          rafRef.current = requestAnimationFrame(updateLevels);
        };
        rafRef.current = requestAnimationFrame(updateLevels);

        isRecordingRef.current = true;
        setIsRecording(true);
      } catch {
        isRecordingRef.current = false;
        setMicError('Please allow microphone access to use ElevenLabs voice input.');
        cleanupMedia();
        setIsRecording(false);
      }
    },
    [cleanupMedia]
  );

  return {
    isRecording,
    isTranscribing,
    audioLevels,
    micError,
    startListening,
    stopListening,
  };
}
