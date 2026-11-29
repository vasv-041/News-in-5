import type { NewsStory, PerspectiveAnalysis, PerspectiveLens, UserProfile } from '../src/types/news.ts';

export const DEMO_STORIES: NewsStory[] = [
  {
    id: 'demo-india-ai-mission',
    title: 'Sample Dispatch: National AI Compute & Skilling Expansion Reviewed',
    category: 'AI',
    source: 'News in 5 Sample Archive',
    publishedAt: 'Sample Briefing · Offline Fallback',
    sourceUrl: 'https://www.indiaai.gov.in/',
    summary:
      'Sample demonstration story illustrating how national AI compute access, public datasets, and university research grants are tracked in your morning briefing.',
    whyItMatters:
      'Public compute subsidies lower barriers for university researchers and early-stage startups building regional-language AI applications.',
    background:
      'When live news retrieval is offline or unconfigured, News in 5 clearly labels sample dispatches so you can audition the radio player, Perspective Dial, and voice workflows without mistaking sample items for live headlines.',
    presenterScript:
      'Let us begin with a sample technology dispatch. Public AI compute initiatives aim to give researchers and startups shared access to high-speed processors, particularly for local-language models. For students and developers, the real shift is lower infrastructure cost, though long-term execution timelines remain dependent on procurement schedules.',
    estimatedSeconds: 65,
    frequencyLabel: '94.3 FM',
    isDemo: true,
    confirmedFacts: [
      'This is a clearly labelled sample story displayed because live search retrieval was unavailable.',
      'Shared compute pools are designed to reduce GPU access costs for academic teams and startups.',
    ],
    uncertainties: [
      'Live publication timestamps and current policy updates require an active Gemini Search connection.',
    ],
  },
  {
    id: 'demo-clean-grid-storage',
    title: 'Sample Dispatch: Grid-Scale Battery Storage Auctions & Renewable Integration',
    category: 'Environment',
    source: 'News in 5 Sample Archive',
    publishedAt: 'Sample Briefing · Offline Fallback',
    sourceUrl: 'https://mnre.gov.in/',
    summary:
      'Sample briefing story examining how utility-scale battery storage helps solar and wind power meet evening peak electricity demand.',
    whyItMatters:
      'Reliable evening dispatch determines whether renewable energy can replace coal peaking plants without raising consumer tariffs.',
    background:
      'Solar generation peaks at midday while household demand surges after sunset. Utility storage tenders pair solar parks with multi-hour battery banks.',
    presenterScript:
      'Turning to energy and climate in our sample rundown. Grid operators are increasingly pairing solar installations with multi-hour battery banks so daytime sunshine can power evening homes. Analysts note that falling lithium-ion pack prices have improved auction viability, though grid transmission upgrades remain a key bottleneck.',
    estimatedSeconds: 60,
    frequencyLabel: '98.1 FM',
    isDemo: true,
    confirmedFacts: [
      'Sample illustration of renewable grid storage economics.',
      'Peak household electricity demand generally occurs after sunset.',
    ],
    uncertainties: [
      'Current tender tariffs and state-by-state capacity awards require live retrieval.',
    ],
  },
  {
    id: 'demo-global-trade-supply',
    title: 'Sample Dispatch: Regional Manufacturing & Semiconductor Supply Corridors',
    category: 'Business',
    source: 'News in 5 Sample Archive',
    publishedAt: 'Sample Briefing · Offline Fallback',
    sourceUrl: 'https://www.wto.org/',
    summary:
      'Sample business report looking at how electronics assemblers and component suppliers are diversifying manufacturing footprints across Asia.',
    whyItMatters:
      'Supply chain diversification shapes capital investment, skilled engineering jobs, and export competitiveness over the coming decade.',
    background:
      'Global electronics firms have increasingly adopted multi-country assembly strategies to reduce single-corridor concentration risk.',
    presenterScript:
      'In business and global trade, our sample report looks at electronics supply corridors. Manufacturers continue spreading assembly and packaging facilities across multiple Asian hubs to manage tariff and logistics risk. Economists caution that component ecosystems take years to mature alongside final assembly lines.',
    estimatedSeconds: 60,
    frequencyLabel: '101.7 FM',
    isDemo: true,
    confirmedFacts: [
      'Sample story demonstrating business & economy editorial framing.',
      'Supply chain diversification involves both final assembly and upstream component suppliers.',
    ],
    uncertainties: [
      'Quarterly shipment figures and live market movements require live retrieval.',
    ],
  },
  {
    id: 'demo-public-health-telemedicine',
    title: 'Sample Dispatch: Rural Telemedicine Networks & Primary Care Diagnostics',
    category: 'Health',
    source: 'News in 5 Sample Archive',
    publishedAt: 'Sample Briefing · Offline Fallback',
    sourceUrl: 'https://www.who.int/',
    summary:
      'Sample health briefing on how point-of-care diagnostics and remote specialist consultations are expanding primary healthcare reach.',
    whyItMatters:
      'Earlier screening at community clinics reduces travel burdens for families and catches chronic conditions before hospitalisation.',
    background:
      'Public health networks increasingly connect rural clinics with district hospital specialists over low-bandwidth video links.',
    presenterScript:
      'Finally, in our sample health note, community clinics are pairing portable screening kits with remote specialist consultations. Public health researchers emphasise that reliable internet connectivity and trained local health workers matter just as much as the digital tools themselves.',
    estimatedSeconds: 55,
    frequencyLabel: '104.5 FM',
    isDemo: true,
    confirmedFacts: [
      'Sample story demonstrating health & social impact coverage.',
      'Point-of-care diagnostics depend on trained frontline staff and reliable clinic infrastructure.',
    ],
    uncertainties: [
      'Current rollout numbers and state health budgets require live retrieval.',
    ],
  },
];

export function buildDemoStoriesForProfile(profile: UserProfile): NewsStory[] {
  const targetCount =
    profile.durationMinutes <= 2
      ? 2
      : profile.durationMinutes <= 5
        ? 3
        : 4;

  const interestsLower = profile.interests.map((i) => i.toLowerCase());
  const ranked = [...DEMO_STORIES].sort((a, b) => {
    const aMatch = interestsLower.some(
      (i) => a.category.toLowerCase().includes(i) || a.title.toLowerCase().includes(i)
    );
    const bMatch = interestsLower.some(
      (i) => b.category.toLowerCase().includes(i) || b.title.toLowerCase().includes(i)
    );
    return Number(bMatch) - Number(aMatch);
  });

  return ranked.slice(0, targetCount);
}

export function buildDemoPerspective(
  story: NewsStory,
  lens: PerspectiveLens | string,
  question?: string
): PerspectiveAnalysis {
  return {
    storyId: story.id,
    storyTitle: story.title,
    lens,
    question,
    explanation: `Sample Perspective (${lens}): Looking at "${story.title}" through the ${lens.toLowerCase()} lens highlights second-order effects on budgets, access, and daily decisions without altering the underlying sample facts. Connect a Gemini API key in Settings > Secrets for live search-grounded perspective analysis.`,
    keyTakeaways: [
      `Core lens focus: ${lens} implications of ${story.category.toLowerCase()} developments.`,
      story.whyItMatters,
      'Underlying facts remain unchanged across every analytical perspective.',
    ],
    confirmedFacts: story.confirmedFacts,
    uncertainties: [
      ...story.uncertainties,
      'Live external verification was not run because the service is currently in clearly labelled Sample Mode.',
    ],
    sources: [{ title: story.source, url: story.sourceUrl }],
    isDemo: true,
    generatedAt: new Date().toISOString(),
  };
}
