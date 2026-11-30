import { useState } from 'react';
import {
  Compass,
  ExternalLink,
  Loader2,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import type {
  Briefing,
  NewsStory,
  PerspectiveAnalysis,
  PerspectiveLens,
} from '../types/news.ts';
import { VoiceInputBar } from './VoiceInputBar.tsx';

interface PerspectiveDialViewProps {
  briefing: Briefing | null;
  storyIndex: number;
  language: string;
  onSelectStory: (index: number) => void;
  activeLens: PerspectiveLens;
  analysis: PerspectiveAnalysis | null;
  isAnalysing: boolean;
  error?: string | null;
  onAnalysePerspective: (
    story: NewsStory,
    lens: PerspectiveLens,
    customQuestion?: string
  ) => Promise<void>;
  onSpeakText: (text: string) => void;
  onGenerateBriefing: () => void;
}

const LENSES: Array<{
  lens: PerspectiveLens;
  short: string;
  angleDeg: number;
}> = [
  { lens: 'Economic impact', short: 'Economic', angleDeg: 0 },
  { lens: 'Social impact', short: 'Social', angleDeg: 51 },
  { lens: 'Student perspective', short: 'Student', angleDeg: 103 },
  { lens: 'Technology perspective', short: 'Technology', angleDeg: 154 },
  { lens: 'Environmental perspective', short: 'Environment', angleDeg: 206 },
  { lens: 'International implications', short: 'International', angleDeg: 257 },
  { lens: 'Alternative viewpoints', short: 'Alternative', angleDeg: 309 },
];

export function PerspectiveDialView({
  briefing,
  storyIndex,
  language,
  onSelectStory,
  activeLens,
  analysis,
  isAnalysing,
  error,
  onAnalysePerspective,
  onSpeakText,
  onGenerateBriefing,
}: PerspectiveDialViewProps) {
  const [customQuestion, setCustomQuestion] = useState('');

  if (!briefing || briefing.stories.length === 0) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12 pb-28">
        <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#302D29]">Perspective Dial</h1>
          <p className="font-serif text-base text-[#55514B]">
            Tune into a briefing first to rotate any story across seven analytical lenses.
          </p>
          <button
            type="button"
            onClick={onGenerateBriefing}
            className="brass-button text-[#2C1B10] font-semibold text-sm px-6 py-3 rounded-lg"
          >
            Start Today&apos;s Briefing
          </button>
        </div>
      </section>
    );
  }

  const stories = briefing.stories;
  const currentStory = stories[storyIndex] ?? stories[0];
  const currentLensConfig = LENSES.find((l) => l.lens === activeLens) ?? LENSES[0];

  const handleSelectLens = (lens: PerspectiveLens) => {
    onAnalysePerspective(currentStory, lens, customQuestion.trim() || undefined);
  };

  const handleAskCustom = (q?: string) => {
    const query = (q ?? customQuestion).trim();
    if (!query) return;
    if (!q) setCustomQuestion('');
    onAnalysePerspective(currentStory, activeLens, query);
  };

  return (
    <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#C8AD88]/50 pb-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#8A847A]">
            Analytical Lens Tuner · Facts Unchanged
          </p>
          <h1 className="font-display text-3xl font-bold text-[#302D29] mt-0.5">
            The Perspective Dial
          </h1>
        </div>

        <select
          aria-label="Select story to inspect"
          value={storyIndex}
          onChange={(e) => {
            const nextIdx = Number(e.target.value);
            onSelectStory(nextIdx);
            const nextStory = stories[nextIdx];
            if (nextStory) onAnalysePerspective(nextStory, activeLens);
          }}
          className="w-full md:w-80 px-3 py-2 rounded-lg bg-[#FAF7F0] border border-[#C8AD88] text-xs font-medium text-[#302D29] focus:outline-none focus:ring-2 focus:ring-[#B89554]"
        >
          {stories.map((s, idx) => (
            <option key={s.id} value={idx}>
              {idx + 1}. {s.title.slice(0, 62)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Rotary Brass Dial */}
        <div className="lg:col-span-5 bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="relative w-56 h-56 sm:w-72 sm:h-72 mx-auto select-none">
            <div className="absolute inset-0 rounded-full wood-cabinet border-4 border-[#B89554]/70 shadow-xl flex items-center justify-center">
              <div className="w-[82%] h-[82%] rounded-full radio-glass-dial border border-[#D5B36A]/45 relative flex items-center justify-center">
                <div
                  style={{ transform: `rotate(${currentLensConfig.angleDeg}deg)` }}
                  className="absolute inset-4 transition-transform duration-500 ease-out pointer-events-none"
                >
                  <div className="w-1 h-1/2 mx-auto bg-gradient-to-t from-transparent via-[#D5B36A] to-[#FAF7F0] rounded-full" />
                </div>

                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full brass-knob border-2 border-[#2C1B10] flex flex-col items-center justify-center text-center z-10 p-1">
                  <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-[#2C1B10]" />
                  <span className="text-[9px] font-mono font-bold uppercase text-[#2C1B10] mt-0.5">
                    {currentLensConfig.short}
                  </span>
                </div>
              </div>
            </div>

            {LENSES.map((item) => {
              const rad = ((item.angleDeg - 90) * Math.PI) / 180;
              const radiusPct = 46;
              const left = 50 + radiusPct * Math.cos(rad);
              const top = 50 + radiusPct * Math.sin(rad);
              const isActive = item.lens === activeLens;

              return (
                <button
                  key={item.lens}
                  type="button"
                  onClick={() => handleSelectLens(item.lens)}
                  style={{ left: `${left}%`, top: `${top}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 sm:px-2.5 py-1 rounded text-[10px] sm:text-[11px] font-semibold border whitespace-nowrap z-20 transition-colors ${
                    isActive
                      ? 'bg-[#D5B36A] text-[#2C1B10] border-[#2C1B10] shadow-md'
                      : 'bg-[#FAF7F0] text-[#302D29] border-[#B89554]/70 hover:bg-[#E9DDC9]'
                  }`}
                >
                  {item.short}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5 pt-2 border-t border-[#C8AD88]/35">
            {LENSES.map((item) => {
              const isActive = item.lens === activeLens;
              return (
                <button
                  key={item.lens}
                  type="button"
                  onClick={() => handleSelectLens(item.lens)}
                  disabled={isAnalysing}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-left text-xs font-medium flex items-center justify-between border transition-colors ${
                    isActive
                      ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                      : 'bg-[#F2E9D9]/55 text-[#55514B] border-[#C8AD88]/45 hover:bg-[#E9DDC9]'
                  }`}
                >
                  <span>{item.lens}</span>
                  <span className="font-mono text-[10px]">{isActive ? 'ON' : ''}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Lens Explanation + Voice Input Bar */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl p-5 space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#302D29]">
              {currentStory.title}
            </h2>

            <VoiceInputBar
              language={language}
              disabled={isAnalysing}
              label="Ask Perspective by Voice"
              onDictated={(spoken) => {
                setCustomQuestion(spoken);
                handleAskCustom(spoken);
              }}
            />

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskCustom();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder="Ask e.g. 'What does this mean for students in India?'"
                maxLength={350}
                className="flex-1 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#F2E9D9]/65 border border-[#C8AD88] text-sm text-[#302D29] placeholder:text-[#8A847A] focus:outline-none focus:ring-2 focus:ring-[#B89554]"
              />
              <button
                type="submit"
                disabled={!customQuestion.trim() || isAnalysing}
                className="min-h-[42px] px-4 py-2 rounded-lg wood-grain-dark text-[#FAF7F0] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 text-[#D5B36A]" />
                <span>Analyse</span>
              </button>
            </form>
          </div>

          <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl p-5 sm:p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-[#8A2E20]/10 border border-[#8A2E20]/35 text-xs text-[#8A2E20]">
                {error}
              </div>
            )}
            {isAnalysing ? (
              <div className="py-10 flex flex-col items-center gap-3 text-center">
                <Loader2 className="w-6 h-6 text-[#B89554] animate-spin" />
                <p className="font-serif text-sm text-[#55514B]">
                  Tuning {activeLens.toLowerCase()} lens...
                </p>
              </div>
            ) : analysis && analysis.storyId === currentStory.id ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8AD88]/35 pb-3">
                  <div>
                    <p className="text-xs font-mono uppercase tracking-wider text-[#B89554] font-bold">
                      {analysis.lens}
                    </p>
                    {analysis.question && (
                      <p className="text-xs text-[#55514B] italic mt-0.5">“{analysis.question}”</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeakText(analysis.explanation)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg brass-button text-[#2C1B10] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Listen</span>
                  </button>
                </div>

                <p className="font-serif text-base sm:text-lg text-[#302D29] leading-relaxed">
                  {analysis.explanation}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#C8AD88]/35">
                  <div className="p-3.5 rounded-lg bg-[#F2E9D9]/65 border border-[#C8AD88]/40 space-y-1.5">
                    <p className="text-xs font-bold text-[#302D29] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#B89554]" />
                      <span>Confirmed Facts</span>
                    </p>
                    <ul className="text-xs text-[#55514B] space-y-1 list-disc pl-4">
                      {analysis.confirmedFacts.map((fact, idx) => (
                        <li key={idx}>{fact}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-lg bg-[#F2E9D9]/65 border border-[#C8AD88]/40 space-y-1.5">
                    <p className="text-xs font-bold text-[#302D29]">Uncertainties</p>
                    <ul className="text-xs text-[#55514B] space-y-1 list-disc pl-4">
                      {analysis.uncertainties.map((u, idx) => (
                        <li key={idx}>{u}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {analysis.sources.length > 0 && (
                  <div className="pt-2 border-t border-[#C8AD88]/35 flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-[#8A847A]">Sources:</span>
                    {analysis.sources.slice(0, 3).map((src, idx) => (
                      <a
                        key={idx}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#302D29] hover:text-[#B89554] underline underline-offset-2 inline-flex items-center gap-1 max-w-[180px] truncate"
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="py-6 text-center">
                <button
                  type="button"
                  onClick={() => handleSelectLens(activeLens)}
                  className="brass-button text-[#2C1B10] text-xs font-semibold px-5 py-2.5 rounded-lg"
                >
                  Load {activeLens}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
