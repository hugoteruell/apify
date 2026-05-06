import { anthropic } from '@ai-sdk/anthropic';
import { generateObject } from 'ai';
import {
    actionPlanSchema,
    type ActionPlan,
    type AnalysisInput,
    type AnalyzeInput,
    type ScoreResult,
} from '../analysis/types.js';
import { SONNET_MODEL } from '../config/models.js';

const MODEL = SONNET_MODEL;

/**
 * Fallback action plan generator used when the Apify MCP connection fails.
 * Produces the same structured plan, just without dynamic tool use.
 */
export async function fallbackActionPlan(
    score: ScoreResult,
    raw: AnalysisInput,
    input: AnalyzeInput
): Promise<ActionPlan> {
    const summary = {
        score,
        sentiment: raw.sentiment,
        bbb: raw.bbb && {
            rating: raw.bbb.bbbRating,
            score: raw.bbb.bbbScore,
            complaints: raw.bbb.totalComplaints,
        },
        glassdoor: raw.glassdoor?.summary,
        multiPlatform: raw.multiPlatform?.summary,
        mentions: raw.mentions?.byTier,
        website: raw.website && {
            pagesCrawled: raw.website.pagesCrawled,
            schemaTypes: raw.website.schemaTypes,
            hasLlmsTxt: raw.website.hasLlmsTxt,
            aiCrawlable: raw.website.aiCrawlable,
            pages: raw.website.pages,
        },
        llmProbe: raw.llmProbe && {
            rate: raw.llmProbe.llmRecommendationRate,
            avgPosition: raw.llmProbe.avgPosition,
            competitorBenchmark: raw.llmProbe.competitorBenchmark,
        },
    };

    const { object } = await generateObject({
        model: anthropic(MODEL),
        schema: actionPlanSchema,
        maxOutputTokens: 4000,
        maxRetries: 1,
        system: 'You are a senior consultant in Generative Engine Optimization. Generate a prioritized, evidence-based action plan from the provided summary. Be specific. Each action must reference data from the summary.',
        prompt: `Company: ${input.name}\nDomain: ${input.domain}\nSector: ${input.sector}\nCompetitors: ${input.competitors.join(', ')}\n\nSummary:\n${JSON.stringify(summary, null, 2)}`,
    });

    return object;
}
