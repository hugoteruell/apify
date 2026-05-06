import { z } from 'zod';

/* ----------------------------- Input ----------------------------- */

export type Sector =
    | 'b2b_saas'
    | 'ecommerce'
    | 'professional_services'
    | 'apify_marketplace'
    | 'default';

export interface AnalyzeInput {
    name: string;
    domain: string;
    sector: Sector;
    location?: string;
    glassdoorUrl?: string;
    competitors: string[];
}

/* --------------------------- Collectors --------------------------- */

export interface GlassdoorReview {
    rating: number;
    title: string;
    pros: string;
    cons: string;
    date: string;
    role: string;
    recommends: boolean;
    ceoApproval: string;
    employerResponse: boolean;
    location: string;
}

export interface GlassdoorData {
    reviews: GlassdoorReview[];
    summary: {
        totalReviews: number;
        avgRating: number;
        recommendRate: number;
        ceoApprovalRate: number;
        responseRate: number;
        last90DaysCount: number;
        negativeRecent: number;
    };
}

export interface BBBData {
    bbbRating: string;
    bbbScore: number;
    accredited: boolean;
    yearsInBusiness: number;
    totalComplaints: number;
    closedComplaints: number;
    customerReviewsAvg: number;
    reviews: unknown[];
    complaints: unknown[];
}

export interface MultiPlatformData {
    raw: unknown[];
    byPlatform: Record<string, unknown[]>;
    summary: Record<
        string,
        {
            count: number;
            avgRating: number | null;
            recentNegative: number;
            responseRate: number;
        }
    >;
    totalReviews: number;
}

export interface MentionsData {
    totalMentions: number;
    byTier: { tier1: number; tier2: number; tier3: number };
    byDomain: Record<string, number>;
    mentions: Array<{
        title: string;
        url: string;
        domain: string;
        description: string;
        query: string;
        tier: number;
    }>;
}

export interface WebsiteData {
    pagesCrawled: number;
    schemaTypes: string[];
    hasOrganizationSchema: boolean;
    hasFAQSchema: boolean;
    hasProductSchema: boolean;
    meta: {
        title: string;
        description: string;
        ogTitle: string;
        ogImage: string;
    };
    pages: {
        hasAbout: boolean;
        hasFAQ: boolean;
        hasComparison: boolean;
        useCaseCount: number;
        hasGlossary: boolean;
    };
    hasLlmsTxt: boolean;
    blockedAIBots: string[];
    aiCrawlable: boolean;
    contentSamples: Array<{ url: string; title: string; excerpt: string }>;
}

export interface LLMProbePerPrompt {
    prompt: string;
    appeared: boolean;
    position: number | null;
    competitorsAppeared: string[];
    rawAnswer: string;
}

export interface LLMProbeData {
    llmRecommendationRate: number;
    promptsRun: number;
    appearances: number;
    avgPosition: number | null;
    perPrompt: LLMProbePerPrompt[];
    competitorBenchmark: Array<{ name: string; appearances: number; rate: number }>;
}

/* ---------------------------- Sentiment --------------------------- */

export const sentimentSchema = z.object({
    sentimentScore: z.number().min(-1).max(1),
    mainPositiveTopics: z
        .array(z.object({ topic: z.string(), frequency: z.number() }))
        .max(8),
    mainNegativeTopics: z
        .array(z.object({ topic: z.string(), frequency: z.number() }))
        .max(8),
    criticalIssues: z.array(z.string()).max(8),
    strengthHighlights: z.array(z.string()).max(8),
    representativeQuotes: z
        .array(z.object({ source: z.string(), quote: z.string() }))
        .max(10),
    aiRiskFactors: z.array(z.string()).max(8),
});
export type SentimentData = z.infer<typeof sentimentSchema>;

/* ----------------------------- Score ------------------------------ */

export type DimensionKey =
    | 'entity'
    | 'content'
    | 'authority'
    | 'socialReputation'
    | 'technicalSignals'
    | 'llmPresence';

export interface DimensionResult {
    score: number;
    weight: number;
    breakdown: string[];
}

export interface ScoreResult {
    total: number;
    label: string;
    dimensions: Record<DimensionKey, DimensionResult>;
}

/* ----------------- Bundle of all collected data ------------------- */

export interface AnalysisInput {
    glassdoor: GlassdoorData | null;
    bbb: BBBData | null;
    multiPlatform: MultiPlatformData | null;
    mentions: MentionsData | null;
    website: WebsiteData | null;
    llmProbe: LLMProbeData | null;
    sentiment: SentimentData | null;
}

/* --------------------------- Action plan -------------------------- */

export const actionPlanSchema = z.object({
    // Leadership section — for the CMO to consume and validate
    leadership: z.object({
        executiveSummary: z.string(),
        headlineNumber: z.string(),
        topGaps: z.array(
            z.object({
                area: z.string(),
                diagnostic: z.string(),
                evidenceFromData: z.string(),
                gapVsCompetitor: z.string().optional(),
            })
        ),
        competitorInsight: z.string(),
        aiVisibilityNarrative: z.string(),
    }),

    // Execution section — for the execution team to ship
    execution: z.object({
        actionPlan: z
            .array(
                z.object({
                    priority: z.number(),
                    title: z.string(),
                    dimension: z.enum([
                        'entity',
                        'content',
                        'authority',
                        'socialReputation',
                        'technicalSignals',
                        'llmPresence',
                    ]),
                    area: z.enum([
                        'Content',
                        'PR & Media',
                        'Technical SEO',
                        'Reputation Management',
                        'Community',
                    ]),
                    owner: z.string(),
                    impact: z.enum(['high', 'medium', 'low']),
                    effort: z.enum(['low', 'medium', 'high']),
                    estimatedScoreGain: z.number(),
                    whyItMatters: z.string(),
                    description: z.string(),
                    concreteSteps: z.array(z.string()),
                    successMetric: z.string(),
                    timeframe: z.enum(['1 week', '1 month', '3 months']),
                    exampleCompany: z.string().optional(),
                    evidenceFromData: z.string(),
                })
            )
            .min(6),
        quickWins30Days: z.array(z.string()),
        longTermBets90Days: z.array(z.string()),
    }),

    agentTrace: z
        .array(
            z.object({
                step: z.number(),
                reasoning: z.string(),
                toolCalled: z.string().optional(),
                toolResult: z.string().optional(),
            })
        )
        .optional(),
});
export type ActionPlan = z.infer<typeof actionPlanSchema>;

/* --------------------- Competitor radar shapes -------------------- */

export interface CompetitorScore {
    name: string;
    total: number;
    dimensions: Record<DimensionKey, number>;
}

export interface HistoryPoint {
    month: string;
    score: number;
}

/* --------------------------- Final output ------------------------- */

export interface AnalyzeOutput {
    input: AnalyzeInput;
    generatedAt: string;
    slug: string;
    score: ScoreResult;
    raw: AnalysisInput;
    actionPlan: ActionPlan;
    history?: HistoryPoint[];
    competitorScores?: CompetitorScore[];
}
