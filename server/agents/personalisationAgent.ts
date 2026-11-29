import type { NewsDepth, PresentationStyle, UserProfile } from '../../src/types/news.ts';
import { getGeminiClient } from '../geminiClient.ts';

const ALLOWED_STYLES: PresentationStyle[] = [
  'Friendly and casual',
  'Professional',
  'Conversational',
  'Storyteller',
  'Journalistic',
  'Short and direct',
];

const ALLOWED_DEPTHS: NewsDepth[] = [
  'Headlines only',
  'Short explanations',
  'Detailed context',
];

export interface PersonalisationResult {
  profile: UserProfile;
  effectiveInterests: string[];
  effectiveLanguage: string;
  targetStoryCount: number;
  wordsPerStoryBudget: number;
}

export async function runPersonalisationAgent(
  rawProfile: Partial<UserProfile>
): Promise<PersonalisationResult> {
  const interests = Array.isArray(rawProfile.interests)
    ? rawProfile.interests
        .map((item) => String(item).trim())
        .filter((item) => item.length > 0 && item.length <= 40)
        .slice(0, 15)
    : ['India', 'Technology', 'AI'];

  const customInterest =
    typeof rawProfile.customInterest === 'string'
      ? rawProfile.customInterest.trim().slice(0, 80)
      : '';

  const effectiveInterests = [...interests];
  if (customInterest && !effectiveInterests.includes(customInterest)) {
    effectiveInterests.push(customInterest);
  }
  if (effectiveInterests.length === 0) {
    effectiveInterests.push('India', 'World', 'Technology');
  }

  const language =
    typeof rawProfile.language === 'string' && rawProfile.language.trim()
      ? rawProfile.language.trim().slice(0, 32)
      : 'English';

  const customLanguage =
    typeof rawProfile.customLanguage === 'string'
      ? rawProfile.customLanguage.trim().slice(0, 32)
      : '';

  const effectiveLanguage =
    language === 'Other' && customLanguage ? customLanguage : language;

  const presentationStyle: PresentationStyle = ALLOWED_STYLES.includes(
    rawProfile.presentationStyle as PresentationStyle
  )
    ? (rawProfile.presentationStyle as PresentationStyle)
    : 'Conversational';

  const newsDepth: NewsDepth = ALLOWED_DEPTHS.includes(rawProfile.newsDepth as NewsDepth)
    ? (rawProfile.newsDepth as NewsDepth)
    : 'Short explanations';

  const durationRaw = Number(rawProfile.durationMinutes);
  const durationMinutes =
    Number.isFinite(durationRaw) && durationRaw >= 1 && durationRaw <= 30
      ? Math.round(durationRaw)
      : 5;

  const name =
    typeof rawProfile.name === 'string' && rawProfile.name.trim()
      ? rawProfile.name.trim().slice(0, 40)
      : 'Listener';

  const styleSampleText =
    typeof rawProfile.styleSampleText === 'string'
      ? rawProfile.styleSampleText.trim().slice(0, 500)
      : '';

  let styleDirectives =
    rawProfile.styleDirectives ||
    buildDefaultStyleDirective(presentationStyle, newsDepth, effectiveLanguage);

  if (styleSampleText.length >= 8) {
    const ai = getGeminiClient();
    if (ai) {
      try {
        const res = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Analyse this listener's preference note for how they want radio news communicated (do NOT clone any voice, only derive tone, pacing, structure, and clarity rules in 2 concise sentences):
Style chosen: ${presentationStyle}
Depth: ${newsDepth}
Language: ${effectiveLanguage}
Listener's own note: "${styleSampleText}"`,
        });
        if (res.text && res.text.trim()) {
          styleDirectives = res.text.trim().slice(0, 320);
        }
      } catch {
        // Keep deterministic directive if Gemini unavailable
      }
    }
  }

  const targetStoryCount =
    durationMinutes <= 2
      ? 2
      : durationMinutes <= 5
        ? 4
        : durationMinutes <= 10
          ? 5
          : 6;

  // Spoken radio runs around ~135 words per minute
  const totalWordBudget = Math.max(180, durationMinutes * 130);
  const wordsPerStoryBudget = Math.round((totalWordBudget * 0.82) / targetStoryCount);

  const profile: UserProfile = {
    name,
    interests,
    customInterest,
    language,
    customLanguage,
    presentationStyle,
    newsDepth,
    durationMinutes,
    styleSampleText,
    styleDirectives,
    onboardingCompleted: Boolean(rawProfile.onboardingCompleted ?? true),
    updatedAt: new Date().toISOString(),
  };

  return {
    profile,
    effectiveInterests,
    effectiveLanguage,
    targetStoryCount,
    wordsPerStoryBudget,
  };
}

function buildDefaultStyleDirective(
  style: PresentationStyle,
  depth: NewsDepth,
  language: string
): string {
  const depthHint =
    depth === 'Headlines only'
      ? 'Keep each dispatch crisp and direct, focusing on what happened and one sentence of relevance.'
      : depth === 'Detailed context'
        ? 'Provide clear historical background, stakeholder impact, and verified nuances.'
        : 'Give a tight headline summary followed by why it matters in everyday terms.';

  return `Deliver in ${language} with a ${style.toLowerCase()} radio cadence. ${depthHint}`;
}

export function getAuditionSampleScript(style: PresentationStyle, language: string): string {
  const langNote =
    language === 'Hindi'
      ? ' (with warm bilingual clarity)'
      : language === 'Kannada'
        ? ' (with clear regional warmth)'
        : '';

  switch (style) {
    case 'Friendly and casual':
      return `Good morning! Grab your tea and settle in${langNote}. We have three crisp updates lined up for your next few minutes — starting with a big shift in India's AI compute access and what it actually means for students and builders.`;
    case 'Professional':
      return `Good morning. This is News in 5${langNote}. Today's briefing covers key policy shifts in artificial intelligence infrastructure, clean energy storage tenders, and global trade corridors — verified and paced for your schedule.`;
    case 'Storyteller':
      return `Picture a university lab in Bengaluru waking up to half the compute cost it paid last year${langNote}. Behind today's headline on national AI infrastructure lies a quiet shift in who gets to build what comes next.`;
    case 'Journalistic':
      return `Welcome to your News in 5 dispatch${langNote}. Verified reporting today centres on three developments across technology, markets, and climate policy, separating confirmed announcements from early projections.`;
    case 'Short and direct':
      return `News in 5. Three key updates today${langNote}: national AI compute expansion, new grid-scale battery storage tenders, and regional electronics supply shifts. Here are the verified facts.`;
    case 'Conversational':
    default:
      return `Welcome back to your daily frequency${langNote}. Think of this as a calm five-minute catch-up over morning coffee — just the developments that matter to you, why they matter, and space to ask questions whenever you want.`;
  }
}
