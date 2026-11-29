import { Loader2, Mic, Square } from 'lucide-react';
import { useVoiceInput } from '../hooks/useRadioAudio.ts';

interface FlowVoiceBarProps {
  language?: string;
  onDictated: (text: string) => void;
  disabled?: boolean;
  label?: string;
}

export function FlowVoiceBar({
  language = 'English',
  onDictated,
  disabled = false,
  label = 'Speak with Flow Voice',
}: FlowVoiceBarProps) {
  const { isRecording, isTranscribing, audioLevels, micError, startListening, stopListening } =
    useVoiceInput();

  const handleToggle = () => {
    if (isRecording) {
      stopListening();
    } else {
      startListening(onDictated, language);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleToggle}
          disabled={disabled || isTranscribing}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 border transition-colors ${
            isRecording
              ? 'bg-[#8A2E20] text-[#FAF7F0] border-[#8A2E20]'
              : 'brass-button text-[#2C1B10] border-[#302D29]/25'
          } disabled:opacity-60`}
        >
          {isTranscribing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isRecording ? (
            <Square className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
          <span>
            {isTranscribing
              ? 'Cleaning dictation...'
              : isRecording
                ? 'Tap to Finish'
                : label}
          </span>
        </button>

        {/* Live real microphone waveform shown ONLY while mic is actively recording */}
        {isRecording && (
          <div
            aria-label="Live microphone waveform"
            className="flex items-center gap-1 h-8 px-3 rounded-lg bg-[#2C1B10] border border-[#B89554]/50"
          >
            {audioLevels.map((lvl, idx) => (
              <span
                key={idx}
                style={{ height: `${Math.round(lvl * 22)}px` }}
                className="w-1 rounded-full bg-[#D5B36A] transition-all duration-75"
              />
            ))}
            <span className="ml-2 text-[11px] font-mono text-[#E9DDC9]">FLOW LIVE</span>
          </div>
        )}
      </div>

      {micError && <p className="text-xs text-[#8A2E20]">{micError}</p>}
    </div>
  );
}
