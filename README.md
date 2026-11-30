# News in 5

**Your world. Your perspective. Your daily frequency.**

News in 5 is a personalised, voice-first news radio web application inspired by vintage tabletop walnut radios and classic broadsheet editorial typography. It turns verified current reporting into tailored conversational audio briefings based on your topics, preferred language, presentation style, and available time.

---

## Key Features

- **Personalised Radio Briefings** — Choose your topics, preferred language (`English`, `Hindi`, `Kannada`, or custom), presentation style (`Friendly and casual`, `Professional`, `Conversational`, `Storyteller`, `Journalistic`, `Short and direct`), depth, and duration (`2`, `5`, `10`, `15` minutes, or custom).
- **Vintage Radio Dashboard** — Interactive broadcast receiver with rotary tuning/volume knobs, analog frequency scale, progress scrubbing, playback speed (`0.9x`–`1.25x`), inline story rundown, confirmed-vs-developing fact separation, and original source links.
- **ElevenLabs Voice Playback & Speech-to-Text** — Style-mapped presenter voices powered by ElevenLabs (`eleven_multilingual_v2`) and microphone voice questions powered by ElevenLabs Scribe (`scribe_v1`), with zero synthetic fallback voices.
- **Perspective Dial** — Inspect any story across 7 analytical lenses (`Economic impact`, `Social impact`, `Student perspective`, `Technology perspective`, `Environmental perspective`, `International implications`, `Alternative viewpoints`) without altering the underlying verified facts.
- **Ask Radio (Conversational Host)** — Interrupt or question your host by voice or text, ask follow-ups about active stories, or give natural commands such as *"I only have 2 minutes"* or *"Skip sports"*.
- **Saved Stories & History** — Bookmark dispatches, revisit listening history, and review past Q&A threads with source citations.
- **Mobile & Android APK Kit** — Install directly as a mobile web app (`manifest.webmanifest`) or download `NewsIn5-Android-APK-Kit.zip` containing a ready-to-build Kotlin Android WebView project (`./gradlew assembleDebug`).

---

## Architecture

### Frontend (`src/`)
- **React 19 + TypeScript + Vite + Tailwind CSS v4**
- Vintage editorial typography (`Playfair Display`, `Libre Baskerville`, `Lora`, `Courier Prime`) on a warm parchment & walnut palette.
- Modular screens in `src/components/`: `WelcomeView`, `DashboardView`, `VintageRadioUnit`, `PerspectiveDialView`, `AssistantView`, `PersonalisationStudio`, `SavedHistoryView`, `MobileApkView`, `VoiceInputBar`, `TopNav`, and `MobileBottomNav`.
- Audio playback and microphone WAV recording in `src/hooks/useRadioAudio.ts`, backed by `src/lib/safeFetchJson.ts`.

### Backend (`server.ts` & `server/`)
- **Express** serving API routes on port `3000` (with Vite middleware in development and `dist/` in production).
- Multi-agent pipeline in `server/agents/`:
  - `personalisationAgent.ts` — Normalises listener profile, word budgets, and style directives.
  - `investigatorAgent.ts` — Retrieves live news via Gemini Google Search grounding with public RSS fallback (`BBC`, `The Hindu`, `Google News RSS`) and headline deduplication.
  - `trustQualityAgent.ts` — Audits URLs, attribution, and confirmed-vs-uncertain separation (plus clearly labelled Sample Archive when live retrieval is offline).
  - `editorialAgent.ts` — Produces paced, style-matched broadsheet & spoken scripts.
  - `presenterAgent.ts` — Handles ElevenLabs TTS synthesis and ElevenLabs Scribe STT.
  - `conversationalAgent.ts` — Powers interactive host Q&A, adaptive commands, and Perspective Dial lenses.
  - `orchestrator.ts` — Coordinates briefing generation, Q&A, and Perspective Dial pipelines.
- `server/store.ts` — Persists listener profile, bookmarks, listening history, settings, and conversations to `.data/nif-store.json`.
- `server/apkKitBuilder.ts` — Generates the downloadable Android Studio / Gradle APK wrapper bundle at `/api/download/android-kit`.

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` or add the following keys in your environment / Secrets configuration:
- `GEMINI_API_KEY` — Used server-side for Google Search grounding, editorial scripting, and conversational Q&A.
- `ELEVENLABS_API_KEY` — Used server-side for ElevenLabs voice narration (`eleven_multilingual_v2`) and speech-to-text (`scribe_v1`).
- `APP_URL` — Public URL of your hosted station (used for generating the Android APK wrapper config).

> Never commit `.env` files or expose API keys in client-side code.

### 3. Run in Development
```bash
npm run dev
```
The app runs at `http://localhost:3000`.

### 4. Type-Check, Build, and Run in Production
```bash
npm run lint
npm run build
npm start
```

---

## Key API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server health and active key status flags |
| `GET` | `/api/state` | Load persisted profile, bookmarks, history, settings, and Q&A |
| `POST` | `/api/profile` | Validate and save listener preferences |
| `POST` | `/api/profile/audition` | Generate a sample presenter audition clip via ElevenLabs |
| `POST` | `/api/briefing/generate` | Run the multi-agent news pipeline for a personalised briefing |
| `POST` | `/api/tts` | Synthesize ElevenLabs `audio/mpeg` narration for a script |
| `POST` | `/api/transcribe` | Transcribe 16 kHz WAV voice input via ElevenLabs Scribe |
| `POST` | `/api/assistant/ask` | Ask the radio host or issue adaptive briefing commands |
| `POST` | `/api/perspective` | Analyse a story across one of 7 Perspective Dial lenses |
| `POST` / `DELETE` | `/api/bookmarks` | Save or remove bookmarked stories |
| `POST` | `/api/settings` | Update playback speed and auto-play preferences |
| `GET` | `/api/download/android-kit` | Download `NewsIn5-Android-APK-Kit.zip` |
| `POST` | `/api/reset` | Reset local preferences, history, bookmarks, and chat log |
