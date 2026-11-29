import { useCallback, useEffect, useRef, useState } from 'react';
import type { PresentationStyle } from '../types/news.ts';

export interface AudioPlaybackState {
  isPlaying: boolean;
  isPaused: boolean;
  isLoadingAudio: boolean;
  currentTimeSec: number;
  totalDurationSec: number;
  volume: number;
  playbackSpeed: 0.9 | 1 | 1.15 | 1.25;
  engineUsed: 'gemini' | 'browser' | null;
  error: string | null;
}

interface PlayOptions {
  text: string;
  estimatedSeconds?: number;
  presentationStyle: PresentationStyle | string;
  language: string;
  preferredEngine: 'gemini' | 'browser';
  onEnded?: () => void;
}

export function useRadioAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const browserTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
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

  const clearTimersAndAudio = useCallback(() => {
    if (browserTimerRef.current !== null) {
      globalThis.clearInterval(browserTimerRef.current);
      browserTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimersAndAudio();
    };
  }, [clearTimersAndAudio]);

  const startBrowserSpeech = useCallback(
    (
      text: string,
      estimatedSeconds: number,
      language: string,
      speed: number,
      volume: number,
      onEnded?: () => void
    ) => {
      clearTimersAndAudio();
      onEndedCallbackRef.current = onEnded;

      const hasSpeechSynth =
        typeof window !== 'undefined' &&
        typeof (window as unknown as { speechSynthesis?: unknown }).speechSynthesis !== 'undefined';

      if (!hasSpeechSynth) {
        const duration = Math.max(12, estimatedSeconds);
        setState((prev) => ({
          ...prev,
          isPlaying: true,
          isPaused: false,
          isLoadingAudio: false,
          currentTimeSec: 0,
          totalDurationSec: duration,
          engineUsed: 'browser',
          error: null,
        }));
        browserTimerRef.current = globalThis.setInterval(() => {
          setState((prev) => {
            if (!prev.isPlaying || prev.isPaused) return prev;
            const next = prev.currentTimeSec + 0.5 * prev.playbackSpeed;
            if (next >= prev.totalDurationSec) {
              if (browserTimerRef.current !== null) {
                globalThis.clearInterval(browserTimerRef.current);
                browserTimerRef.current = null;
              }
              const cb = onEndedCallbackRef.current;
              if (cb) setTimeout(cb, 50);
              return { ...prev, isPlaying: false, isPaused: false, currentTimeSec: prev.totalDurationSec };
            }
            return { ...prev, currentTimeSec: next };
          });
        }, 500);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = speed;
      utterance.volume = volume;
      if (language.toLowerCase().includes('hindi')) {
        utterance.lang = 'hi-IN';
      } else if (language.toLowerCase().includes('kannada')) {
        utterance.lang = 'kn-IN';
      } else {
        utterance.lang = 'en-IN';
      }

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang.startsWith(utterance.lang.slice(0, 2)) && !v.localService) ||
        voices.find((v) => v.lang.startsWith(utterance.lang.slice(0, 2)));
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      const wordDuration = Math.max(12, Math.round((text.split(/\s+/).length / 135) * 60));
      const duration = estimatedSeconds || wordDuration;

      utterance.onend = () => {
        if (browserTimerRef.current !== null) {
          globalThis.clearInterval(browserTimerRef.current);
          browserTimerRef.current = null;
        }
        setState((prev) => ({
          ...prev,
          isPlaying: false,
          isPaused: false,
          currentTimeSec: prev.totalDurationSec,
        }));
        const cb = onEndedCallbackRef.current;
        if (cb) cb();
      };

      utterance.onerror = () => {
        if (browserTimerRef.current !== null) {
          globalThis.clearInterval(browserTimerRef.current);
          browserTimerRef.current = null;
        }
        setState((prev) => ({
          ...prev,
          isPlaying: false,
          isPaused: false,
          isLoadingAudio: false,
        }));
      };

      setState((prev) => ({
        ...prev,
        isPlaying: true,
        isPaused: false,
        isLoadingAudio: false,
        currentTimeSec: 0,
        totalDurationSec: duration,
        engineUsed: 'browser',
        error: null,
      }));

      window.speechSynthesis.speak(utterance);

      browserTimerRef.current = globalThis.setInterval(() => {
        setState((prev) => {
          if (!prev.isPlaying || prev.isPaused) return prev;
          const next = Math.min(prev.totalDurationSec - 0.5, prev.currentTimeSec + 0.5 * prev.playbackSpeed);
          return { ...prev, currentTimeSec: next };
        });
      }, 500);
    },
    [clearTimersAndAudio]
  );

  const playScript = useCallback(
    async (options: PlayOptions) => {
      const myReqId = ++requestIdRef.current;
      clearTimersAndAudio();
      onEndedCallbackRef.current = options.onEnded;

      const estimated = Math.max(
        15,
        options.estimatedSeconds || Math.round((options.text.split(/\s+/).length / 135) * 60)
      );

      if (options.preferredEngine === 'browser') {
        startBrowserSpeech(
          options.text,
          estimated,
          options.language,
          state.playbackSpeed,
          state.volume,
          options.onEnded
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        isLoadingAudio: true,
        isPlaying: false,
        isPaused: false,
        currentTimeSec: 0,
        totalDurationSec: estimated,
        error: null,
      }));

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: options.text,
            presentationStyle: options.presentationStyle,
            language: options.language,
          }),
        });

        if (myReqId !== requestIdRef.current) return;

        const data = (await res.json()) as {
          audioBase64?: string | null;
          mimeType?: string | null;
        };

        if (data.audioBase64) {
          const mime = data.mimeType || 'audio/wav';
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
            engineUsed: 'gemini',
            error: null,
          }));
          return;
        }
      } catch {
        if (myReqId !== requestIdRef.current) return;
      }

      if (myReqId === requestIdRef.current) {
        startBrowserSpeech(
          options.text,
          estimated,
          options.language,
          state.playbackSpeed,
          state.volume,
          options.onEnded
        );
      }
    },
    [clearTimersAndAudio, startBrowserSpeech, state.playbackSpeed, state.volume]
  );

  const pause = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
    setState((prev) => ({ ...prev, isPaused: true, isPlaying: false }));
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current && audioRef.current.paused) {
      audioRef.current.play().catch(() => {});
      setState((prev) => ({ ...prev, isPaused: false, isPlaying: true }));
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setState((prev) => ({ ...prev, isPaused: false, isPlaying: true }));
    }
  }, []);

  const stop = useCallback(() => {
    requestIdRef.current++;
    onEndedCallbackRef.current = undefined;
    clearTimersAndAudio();
    setState((prev) => ({
      ...prev,
      isPlaying: false,
      isPaused: false,
      isLoadingAudio: false,
      currentTimeSec: 0,
    }));
  }, [clearTimersAndAudio]);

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

// Encode Float32 PCM samples downsampled to 16kHz mono 16-bit WAV base64 (Wispr Flow spec)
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
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const speechRecResultRef = useRef<string>('');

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
    const spokenViaSpeechApi = speechRecResultRef.current.trim();
    cleanupMedia();
    setIsRecording(false);

    if (spokenViaSpeechApi) {
      setIsTranscribing(true);
      try {
        const res = await fetch('/api/flow-clean', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: spokenViaSpeechApi }),
        });
        const data = (await res.json()) as { transcript?: string };
        const final = (data.transcript || spokenViaSpeechApi).trim();
        if (final && onTranscriptRef.current) {
          onTranscriptRef.current(final);
        }
      } catch {
        if (onTranscriptRef.current) onTranscriptRef.current(spokenViaSpeechApi);
      } finally {
        setIsTranscribing(false);
      }
      return;
    }

    if (chunks.length === 0) return;

    setIsTranscribing(true);
    try {
      const wavBase64 = encodeWav16kBase64(chunks, sampleRate);
      const res = await fetch('/api/flow-dictate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: wavBase64,
          mimeType: 'audio/wav',
          language: languageRef.current,
        }),
      });
      const data = (await res.json()) as { transcript?: string; error?: string };
      if (data.transcript && onTranscriptRef.current) {
        onTranscriptRef.current(data.transcript);
      } else if (data.error) {
        setMicError(data.error);
      }
    } catch {
      setMicError('Could not process voice dictation. Please try typing your question.');
    } finally {
      setIsTranscribing(false);
    }
  }, [cleanupMedia]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (isRecording) {
      finalizeAudioDictation();
    }
  }, [finalizeAudioDictation, isRecording]);

  const startListening = useCallback(
    async (onTranscript: (text: string) => void, language = 'English') => {
      setMicError(null);
      onTranscriptRef.current = onTranscript;
      languageRef.current = language;
      speechRecResultRef.current = '';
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

        // Live waveform level meter driven by real mic input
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

        // Run browser SpeechRecognition alongside WAV capture when available for instant zero-quota fallback
        const win = window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
        };
        const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (SpeechRec) {
          try {
            const rec = new SpeechRec();
            rec.lang = language.toLowerCase().includes('hindi')
              ? 'hi-IN'
              : language.toLowerCase().includes('kannada')
                ? 'kn-IN'
                : 'en-IN';
            rec.interimResults = false;
            rec.continuous = true;
            rec.onresult = (e) => {
              let full = '';
              for (let i = 0; i < e.results.length; i++) {
                full += ' ' + (e.results[i]?.[0]?.transcript ?? '');
              }
              speechRecResultRef.current = full.trim();
            };
            rec.onerror = () => {};
            rec.start();
            recognitionRef.current = rec;
          } catch {
            // Rely solely on WAV + /api/flow-dictate
          }
        }

        setIsRecording(true);
      } catch {
        setMicError('Please allow microphone access to use Wispr Flow voice input.');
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
