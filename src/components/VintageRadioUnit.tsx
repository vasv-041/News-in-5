import { FileText, Loader2, Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import type { AudioPlaybackState } from '../hooks/useRadioAudio.ts';
import type { NewsStory } from '../types/news.ts';

interface VintageRadioUnitProps {
  currentStory: NewsStory | null;
  storyIndex: number;
  totalStories: number;
  audioState: AudioPlaybackState;
  isGenerating: boolean;
  showTranscript: boolean;
  onTogglePlay: () => void;
  onPrevStory: () => void;
  onNextStory: () => void;
  onSeekPercent: (pct: number) => void;
  onVolumeChange: (vol: number) => void;
  onSpeedCycle: () => void;
  onToggleTranscript: () => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function VintageRadioUnit({
  currentStory,
  storyIndex,
  totalStories,
  audioState,
  isGenerating,
  showTranscript,
  onTogglePlay,
  onPrevStory,
  onNextStory,
  onSeekPercent,
  onVolumeChange,
  onSpeedCycle,
  onToggleTranscript,
}: VintageRadioUnitProps) {
  const progressPct =
    audioState.totalDurationSec > 0
      ? Math.min(100, (audioState.currentTimeSec / audioState.totalDurationSec) * 100)
      : 0;

  // Needle position along frequency scale based on story index
  const needlePct =
    totalStories <= 1 ? 50 : 14 + (storyIndex / Math.max(1, totalStories - 1)) * 72;

  // Knob rotation degrees
  const tuningRotation = -110 + (storyIndex / Math.max(1, totalStories - 1)) * 220;
  const volumeRotation = -135 + audioState.volume * 270;

  const handleVolumeStep = () => {
    const steps = [0.25, 0.55, 0.85, 1];
    const next = steps.find((s) => s > audioState.volume + 0.05) ?? steps[0];
    onVolumeChange(next);
  };

  return (
    <div className="wood-cabinet rounded-2xl p-4 sm:p-7 border-2 border-[#B89554]/55 relative">
      {/* Top brass inlay nameplate */}
      <div className="flex items-center justify-between text-[11px] font-mono text-[#D5B36A]/90 mb-4 px-1">
        <span className="tracking-widest">NEWS IN 5 · BROADCAST RECEIVER</span>
        <span className="tabular-nums">
          {currentStory ? `${currentStory.frequencyLabel} · STORY ${storyIndex + 1}/${totalStories}` : 'STANDBY'}
        </span>
      </div>

      {/* Main Speaker + Glass Frequency Dial Bay */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Speaker Grille */}
        <div className="hidden lg:flex lg:col-span-3 speaker-grille rounded-xl border border-[#B89554]/35 p-4 flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#C8AD88]/70">
            <span>L-CH</span>
            <span>{audioState.isPlaying ? 'ACTIVE' : 'IDLE'}</span>
          </div>
          <div className="flex items-end justify-center gap-1.5 h-12 px-2">
            {[0.45, 0.85, 0.65, 0.95, 0.55, 0.75].map((h, i) => (
              <span
                key={i}
                style={{
                  height: audioState.isPlaying ? `${Math.round(h * 100)}%` : '18%',
                }}
                className={`w-1.5 rounded-full bg-[#D5B36A]/70 transition-all duration-300 ${
                  audioState.isPlaying ? 'animate-pulse' : ''
                }`}
              />
            ))}
          </div>
          <div className="text-[10px] font-mono text-[#C8AD88]/60 text-center">ACOUSTIC MESH</div>
        </div>

        {/* Central Illuminated Warm Glass Dial */}
        <div className="lg:col-span-6 radio-glass-dial rounded-xl border border-[#B89554]/55 p-4 sm:p-5 flex flex-col justify-between min-h-[190px]">
          {/* Analog frequency scale */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] font-mono text-[#D5B36A]/80 tabular-nums">
              <span>88</span>
              <span>92</span>
              <span>96</span>
              <span>100</span>
              <span>104</span>
              <span>108 MHz</span>
            </div>
            <div className="relative h-2 flex items-center">
              <div className="w-full h-px bg-[#D5B36A]/40" />
              <div
                style={{ left: `${needlePct}%` }}
                className="absolute -translate-x-1/2 w-1 h-4 rounded-full bg-[#D5B36A] shadow-[0_0_10px_rgba(213,179,106,0.9)] transition-all duration-300"
              />
            </div>
          </div>

          {/* Current story display */}
          <div className="my-3 text-center space-y-1.5">
            {isGenerating ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <Loader2 className="w-5 h-5 text-[#D5B36A] animate-spin" />
                <p className="font-serif text-sm text-[#FAF7F0]">
                  Gathering verified sources and preparing your broadcast...
                </p>
              </div>
            ) : currentStory ? (
              <>
                <p className="text-[11px] font-mono text-[#D5B36A]/90 tracking-wider uppercase">
                  {currentStory.category} · {currentStory.source}
                  {currentStory.isDemo ? ' · SAMPLE ARCHIVE' : ''}
                </p>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#FAF7F0] leading-snug line-clamp-2">
                  {currentStory.title}
                </h2>
              </>
            ) : (
              <p className="font-serif text-base text-[#E9DDC9]">
                Press Start Briefing below to tune today&apos;s broadcast.
              </p>
            )}
          </div>

          {/* Interactive Progress Scrubber & Timecode */}
          <div className="space-y-1.5">
            <div
              role="slider"
              aria-label="Briefing audio progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressPct)}
              tabIndex={0}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = (e.clientX - rect.left) / rect.width;
                onSeekPercent(pct);
              }}
              className="h-2.5 w-full rounded-full bg-[#FAF7F0]/15 cursor-pointer overflow-hidden flex items-center"
            >
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-[#D5B36A] transition-all duration-200 rounded-full"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[#E9DDC9]/85 tabular-nums">
              <span>{formatTime(audioState.currentTimeSec)}</span>
              <span>
                {audioState.isLoadingAudio
                  ? 'Synthesizing ElevenLabs voice...'
                  : audioState.engineUsed === 'elevenlabs'
                    ? 'ElevenLabs Voice'
                    : 'ElevenLabs Ready'}
              </span>
              <span>{formatTime(audioState.totalDurationSec)}</span>
            </div>
            {audioState.error && (
              <p className="text-[11px] text-[#F2B8A2] font-mono text-center pt-1">
                {audioState.error}
              </p>
            )}
          </div>
        </div>

        {/* Right Speaker Grille */}
        <div className="hidden lg:flex lg:col-span-3 speaker-grille rounded-xl border border-[#B89554]/35 p-4 flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#C8AD88]/70">
            <span>R-CH</span>
            <span>{Math.round(audioState.volume * 100)}% VOL</span>
          </div>
          <div className="flex items-end justify-center gap-1.5 h-12 px-2">
            {[0.7, 0.5, 0.9, 0.6, 0.85, 0.45].map((h, i) => (
              <span
                key={i}
                style={{
                  height: audioState.isPlaying ? `${Math.round(h * 100)}%` : '18%',
                }}
                className={`w-1.5 rounded-full bg-[#D5B36A]/70 transition-all duration-300 ${
                  audioState.isPlaying ? 'animate-pulse' : ''
                }`}
              />
            ))}
          </div>
          <div className="text-[10px] font-mono text-[#C8AD88]/60 text-center">WALNUT CABINET</div>
        </div>
      </div>

      {/* Bottom Brass Controls Deck */}
      <div className="mt-5 pt-4 border-t border-[#B89554]/30 flex flex-wrap items-center justify-between gap-4 px-1">
        {/* Left Rotary Tuning Knob */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onNextStory}
            disabled={totalStories <= 1}
            title="Turn Tuning Dial to next story"
            aria-label="Turn Tuning Dial to next story"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full brass-knob border-2 border-[#2C1B10] flex items-center justify-center transition-transform hover:scale-[1.03] disabled:opacity-50"
          >
            <div
              style={{ transform: `rotate(${tuningRotation}deg)` }}
              className="w-full h-full flex items-start justify-center pt-1.5 transition-transform duration-300"
            >
              <span className="w-1 h-3 rounded-full bg-[#2C1B10]" />
            </div>
          </button>
          <div className="hidden sm:block text-left">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#D5B36A]">Tuning</p>
            <p className="text-xs text-[#E9DDC9]/80">Step station</p>
          </div>
        </div>

        {/* Center Hardware Transport Buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onPrevStory}
            disabled={totalStories === 0 || storyIndex === 0}
            aria-label="Previous story"
            className="w-11 h-11 rounded-full bg-[#2C1B10]/85 border border-[#B89554]/55 text-[#FAF7F0] flex items-center justify-center hover:bg-[#3A2214] disabled:opacity-40 transition-colors"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!currentStory || audioState.isLoadingAudio}
            aria-label={audioState.isPlaying ? 'Pause briefing' : audioState.isPaused ? 'Resume briefing' : 'Play briefing'}
            className="w-14 h-14 rounded-full brass-button text-[#2C1B10] flex items-center justify-center border border-[#FAF7F0]/30 disabled:opacity-50 transition-transform"
          >
            {audioState.isLoadingAudio ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : audioState.isPlaying ? (
              <Pause className="w-6 h-6 fill-current" />
            ) : (
              <Play className="w-6 h-6 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextStory}
            disabled={totalStories === 0 || storyIndex >= totalStories - 1}
            aria-label="Next story"
            className="w-11 h-11 rounded-full bg-[#2C1B10]/85 border border-[#B89554]/55 text-[#FAF7F0] flex items-center justify-center hover:bg-[#3A2214] disabled:opacity-40 transition-colors"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onSpeedCycle}
            title="Playback speed"
            className="min-h-[40px] px-3 rounded-full bg-[#2C1B10]/85 border border-[#B89554]/45 text-xs font-mono tabular-nums text-[#E9DDC9] hover:border-[#D5B36A] transition-colors"
          >
            {audioState.playbackSpeed}x
          </button>

          <button
            type="button"
            onClick={onToggleTranscript}
            aria-pressed={showTranscript}
            title="Toggle transcript"
            className={`min-h-[40px] px-3 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showTranscript
                ? 'bg-[#D5B36A] text-[#2C1B10] border-[#D5B36A]'
                : 'bg-[#2C1B10]/85 text-[#E9DDC9] border-[#B89554]/45 hover:border-[#D5B36A]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Transcript</span>
          </button>
        </div>

        {/* Right Rotary Volume Knob */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#D5B36A]">Volume</p>
            <p className="text-xs text-[#E9DDC9]/80 font-mono tabular-nums">
              {Math.round(audioState.volume * 100)}%
            </p>
          </div>
          <button
            type="button"
            onClick={handleVolumeStep}
            title="Adjust radio volume"
            aria-label="Adjust radio volume"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full brass-knob border-2 border-[#2C1B10] flex items-center justify-center transition-transform hover:scale-[1.03]"
          >
            <div
              style={{ transform: `rotate(${volumeRotation}deg)` }}
              className="w-full h-full flex items-start justify-center pt-1.5 transition-transform duration-300"
            >
              <span className="w-1 h-3 rounded-full bg-[#2C1B10]" />
            </div>
          </button>
          <Volume2 className="w-4 h-4 text-[#D5B36A] sm:hidden" />
        </div>
      </div>
    </div>
  );
}
