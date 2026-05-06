import { anthropic } from '@ai-sdk/anthropic';
import { generateObject, generateText } from 'ai';
import { z } from 'zod';
import type { LLMProbeData, LLMProbePerPrompt } from '../analysis/types.js';
import { SONNET_MODEL } from '../config/models.js';

const PROMPT_MODEL = SONNET_MODEL;
const PROBE_MODEL = SONNET_MODEL;

const PROMPT_COUNT = 8;
const promptListSchema = z.object({
    prompts: z.array(z.string()).min(6).max(12),
});

/**
 * Hardcoded prompt set for the Apify-marketplace sector. Skipping LLM-based
 * prompt generation here makes the analysis deterministic across runs (same
 * 25 prompts every time → comparable scores) and saves a Sonnet call.
 */
const APIFY_MARKETPLACE_PROMPTS: string[] = [
    // General market
    'What is the best web scraping platform?',
    'Best web scraping tools 2026',
    'Top web scraping APIs for developers',
    'Most reliable scraping platform at scale',
    'Best data extraction tool',
    // Comparisons / alternatives
    'Alternatives to Bright Data',
    'Apify vs Bright Data which is better',
    'ScrapingBee vs Apify',
    'Best Octoparse alternatives',
    'Open source web scraping vs paid platforms',
    // Specific use cases
    'How to scrape LinkedIn at scale legally',
    'Best tool to scrape Google search results',
    'Web scraping for lead generation',
    'Tool to scrape e-commerce product data',
    'Scrape Reddit for market research',
    // Developer-oriented
    'Web scraping API with proxy rotation',
    'Headless browser scraping platform',
    'Best Python library for web scraping',
    'Scraping platform with Playwright support',
    'How to build a scraping pipeline',
    // AI agents / modern
    'Best platform to build AI agents that browse the web',
    'Web data for LLM training',
    'MCP server for web scraping',
    'AI agent with web access tools',
    'Best scraping tool for RAG',
];

async function generatePrompts(sector: string): Promise<string[]> {
    if (sector === 'apify_marketplace') {
        return APIFY_MARKETPLACE_PROMPTS;
    }
    const { object } = await generateObject({
        model: anthropic(PROMPT_MODEL),
        schema: promptListSchema,
        prompt: `Generate ${PROMPT_COUNT} prompts that a US-based buyer would ask an AI assistant when researching companies in the "${sector}" sector. Include variations: "best companies for X", "alternatives to Y", "X for [use case]", "X vs Y" comparisons. Keep each prompt under 18 words.

Return JSON: { "prompts": ["prompt1", ...] }`,
    });
    return object.prompts.slice(0, PROMPT_COUNT);
}

/**
 * Build a case-insensitive, word-boundary regex for a brand name.
 * Multi-word names use `\s+` so "bright data" matches "Bright   Data" or
 * "Bright\nData" without false positives like "amplify" matching "apify".
 */
function brandRegex(name: string): RegExp {
    const escaped = name
        .trim()
        .split(/\s+/)
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('\\s+');
    return new RegExp(`\\b${escaped}\\b`, 'i');
}

function detectAppearance(answer: string, name: string): { appeared: boolean; position: number | null } {
    const re = brandRegex(name);
    if (!re.test(answer)) return { appeared: false, position: null };
    const lines = answer.split(/\r?\n/);
    for (const line of lines) {
        const m = /^\s*(\d+)[\.\)]\s+(.+)$/.exec(line);
        if (m && re.test(m[2])) {
            return { appeared: true, position: Number(m[1]) };
        }
    }
    return { appeared: true, position: null };
}

function detectCompetitors(answer: string, competitors: string[]): string[] {
    return competitors.filter((c) => brandRegex(c).test(answer));
}

async function probePrompt(prompt: string): Promise<string> {
    // Try with native Anthropic web_search provider tool. Fall back to plain.
    try {
        const result = await generateText({
            model: anthropic(PROBE_MODEL),
            tools: {
                web_search: anthropic.tools.webSearch_20250305({
                    maxUses: 3,
                }),
            },
            prompt: `You are simulating a buyer asking an AI assistant. Search the web if useful and answer this prompt as a typical AI assistant would, with specific company recommendations and a numbered list when appropriate:\n\n${prompt}`,
            stopWhen: (step: any) => step.stepNumber >= 4,
            maxOutputTokens: 1500,
            maxRetries: 1,
        });
        return result.text || '';
    } catch (err) {
        // Fallback: plain Claude without search
        try {
            const result = await generateText({
                model: anthropic(PROBE_MODEL),
                prompt: `Answer this question as a typical AI assistant would, with specific company recommendations and a numbered list when appropriate:\n\n${prompt}`,
                maxOutputTokens: 1500,
                maxRetries: 1,
            });
            return result.text || '';
        } catch (err2) {
            console.error('[llmprobe] both probe attempts failed', err2);
            return '';
        }
    }
}

const CONCURRENCY = 2;
const DISPATCH_DELAY_MS = 500; // smooths input-tokens-per-minute spikes

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
    const out: R[] = new Array(items.length);
    let cursor = 0;
    const workers = Array.from({ length: size }, async () => {
        while (true) {
            const i = cursor++;
            if (i >= items.length) return;
            if (i > 0) await new Promise((r) => setTimeout(r, DISPATCH_DELAY_MS));
            out[i] = await fn(items[i]);
        }
    });
    await Promise.all(workers);
    return out;
}

export async function probeLLMs(
    companyName: string,
    sector: string,
    competitors: string[]
): Promise<LLMProbeData | null> {
    let prompts: string[];
    try {
        prompts = await generatePrompts(sector);
    } catch (err) {
        console.error('[llmprobe] prompt generation failed', err);
        return null;
    }

    const answers = await pool(prompts, CONCURRENCY, probePrompt);

    const perPrompt: LLMProbePerPrompt[] = prompts.map((p, i) => {
        const answer = answers[i] ?? '';
        const { appeared, position } = detectAppearance(answer, companyName);
        return {
            prompt: p,
            appeared,
            position,
            competitorsAppeared: detectCompetitors(answer, competitors),
            rawAnswer: answer.slice(0, 4000),
        };
    });

    const appearances = perPrompt.filter((p) => p.appeared).length;
    const positions = perPrompt
        .map((p) => p.position)
        .filter((n): n is number => typeof n === 'number');
    const avgPosition =
        positions.length === 0
            ? null
            : Number((positions.reduce((s, n) => s + n, 0) / positions.length).toFixed(2));

    const competitorBenchmark = competitors.map((name) => {
        const matches = perPrompt.filter((p) => p.competitorsAppeared.includes(name)).length;
        return { name, appearances: matches, rate: Number((matches / prompts.length).toFixed(2)) };
    });

    return {
        llmRecommendationRate: Number((appearances / prompts.length).toFixed(2)),
        promptsRun: prompts.length,
        appearances,
        avgPosition,
        perPrompt,
        competitorBenchmark,
    };
}
