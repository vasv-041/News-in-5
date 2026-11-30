import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AppSettings,
  ConversationMessage,
  ListeningHistoryItem,
  SavedBookmark,
  UserProfile,
} from '../src/types/news.ts';

export interface PersistedState {
  profile: UserProfile;
  bookmarks: SavedBookmark[];
  history: ListeningHistoryItem[];
  conversations: ConversationMessage[];
  settings: AppSettings;
}

const DATA_DIR = process.env.VERCEL
  ? path.resolve(os.tmpdir(), 'newsin5-data')
  : path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'nif-store.json');

export const DEFAULT_PROFILE: UserProfile = {
  name: 'Listener',
  interests: ['India', 'Technology', 'AI', 'Business', 'World'],
  customInterest: '',
  language: 'English',
  customLanguage: '',
  presentationStyle: 'Conversational',
  newsDepth: 'Short explanations',
  durationMinutes: 5,
  styleSampleText: '',
  styleDirectives: 'Warm, articulate radio host who explains context clearly without rushing.',
  onboardingCompleted: false,
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_SETTINGS: AppSettings = {
  autoPlayNext: true,
  voiceNarrationMode: 'elevenlabs',
  playbackSpeed: 1,
  voiceNotifications: true,
};

let memoryFallbackState: PersistedState | null = null;

function buildDefaultState(): PersistedState {
  return {
    profile: { ...DEFAULT_PROFILE },
    bookmarks: [],
    history: [],
    conversations: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function ensureStoreSafety(): boolean {
  const rootWithSep = DATA_DIR.endsWith(path.sep) ? DATA_DIR : DATA_DIR + path.sep;
  if (!STORE_PATH.startsWith(rootWithSep)) {
    throw new Error('Invalid store path configuration');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return true;
}

export function loadStore(): PersistedState {
  try {
    ensureStoreSafety();
    if (!fs.existsSync(STORE_PATH)) {
      const initial = memoryFallbackState ?? buildDefaultState();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      memoryFallbackState = initial;
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const normalized: PersistedState = {
      profile: { ...DEFAULT_PROFILE, ...(parsed.profile ?? {}) },
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        voiceNarrationMode: 'elevenlabs',
      },
    };
    memoryFallbackState = normalized;
    return normalized;
  } catch {
    return memoryFallbackState ?? buildDefaultState();
  }
}

export function saveStore(nextState: PersistedState): PersistedState {
  memoryFallbackState = nextState;
  try {
    ensureStoreSafety();
    fs.writeFileSync(STORE_PATH, JSON.stringify(nextState, null, 2), 'utf8');
  } catch {
    // Keep memoryFallbackState in serverless/read-only environments
  }
  return nextState;
}
