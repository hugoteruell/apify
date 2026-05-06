import { anthropic } from '@ai-sdk/anthropic';
import { generateObject, stepCountIs, streamText } from 'ai';
import {
    actionPlanSchema,
    type ActionPlan,
    type AnalysisInput,
    type ScoreResult,
} from '../analysis/types.js';
import { createApifyMCP } from './mcp-client.js';
import { AGENT_SYSTEM_PROMPT } from './system-prompt.js';
import type { Emitter } from '../orchestrator.js';
import { SONNET_MODEL } from '../config/models.js';

// Sonnet for both agent + formatter — Opus burns ~3x the tokens for the same
// reasoning depth and the FREE-tier rate limit is 30k input tokens/minute.
const AGENT_MODEL = SONNET_MODEL;
const FORMATTER_MODEL = SONNET_MODEL;

interface AgentContext {
    name: string;
    sector: string;
    competitors: string[];
}

function buildAgentPrompt(
    score: ScoreResult,
    raw: AnalysisInput,
    ctx: AgentContext
): string {
    return `Company: ${ctx.name}
Sector: ${ctx.sector}
Competitors of interest: ${ctx.competitors.join(', ') || 'none'}

Calculated score: ${score.total}/100 — ${score.label}
Dimensions:
${Object.entries(score.dimensions)
    .map(
        ([k, v]) =>
            `  - ${k}: ${v.score}/100 (weight ${v.weight}) — ${v.breakdown.slice(0, 3).join('; ')}`
    )
    .join('\n')}

Collected data summary:
- Glassdoor: ${raw.glassdoor ? `${raw.glassdoor.summary.totalReviews} reviews, ${raw.glassdoor.summary.avgRating}/5, recommend ${(raw.glassdoor.summary.recommendRate * 100) | 0}%` : 'not available'}
- BBB: ${raw.bbb ? `${raw.bbb.bbbRating} (${raw.bbb.bbbScore}), ${raw.bbb.totalComplaints} complaints` : 'not available'}
- Multi-platform: ${raw.multiPlatform ? `${raw.multiPlatform.totalReviews} reviews across ${Object.keys(raw.multiPlatform.summary).length} platforms — ${Object.entries(raw.multiPlatform.summary).map(([p, s]) => `${p}:${s.avgRating ?? '?'}/5`).join(', ')}` : 'not available'}
- Media mentions: ${raw.mentions ? `${raw.mentions.totalMentions} (T1:${raw.mentions.byTier.tier1} T2:${raw.mentions.byTier.tier2} T3:${raw.mentions.byTier.tier3})` : 'not available'}
- Website: ${raw.website ? `${raw.website.pagesCrawled} pages, schema=${raw.website.schemaTypes.join('|') || 'none'}, llms.txt=${raw.website.hasLlmsTxt}, AI-crawlable=${raw.website.aiCrawlable}` : 'not available'}
- LLM probe: ${raw.llmProbe ? `${raw.llmProbe.appearances}/${raw.llmProbe.promptsRun} appearances (${(raw.llmProbe.llmRecommendationRate * 100).toFixed(0)}%), avg position ${raw.llmProbe.avgPosition ?? 'n/a'}, competitors: ${raw.llmProbe.competitorBenchmark.map((c) => `${c.name} ${(c.rate * 100) | 0}%`).join(', ')}` : 'not available'}
- Sentiment: ${raw.sentiment ? `score ${raw.sentiment.sentimentScore}, top negatives: ${raw.sentiment.mainNegativeTopics.map((t) => t.topic).slice(0, 3).join(' | ')}` : 'not available'}

Decide if you need additional Apify MCP tool calls (max 3). Then write the action plan. When you finish, output a final message starting with the literal token "FINAL_PLAN:" followed by your prose recommendations covering: executive summary, top gaps with evidence, an ordered action plan of at least 6 items, competitor insight, quick wins for 30 days, long-term bets for 90 days.`;
}

interface AgentTraceStep {
    step: number;
    reasoning: string;
    toolCalled?: string;
    toolResult?: string;
}

export async function runAgent(
    score: ScoreResult,
    raw: AnalysisInput,
    ctx: AgentContext,
    emit: Emitter
): Promise<ActionPlan> {
    const mcp = await createApifyMCP();
    const trace: AgentTraceStep[] = [];
    let stepCounter = 0;

    try {
        // Phase 1 — let the agent reason and call MCP tools, streaming events.
        const stream = streamText({
            model: anthropic(AGENT_MODEL),
            system: AGENT_SYSTEM_PROMPT,
            prompt: buildAgentPrompt(score, raw, ctx),
            tools: mcp.tools,
            stopWhen: stepCountIs(5),
            maxOutputTokens: 4000,
            maxRetries: 1,
        });

        let textBuffer = '';
        let pendingReasoning = '';

        for await (const part of stream.fullStream) {
            if (part.type === 'text-delta') {
                textBuffer += part.text;
                pendingReasoning += part.text;
            } else if (part.type === 'tool-call') {
                stepCounter += 1;
                const reasoning = pendingReasoning.trim() || 'Calling tool to gather more evidence.';
                pendingReasoning = '';
                const stepEntry: AgentTraceStep = {
                    step: stepCounter,
                    reasoning: reasoning.slice(0, 600),
                    toolCalled: part.toolName,
                };
                trace.push(stepEntry);
                emit('agent_step', stepEntry);
            } else if (part.type === 'tool-result') {
                const last = trace[trace.length - 1];
                if (last && last.toolCalled) {
                    last.toolResult = JSON.stringify(part.output ?? part).slice(0, 600);
                    emit('agent_step', { ...last });
                }
            }
        }

        const finalText = textBuffer;
        if (finalText.trim()) {
            stepCounter += 1;
            const synthesis: AgentTraceStep = {
                step: stepCounter,
                reasoning: 'Synthesizing recommendations from data and tool results.',
            };
            trace.push(synthesis);
            emit('agent_step', synthesis);
        }

        // Phase 2 — turn the agent's prose into the strict ActionPlan schema.
        const { object } = await generateObject({
            model: anthropic(FORMATTER_MODEL),
            schema: actionPlanSchema,
            maxOutputTokens: 8000,
            maxRetries: 1,
            system: 'You convert reputation analysis prose into structured JSON matching the schema. Preserve all specific facts, evidence and concrete steps. Do not invent new ones.',
            prompt: `Convert the following analysis into the structured action plan schema. Include the agent trace exactly as provided.\n\n<analysis>\n${finalText.trim() || 'No agent output captured. Generate a best-effort plan from the structured data instead.'}\n</analysis>\n\n<agent-trace>\n${JSON.stringify(trace, null, 2)}\n</agent-trace>`,
        });

        // Ensure agentTrace from streaming is preserved even if the LLM dropped it.
        if (!object.agentTrace || object.agentTrace.length === 0) {
            object.agentTrace = trace;
        }

        return object;
    } finally {
        await mcp.close();
    }
}
