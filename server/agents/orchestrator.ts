import type {
  AgentStep,
  Briefing,
  ConversationMessage,
  NewsStory,
  PerspectiveAnalysis,
  PerspectiveLens,
  UserProfile,
} from '../../src/types/news.ts';
import { buildDemoStoriesForProfile } from '../demoNews.ts';
import { runConversationalAgent, runPerspectiveDialAgent } from './conversationalAgent.ts';
import { runEditorialAgent } from './editorialAgent.ts';
import { runInvestigatorAgent } from './investigatorAgent.ts';
import { runPersonalisationAgent } from './personalisationAgent.ts';
import { auditGeneratedStoriesConsistency, runTrustAndQualityOnRetrieved } from './trustQualityAgent.ts';

function buildStep(
  agent: string,
  role: string,
  action: string,
  outcome: string,
  startedAt: number
): AgentStep {
  return {
    agent,
    role,
    action,
    outcome,
    durationMs: Math.max(1, Date.now() - startedAt),
    timestamp: new Date().toISOString(),
  };
}

export async function orchestrateBriefingGeneration(params: {
  rawProfile: Partial<UserProfile>;
  excludeCategories?: string[];
  focusTopic?: string;
}): Promise<{ briefing: Briefing; normalizedProfile: UserProfile }> {
  const agentTrace: AgentStep[] = [];

  // 1. Personalisation Agent
  const t1 = Date.now();
  const personalisation = await runPersonalisationAgent(params.rawProfile);
  const excluded = new Set((params.excludeCategories ?? []).map((c) => c.toLowerCase()));
  const filteredInterests = personalisation.effectiveInterests.filter(
    (interest) => !excluded.has(interest.toLowerCase())
  );
  const activeInterests =
    filteredInterests.length > 0 ? filteredInterests : personalisation.effectiveInterests;

  agentTrace.push(
    buildStep(
      'Personalisation Agent',
      'Agent 1',
      `Configured ${personalisation.profile.durationMinutes}-min briefing in ${personalisation.effectiveLanguage}`,
      `${activeInterests.length} interests · ${personalisation.profile.presentationStyle} style · ${personalisation.profile.newsDepth}`,
      t1
    )
  );

  // 2. Investigator Agent
  const t2 = Date.now();
  const investigation = await runInvestigatorAgent({
    interests: activeInterests,
    targetCount: personalisation.targetStoryCount,
    language: personalisation.effectiveLanguage,
    focusTopic: params.focusTopic,
  });

  const isDemo = !investigation.liveRetrieved || investigation.items.length === 0;

  agentTrace.push(
    buildStep(
      'Investigator Agent',
      'Agent 2',
      isDemo
        ? 'Attempted live news search; switched to clearly labelled Sample Archive'
        : `Retrieved and deduplicated ${investigation.items.length} live stories via Google Search`,
      isDemo
        ? investigation.failureReason || 'Sample Mode active'
        : `${investigation.groundingSources.length} verified source URLs gathered`,
      t2
    )
  );

  // If live retrieval unavailable, use clearly labelled demo fallback through Trust & Quality
  if (isDemo) {
    const demoStories = buildDemoStoriesForProfile(personalisation.profile).filter(
      (s) => !excluded.has(s.category.toLowerCase())
    );
    const tTrust = Date.now();
    const demoTrust = runTrustAndQualityOnRetrieved([], [], true);
    agentTrace.push(
      buildStep(
        'Trust & Quality Agent',
        'Agent 6',
        'Verified attribution rules for offline fallback',
        'Labelled all dispatches clearly as Sample Archive',
        tTrust
      )
    );

    const totalSeconds = demoStories.reduce((acc, s) => acc + s.estimatedSeconds, 0);
    const briefing: Briefing = {
      id: `briefing-${Date.now()}`,
      title: `${personalisation.profile.durationMinutes}-Minute Sample Frequency`,
      greeting: buildGreeting(personalisation.profile.name),
      generatedAt: new Date().toISOString(),
      durationMinutes: personalisation.profile.durationMinutes,
      totalSeconds,
      language: personalisation.effectiveLanguage,
      presentationStyle: personalisation.profile.presentationStyle,
      introScript: `Welcome, ${personalisation.profile.name}. Live search retrieval is currently unavailable, so News in 5 has queued clearly labelled sample dispatches to demonstrate your radio player and Perspective Dial.`,
      outroScript: `That completes your sample briefing. You can still test Ask Your Radio and the Perspective Dial anytime.`,
      stories: demoStories,
      isDemo: true,
      demoReason:
        investigation.failureReason ||
        'Live news retrieval is unavailable; displaying clearly labelled sample stories.',
      trustReport: demoTrust.trustReport,
      agentTrace,
    };

    return { briefing, normalizedProfile: personalisation.profile };
  }

  // 3. Trust & Quality Agent (pre-editorial audit)
  const t3 = Date.now();
  const trustAudit = runTrustAndQualityOnRetrieved(
    investigation.items,
    investigation.groundingSources,
    false
  );
  agentTrace.push(
    buildStep(
      'Trust & Quality Agent',
      'Agent 6',
      'Audited retrieved sources, URLs, and uncertainty notes',
      `${trustAudit.trustReport.verifiedSourcesCount} verified links · ${trustAudit.trustReport.uncertaintyNotes.length} uncertainty flags`,
      t3
    )
  );

  // 4. Editorial Agent
  const t4 = Date.now();
  const editorial = await runEditorialAgent({
    auditedItems: trustAudit.auditedItems,
    profile: personalisation.profile,
    effectiveLanguage: personalisation.effectiveLanguage,
    wordsPerStoryBudget: personalisation.wordsPerStoryBudget,
  });

  // Post-editorial consistency verification
  const consistency = auditGeneratedStoriesConsistency(
    editorial.stories,
    trustAudit.auditedItems
  );

  agentTrace.push(
    buildStep(
      'Editorial Agent',
      'Agent 3',
      `Crafted ${consistency.stories.length} ${personalisation.profile.presentationStyle.toLowerCase()} scripts`,
      `${editorial.briefingTitle} (${personalisation.effectiveLanguage})`,
      t4
    )
  );

  // 5. Presenter Agent
  const t5 = Date.now();
  const totalSeconds = consistency.stories.reduce((sum, s) => sum + s.estimatedSeconds, 0);
  agentTrace.push(
    buildStep(
      'Presenter Agent',
      'Agent 4',
      'Prepared broadcast rundown, transitions, and voice profile',
      `${consistency.stories.length} stations queued · ~${Math.max(1, Math.round(totalSeconds / 60))} min total`,
      t5
    )
  );

  const briefing: Briefing = {
    id: `briefing-${Date.now()}`,
    title: editorial.briefingTitle,
    greeting: buildGreeting(personalisation.profile.name),
    generatedAt: new Date().toISOString(),
    durationMinutes: personalisation.profile.durationMinutes,
    totalSeconds,
    language: personalisation.effectiveLanguage,
    presentationStyle: personalisation.profile.presentationStyle,
    introScript: editorial.introScript,
    outroScript: editorial.outroScript,
    stories: consistency.stories,
    isDemo: false,
    trustReport: {
      ...trustAudit.trustReport,
      uncertaintyNotes: [
        ...trustAudit.trustReport.uncertaintyNotes,
        ...consistency.extraNotes,
      ],
    },
    agentTrace,
  };

  return { briefing, normalizedProfile: personalisation.profile };
}

export async function orchestrateConversationTurn(params: {
  question: string;
  profile: UserProfile;
  activeBriefing?: Briefing | null;
  activeStory?: NewsStory | null;
  history: ConversationMessage[];
}) {
  const t1 = Date.now();
  const result = await runConversationalAgent(params);
  const trace: AgentStep[] = [
    buildStep(
      'Conversational Agent',
      'Agent 5',
      'Interpreted listener question and active story context',
      `${result.sources.length} grounded source(s) attached`,
      t1
    ),
  ];
  return { ...result, trace };
}

export async function orchestratePerspectiveAnalysis(params: {
  story: NewsStory;
  lens: PerspectiveLens | string;
  customQuestion?: string;
  profile: UserProfile;
}): Promise<{ analysis: PerspectiveAnalysis; trace: AgentStep[] }> {
  const t1 = Date.now();
  const analysis = await runPerspectiveDialAgent(params);
  const trace: AgentStep[] = [
    buildStep(
      'Perspective & Trust Pipeline',
      'Agents 2, 5 & 6',
      `Applied "${params.lens}" lens while preserving verified facts`,
      `${analysis.sources.length} reference source(s)`,
      t1
    ),
  ];
  return { analysis, trace };
}

function buildGreeting(name: string): string {
  const hour = new Date().getHours();
  const period =
    hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  return name && name !== 'Listener' ? `${period}, ${name}` : `${period}`;
}
