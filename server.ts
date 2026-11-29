import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  orchestrateBriefingGeneration,
  orchestrateConversationTurn,
  orchestratePerspectiveAnalysis,
} from './server/agents/orchestrator.ts';
import {
  getAuditionSampleScript,
  runPersonalisationAgent,
} from './server/agents/personalisationAgent.ts';
import {
  cleanDictationFlowText,
  runPresenterSpeechSynthesis,
  runWisprFlowDictation,
} from './server/agents/presenterAgent.ts';
import { buildAndroidApkSourceZip } from './server/apkKitBuilder.ts';
import { hasGeminiKey, sanitizeExternalUrl } from './server/geminiClient.ts';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, loadStore, saveStore } from './server/store.ts';
import type {
  AppSettings,
  Briefing,
  ConversationMessage,
  ListeningHistoryItem,
  NewsStory,
  PerspectiveLens,
  PresentationStyle,
  UserProfile,
} from './src/types/news.ts';

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use('/api/transcribe', express.json({ limit: '8mb' }));
  app.use('/api/flow-dictate', express.json({ limit: '8mb' }));
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      hasGeminiKey: hasGeminiKey(),
      timestamp: new Date().toISOString(),
    });
  });

  // Load persisted state
  app.get('/api/state', (_req, res) => {
    const state = loadStore();
    res.json({
      ...state,
      hasGeminiKey: hasGeminiKey(),
    });
  });

  // Save & validate user profile (Agent 1)
  app.post('/api/profile', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<UserProfile>;
      const result = await runPersonalisationAgent(body);
      const state = loadStore();
      const updated = saveStore({
        ...state,
        profile: result.profile,
      });
      res.json({
        profile: updated.profile,
        effectiveInterests: result.effectiveInterests,
        effectiveLanguage: result.effectiveLanguage,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save preferences.';
      res.status(400).json({ error: message });
    }
  });

  // Audition presenter style sample
  app.post('/api/profile/audition', async (req, res) => {
    try {
      const style = String(req.body?.presentationStyle || 'Conversational') as PresentationStyle;
      const language = String(req.body?.language || 'English');
      const script = getAuditionSampleScript(style, language);
      const audio = await runPresenterSpeechSynthesis({
        text: script,
        presentationStyle: style,
        language,
      });
      res.json({
        style,
        script,
        audioBase64: audio?.audioBase64 ?? null,
        mimeType: audio?.mimeType ?? null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate audition sample.';
      res.status(500).json({ error: message });
    }
  });

  // Generate personalised briefing (Master Orchestrator)
  app.post('/api/briefing/generate', async (req, res) => {
    try {
      const state = loadStore();
      const rawProfile = (req.body?.profile ?? state.profile) as Partial<UserProfile>;
      const excludeCategories = Array.isArray(req.body?.excludeCategories)
        ? req.body.excludeCategories.map((c: unknown) => String(c))
        : [];
      const focusTopic =
        typeof req.body?.focusTopic === 'string' ? req.body.focusTopic.trim().slice(0, 100) : undefined;

      const { briefing, normalizedProfile } = await orchestrateBriefingGeneration({
        rawProfile,
        excludeCategories,
        focusTopic,
      });

      const historyEntry: ListeningHistoryItem = {
        id: `hist-${Date.now()}`,
        briefingId: briefing.id,
        title: briefing.title,
        date: briefing.generatedAt,
        durationMinutes: briefing.durationMinutes,
        storyCount: briefing.stories.length,
        topics: normalizedProfile.interests.slice(0, 5),
        isDemo: briefing.isDemo,
      };

      const nextHistory = [historyEntry, ...state.history].slice(0, 25);
      saveStore({
        ...state,
        profile: normalizedProfile,
        history: nextHistory,
      });

      res.json({
        briefing,
        profile: normalizedProfile,
        history: nextHistory,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Briefing generation failed.';
      res.status(500).json({ error: message });
    }
  });

  // Synthesize natural speech for a briefing segment or assistant reply (Agent 4)
  app.post('/api/tts', async (req, res) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const presentationStyle = String(req.body?.presentationStyle || 'Conversational');
      const language = String(req.body?.language || 'English');
      if (!text) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      const audio = await runPresenterSpeechSynthesis({
        text,
        presentationStyle,
        language,
      });

      if (!audio) {
        res.json({ audioBase64: null, mimeType: null, fallbackToBrowserSpeech: true });
        return;
      }

      res.json({
        audioBase64: audio.audioBase64,
        mimeType: audio.mimeType,
        fallbackToBrowserSpeech: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Speech synthesis unavailable.';
      res.status(500).json({ error: message, fallbackToBrowserSpeech: true });
    }
  });

  // Wispr Flow Dictation & Auto-Edit Endpoint
  app.post('/api/flow-dictate', async (req, res) => {
    try {
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/wav';
      const language = typeof req.body?.language === 'string' ? req.body.language : 'English';
      if (!audioBase64 || audioBase64.length < 32) {
        res.status(400).json({ error: 'Audio recording payload is empty.' });
        return;
      }

      const result = await runWisprFlowDictation({
        audioBase64,
        mimeType,
        language,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Flow dictation failed.';
      res.status(500).json({ error: message });
    }
  });

  // Clean raw speech recognition text using Flow auto-edit rules
  app.post('/api/flow-clean', (req, res) => {
    const raw = typeof req.body?.text === 'string' ? req.body.text.slice(0, 2000) : '';
    const cleaned = cleanDictationFlowText(raw);
    res.json({ transcript: cleaned });
  });

  // Alias /api/transcribe to Flow dictation
  app.post('/api/transcribe', async (req, res) => {
    try {
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/wav';
      if (!audioBase64 || audioBase64.length < 32) {
        res.status(400).json({ error: 'Audio recording payload is empty.' });
        return;
      }
      const result = await runWisprFlowDictation({ audioBase64, mimeType });
      res.json({ transcript: result.transcript, engine: result.engine });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transcription failed.';
      res.status(500).json({ error: message });
    }
  });

  // Downloadable Android APK Wrapper Project Kit (.zip)
  app.get('/api/download/android-kit', (req, res) => {
    const forwardedProto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
    const resolvedAppUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${forwardedProto}://${host}`;

    const zipBuffer = buildAndroidApkSourceZip(resolvedAppUrl);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="NewsIn5-Android-APK-Kit.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  });

  // Conversational Assistant Q&A (Agent 5 + Agent 2 + Agent 6)
  app.post('/api/assistant/ask', async (req, res) => {
    try {
      const question =
        typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 600) : '';
      if (!question) {
        res.status(400).json({ error: 'Please enter or speak a question.' });
        return;
      }

      const state = loadStore();
      const profile = (req.body?.profile ?? state.profile) as UserProfile;
      const activeBriefing = (req.body?.activeBriefing ?? null) as Briefing | null;
      const activeStory = (req.body?.activeStory ?? null) as NewsStory | null;

      const userMsg: ConversationMessage = {
        id: `msg-${Date.now()}-u`,
        role: 'user',
        content: question,
        timestamp: new Date().toISOString(),
        storyId: activeStory?.id,
        storyTitle: activeStory?.title,
      };

      const result = await orchestrateConversationTurn({
        question,
        profile,
        activeBriefing,
        activeStory,
        history: state.conversations,
      });

      const assistantMsg: ConversationMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: result.answer,
        timestamp: new Date().toISOString(),
        sources: result.sources,
        storyId: activeStory?.id,
        storyTitle: activeStory?.title,
        isDemo: result.isDemo,
        uncertaintyNote: result.uncertaintyNote,
      };

      const nextConversations = [...state.conversations, userMsg, assistantMsg].slice(-40);
      saveStore({
        ...state,
        conversations: nextConversations,
      });

      res.json({
        userMessage: userMsg,
        assistantMessage: assistantMsg,
        detectedCommand: result.detectedCommand ?? null,
        trace: result.trace,
        conversations: nextConversations,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Assistant request failed.';
      res.status(500).json({ error: message });
    }
  });

  // Perspective Dial analysis (Signature Feature)
  app.post('/api/perspective', async (req, res) => {
    try {
      const story = req.body?.story as NewsStory | undefined;
      const lens = String(req.body?.lens || 'Economic impact') as PerspectiveLens | string;
      const customQuestion =
        typeof req.body?.customQuestion === 'string'
          ? req.body.customQuestion.trim().slice(0, 400)
          : undefined;

      if (!story || !story.title) {
        res.status(400).json({ error: 'A valid story is required for perspective analysis.' });
        return;
      }

      const state = loadStore();
      const profile = (req.body?.profile ?? state.profile) as UserProfile;

      const result = await orchestratePerspectiveAnalysis({
        story,
        lens,
        customQuestion,
        profile,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Perspective analysis failed.';
      res.status(500).json({ error: message });
    }
  });

  // Bookmarks
  app.post('/api/bookmarks', (req, res) => {
    const story = req.body?.story as NewsStory | undefined;
    if (!story || !story.id || !story.title) {
      res.status(400).json({ error: 'Valid story payload required.' });
      return;
    }

    const sanitizedStory: NewsStory = {
      ...story,
      sourceUrl: sanitizeExternalUrl(story.sourceUrl),
    };

    const state = loadStore();
    const exists = state.bookmarks.some((b) => b.story.id === sanitizedStory.id);
    const nextBookmarks = exists
      ? state.bookmarks.filter((b) => b.story.id !== sanitizedStory.id)
      : [
          {
            id: `bm-${Date.now()}`,
            story: sanitizedStory,
            savedAt: new Date().toISOString(),
          },
          ...state.bookmarks,
        ];

    saveStore({
      ...state,
      bookmarks: nextBookmarks,
    });

    res.json({ bookmarks: nextBookmarks, bookmarked: !exists });
  });

  app.delete('/api/bookmarks/:id', (req, res) => {
    const targetId = req.params.id;
    const state = loadStore();
    const nextBookmarks = state.bookmarks.filter(
      (b) => b.id !== targetId && b.story.id !== targetId
    );
    saveStore({ ...state, bookmarks: nextBookmarks });
    res.json({ bookmarks: nextBookmarks });
  });

  // Settings & Reset
  app.post('/api/settings', (req, res) => {
    const incoming = (req.body ?? {}) as Partial<AppSettings>;
    const state = loadStore();
    const nextSettings: AppSettings = {
      ...state.settings,
      autoPlayNext:
        typeof incoming.autoPlayNext === 'boolean'
          ? incoming.autoPlayNext
          : state.settings.autoPlayNext,
      voiceNarrationMode:
        incoming.voiceNarrationMode === 'browser' ? 'browser' : 'gemini',
      playbackSpeed: ([0.9, 1, 1.15, 1.25] as const).includes(
        incoming.playbackSpeed as 0.9 | 1 | 1.15 | 1.25
      )
        ? (incoming.playbackSpeed as 0.9 | 1 | 1.15 | 1.25)
        : state.settings.playbackSpeed,
      voiceNotifications:
        typeof incoming.voiceNotifications === 'boolean'
          ? incoming.voiceNotifications
          : state.settings.voiceNotifications,
    };

    saveStore({ ...state, settings: nextSettings });
    res.json({ settings: nextSettings });
  });

  app.post('/api/reset', (_req, res) => {
    const fresh = saveStore({
      profile: { ...DEFAULT_PROFILE, updatedAt: new Date().toISOString() },
      bookmarks: [],
      history: [],
      conversations: [],
      settings: { ...DEFAULT_SETTINGS },
    });
    res.json(fresh);
  });

  // Mount Vite middleware in development or serve built dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`News in 5 broadcast server running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start News in 5 server:', err);
  process.exit(1);
});
