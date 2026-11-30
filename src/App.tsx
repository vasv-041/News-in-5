import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AssistantView } from './components/AssistantView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { MobileApkView } from './components/MobileApkView.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { PersonalisationStudio } from './components/PersonalisationStudio.tsx';
import { PerspectiveDialView } from './components/PerspectiveDialView.tsx';
import { SavedHistoryView } from './components/SavedHistoryView.tsx';
import { TopNav } from './components/TopNav.tsx';
import { WelcomeView } from './components/WelcomeView.tsx';
import { useRadioAudio } from './hooks/useRadioAudio.ts';
import { safeFetchJson } from './lib/safeFetchJson.ts';
import type {
  AppSection,
  AppSettings,
  Briefing,
  ConversationMessage,
  ListeningHistoryItem,
  NewsStory,
  PerspectiveAnalysis,
  PerspectiveLens,
  PresentationStyle,
  SavedBookmark,
  UserProfile,
} from './types/news.ts';

const INITIAL_PROFILE: UserProfile = {
  name: 'Listener',
  interests: ['India', 'Technology', 'AI', 'Business', 'World'],
  customInterest: '',
  language: 'English',
  customLanguage: '',
  presentationStyle: 'Conversational',
  newsDepth: 'Short explanations',
  durationMinutes: 5,
  styleSampleText: '',
  onboardingCompleted: false,
  updatedAt: new Date().toISOString(),
};

const INITIAL_SETTINGS: AppSettings = {
  autoPlayNext: true,
  voiceNarrationMode: 'elevenlabs',
  playbackSpeed: 1,
  voiceNotifications: true,
};

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('welcome');
  const [profile, setProfile] = useState<UserProfile>(INITIAL_PROFILE);
  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);
  const [hasElevenLabsKey, setHasElevenLabsKey] = useState<boolean>(false);

  const [briefing, setBriefing] = useState<Briefing | null>(null);
  const [storyIndex, setStoryIndex] = useState<number>(0);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);
  const [history, setHistory] = useState<ListeningHistoryItem[]>([]);
  const [conversations, setConversations] = useState<ConversationMessage[]>([]);

  const [isLoadingState, setIsLoadingState] = useState<boolean>(true);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState<boolean>(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const [isAuditioning, setIsAuditioning] = useState<boolean>(false);
  const [auditionText, setAuditionText] = useState<string | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);

  const [isSendingMessage, setIsSendingMessage] = useState<boolean>(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const [prefilledQuestion, setPrefilledQuestion] = useState<string | null>(null);
  const [interruptedStoryIndex, setInterruptedStoryIndex] = useState<number | null>(null);

  const [activeLens, setActiveLens] = useState<PerspectiveLens>('Economic impact');
  const [perspectiveAnalysis, setPerspectiveAnalysis] = useState<PerspectiveAnalysis | null>(null);
  const [isAnalysingPerspective, setIsAnalysingPerspective] = useState<boolean>(false);
  const [perspectiveError, setPerspectiveError] = useState<string | null>(null);

  const {
    audioState,
    playScript,
    pause,
    resume,
    stop,
    setVolume,
    setPlaybackSpeed,
    seekPercent,
  } = useRadioAudio();

  const briefingRef = useRef<Briefing | null>(null);
  briefingRef.current = briefing;
  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;
  const profileRef = useRef<UserProfile>(profile);
  profileRef.current = profile;

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await safeFetchJson<{
          profile?: UserProfile;
          bookmarks?: SavedBookmark[];
          history?: ListeningHistoryItem[];
          conversations?: ConversationMessage[];
          settings?: AppSettings;
          hasGeminiKey?: boolean;
          hasElevenLabsKey?: boolean;
        }>('/api/state');
        if (!mounted) return;
        if (data.profile) {
          setProfile(data.profile);
          if (data.profile.onboardingCompleted) {
            setActiveSection('dashboard');
          }
        }
        if (Array.isArray(data.bookmarks)) setBookmarks(data.bookmarks);
        if (Array.isArray(data.history)) setHistory(data.history);
        if (Array.isArray(data.conversations)) setConversations(data.conversations);
        if (data.settings) {
          setSettings(data.settings);
          setPlaybackSpeed(data.settings.playbackSpeed);
        }
        if (typeof data.hasElevenLabsKey === 'boolean') {
          setHasElevenLabsKey(data.hasElevenLabsKey);
        }
      } catch {
        // Keep clean defaults
      } finally {
        if (mounted) setIsLoadingState(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [setPlaybackSpeed]);

  const effectiveLanguage = useMemo(() => {
    return profile.language === 'Other' && profile.customLanguage
      ? profile.customLanguage
      : profile.language;
  }, [profile]);

  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.story.id)),
    [bookmarks]
  );

  const playStoryAtIndex = useCallback(
    (idx: number, targetBriefing?: Briefing | null) => {
      const b = targetBriefing ?? briefingRef.current;
      if (!b || !b.stories[idx]) return;

      const story = b.stories[idx];
      setStoryIndex(idx);

      const scriptToSpeak =
        idx === 0 && b.introScript
          ? `${b.introScript} ... ${story.presenterScript}`
          : story.presenterScript;

      playScript({
        text: scriptToSpeak,
        estimatedSeconds: story.estimatedSeconds,
        presentationStyle: b.presentationStyle,
        language: b.language,
        preferredEngine: settingsRef.current.voiceNarrationMode,
        onEnded: () => {
          const latestBriefing = briefingRef.current;
          if (
            settingsRef.current.autoPlayNext &&
            latestBriefing &&
            idx + 1 < latestBriefing.stories.length
          ) {
            playStoryAtIndex(idx + 1, latestBriefing);
          }
        },
      });
    },
    [playScript]
  );

  const handleGenerateBriefing = useCallback(
    async (options?: {
      overrideDuration?: number;
      excludeCategories?: string[];
      focusTopic?: string;
      overrideProfile?: UserProfile;
      autoPlay?: boolean;
    }) => {
      const baseProfile = options?.overrideProfile ?? profileRef.current;
      const effectiveProfile: UserProfile = options?.overrideDuration
        ? { ...baseProfile, durationMinutes: options.overrideDuration }
        : baseProfile;

      if (options?.overrideDuration) {
        setProfile(effectiveProfile);
      }

      stop();
      setIsGeneratingBriefing(true);
      setBriefingError(null);
      setInterruptedStoryIndex(null);

      try {
        const data = await safeFetchJson<{
          briefing?: Briefing;
          profile?: UserProfile;
          history?: ListeningHistoryItem[];
          error?: string;
        }>('/api/briefing/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profile: effectiveProfile,
            excludeCategories: options?.excludeCategories ?? [],
            focusTopic: options?.focusTopic,
          }),
        });

        if (!data.briefing) {
          throw new Error(data.error || 'Could not generate briefing.');
        }

        setBriefing(data.briefing);
        setStoryIndex(0);
        setPerspectiveAnalysis(null);
        if (data.profile) setProfile(data.profile);
        if (Array.isArray(data.history)) setHistory(data.history);

        if (options?.autoPlay !== false && data.briefing.stories.length > 0) {
          playStoryAtIndex(0, data.briefing);
        }
      } catch (err) {
        setBriefingError(
          err instanceof Error ? err.message : 'Unable to fetch today’s briefing.'
        );
      } finally {
        setIsGeneratingBriefing(false);
      }
    },
    [playStoryAtIndex, stop]
  );

  const autoFetchedRef = useRef(false);
  useEffect(() => {
    if (
      !isLoadingState &&
      activeSection === 'dashboard' &&
      !briefing &&
      !isGeneratingBriefing &&
      !autoFetchedRef.current
    ) {
      autoFetchedRef.current = true;
      handleGenerateBriefing({ autoPlay: false });
    }
  }, [activeSection, briefing, handleGenerateBriefing, isGeneratingBriefing, isLoadingState]);

  const handleSaveProfile = async (nextProfile: UserProfile) => {
    setIsSavingProfile(true);
    setStudioError(null);
    try {
      const data = await safeFetchJson<{ profile?: UserProfile; error?: string }>('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextProfile),
      });
      if (!data.profile) {
        throw new Error(data.error || 'Failed to save preferences.');
      }
      setProfile(data.profile);
      setActiveSection('dashboard');
      await handleGenerateBriefing({ overrideProfile: data.profile, autoPlay: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save preferences.';
      setStudioError(msg);
      setBriefingError(msg);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAuditionStyle = async (style: PresentationStyle, lang: string) => {
    setIsAuditioning(true);
    setStudioError(null);
    try {
      const data = await safeFetchJson<{
        script?: string;
        audioBase64?: string | null;
        mimeType?: string | null;
        error?: string;
      }>('/api/profile/audition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presentationStyle: style, language: lang }),
      });
      if (data.script) {
        setAuditionText(data.script);
      }
      if (data.audioBase64) {
        const audio = new Audio(`data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`);
        audio.volume = audioState.volume;
        await audio.play().catch(() => {});
      }
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'ElevenLabs audition failed.');
    } finally {
      setIsAuditioning(false);
    }
  };

  const handleTogglePlay = () => {
    if (!briefing || briefing.stories.length === 0) {
      handleGenerateBriefing({ autoPlay: true });
      return;
    }
    if (audioState.isPlaying) {
      pause();
    } else if (audioState.isPaused) {
      resume();
    } else {
      playStoryAtIndex(storyIndex);
    }
  };

  const handleSelectStory = (idx: number, autoPlay = false) => {
    if (!briefing || !briefing.stories[idx]) return;
    setStoryIndex(idx);
    if (autoPlay) {
      playStoryAtIndex(idx);
    } else {
      stop();
    }
  };

  const handlePrevStory = () => {
    if (storyIndex > 0) {
      playStoryAtIndex(storyIndex - 1);
    }
  };

  const handleNextStory = () => {
    if (briefing && storyIndex + 1 < briefing.stories.length) {
      playStoryAtIndex(storyIndex + 1);
    }
  };

  const handleSpeedCycle = async () => {
    const order: Array<0.9 | 1 | 1.15 | 1.25> = [0.9, 1, 1.15, 1.25];
    const nextSpeed = order[(order.indexOf(audioState.playbackSpeed) + 1) % order.length];
    setPlaybackSpeed(nextSpeed);
    const nextSettings = { ...settings, playbackSpeed: nextSpeed };
    setSettings(nextSettings);
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextSettings),
    }).catch(() => {});
  };

  const handleSendAssistantQuestion = async (question: string) => {
    setIsSendingMessage(true);
    setAssistantError(null);
    try {
      const currentStory = briefing?.stories[storyIndex] ?? null;
      const data = await safeFetchJson<{
        assistantMessage?: ConversationMessage;
        conversations?: ConversationMessage[];
        detectedCommand?: {
          type: 'set_duration' | 'skip_topic' | 'go_deeper' | 'simpler_explanation';
          durationMinutes?: number;
          topicToSkip?: string;
        } | null;
      }>('/api/assistant/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          profile,
          activeBriefing: briefing,
          activeStory: currentStory,
        }),
      });

      if (Array.isArray(data.conversations)) {
        setConversations(data.conversations);
      }

      if (data.assistantMessage?.content) {
        playScript({
          text: data.assistantMessage.content,
          presentationStyle: profile.presentationStyle,
          language: effectiveLanguage,
          preferredEngine: settings.voiceNarrationMode,
        });
      }

      if (data.detectedCommand) {
        if (
          data.detectedCommand.type === 'set_duration' &&
          data.detectedCommand.durationMinutes
        ) {
          handleGenerateBriefing({
            overrideDuration: data.detectedCommand.durationMinutes,
            autoPlay: false,
          });
        } else if (
          data.detectedCommand.type === 'skip_topic' &&
          data.detectedCommand.topicToSkip
        ) {
          handleGenerateBriefing({
            excludeCategories: [data.detectedCommand.topicToSkip],
            autoPlay: false,
          });
        }
      }
    } catch (err) {
      setAssistantError(
        err instanceof Error ? err.message : 'Could not reach the conversational studio.'
      );
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleAskVoiceDirect = (question: string) => {
    if (audioState.isPlaying || audioState.isPaused) {
      pause();
      setInterruptedStoryIndex(storyIndex);
    } else if (briefing && briefing.stories[storyIndex]) {
      setInterruptedStoryIndex(storyIndex);
    }
    setActiveSection('assistant');
    handleSendAssistantQuestion(question);
  };

  const handleResumeBriefing = () => {
    const resumeIdx = interruptedStoryIndex ?? storyIndex;
    setInterruptedStoryIndex(null);
    setActiveSection('dashboard');
    if (audioState.isPaused && resumeIdx === storyIndex) {
      resume();
    } else {
      playStoryAtIndex(resumeIdx);
    }
  };

  const handleAnalysePerspective = useCallback(
    async (story: NewsStory, lens: PerspectiveLens, customQuestion?: string) => {
      setActiveLens(lens);
      setIsAnalysingPerspective(true);
      setPerspectiveError(null);
      try {
        const data = await safeFetchJson<{ analysis?: PerspectiveAnalysis }>('/api/perspective', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            story,
            lens,
            customQuestion,
            profile,
          }),
        });
        if (data.analysis) {
          setPerspectiveAnalysis(data.analysis);
        }
      } catch (err) {
        setPerspectiveError(
          err instanceof Error ? err.message : 'Unable to load perspective analysis.'
        );
      } finally {
        setIsAnalysingPerspective(false);
      }
    },
    [profile]
  );

  const handleOpenPerspectiveDial = (targetStory?: NewsStory) => {
    const story = targetStory ?? briefing?.stories[storyIndex];
    if (targetStory && briefing) {
      const idx = briefing.stories.findIndex((s) => s.id === targetStory.id);
      if (idx !== -1) setStoryIndex(idx);
    }
    setActiveSection('perspective');
    if (story && (!perspectiveAnalysis || perspectiveAnalysis.storyId !== story.id)) {
      handleAnalysePerspective(story, activeLens);
    }
  };

  const handleToggleBookmark = async (story: NewsStory) => {
    try {
      const data = await safeFetchJson<{ bookmarks?: SavedBookmark[] }>('/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ story }),
      });
      if (Array.isArray(data.bookmarks)) {
        setBookmarks(data.bookmarks);
      }
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Could not update bookmark.');
    }
  };

  const handleRemoveBookmark = async (id: string) => {
    try {
      const data = await safeFetchJson<{ bookmarks?: SavedBookmark[] }>(
        `/api/bookmarks/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (Array.isArray(data.bookmarks)) {
        setBookmarks(data.bookmarks);
      }
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Could not remove bookmark.');
    }
  };

  const handlePlayBookmarkedStory = (story: NewsStory) => {
    const existingIdx = briefing?.stories.findIndex((s) => s.id === story.id) ?? -1;
    if (existingIdx !== -1 && briefing) {
      setActiveSection('dashboard');
      playStoryAtIndex(existingIdx, briefing);
      return;
    }

    const customBriefing: Briefing = {
      id: `saved-${Date.now()}`,
      title: 'Saved Story Replay',
      greeting: 'Saved Archive',
      generatedAt: new Date().toISOString(),
      durationMinutes: 2,
      totalSeconds: story.estimatedSeconds,
      language: effectiveLanguage,
      presentationStyle: profile.presentationStyle,
      introScript: '',
      outroScript: '',
      stories: [story],
      isDemo: Boolean(story.isDemo),
      trustReport: {
        attributionComplete: Boolean(story.sourceUrl),
        verifiedSourcesCount: story.sourceUrl ? 1 : 0,
        uncertaintyNotes: story.uncertainties,
        editorialChecks: ['Playing saved story from personal archive.'],
      },
      agentTrace: [],
    };
    setBriefing(customBriefing);
    setStoryIndex(0);
    setActiveSection('dashboard');
    playStoryAtIndex(0, customBriefing);
  };

  const handleUpdateSettings = async (next: AppSettings) => {
    setSettings(next);
    setPlaybackSpeed(next.playbackSpeed);
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    }).catch(() => {});
  };

  const handleResetAll = async () => {
    stop();
    try {
      const data = await safeFetchJson<{
        profile: UserProfile;
        bookmarks: SavedBookmark[];
        history: ListeningHistoryItem[];
        conversations: ConversationMessage[];
        settings: AppSettings;
      }>('/api/reset', { method: 'POST' });
      setProfile(data.profile);
      setBookmarks(data.bookmarks);
      setHistory(data.history);
      setConversations(data.conversations);
      setSettings(data.settings);
      setBriefing(null);
      setPerspectiveAnalysis(null);
      setStudioError(null);
      setActiveSection('welcome');
    } catch (err) {
      setStudioError(err instanceof Error ? err.message : 'Unable to reset station settings.');
    }
  };

  const handleSpeakText = (text: string) => {
    playScript({
      text,
      presentationStyle: profile.presentationStyle,
      language: effectiveLanguage,
      preferredEngine: settings.voiceNarrationMode,
    });
  };

  const currentStory = briefing?.stories[storyIndex] ?? null;
  const interruptedStoryTitle =
    interruptedStoryIndex !== null && briefing?.stories[interruptedStoryIndex]
      ? briefing.stories[interruptedStoryIndex].title
      : null;

  return (
    <div className="min-h-screen parchment-canvas parchment-grain flex flex-col overflow-x-hidden">
      <TopNav
        activeSection={activeSection}
        onNavigate={(sec) => setActiveSection(sec)}
        onStartBriefing={() => {
          setActiveSection('dashboard');
          handleGenerateBriefing({ autoPlay: true });
        }}
        isGenerating={isGeneratingBriefing}
        isPlaying={audioState.isPlaying}
        hasBriefing={Boolean(briefing)}
      />

      <main className="flex-1 relative z-10 w-full">
        {isLoadingState ? (
          <div className="max-w-4xl mx-auto px-6 py-20 text-center font-serif text-[#55514B]">
            Warming up your News in 5 station...
          </div>
        ) : (
          <>
            {activeSection === 'welcome' && (
              <WelcomeView
                onBeginOnboarding={() => setActiveSection('studio')}
                onSkipToRadio={() => setActiveSection('dashboard')}
              />
            )}

            {activeSection === 'studio' && (
              <PersonalisationStudio
                profile={profile}
                settings={settings}
                hasElevenLabsKey={hasElevenLabsKey}
                onSaveProfile={handleSaveProfile}
                onAuditionStyle={handleAuditionStyle}
                onUpdateSettings={handleUpdateSettings}
                onResetAll={handleResetAll}
                isSaving={isSavingProfile}
                isAuditioning={isAuditioning}
                auditionText={auditionText}
                error={studioError}
              />
            )}

            {activeSection === 'dashboard' && (
              <DashboardView
                profile={profile}
                briefing={briefing}
                storyIndex={storyIndex}
                audioState={audioState}
                isGenerating={isGeneratingBriefing}
                error={briefingError}
                bookmarkedIds={bookmarkedIds}
                onSelectStory={handleSelectStory}
                onTogglePlay={handleTogglePlay}
                onPrevStory={handlePrevStory}
                onNextStory={handleNextStory}
                onSeekPercent={seekPercent}
                onVolumeChange={setVolume}
                onSpeedCycle={handleSpeedCycle}
                onGenerateBriefing={(mins) =>
                  handleGenerateBriefing({ overrideDuration: mins, autoPlay: true })
                }
                onAskVoiceDirect={handleAskVoiceDirect}
                onOpenPerspectiveDial={() => handleOpenPerspectiveDial()}
                onToggleBookmark={handleToggleBookmark}
                onNavigate={(sec) => setActiveSection(sec)}
              />
            )}

            {activeSection === 'assistant' && (
              <AssistantView
                messages={conversations}
                activeStory={currentStory}
                interruptedStoryTitle={interruptedStoryTitle}
                isSending={isSendingMessage}
                error={assistantError || audioState.error}
                prefilledQuestion={prefilledQuestion}
                language={effectiveLanguage}
                onClearPrefill={() => setPrefilledQuestion(null)}
                onSendQuestion={handleSendAssistantQuestion}
                onSpeakText={handleSpeakText}
                onResumeBriefing={handleResumeBriefing}
              />
            )}

            {activeSection === 'perspective' && (
              <PerspectiveDialView
                briefing={briefing}
                storyIndex={storyIndex}
                language={effectiveLanguage}
                onSelectStory={(idx) => handleSelectStory(idx, false)}
                activeLens={activeLens}
                analysis={perspectiveAnalysis}
                isAnalysing={isAnalysingPerspective}
                error={perspectiveError || audioState.error}
                onAnalysePerspective={handleAnalysePerspective}
                onSpeakText={handleSpeakText}
                onGenerateBriefing={() => {
                  setActiveSection('dashboard');
                  handleGenerateBriefing({ autoPlay: true });
                }}
              />
            )}

            {activeSection === 'saved' && (
              <SavedHistoryView
                bookmarks={bookmarks}
                history={history}
                conversations={conversations}
                onRemoveBookmark={handleRemoveBookmark}
                onPlayBookmarkedStory={handlePlayBookmarkedStory}
                onOpenStoryPerspective={(s) => handleOpenPerspectiveDial(s)}
                onOpenAssistant={() => setActiveSection('assistant')}
              />
            )}

            {activeSection === 'download' && <MobileApkView />}
          </>
        )}
      </main>

      <MobileBottomNav
        activeSection={activeSection}
        onNavigate={(sec) => setActiveSection(sec)}
      />
    </div>
  );
}
