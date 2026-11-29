import { Type } from '@google/genai';
import type { NewsStory, UserProfile } from '../../src/types/news.ts';
import { extractJsonFromText, getGeminiClient } from '../geminiClient.ts';
import type { InvestigatedNewsItem } from './investigatorAgent.ts';

interface EditorialBatchResponse {
  briefingTitle: string;
  introScript: string;
  outroScript: string;
  stories: Array<{
    title: string;
    category: string;
    summary: string;
    whyItMatters: string;
    background: string;
    presenterScript: string;
    estimatedSeconds: number;
    confirmedFacts: string[];
    uncertainties: string[];
  }>;
}

const FREQUENCIES = ['91.5 FM', '94.3 FM', '98.1 FM', '101.7 FM', '104.5 FM', '107.2 FM'];

export async function runEditorialAgent(params: {
  auditedItems: InvestigatedNewsItem[];
  profile: UserProfile;
  effectiveLanguage: string;
  wordsPerStoryBudget: number;
}): Promise<{
  briefingTitle: string;
  introScript: string;
  outroScript: string;
  stories: NewsStory[];
}> {
  const ai = getGeminiClient();
  const { auditedItems, profile, effectiveLanguage, wordsPerStoryBudget } = params;

  if (!ai || auditedItems.length === 0) {
    return buildStyleAdaptedEditorial(auditedItems, profile);
  }

  const depthGuidance =
    profile.newsDepth === 'Headlines only'
      ? 'Keep each summary and presenterScript tight (around 60-80 words), capturing the core fact and one clear takeaway without losing meaning.'
      : profile.newsDepth === 'Detailed context'
        ? `Write rich, thorough spoken briefings (around ${Math.max(115, wordsPerStoryBudget)} words per story) with background context and nuance.`
        : `Write balanced conversational dispatches (around ${Math.max(85, wordsPerStoryBudget)} words per story) covering what happened and why it matters.`;

  const prompt = `You are the Chief Editorial Producer for "News in 5", a calm, warm vintage-inspired personal news radio station.

Listener profile:
- Name: ${profile.name}
- Preferred Language: ${effectiveLanguage} (Write all titles, summaries, whyItMatters, background, introScript, outroScript, and presenterScript in ${effectiveLanguage}; keep original proper nouns accurate)
- Presentation Style: ${profile.presentationStyle}
- Style Directive: ${profile.styleDirectives || profile.presentationStyle}
- News Depth: ${profile.newsDepth}
- Target Total Duration: ${profile.durationMinutes} minutes

${depthGuidance}

STRICT EDITORIAL RULES:
- Base EVERY claim strictly on the retrieved stories below. Never invent facts, numbers, quotes, or sources.
- Never alter factual meaning. Preserve uncertainty where reports are developing or projected.
- Write presenterScript so it sounds natural when read aloud by a thoughtful radio host (smooth transitions, no bullet lists, no URLs read aloud).

Retrieved verified stories:
${auditedItems
  .map(
    (item, idx) => `[Story ${idx + 1}]
Headline: ${item.rawHeadline}
Category: ${item.category}
Source: ${item.sourceName}
Published: ${item.publishedAt}
Facts: ${item.factualBrief}
Context: ${item.supportingContext}
Confirmed: ${item.confirmedPoints.join('; ')}
Uncertain: ${item.uncertainties.join('; ')}`
  )
  .join('\n\n')}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            briefingTitle: { type: Type.STRING },
            introScript: { type: Type.STRING },
            outroScript: { type: Type.STRING },
            stories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  category: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  whyItMatters: { type: Type.STRING },
                  background: { type: Type.STRING },
                  presenterScript: { type: Type.STRING },
                  estimatedSeconds: { type: Type.INTEGER },
                  confirmedFacts: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  uncertainties: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      },
    });

    const parsed = extractJsonFromText<EditorialBatchResponse | null>(response.text, null);
    if (!parsed || !Array.isArray(parsed.stories) || parsed.stories.length === 0) {
      return buildStyleAdaptedEditorial(auditedItems, profile);
    }

    const stories: NewsStory[] = parsed.stories.map((edited, idx) => {
      const src = auditedItems[idx] ?? auditedItems[0];
      const wordCount = (edited.presenterScript || edited.summary || '').split(/\s+/).length;
      const estimatedSeconds = Math.max(
        25,
        Math.min(240, edited.estimatedSeconds || Math.round((wordCount / 135) * 60))
      );

      return {
        id: `story-${Date.now()}-${idx}`,
        title: edited.title || src.rawHeadline,
        category: edited.category || src.category,
        source: src.sourceName,
        publishedAt: src.publishedAt,
        sourceUrl: src.sourceUrl,
        summary: edited.summary || src.factualBrief,
        whyItMatters: edited.whyItMatters || src.supportingContext || src.factualBrief,
        background: edited.background || src.supportingContext || 'Context grounded in retrieved reporting.',
        presenterScript: edited.presenterScript || src.factualBrief,
        estimatedSeconds,
        frequencyLabel: FREQUENCIES[idx % FREQUENCIES.length],
        isDemo: false,
        confirmedFacts:
          Array.isArray(edited.confirmedFacts) && edited.confirmedFacts.length > 0
            ? edited.confirmedFacts
            : src.confirmedPoints,
        uncertainties:
          Array.isArray(edited.uncertainties) && edited.uncertainties.length > 0
            ? edited.uncertainties
            : src.uncertainties,
      };
    });

    return {
      briefingTitle: parsed.briefingTitle || `${profile.durationMinutes}-Minute Morning Frequency`,
      introScript:
        parsed.introScript ||
        `Good day, ${profile.name}. Welcome to News in 5. Here is your ${profile.durationMinutes}-minute briefing.`,
      outroScript:
        parsed.outroScript ||
        `That wraps up your briefing for now. Tap Ask Your Radio or turn the Perspective Dial anytime you want to explore a story further.`,
      stories,
    };
  } catch {
    return buildStyleAdaptedEditorial(auditedItems, profile);
  }
}

function buildStyleAdaptedEditorial(
  auditedItems: InvestigatedNewsItem[],
  profile: UserProfile
): {
  briefingTitle: string;
  introScript: string;
  outroScript: string;
  stories: NewsStory[];
} {
  const leadTransition = (idx: number, category: string, source: string): string => {
    if (profile.presentationStyle === 'Short and direct') {
      return `${category} update from ${source}:`;
    }
    if (profile.presentationStyle === 'Storyteller') {
      return idx === 0
        ? `Let us open today's frequency in ${category}, reported by ${source}.`
        : `Shifting across the dial to ${category}, where ${source} brings our next development.`;
    }
    if (profile.presentationStyle === 'Journalistic') {
      return `Reporting from ${source} in ${category}:`;
    }
    return idx === 0
      ? `First up in ${category}, courtesy of ${source}:`
      : `Next on your rundown in ${category}, reported by ${source}:`;
  };

  const stories: NewsStory[] = auditedItems.map((item, idx) => {
    const lead = leadTransition(idx, item.category, item.sourceName);
    const whyMatters =
      item.supportingContext ||
      `This ${item.category.toLowerCase()} development is tracked by ${item.sourceName} for its ongoing relevance to your selected beats.`;

    const presenterScript =
      profile.newsDepth === 'Headlines only'
        ? `${lead} ${item.rawHeadline}.`
        : `${lead} ${item.rawHeadline}. ${item.factualBrief}`;

    const wordCount = presenterScript.split(/\s+/).length;

    return {
      id: `story-${Date.now()}-${idx}`,
      title: item.rawHeadline,
      category: item.category,
      source: item.sourceName,
      publishedAt: item.publishedAt,
      sourceUrl: item.sourceUrl,
      summary: item.factualBrief,
      whyItMatters: whyMatters,
      background: item.supportingContext || `Reported by ${item.sourceName} (${item.publishedAt}).`,
      presenterScript,
      estimatedSeconds: Math.max(30, Math.round((wordCount / 135) * 60) + 12),
      frequencyLabel: FREQUENCIES[idx % FREQUENCIES.length],
      isDemo: false,
      confirmedFacts: item.confirmedPoints,
      uncertainties: item.uncertainties,
    };
  });

  const listener = profile.name && profile.name !== 'Listener' ? profile.name : 'friend';
  return {
    briefingTitle: `${profile.durationMinutes}-Minute Personal Frequency`,
    introScript: `Welcome, ${listener}. This is News in 5, tuned for your ${profile.durationMinutes}-minute ${profile.presentationStyle.toLowerCase()} briefing.`,
    outroScript: `That concludes today's briefing. Tap Ask Your Radio or turn the Perspective Dial anytime you want to explore a story further.`,
    stories,
  };
}
