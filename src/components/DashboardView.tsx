import { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  Play,
  RefreshCw,
} from 'lucide-react';
import type { AudioPlaybackState } from '../hooks/useRadioAudio.ts';
import type { AppSection, Briefing, NewsStory, UserProfile } from '../types/news.ts';
import { FlowVoiceBar } from './FlowVoiceBar.tsx';
import { VintageRadioUnit } from './VintageRadioUnit.tsx';

interface DashboardViewProps {
  profile: UserProfile;
  briefing: Briefing | null;
  storyIndex: number;
  audioState: AudioPlaybackState;
  isGenerating: boolean;
  error: string | null;
  bookmarkedIds: Set<string>;
  onSelectStory: (index: number, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
  onPrevStory: () => void;
  onNextStory: () => void;
  onSeekPercent: (pct: number) => void;
  onVolumeChange: (vol: number) => void;
  onSpeedCycle: () => void;
  onGenerateBriefing: (overrideDuration?: number) => void;
  onAskFlowDirect: (question: string) => void;
  onOpenPerspectiveDial: () => void;
  onToggleBookmark: (story: NewsStory) => void;
  onNavigate: (section: AppSection) => void;
}

const DURATION_OPTIONS = [2, 5, 10, 15];

export function DashboardView({
  profile,
  briefing,
  storyIndex,
  audioState,
  isGenerating,
  error,
  bookmarkedIds,
  onSelectStory,
  onTogglePlay,
  onPrevStory,
  onNextStory,
  onSeekPercent,
  onVolumeChange,
  onSpeedCycle,
  onGenerateBriefing,
  onAskFlowDirect,
  onOpenPerspectiveDial,
  onToggleBookmark,
  onNavigate,
}: DashboardViewProps) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [showMoreContext, setShowMoreContext] = useState(false);

  const stories = briefing?.stories ?? [];
  const currentStory = stories[storyIndex] ?? null;
  const nextStory = stories[storyIndex + 1] ?? null;

  const greetingHour = new Date().getHours();
  const timeGreeting =
    greetingHour < 12 ? 'Good Morning' : greetingHour < 17 ? 'Good Afternoon' : 'Good Evening';
  const greetingText =
    profile.name && profile.name !== 'Listener'
      ? `${timeGreeting}, ${profile.name}`
      : timeGreeting;

  const formattedDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const effectiveLanguage =
    profile.language === 'Other' && profile.customLanguage
      ? profile.customLanguage
      : profile.language;

  return (
    <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 pb-28 md:pb-12 space-y-6">
      {/* Vintage Broadsheet Header */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-mono tracking-wider uppercase text-[#8A847A]">
              {formattedDate} · {effectiveLanguage} · {profile.presentationStyle}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#302D29] mt-1">
              {greetingText}
            </h1>
          </div>

          <p className="text-xs sm:text-sm text-[#55514B] italic">
            {profile.interests.slice(0, 5).join(' · ')}
            {profile.customInterest ? ` · ${profile.customInterest}` : ''}
          </p>
        </div>
        <div className="broadsheet-rule" />
      </div>

      {briefing?.isDemo && (
        <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#B89554]/65 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#55514B]">
            <strong className="text-[#302D29]">Sample Archive Active:</strong>{' '}
            {briefing.demoReason || 'Live news retrieval is unavailable right now.'}
          </p>
          <button
            type="button"
            onClick={() => onGenerateBriefing()}
            disabled={isGenerating}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#302D29] text-[#FAF7F0] hover:opacity-90 shrink-0"
          >
            Retry Live Search
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#8A2E20]/10 border border-[#8A2E20]/35 text-sm text-[#8A2E29]">
          {error}
        </div>
      )}

      {/* Main Responsive Broadcast Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center: Vintage Radio + Simple Interactive Controls + Active Dispatch */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          <VintageRadioUnit
            currentStory={currentStory}
            storyIndex={storyIndex}
            totalStories={stories.length}
            audioState={audioState}
            isGenerating={isGenerating}
            showTranscript={showTranscript}
            onTogglePlay={onTogglePlay}
            onPrevStory={onPrevStory}
            onNextStory={onNextStory}
            onSeekPercent={onSeekPercent}
            onVolumeChange={onVolumeChange}
            onSpeedCycle={onSpeedCycle}
            onToggleTranscript={() => setShowTranscript((v) => !v)}
          />

          {/* Compact Interactive Station Bar */}
          <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#55514B] mr-1">
                <Clock className="w-3.5 h-3.5 text-[#B89554]" />
                <span>Briefing:</span>
              </span>
              {DURATION_OPTIONS.map((mins) => {
                const active = (briefing?.durationMinutes ?? profile.durationMinutes) === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => onGenerateBriefing(mins)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-mono font-bold tabular-nums border transition-colors ${
                      active
                        ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                        : 'bg-[#F2E9D9]/70 text-[#55514B] border-[#C8AD88]/70 hover:bg-[#E9DDC9]'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onGenerateBriefing()}
                disabled={isGenerating}
                title="Refresh live stories"
                className="min-h-[38px] px-3 py-1 rounded-lg bg-[#F2E9D9] border border-[#C8AD88] text-xs font-semibold text-[#302D29] inline-flex items-center gap-1.5 hover:bg-[#E9DDC9] disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#B89554] ${isGenerating ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Direct Wispr Flow Voice Command right on the Radio */}
            <FlowVoiceBar
              language={effectiveLanguage}
              label="Ask Radio (Flow)"
              onDictated={(spoken) => onAskFlowDirect(spoken)}
            />
          </div>

          {/* Active Story Broadsheet Column */}
          {currentStory && (
            <article className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl p-5 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-xs font-mono text-[#8A847A]">
                    {currentStory.source} · {currentStory.publishedAt} · {currentStory.category}
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#302D29] leading-snug">
                    {currentStory.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleBookmark(currentStory)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                    bookmarkedIds.has(currentStory.id)
                      ? 'bg-[#302D29] text-[#D5B36A] border-[#302D29]'
                      : 'bg-[#F2E9D9]/65 text-[#55514B] border-[#C8AD88]/70 hover:bg-[#E9DDC9]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{bookmarkedIds.has(currentStory.id) ? 'Saved' : 'Save'}</span>
                </button>
              </div>

              <p className="font-serif text-sm sm:text-[15px] text-[#302D29] leading-relaxed">
                {currentStory.summary}
              </p>

              <p className="font-serif text-xs sm:text-sm text-[#55514B] leading-relaxed italic border-y border-[#C8AD88]/40 py-2.5">
                Why it matters: {currentStory.whyItMatters}
              </p>

              {/* Expandable Background, Confirmed vs Uncertain, & Transcript */}
              <button
                type="button"
                onClick={() => setShowMoreContext((v) => !v)}
                className="text-xs font-semibold text-[#55514B] hover:text-[#302D29] inline-flex items-center gap-1.5"
              >
                <span>{showMoreContext ? 'Hide Background & Verification' : 'Read Background & Verification'}</span>
                {showMoreContext ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {(showMoreContext || showTranscript) && (
                <div className="space-y-4 pt-2 border-t border-[#C8AD88]/35 text-sm">
                  {showMoreContext && (
                    <>
                      <p className="font-serif text-[#55514B] leading-relaxed">
                        {currentStory.background}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-mono uppercase tracking-wider text-[#302D29] font-bold mb-1">
                            Confirmed Facts
                          </p>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-[#55514B]">
                            {currentStory.confirmedFacts.map((f, i) => (
                              <li key={i}>{f}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="text-xs font-mono uppercase tracking-wider text-[#8A847A] font-bold mb-1">
                            Developing / Uncertain
                          </p>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-[#55514B]">
                            {currentStory.uncertainties.map((u, i) => (
                              <li key={i}>{u}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </>
                  )}

                  {showTranscript && (
                    <div className="p-4 rounded-lg bg-[#E9DDC9]/45 border border-[#C8AD88]/50 font-serif text-sm text-[#55514B] leading-relaxed">
                      <p className="text-xs font-mono uppercase tracking-wider text-[#8A847A] mb-1.5">
                        Spoken Script
                      </p>
                      {currentStory.presenterScript}
                    </div>
                  )}
                </div>
              )}

              {/* Simple Bottom Action Row */}
              <div className="pt-3 border-t border-[#C8AD88]/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenPerspectiveDial}
                    className="min-h-[40px] px-4 py-2 rounded-lg wood-grain-dark text-[#FAF7F0] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#D5B36A]" />
                    <span>Explore on Perspective Dial</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('assistant')}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F2E9D9] border border-[#C8AD88] text-xs font-semibold text-[#302D29] hover:bg-[#E9DDC9]"
                  >
                    Open Ask Radio
                  </button>
                </div>

                {currentStory.sourceUrl && (
                  <a
                    href={currentStory.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[#55514B] hover:text-[#302D29] inline-flex items-center gap-1 underline underline-offset-4"
                  >
                    <span>Original Source</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </article>
          )}
        </div>

        {/* Right: Clean Today's Rundown + Up Next */}
        <aside className="lg:col-span-4 space-y-5 min-w-0">
          <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl p-5 space-y-4">
            <div className="flex items-baseline justify-between border-b border-[#C8AD88]/40 pb-3">
              <h2 className="font-display text-xl font-bold text-[#302D29]">
                Today&apos;s Rundown
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#8A847A]">
                {stories.length} {stories.length === 1 ? 'dispatch' : 'dispatches'}
              </span>
            </div>

            {stories.length === 0 ? (
              <div className="py-4 space-y-3">
                <p className="text-sm text-[#55514B]">
                  Press Start Briefing to tune today&apos;s verified dispatches.
                </p>
                <button
                  type="button"
                  onClick={() => onGenerateBriefing()}
                  className="brass-button text-[#2C1B10] text-xs font-semibold px-4 py-2 rounded-lg inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Briefing</span>
                </button>
              </div>
            ) : (
              <ol className="divide-y divide-[#C8AD88]/30">
                {stories.map((story, idx) => {
                  const isCurrent = idx === storyIndex;
                  return (
                    <li key={story.id} className="py-3 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onSelectStory(idx, true)}
                        className="w-full text-left group space-y-1 rounded focus-visible:outline-2 focus-visible:outline-[#B89554]"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#8A847A] tabular-nums">
                          <span className={isCurrent ? 'text-[#B89554] font-bold' : ''}>
                            {isCurrent ? 'ON AIR · ' : `0${idx + 1} · `}
                            {story.frequencyLabel}
                          </span>
                          <span>{Math.max(1, Math.round(story.estimatedSeconds / 60))} min</span>
                        </div>
                        <p
                          className={`text-sm leading-snug transition-colors ${
                            isCurrent
                              ? 'text-[#302D29] font-bold'
                              : 'text-[#55514B] group-hover:text-[#302D29]'
                          }`}
                        >
                          {story.title}
                        </p>
                        <p className="text-xs text-[#8A847A]">
                          {story.category} · {story.source}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {nextStory && (
            <div className="bg-[#E9DDC9]/75 border border-[#C8AD88]/60 rounded-xl p-5 space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[#8A847A] font-bold">
                Up Next · {nextStory.frequencyLabel}
              </p>
              <h3 className="font-display text-base font-bold text-[#302D29] leading-snug">
                {nextStory.title}
              </h3>
              <button
                type="button"
                onClick={onNextStory}
                className="text-xs font-semibold text-[#302D29] hover:text-[#B89554] pt-1"
              >
                Tune to next story →
              </button>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
