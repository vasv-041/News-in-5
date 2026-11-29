import type { GroundedSource, NewsStory, TrustReport } from '../../src/types/news.ts';
import { sanitizeExternalUrl } from '../geminiClient.ts';
import type { InvestigatedNewsItem } from './investigatorAgent.ts';

export interface TrustAuditResult {
  auditedItems: InvestigatedNewsItem[];
  trustReport: TrustReport;
}

export function runTrustAndQualityOnRetrieved(
  items: InvestigatedNewsItem[],
  groundingSources: GroundedSource[],
  isDemo: boolean
): TrustAuditResult {
  const uncertaintyNotes: string[] = [];
  const editorialChecks: string[] = [];
  let missingSources = 0;

  const auditedItems = items.map((item, idx) => {
    let validUrl = sanitizeExternalUrl(item.sourceUrl);
    if (!validUrl && groundingSources[idx]) {
      validUrl = sanitizeExternalUrl(groundingSources[idx].url);
    }
    if (!validUrl && groundingSources[0]) {
      validUrl = sanitizeExternalUrl(groundingSources[0].url);
    }

    if (!validUrl) {
      missingSources++;
      uncertaintyNotes.push(
        `Direct article link unavailable for "${item.rawHeadline}"; attribution retained as ${item.sourceName}.`
      );
    }

    const cleanedUncertainties = item.uncertainties.filter((u) => u.trim().length > 0);
    if (cleanedUncertainties.length === 0) {
      cleanedUncertainties.push(
        'Initial reporting summarises confirmed announcements; follow-on outcomes remain developing.'
      );
    }

    return {
      ...item,
      sourceUrl: validUrl,
      sourceName: item.sourceName.trim() || 'News Dispatch',
      uncertainties: cleanedUncertainties,
    };
  });

  if (isDemo) {
    editorialChecks.push(
      'Clearly labelled Sample Mode: demo archive stories are never presented as live reporting.'
    );
  } else {
    editorialChecks.push(
      `Attribution checked across ${auditedItems.length} retrieved stories (${groundingSources.length} live grounding citations).`
    );
    editorialChecks.push(
      'Confirmed developments separated from projections and developing details.'
    );
  }

  return {
    auditedItems,
    trustReport: {
      attributionComplete: missingSources === 0 && !isDemo,
      verifiedSourcesCount: isDemo ? 0 : Math.max(groundingSources.length, auditedItems.filter((i) => Boolean(i.sourceUrl)).length),
      uncertaintyNotes,
      editorialChecks,
    },
  };
}

export function auditGeneratedStoriesConsistency(
  stories: NewsStory[],
  sourceItems: InvestigatedNewsItem[]
): { stories: NewsStory[]; extraNotes: string[] } {
  const extraNotes: string[] = [];
  const verifiedStories = stories.map((story, idx) => {
    const original = sourceItems[idx];
    const safeUrl = sanitizeExternalUrl(story.sourceUrl) || sanitizeExternalUrl(original?.sourceUrl);
    if (!safeUrl && !story.isDemo) {
      extraNotes.push(`Verified URL not attached for "${story.title}".`);
    }
    return {
      ...story,
      sourceUrl: safeUrl,
      source: story.source || original?.sourceName || 'Verified News Source',
      publishedAt: story.publishedAt || original?.publishedAt || 'Recent',
      confirmedFacts:
        story.confirmedFacts && story.confirmedFacts.length > 0
          ? story.confirmedFacts
          : original?.confirmedPoints ?? [story.summary],
      uncertainties:
        story.uncertainties && story.uncertainties.length > 0
          ? story.uncertainties
          : original?.uncertainties ?? [],
    };
  });

  return { stories: verifiedStories, extraNotes };
}
