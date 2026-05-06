import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

import type { AnalysisInput, AnalyzeInput, AnalyzeOutput } from './analysis/types.js';
import { calculateScore } from './analysis/score.js';
import { analyzeSentiment } from './analysis/sentiment.js';
import { generateMockHistory } from './analysis/history.js';

import { collectGlassdoor } from './collectors/glassdoor.js';
import { collectBBB } from './collectors/bbb.js';
import { collectMultiPlatformReviews } from './collectors/multiplatform.js';
import { collectMediaMentions } from './collectors/mentions.js';
import { analyzeWebsite } from './collectors/website.js';
import { probeLLMs } from './collectors/llmprobe.js';

import { runAgent } from './agent/runner.js';

const DATA_DIR = join(process.cwd(), 'data');
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type Emitter = (event: string, payload: unknown) => void;

const noopEmit: Emitter = () => undefined;

function slugify(domain: string): string {
    return domain.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function ensureDataDir(): void {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function findCachedFile(slug: string): string | null {
    ensureDataDir();
    const all = readdirSync(DATA_DIR)
        .filter((f) => f.startsWith(`${slug}-`) && f.endsWith('.json'))
        .map((f) => ({ name: f, full: join(DATA_DIR, f) }));
    if (all.length === 0) return null;
    all.sort((a, b) => b.name.localeCompare(a.name));
    return all[0].full;
}

function isFreshFile(path: string): boolean {
    try {
        const m = /-(\d{13,})\.json$/.exec(path);
        if (!m) return false;
        return Date.now() - Number(m[1]) < ONE_DAY_MS;
    } catch {
        return false;
    }
}

async function settled<T>(label: string, promise: Promise<T>, emit: Emitter): Promise<T | null> {
    emit('progress', { step: label, status: 'started' });
    try {
        const result = await promise;
        emit('progress', { step: label, status: 'done' });
        return result;
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[${label}] failed:`, msg);
        emit('progress', { step: label, status: 'error', error: msg });
        return null;
    }
}

export async function analyzeCompany(
    input: AnalyzeInput,
    emit: Emitter = noopEmit
): Promise<AnalyzeOutput> {
    ensureDataDir();
    const slug = slugify(input.domain);
    const useCache = String(process.env.USE_CACHE ?? 'true') === 'true';

    if (useCache) {
        const cached = findCachedFile(slug);
        if (cached && isFreshFile(cached)) {
            emit('progress', { step: 'cache', status: 'hit', file: cached });
            return JSON.parse(readFileSync(cached, 'utf-8')) as AnalyzeOutput;
        }
    }

    emit('start', { input });

    /* Layer 1 — deterministic pipeline */

    const [glassdoor, bbb, multiPlatform, mentions, website, llmProbe] = await Promise.all([
        settled('glassdoor', collectGlassdoor({ name: input.name, url: input.glassdoorUrl }), emit),
        settled('bbb', collectBBB(input.name, input.location), emit),
        settled('multiplatform', collectMultiPlatformReviews(input.domain), emit),
        settled('mentions', collectMediaMentions(input.name), emit),
        settled('website', analyzeWebsite(input.domain), emit),
        settled(
            'llmprobe',
            probeLLMs(input.name, input.sector, input.competitors ?? []),
            emit
        ),
    ]);

    const partial: AnalysisInput = {
        glassdoor,
        bbb,
        multiPlatform,
        mentions,
        website,
        llmProbe,
        sentiment: null,
    };

    const sentiment = await settled('sentiment', analyzeSentiment(partial), emit);
    const raw: AnalysisInput = { ...partial, sentiment };

    const score = calculateScore(raw, input.sector);
    emit('score', { score });

    /* Layer 2 — autonomous agent */

    let actionPlan;
    try {
        emit('progress', { step: 'agent', status: 'started' });
        actionPlan = await runAgent(score, raw, {
            name: input.name,
            sector: input.sector,
            competitors: input.competitors ?? [],
        }, emit);
        emit('progress', { step: 'agent', status: 'done' });
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[agent] failed:', msg);
        emit('progress', { step: 'agent', status: 'error', error: msg });
        const { fallbackActionPlan } = await import('./agent/fallback.js');
        actionPlan = await fallbackActionPlan(score, raw, input);
    }

    const history = generateMockHistory(score.total);

    const output: AnalyzeOutput = {
        input,
        generatedAt: new Date().toISOString(),
        slug,
        score,
        raw,
        actionPlan,
        history,
    };

    const filename = `${slug}-${Date.now()}.json`;
    writeFileSync(join(DATA_DIR, filename), JSON.stringify(output, null, 2), 'utf-8');
    emit('result', output);

    return output;
}
