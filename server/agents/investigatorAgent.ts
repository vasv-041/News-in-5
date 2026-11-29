import type { GroundedSource } from '../../src/types/news.ts';
import { getGeminiClient, sanitizeExternalUrl } from '../geminiClient.ts';

export interface InvestigatedNewsItem {
  rawHeadline: string;
  category: string;
  sourceName: string;
  publishedAt: string;
  sourceUrl: string;
  factualBrief: string;
  supportingContext: string;
  confirmedPoints: string[];
  uncertainties: string[];
}

export interface InvestigatorResult {
  items: InvestigatedNewsItem[];
  groundingSources: GroundedSource[];
  liveRetrieved: boolean;
  failureReason?: string;
}

const RSS_FEED_MAP: Record<string, string> = {
  world: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  technology: 'https://feeds.bbci.co.uk/news/technology/rss.xml',
  ai: 'https://news.google.com/rss/search?q=artificial+intelligence&hl=en-IN&gl=IN&ceid=IN:en',
  business: 'https://feeds.bbci.co.uk/news/business/rss.xml',
  economy: 'https://feeds.bbci.co.uk/news/business/rss.xml',
  science: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
  environment: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
  india: 'https://www.thehindu.com/news/national/feeder/default.rss',
  politics: 'https://www.thehindu.com/news/national/feeder/default.rss',
  startups: 'https://news.google.com/rss/search?q=startups+funding+tech&hl=en-IN&gl=IN&ceid=IN:en',
  education: 'https://news.google.com/rss/search?q=education+university+policy&hl=en-IN&gl=IN&ceid=IN:en',
  health: 'https://feeds.bbci.co.uk/news/health/rss.xml',
  sports: 'https://news.google.com/rss/search?q=sports+championship&hl=en-IN&gl=IN&ceid=IN:en',
  entertainment: 'https://news.google.com/rss/search?q=cinema+music+culture&hl=en-IN&gl=IN&ceid=IN:en',
};

export async function runInvestigatorAgent(params: {
  interests: string[];
  targetCount: number;
  language: string;
  focusTopic?: string;
}): Promise<InvestigatorResult> {
  const ai = getGeminiClient();

  // 1. Try Gemini Search Grounding first when key is present
  if (ai) {
    const geminiResult = await tryGeminiSearchRetrieval(ai, params);
    if (geminiResult.liveRetrieved && geminiResult.items.length > 0) {
      return geminiResult;
    }
  }

  // 2. Fallback to real public RSS newsrooms (BBC, The Hindu, Google News RSS)
  const rssResult = await retrieveFromPublicRssFeeds(
    params.interests,
    params.targetCount,
    params.focusTopic
  );

  if (rssResult.liveRetrieved && rssResult.items.length > 0) {
    return rssResult;
  }

  return {
    items: [],
    groundingSources: [],
    liveRetrieved: false,
    failureReason: 'Live news retrieval sources are currently unreachable.',
  };
}

async function tryGeminiSearchRetrieval(
  ai: NonNullable<ReturnType<typeof getGeminiClient>>,
  params: {
    interests: string[];
    targetCount: number;
    language: string;
    focusTopic?: string;
  }
): Promise<InvestigatorResult> {
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const interestList = params.interests.join(', ');
  const focusClause = params.focusTopic
    ? `Prioritise developments related to "${params.focusTopic}". `
    : '';

  const prompt = `You are a meticulous news investigator gathering CURRENT, REAL, VERIFIABLE news developments as of ${today}.
User interests: ${interestList}.
${focusClause}Target count: ${params.targetCount} distinct, non-overlapping stories.

STRICT EDITORIAL RULES:
1. Retrieve ONLY real, current, verifiable news stories from Google Search results. Never invent headlines, statistics, quotes, or sources.
2. Deduplicate substantially overlapping stories so each item covers a distinct development.
3. Rank stories by relevance to the user's interests and broad significance.
4. Clearly separate confirmed facts from projections, opinions, or unverified uncertainties.

Return a plain structured list of exactly ${params.targetCount} stories using this EXACT marker format (no markdown fences):

===STORY===
HEADLINE: <exact factual headline>
CATEGORY: <one matching user interest>
SOURCE: <reputable news publication name>
PUBLISHED: <date or relative publication time from source>
URL: <direct article URL if present in search results, otherwise empty>
FACTS: <3-4 factual sentences summarizing strictly what happened>
CONTEXT: <2 sentences of verified background context>
CONFIRMED: <bullet 1> | <bullet 2>
UNCERTAIN: <anything still projected, pending, or unconfirmed, or "No major unresolved facts noted in initial reports.">
===END===`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = response.text ?? '';
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const groundingSources: GroundedSource[] = [];
    const seenUrls = new Set<string>();

    for (const chunk of chunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } }).web;
      const safeUrl = sanitizeExternalUrl(web?.uri);
      if (safeUrl && !seenUrls.has(safeUrl)) {
        seenUrls.add(safeUrl);
        groundingSources.push({
          title: (web?.title || safeUrl).trim(),
          url: safeUrl,
        });
      }
    }

    const parsedItems = parseStoryMarkers(rawText, groundingSources);
    const deduped = deduplicateStories(parsedItems);

    if (deduped.length === 0) {
      return { items: [], groundingSources, liveRetrieved: false };
    }

    return {
      items: deduped.slice(0, params.targetCount),
      groundingSources,
      liveRetrieved: true,
    };
  } catch {
    return { items: [], groundingSources: [], liveRetrieved: false };
  }
}

export async function retrieveFromPublicRssFeeds(
  interests: string[],
  targetCount: number,
  focusTopic?: string
): Promise<InvestigatorResult> {
  const feedsToQuery: Array<{ category: string; url: string }> = [];
  const seenFeedUrls = new Set<string>();

  if (focusTopic && focusTopic.trim()) {
    const q = encodeURIComponent(focusTopic.trim());
    const url = `https://news.google.com/rss/search?q=${q}&hl=en-IN&gl=IN&ceid=IN:en`;
    seenFeedUrls.add(url);
    feedsToQuery.push({ category: focusTopic.trim(), url });
  }

  for (const interest of interests) {
    const key = interest.trim().toLowerCase();
    const mapped =
      RSS_FEED_MAP[key] ||
      `https://news.google.com/rss/search?q=${encodeURIComponent(interest.trim())}&hl=en-IN&gl=IN&ceid=IN:en`;
    if (!seenFeedUrls.has(mapped)) {
      seenFeedUrls.add(mapped);
      feedsToQuery.push({ category: interest, url: mapped });
    }
    if (feedsToQuery.length >= 5) break;
  }

  if (feedsToQuery.length === 0) {
    feedsToQuery.push({ category: 'World', url: RSS_FEED_MAP.world });
  }

  const responses = await Promise.allSettled(
    feedsToQuery.map(async (feed) => {
      const res = await fetch(feed.url, {
        signal: AbortSignal.timeout(4500),
        headers: { 'User-Agent': 'NewsIn5-Editorial-Aggregator/1.0' },
      });
      if (!res.ok) return [];
      const xml = await res.text();
      return parseRssXmlItems(xml, feed.category);
    })
  );

  const collected: InvestigatedNewsItem[] = [];
  const groundingSources: GroundedSource[] = [];
  const seenUrls = new Set<string>();

  // Interleave stories across feeds so every selected interest is represented
  const perFeed = responses
    .filter((r): r is PromiseFulfilledResult<InvestigatedNewsItem[]> => r.status === 'fulfilled')
    .map((r) => r.value);

  const maxPerFeed = Math.max(2, ...perFeed.map((arr) => arr.length));
  for (let round = 0; round < maxPerFeed; round++) {
    for (const feedItems of perFeed) {
      const item = feedItems[round];
      if (item) {
        collected.push(item);
        if (item.sourceUrl && !seenUrls.has(item.sourceUrl)) {
          seenUrls.add(item.sourceUrl);
          groundingSources.push({ title: item.sourceName, url: item.sourceUrl });
        }
      }
    }
  }

  const deduped = deduplicateStories(collected);
  return {
    items: deduped.slice(0, targetCount),
    groundingSources,
    liveRetrieved: deduped.length > 0,
  };
}

function parseRssXmlItems(xml: string, category: string): InvestigatedNewsItem[] {
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
  const items: InvestigatedNewsItem[] = [];

  for (const rawItem of itemMatches.slice(0, 6)) {
    const rawTitle = extractXmlTag(rawItem, 'title');
    const rawLink = extractXmlTag(rawItem, 'link');
    const rawDesc = extractXmlTag(rawItem, 'description');
    const rawPubDate = extractXmlTag(rawItem, 'pubDate');
    const rawSource = extractXmlTag(rawItem, 'source');

    const titleClean = stripHtmlAndDecode(rawTitle);
    const linkClean = sanitizeExternalUrl(stripHtmlAndDecode(rawLink));
    const descClean = stripHtmlAndDecode(rawDesc);

    if (!titleClean || !linkClean) continue;

    // Google News titles often end with " - Publisher Name"
    let headline = titleClean;
    let publisher = stripHtmlAndDecode(rawSource);
    const lastDash = titleClean.lastIndexOf(' - ');
    if (lastDash > 18 && !publisher) {
      headline = titleClean.slice(0, lastDash).trim();
      publisher = titleClean.slice(lastDash + 3).trim();
    }
    if (!publisher) {
      try {
        publisher = new URL(linkClean).hostname.replace(/^www\./, '');
      } catch {
        publisher = 'News Wire';
      }
    }

    const formattedDate = formatPubDate(rawPubDate);
    const factualBrief =
      descClean && descClean.length > 35 && descClean.toLowerCase() !== headline.toLowerCase()
        ? descClean
        : `${headline} — reported by ${publisher}.`;

    items.push({
      rawHeadline: headline,
      category,
      sourceName: publisher,
      publishedAt: formattedDate,
      sourceUrl: linkClean,
      factualBrief,
      supportingContext: `Published by ${publisher} (${formattedDate}) under ${category} coverage.`,
      confirmedPoints: [factualBrief],
      uncertainties: [
        'Full article details and developing follow-ups are available at the original publisher link.',
      ],
    });
  }

  return items;
}

function extractXmlTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  if (!match) return '';
  return match[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1').trim();
}

function stripHtmlAndDecode(input: string): string {
  if (!input) return '';
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatPubDate(raw: string): string {
  if (!raw) return 'Recent';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function parseStoryMarkers(
  rawText: string,
  groundingSources: GroundedSource[]
): InvestigatedNewsItem[] {
  const blocks = rawText.split('===STORY===').slice(1);
  const results: InvestigatedNewsItem[] = [];

  blocks.forEach((block, index) => {
    const endIdx = block.indexOf('===END===');
    const cleanBlock = endIdx !== -1 ? block.slice(0, endIdx) : block;

    const getField = (label: string): string => {
      const regex = new RegExp(`^${label}:\\s*(.+)$`, 'im');
      const match = cleanBlock.match(regex);
      return match ? match[1].trim() : '';
    };

    const rawHeadline = getField('HEADLINE');
    const factualBrief = getField('FACTS');
    if (!rawHeadline || !factualBrief) {
      return;
    }

    const explicitUrl = sanitizeExternalUrl(getField('URL'));
    const fallbackGrounding = groundingSources[index] ?? groundingSources[0];
    const sourceUrl = explicitUrl || fallbackGrounding?.url || '';

    const confirmedRaw = getField('CONFIRMED');
    const uncertainRaw = getField('UNCERTAIN');

    results.push({
      rawHeadline,
      category: getField('CATEGORY') || 'World',
      sourceName: getField('SOURCE') || fallbackGrounding?.title || 'Verified Web Source',
      publishedAt: getField('PUBLISHED') || 'Recent report',
      sourceUrl,
      factualBrief,
      supportingContext: getField('CONTEXT') || '',
      confirmedPoints: confirmedRaw
        ? confirmedRaw
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean)
        : [factualBrief],
      uncertainties: uncertainRaw
        ? uncertainRaw
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
    });
  });

  return results;
}

function deduplicateStories(items: InvestigatedNewsItem[]): InvestigatedNewsItem[] {
  const unique: InvestigatedNewsItem[] = [];
  for (const item of items) {
    const wordsA = new Set(
      item.rawHeadline
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 3)
    );
    const isDuplicate = unique.some((existing) => {
      const wordsB = new Set(
        existing.rawHeadline
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, '')
          .split(/\s+/)
          .filter((w) => w.length > 3)
      );
      if (wordsA.size === 0 || wordsB.size === 0) {
        return false;
      }
      let overlap = 0;
      for (const w of wordsA) {
        if (wordsB.has(w)) {
          overlap++;
        }
      }
      return overlap / Math.min(wordsA.size, wordsB.size) >= 0.6;
    });
    if (!isDuplicate) {
      unique.push(item);
    }
  }
  return unique;
}
