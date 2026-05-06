import { anthropic } from '@ai-sdk/anthropic';
import { generateObject } from 'ai';
import { sentimentSchema, type AnalysisInput, type SentimentData } from './types.js';
import { SONNET_MODEL } from '../config/models.js';

const MODEL = SONNET_MODEL;
// Cap corpus at ~30k chars (~7.5k input tokens) — leaves comfortable margin
// against the FREE-tier 30k input-tokens-per-minute rate limit when this call
// runs in parallel with the agent + formatter passes.
const MAX_CHARS = 30_000;

function buildCorpus(data: AnalysisInput): string {
    const chunks: string[] = [];

    if (data.glassdoor) {
        for (const r of data.glassdoor.reviews.slice(0, 50)) {
            chunks.push(
                `[Glassdoor • ${r.role} • ${r.rating}/5] ${r.title}\nPros: ${r.pros}\nCons: ${r.cons}`
            );
        }
    }

    if (data.bbb) {
        for (const r of (data.bbb.reviews as any[]).slice(0, 30)) {
            chunks.push(
                `[BBB review • ${r.rating ?? '?'}/5] ${r.title ?? ''}\n${r.body ?? r.content ?? ''}`
            );
        }
        for (const c of (data.bbb.complaints as any[]).slice(0, 20)) {
            chunks.push(`[BBB complaint] ${c.title ?? ''}\n${c.summary ?? c.content ?? ''}`);
        }
    }

    if (data.multiPlatform) {
        for (const [platform, items] of Object.entries(data.multiPlatform.byPlatform)) {
            for (const r of (items as any[]).slice(0, 20)) {
                chunks.push(
                    `[${platform} • ${r.rating ?? r.stars ?? '?'}/5] ${r.title ?? ''}\n${r.content ?? r.body ?? r.text ?? ''}`
                );
            }
        }
    }

    if (data.mentions) {
        for (const m of data.mentions.mentions.slice(0, 30)) {
            chunks.push(`[Mention • ${m.domain}] ${m.title}\n${m.description}`);
        }
    }

    let corpus = chunks.join('\n\n');
    if (corpus.length > MAX_CHARS) corpus = corpus.slice(0, MAX_CHARS);
    return corpus;
}

export async function analyzeSentiment(rawData: AnalysisInput): Promise<SentimentData | null> {
    const corpus = buildCorpus(rawData);
    if (!corpus.trim()) return null;

    try {
        const { object } = await generateObject({
            model: anthropic(MODEL),
            schema: sentimentSchema,
            maxOutputTokens: 4000,
            maxRetries: 1,
            system: `You are a senior corporate reputation analyst. You read texts about a company across Glassdoor, BBB, G2, Capterra, Trustpilot, Reddit and media mentions, and you output structured JSON.

Be concise. Quotes must be in quotation marks, max 15 words each, with a source label. Topics must be specific (e.g. "Heavyweight desktop app on Mac" not "performance issues"). Frequencies are rough integer estimates of how many texts mention the topic. AI risk factors are signals an LLM doing buyer due-diligence would flag.`,
            prompt: `Analyze the following corpus and return the structured analysis.\n\n<corpus>\n${corpus}\n</corpus>`,
        });
        return object;
    } catch (err) {
        console.error('[sentiment] failed', err);
        return null;
    }
}
