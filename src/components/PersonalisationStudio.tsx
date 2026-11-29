import { useState } from 'react';
import { Check, Trash2, Volume2 } from 'lucide-react';
import type { AppSettings, NewsDepth, PresentationStyle, UserProfile } from '../types/news.ts';
import { FlowVoiceBar } from './FlowVoiceBar.tsx';

interface PersonalisationStudioProps {
  profile: UserProfile;
  settings: AppSettings;
  hasGeminiKey: boolean;
  onSaveProfile: (next: UserProfile) => Promise<void>;
  onAuditionStyle: (style: PresentationStyle, language: string) => Promise<void>;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onResetAll: () => Promise<void>;
  isSaving: boolean;
  isAuditioning: boolean;
  auditionText: string | null;
}

const INTEREST_OPTIONS = [
  'India',
  'World',
  'Technology',
  'AI',
  'Business',
  'Startups',
  'Politics',
  'Economy',
  'Science',
  'Environment',
  'Education',
  'Entertainment',
  'Sports',
  'Health',
];

const LANGUAGES = ['English', 'Hindi', 'Kannada', 'Other'];

const PRESENTATION_STYLES: Array<{ value: PresentationStyle; desc: string }> = [
  { value: 'Friendly and casual', desc: 'Warm, relaxed morning chat' },
  { value: 'Professional', desc: 'Composed, crisp studio anchor' },
  { value: 'Conversational', desc: 'Natural back-and-forth tone' },
  { value: 'Storyteller', desc: 'Narrative arc with rich scene-setting' },
  { value: 'Journalistic', desc: 'Classic broadsheet broadcast rigour' },
  { value: 'Short and direct', desc: 'Zero filler, essential facts first' },
];

const NEWS_DEPTHS: Array<{ value: NewsDepth; desc: string }> = [
  { value: 'Headlines only', desc: 'Fast essential takeaways' },
  { value: 'Short explanations', desc: 'Summary plus why it matters' },
  { value: 'Detailed context', desc: 'Background, nuance & stakes' },
];

const DURATIONS = [2, 5, 10, 15];

export function PersonalisationStudio({
  profile,
  settings,
  hasGeminiKey,
  onSaveProfile,
  onAuditionStyle,
  onUpdateSettings,
  onResetAll,
  isSaving,
  isAuditioning,
  auditionText,
}: PersonalisationStudioProps) {
  const [name, setName] = useState(profile.name === 'Listener' ? '' : profile.name);
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [customInterest, setCustomInterest] = useState(profile.customInterest || '');
  const [language, setLanguage] = useState(profile.language || 'English');
  const [customLanguage, setCustomLanguage] = useState(profile.customLanguage || '');
  const [presentationStyle, setPresentationStyle] = useState<PresentationStyle>(
    profile.presentationStyle
  );
  const [newsDepth, setNewsDepth] = useState<NewsDepth>(profile.newsDepth);
  const [durationMinutes, setDurationMinutes] = useState<number>(profile.durationMinutes || 5);
  const [customDuration, setCustomDuration] = useState<string>(
    DURATIONS.includes(profile.durationMinutes) ? '' : String(profile.durationMinutes)
  );
  const [styleSampleText, setStyleSampleText] = useState(profile.styleSampleText || '');
  const [validationError, setValidationError] = useState<string | null>(null);

  const toggleInterest = (topic: string) => {
    setValidationError(null);
    setInterests((prev) =>
      prev.includes(topic) ? prev.filter((item) => item !== topic) : [...prev, topic]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (interests.length === 0 && !customInterest.trim()) {
      setValidationError('Select at least one interest or enter a custom topic.');
      return;
    }
    if (language === 'Other' && !customLanguage.trim()) {
      setValidationError('Please enter your preferred language.');
      return;
    }

    const effectiveDuration = customDuration.trim()
      ? Math.max(1, Math.min(30, Number(customDuration) || 5))
      : durationMinutes;

    setValidationError(null);
    await onSaveProfile({
      ...profile,
      name: name.trim() || 'Listener',
      interests,
      customInterest: customInterest.trim(),
      language,
      customLanguage: customLanguage.trim(),
      presentationStyle,
      newsDepth,
      durationMinutes: effectiveDuration,
      styleSampleText: styleSampleText.trim(),
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    });
  };

  const effectiveLangLabel =
    language === 'Other' && customLanguage.trim() ? customLanguage.trim() : language;

  return (
    <section className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 pb-28 md:pb-12 space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl shadow-[0_14px_34px_-18px_rgba(48,45,41,0.22)] overflow-hidden"
      >
        <div className="border-b border-[#C8AD88]/45 px-5 sm:px-8 py-5 bg-[#F2E9D9]/70 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8A847A]">
              Personalisation &amp; Station Settings
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#302D29] mt-0.5">
              Tune Your Daily Frequency
            </h1>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-7">
          {/* Listener Name */}
          <div className="space-y-1.5">
            <label htmlFor="listener-name" className="block font-display text-lg font-bold text-[#302D29]">
              Your Name
            </label>
            <input
              id="listener-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vasundhara"
              maxLength={40}
              className="w-full max-w-sm px-3.5 py-2.5 rounded-lg bg-[#F2E9D9]/65 border border-[#C8AD88] text-sm text-[#302D29] placeholder:text-[#8A847A] focus:outline-none focus:ring-2 focus:ring-[#B89554]"
            />
          </div>

          <div className="h-px bg-[#C8AD88]/35" />

          {/* Interests */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#302D29]">
              Your News Interests
            </h2>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((topic) => {
                const selected = interests.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleInterest(topic)}
                    aria-pressed={selected}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 border ${
                      selected
                        ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                        : 'bg-[#F2E9D9]/60 text-[#55514B] border-[#C8AD88]/70 hover:bg-[#E9DDC9]'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-[#D5B36A]" />}
                    <span>{topic}</span>
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={customInterest}
              onChange={(e) => setCustomInterest(e.target.value)}
              placeholder="Other beat (e.g. Space Exploration, Karnataka Policy)"
              maxLength={80}
              className="w-full max-w-md px-3.5 py-2 rounded-lg bg-[#F2E9D9]/55 border border-[#C8AD88]/80 text-xs sm:text-sm text-[#302D29] placeholder:text-[#8A847A] focus:outline-none focus:ring-2 focus:ring-[#B89554]"
            />
          </div>

          <div className="h-px bg-[#C8AD88]/35" />

          {/* Language & Duration */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[#302D29]">Language</h2>
              <div className="grid grid-cols-2 gap-2">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors ${
                      language === lang
                        ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                        : 'bg-[#F2E9D9]/60 text-[#55514B] border-[#C8AD88]/70 hover:bg-[#E9DDC9]'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              {language === 'Other' && (
                <input
                  type="text"
                  value={customLanguage}
                  onChange={(e) => setCustomLanguage(e.target.value)}
                  placeholder="Enter language (e.g. Tamil, Marathi)"
                  maxLength={32}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#F2E9D9]/65 border border-[#C8AD88] text-sm text-[#302D29]"
                />
              )}
            </div>

            <div className="space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[#302D29]">Available Time</h2>
              <div className="grid grid-cols-4 gap-2">
                {DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(mins);
                      setCustomDuration('');
                    }}
                    className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-mono font-bold tabular-nums border ${
                      !customDuration.trim() && durationMinutes === mins
                        ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                        : 'bg-[#F2E9D9]/60 text-[#55514B] border-[#C8AD88]/70 hover:bg-[#E9DDC9]'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                max={30}
                value={customDuration}
                onChange={(e) => setCustomDuration(e.target.value)}
                placeholder="Or custom mins (1–30)"
                className="w-44 px-3 py-1.5 rounded-lg bg-[#F2E9D9]/55 border border-[#C8AD88]/80 text-xs font-mono text-[#302D29]"
              />
            </div>
          </div>

          <div className="h-px bg-[#C8AD88]/35" />

          {/* Presenter Style & Audition */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#302D29]">Presenter Style</h2>
              <button
                type="button"
                onClick={() => onAuditionStyle(presentationStyle, effectiveLangLabel)}
                disabled={isAuditioning}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#B89554] bg-[#D5B36A]/25 hover:bg-[#D5B36A]/40 text-xs font-semibold text-[#302D29] inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4 text-[#B89554]" />
                <span>{isAuditioning ? 'Playing...' : `Audition ${presentationStyle}`}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PRESENTATION_STYLES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPresentationStyle(item.value)}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    presentationStyle === item.value
                      ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                      : 'bg-[#F2E9D9]/55 text-[#302D29] border-[#C8AD88]/70 hover:bg-[#E9DDC9]'
                  }`}
                >
                  <p className="text-xs sm:text-sm font-bold">{item.value}</p>
                  <p className={`text-[11px] mt-0.5 ${presentationStyle === item.value ? 'text-[#E9DDC9]/85' : 'text-[#8A847A]'}`}>
                    {item.desc}
                  </p>
                </button>
              ))}
            </div>

            {auditionText && (
              <div className="p-3.5 rounded-lg bg-[#F2E9D9] border border-[#B89554]/55 text-xs sm:text-sm font-serif italic text-[#302D29]">
                “{auditionText}”
              </div>
            )}
          </div>

          {/* News Depth */}
          <div className="space-y-2.5">
            <h2 className="font-display text-lg font-bold text-[#302D29]">News Depth</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {NEWS_DEPTHS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setNewsDepth(item.value)}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    newsDepth === item.value
                      ? 'bg-[#302D29] text-[#FAF7F0] border-[#302D29]'
                      : 'bg-[#F2E9D9]/55 text-[#302D29] border-[#C8AD88]/70 hover:bg-[#E9DDC9]'
                  }`}
                >
                  <p className="text-xs sm:text-sm font-bold">{item.value}</p>
                  <p className={`text-[11px] mt-0.5 ${newsDepth === item.value ? 'text-[#E9DDC9]/85' : 'text-[#8A847A]'}`}>
                    {item.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Communication Style Note via Wispr Flow */}
          <div className="space-y-2.5">
            <h2 className="font-display text-lg font-bold text-[#302D29]">
              How You Like News Explained (Optional)
            </h2>
            <FlowVoiceBar
              language={effectiveLangLabel}
              label="Dictate Style Note (Flow)"
              onDictated={(spoken) =>
                setStyleSampleText((prev) => (prev ? `${prev} ${spoken}` : spoken))
              }
            />
            <textarea
              rows={2}
              value={styleSampleText}
              onChange={(e) => setStyleSampleText(e.target.value)}
              placeholder="e.g. Explain tech updates with plain analogies and note what matters for students."
              maxLength={500}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F2E9D9]/65 border border-[#C8AD88] text-sm text-[#302D29] placeholder:text-[#8A847A] focus:outline-none focus:ring-2 focus:ring-[#B89554]"
            />
          </div>

          <div className="h-px bg-[#C8AD88]/35" />

          {/* Combined Playback Preferences */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#302D29]">
              Radio Playback Controls
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg bg-[#F2E9D9]/60 border border-[#C8AD88]/50 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#302D29]">Auto-Play Next Story</p>
                  <p className="text-[11px] text-[#8A847A]">Play stories sequentially</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoPlayNext}
                  onClick={() =>
                    onUpdateSettings({ ...settings, autoPlayNext: !settings.autoPlayNext })
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                    settings.autoPlayNext ? 'bg-[#302D29]' : 'bg-[#C8AD88]/60'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#FAF7F0] transition-transform ${
                      settings.autoPlayNext ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F2E9D9]/60 border border-[#C8AD88]/50 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#302D29]">Voice Output</p>
                  <p className="text-[11px] text-[#8A847A]">
                    {hasGeminiKey ? 'Studio or Browser speech' : 'Browser speech active'}
                  </p>
                </div>
                <div className="flex gap-1">
                  {(['gemini', 'browser'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, voiceNarrationMode: mode })}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                        settings.voiceNarrationMode === mode
                          ? 'bg-[#302D29] text-[#FAF7F0]'
                          : 'bg-[#FAF7F0] text-[#55514B]'
                      }`}
                    >
                      {mode === 'gemini' ? 'Studio' : 'Browser'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {validationError && (
            <p className="text-xs text-[#8A2E20] font-semibold">{validationError}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#C8AD88]/40">
            <button
              type="button"
              onClick={onResetAll}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#8A2E20]/45 text-xs font-semibold text-[#8A2E20] hover:bg-[#8A2E20]/10 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset All</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="brass-button text-[#2C1B10] font-semibold text-sm px-6 py-3 rounded-lg disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Save & Tune Briefing'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
