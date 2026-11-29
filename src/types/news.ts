export type AppSection =
  | 'welcome'
  | 'studio'
  | 'dashboard'
  | 'assistant'
  | 'perspective'
  | 'saved'
  | 'download';

export type PresentationStyle =
  | 'Friendly and casual'
  | 'Professional'
  | 'Conversational'
  | 'Storyteller'
  | 'Journalistic'
  | 'Short and direct';

export type NewsDepth =
  | 'Headlines only'
  | 'Short explanations'
  | 'Detailed context';

export type BriefingDuration = 2 | 5 | 10 | 15 | number;

export type PerspectiveLens =
  | 'Economic impact'
  | 'Social impact'
  | 'Student perspective'
  | 'Technology perspective'
  | 'Environmental perspective'
  | 'International implications'
  | 'Alternative viewpoints';

export interface UserProfile {
  name: string;
  interests: string[];
  customInterest: string;
  language: string;
  customLanguage: string;
  presentationStyle: PresentationStyle;
  newsDepth: NewsDepth;
  durationMinutes: number;
  styleSampleText: string;
  styleDirectives?: string;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface TrustReport {
  attributionComplete: boolean;
  verifiedSourcesCount: number;
  uncertaintyNotes: string[];
  editorialChecks: string[];
}

export interface NewsStory {
  id: string;
  title: string;
  category: string;
  source: string;
  publishedAt: string;
  sourceUrl: string;
  summary: string;
  whyItMatters: string;
  background: string;
  presenterScript: string;
  estimatedSeconds: number;
  frequencyLabel: string;
  isDemo?: boolean;
  confirmedFacts: string[];
  uncertainties: string[];
}

export interface AgentStep {
  agent: string;
  role: string;
  action: string;
  outcome: string;
  durationMs: number;
  timestamp: string;
}

export interface Briefing {
  id: string;
  title: string;
  greeting: string;
  generatedAt: string;
  durationMinutes: number;
  totalSeconds: number;
  language: string;
  presentationStyle: PresentationStyle;
  introScript: string;
  outroScript: string;
  stories: NewsStory[];
  isDemo: boolean;
  demoReason?: string;
  trustReport: TrustReport;
  agentTrace: AgentStep[];
}

export interface GroundedSource {
  title: string;
  url: string;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: GroundedSource[];
  storyId?: string;
  storyTitle?: string;
  isDemo?: boolean;
  uncertaintyNote?: string;
}

export interface PerspectiveAnalysis {
  storyId: string;
  storyTitle: string;
  lens: PerspectiveLens | string;
  question?: string;
  explanation: string;
  keyTakeaways: string[];
  confirmedFacts: string[];
  uncertainties: string[];
  sources: GroundedSource[];
  isDemo?: boolean;
  generatedAt: string;
}

export interface SavedBookmark {
  id: string;
  story: NewsStory;
  savedAt: string;
}

export interface ListeningHistoryItem {
  id: string;
  briefingId: string;
  title: string;
  date: string;
  durationMinutes: number;
  storyCount: number;
  topics: string[];
  isDemo: boolean;
}

export interface AppSettings {
  autoPlayNext: boolean;
  voiceNarrationMode: 'gemini' | 'browser';
  playbackSpeed: 0.9 | 1 | 1.15 | 1.25;
  voiceNotifications: boolean;
}
