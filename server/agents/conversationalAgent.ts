import type {
  Briefing,
  ConversationMessage,
  GroundedSource,
  NewsStory,
  PerspectiveAnalysis,
  PerspectiveLens,
  UserProfile,
} from '../../src/types/news.ts';
import { getGeminiClient, sanitizeExternalUrl } from '../geminiClient.ts';
import { retrieveFromPublicRssFeeds } from './investigatorAgent.ts';

export interface ConversationalResult {
  answer: string;
  sources: GroundedSource[];
  uncertaintyNote?: string;
  isDemo: boolean;
  detectedCommand?: {
    type: 'set_duration' | 'skip_topic' | 'go_deeper' | 'simpler_explanation';
    durationMinutes?: number;
    topicToSkip?: string;
  };
}

export function detectAdaptiveCommand(
  message: string
): ConversationalResult['detectedCommand'] | undefined {
  const lower = message.toLowerCase();

  const minMatch = lower.match(/\b(2|two|5|five|10|ten|15|fifteen)\s*min(?:ute)?s?\b/);
  if (
    minMatch &&
    (lower.includes('only have') ||
      lower.includes('switch to') ||
      lower.includes('change') ||
      lower.includes('make it'))
  ) {
    const map: Record<string, number> = {
      '2': 2,
      two: 2,
      '5': 5,
      five: 5,
      '10': 10,
      ten: 10,
      '15': 15,
      fifteen: 15,
    };
    const minutes = map[minMatch[1]];
    if (minutes) {
      return { type: 'set_duration', durationMinutes: minutes };
    }
  }

  const skipMatch = lower.match(/\bskip\s+([a-z0-9\s]{3,25}?)(?:\s+today|\s+please|$)/i);
  if (skipMatch) {
    return { type: 'skip_topic', topicToSkip: skipMatch[1].trim() };
  }

  if (lower.includes('go deeper') || lower.includes('more detail') || lower.includes('elaborate')) {
    return { type: 'go_deeper' };
  }

  if (lower.includes('simpler') || lower.includes('explain like') || lower.includes('plain english')) {
    return { type: 'simpler_explanation' };
  }

  return undefined;
}

export async function runConversationalAgent(params: {
  question: string;
  profile: UserProfile;
  activeBriefing?: Briefing | null;
  activeStory?: NewsStory | null;
  history: ConversationMessage[];
}): Promise<ConversationalResult> {
  const detectedCommand = detectAdaptiveCommand(params.question);
  const ai = getGeminiClient();

  if (ai) {
    const briefingSummary = params.activeBriefing
      ? params.activeBriefing.stories
          .map(
            (s, i) =>
              `${i + 1}. "${s.title}" (${s.category}, source: ${s.source}) — ${s.summary}`
          )
          .join('\n')
      : 'No active briefing loaded yet.';

    const currentStoryBlock = params.activeStory
      ? `Active Story Being Discussed:
Title: ${params.activeStory.title}
Source: ${params.activeStory.source} (${params.activeStory.publishedAt})
Summary: ${params.activeStory.summary}
Why it matters: ${params.activeStory.whyItMatters}
Background: ${params.activeStory.background}`
      : 'No specific story selected.';

    const recentTurns = params.history
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Listener' : 'Radio Host'}: ${m.content}`)
      .join('\n');

    const prompt = `You are the conversational radio host of "News in 5", replying directly to a listener who interrupted or asked a question.

Listener language: ${params.profile.language === 'Other' && params.profile.customLanguage ? params.profile.customLanguage : params.profile.language}
Presentation style: ${params.profile.presentationStyle}

Current Briefing Lineup:
${briefingSummary}

${currentStoryBlock}

Recent Conversation:
${recentTurns || 'None yet.'}

Listener's Question: "${params.question}"

INSTRUCTIONS:
1. Answer naturally like a warm, knowledgeable radio host in 3-5 clear sentences (concise enough to listen to comfortably).
2. Understand conversational references ("the second story", "why should students care?", "this development").
3. Use Google Search when needed to retrieve current verified context beyond the briefing summary.
4. Distinguish confirmed facts from projections or uncertainty. Never invent statistics, quotes, or sources.
5. If something cannot be verified, state that clearly.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const answer = (response.text ?? '').trim();
      if (answer) {
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources: GroundedSource[] = [];
        const seen = new Set<string>();

        for (const chunk of chunks) {
          const web = (chunk as { web?: { uri?: string; title?: string } }).web;
          const safeUrl = sanitizeExternalUrl(web?.uri);
          if (safeUrl && !seen.has(safeUrl)) {
            seen.add(safeUrl);
            sources.push({
              title: (web?.title || safeUrl).trim(),
              url: safeUrl,
            });
          }
        }

        if (sources.length === 0 && params.activeStory?.sourceUrl) {
          const safeActive = sanitizeExternalUrl(params.activeStory.sourceUrl);
          if (safeActive) {
            sources.push({
              title: params.activeStory.source,
              url: safeActive,
            });
          }
        }

        return {
          answer,
          sources,
          isDemo: false,
          detectedCommand,
        };
      }
    } catch {
      // Fall through cleanly to grounded story + live RSS search response
    }
  }

  return buildGroundedFallbackAnswer(params, detectedCommand);
}

async function buildGroundedFallbackAnswer(
  params: {
    question: string;
    activeBriefing?: Briefing | null;
    activeStory?: NewsStory | null;
  },
  detectedCommand: ConversationalResult['detectedCommand']
): Promise<ConversationalResult> {
  if (detectedCommand?.type === 'set_duration' && detectedCommand.durationMinutes) {
    return {
      answer: `Understood — I am adjusting your briefing to ${detectedCommand.durationMinutes} minutes now so you only hear the highest-priority verified updates.`,
      sources: [],
      isDemo: false,
      detectedCommand,
    };
  }

  if (detectedCommand?.type === 'skip_topic' && detectedCommand.topicToSkip) {
    return {
      answer: `Done — I am filtering out ${detectedCommand.topicToSkip} from today's rundown and refreshing your queue.`,
      sources: [],
      isDemo: false,
      detectedCommand,
    };
  }

  // Check if user referred to a numbered story ("first", "second", "third")
  const qLower = params.question.toLowerCase();
  const stories = params.activeBriefing?.stories ?? [];
  let referencedStory = params.activeStory ?? stories[0] ?? null;
  if (qLower.includes('second') && stories[1]) referencedStory = stories[1];
  else if (qLower.includes('third') && stories[2]) referencedStory = stories[2];
  else if (qLower.includes('fourth') && stories[3]) referencedStory = stories[3];

  // Query live RSS for fresh context matching the user's question
  const rssMatches = await retrieveFromPublicRssFeeds([], 2, params.question).catch(() => ({
    items: [],
    groundingSources: [],
    liveRetrieved: false,
  }));

  const sources: GroundedSource[] = [];
  if (referencedStory?.sourceUrl) {
    sources.push({ title: referencedStory.source, url: referencedStory.sourceUrl });
  }
  for (const s of rssMatches.groundingSources) {
    if (!sources.some((x) => x.url === s.url)) {
      sources.push(s);
    }
  }

  if (referencedStory && (qLower.includes('story') || qLower.includes('student') || qLower.includes('simpler') || qLower.includes('deeper') || qLower.includes('why'))) {
    const extraSnippet =
      rssMatches.items[0] && rssMatches.items[0].rawHeadline !== referencedStory.title
        ? ` Related live coverage from ${rssMatches.items[0].sourceName} notes: "${rssMatches.items[0].rawHeadline}".`
        : '';

    const answer =
      detectedCommand?.type === 'simpler_explanation'
        ? `In plain terms, "${referencedStory.title}" means this: ${referencedStory.summary} ${referencedStory.whyItMatters}`
        : `Looking at "${referencedStory.title}" (reported by ${referencedStory.source}): ${referencedStory.summary} ${referencedStory.whyItMatters}${extraSnippet}`;

    return {
      answer,
      sources: sources.slice(0, 3),
      isDemo: Boolean(referencedStory.isDemo),
      detectedCommand,
    };
  }

  if (rssMatches.items.length > 0) {
    const top = rssMatches.items[0];
    const second = rssMatches.items[1];
    const secondClause = second ? ` Another current report from ${second.sourceName} covers "${second.rawHeadline}".` : '';
    return {
      answer: `Here is what verified current reporting shows on your question: ${top.sourceName} reports "${top.rawHeadline}" — ${top.factualBrief}${secondClause}`,
      sources: sources.slice(0, 3),
      isDemo: false,
      detectedCommand,
    };
  }

  return {
    answer: referencedStory
      ? `Based on the active story ("${referencedStory.title}" via ${referencedStory.source}): ${referencedStory.summary} ${referencedStory.whyItMatters}`
      : 'Please load a briefing or ask about a specific topic so I can check live sources for you.',
    sources: sources.slice(0, 3),
    isDemo: Boolean(referencedStory?.isDemo),
    detectedCommand,
  };
}

export async function runPerspectiveDialAgent(params: {
  story: NewsStory;
  lens: PerspectiveLens | string;
  customQuestion?: string;
  profile: UserProfile;
}): Promise<PerspectiveAnalysis> {
  const ai = getGeminiClient();

  if (ai && !params.story.isDemo) {
    const lang =
      params.profile.language === 'Other' && params.profile.customLanguage
        ? params.profile.customLanguage
        : params.profile.language;

    const questionClause = params.customQuestion
      ? `Specific listener question through this lens: "${params.customQuestion}"`
      : `Analyse the story specifically through the "${params.lens}" analytical lens.`;

    const prompt = `You are the Perspective Dial analyst for "News in 5".
Your core rule: NEVER change, exaggerate, or invent the underlying facts of the story. The Perspective Dial changes only the analytical lens and relevance framing.

Story Title: ${params.story.title}
Source: ${params.story.source} (${params.story.publishedAt})
Verified Summary: ${params.story.summary}
Background: ${params.story.background}
Confirmed Facts: ${params.story.confirmedFacts.join(' | ')}

Selected Lens: ${params.lens}
${questionClause}
Language: ${lang}

Use Google Search if helpful to ground real-world context (such as student, economic, environmental, or international implications).
Do not invent opposing viewpoints if none exist in credible reporting; if consensus exists, say so honestly.
Clearly distinguish confirmed facts from uncertainties or projections.

Format your response using these exact markers:
EXPLANATION: <3-4 crisp, natural spoken-ready sentences explaining this lens>
TAKEAWAYS: <point 1> | <point 2> | <point 3>
CONFIRMED: <fact 1> | <fact 2>
UNCERTAIN: <uncertainty or projection 1> | <uncertainty 2>`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const raw = response.text ?? '';
      if (raw.trim()) {
        const getSection = (name: string): string => {
          const m = raw.match(new RegExp(`^${name}:\\s*([\\s\\S]*?)(?=\\n[A-Z]+:|$)`, 'im'));
          return m ? m[1].trim() : '';
        };

        const explanation =
          getSection('EXPLANATION') || raw.trim() || params.story.whyItMatters;
        const takeawaysRaw = getSection('TAKEAWAYS');
        const confirmedRaw = getSection('CONFIRMED');
        const uncertainRaw = getSection('UNCERTAIN');

        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources: GroundedSource[] = [];
        const seen = new Set<string>();

        const storyUrl = sanitizeExternalUrl(params.story.sourceUrl);
        if (storyUrl) {
          seen.add(storyUrl);
          sources.push({ title: params.story.source, url: storyUrl });
        }

        for (const chunk of chunks) {
          const web = (chunk as { web?: { uri?: string; title?: string } }).web;
          const safeUrl = sanitizeExternalUrl(web?.uri);
          if (safeUrl && !seen.has(safeUrl)) {
            seen.add(safeUrl);
            sources.push({ title: (web?.title || safeUrl).trim(), url: safeUrl });
          }
        }

        return {
          storyId: params.story.id,
          storyTitle: params.story.title,
          lens: params.lens,
          question: params.customQuestion,
          explanation,
          keyTakeaways: takeawaysRaw
            ? takeawaysRaw
                .split('|')
                .map((s) => s.trim())
                .filter(Boolean)
            : [params.story.whyItMatters],
          confirmedFacts: confirmedRaw
            ? confirmedRaw
                .split('|')
                .map((s) => s.trim())
                .filter(Boolean)
            : params.story.confirmedFacts,
          uncertainties: uncertainRaw
            ? uncertainRaw
                .split('|')
                .map((s) => s.trim())
                .filter(Boolean)
            : params.story.uncertainties,
          sources,
          isDemo: false,
          generatedAt: new Date().toISOString(),
        };
      }
    } catch {
      // Fall through to grounded lens synthesis
    }
  }

  return buildGroundedLensFallback(params.story, params.lens, params.customQuestion);
}

function buildGroundedLensFallback(
  story: NewsStory,
  lens: PerspectiveLens | string,
  question?: string
): PerspectiveAnalysis {
  const lensFocusMap: Record<string, string> = {
    'Economic impact':
      'Examining budgets, capital allocation, employment, and market incentives tied to this development without changing the verified facts.',
    'Social impact':
      'Focusing on household access, public services, equity, and everyday community effects stemming from this report.',
    'Student perspective':
      'Highlighting what this shift implies for university curricula, research access, internships, and early-career skills.',
    'Technology perspective':
      'Looking at underlying infrastructure, standards, tooling, and adoption hurdles behind the headline.',
    'Environmental perspective':
      'Assessing resource intensity, sustainability commitments, and long-term ecological trade-offs.',
    'International implications':
      'Considering cross-border partnerships, trade corridors, diplomatic positioning, and global standards.',
    'Alternative viewpoints':
      'Checking what critics, independent analysts, or affected groups note as unresolved trade-offs or implementation risks.',
  };

  const lensNote =
    lensFocusMap[lens] ||
    `Analysing "${story.title}" specifically through the ${lens.toLowerCase()} lens while keeping all confirmed facts unchanged.`;

  const questionIntro = question
    ? `Addressing your question ("${question}") through the ${lens}: `
    : `${lens}: `;

  return {
    storyId: story.id,
    storyTitle: story.title,
    lens,
    question,
    explanation: `${questionIntro}${lensNote} On the verified record from ${story.source}: ${story.summary} ${story.whyItMatters}`,
    keyTakeaways: [
      lensNote,
      story.whyItMatters,
      'Underlying facts remain unchanged across every dial setting.',
    ],
    confirmedFacts: story.confirmedFacts,
    uncertainties:
      story.uncertainties.length > 0
        ? story.uncertainties
        : ['Broader downstream outcomes remain dependent on follow-up implementation.'],
    sources: story.sourceUrl ? [{ title: story.source, url: story.sourceUrl }] : [],
    isDemo: Boolean(story.isDemo),
    generatedAt: new Date().toISOString(),
  };
}
