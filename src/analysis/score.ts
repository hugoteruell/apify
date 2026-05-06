import type {
    AnalysisInput,
    DimensionKey,
    DimensionResult,
    ScoreResult,
    Sector,
} from './types.js';

export const SECTOR_WEIGHTS: Record<Sector, Record<DimensionKey, number>> = {
    b2b_saas: {
        entity: 0.12,
        content: 0.25,
        authority: 0.18,
        socialReputation: 0.20,
        technicalSignals: 0.10,
        llmPresence: 0.15,
    },
    ecommerce: {
        entity: 0.10,
        content: 0.15,
        authority: 0.15,
        socialReputation: 0.30,
        technicalSignals: 0.15,
        llmPresence: 0.15,
    },
    professional_services: {
        entity: 0.20,
        content: 0.20,
        authority: 0.25,
        socialReputation: 0.15,
        technicalSignals: 0.05,
        llmPresence: 0.15,
    },
    default: {
        entity: 0.15,
        content: 0.20,
        authority: 0.20,
        socialReputation: 0.20,
        technicalSignals: 0.10,
        llmPresence: 0.15,
    },
    apify_marketplace: {
        // LLM Presence is the highest-weighted dimension because in a
        // developer-tool marketplace, the actual question is: "do AI assistants
        // recommend you when developers ask?". Content and Authority follow:
        // documentation, comparison pages, benchmarks, and tier-1 mentions
        // dominate dev-tool discovery. Social Reputation is dialed down because
        // Glassdoor/BBB matter less for dev tools than for B2C/services.
        entity: 0.10,
        content: 0.25,
        authority: 0.20,
        socialReputation: 0.15,
        technicalSignals: 0.10,
        llmPresence: 0.20,
    },
};

const cap = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

function scoreEntity(data: AnalysisInput): DimensionResult {
    const breakdown: string[] = [];
    let score = 0;
    if (data.website?.hasOrganizationSchema) {
        score += 35;
        breakdown.push('+35 Organization schema present');
    }
    if (data.bbb && data.bbb.bbbScore > 0) {
        score += 20;
        breakdown.push('+20 BBB profile resolved');
    }
    if (data.bbb?.accredited) {
        score += 15;
        breakdown.push('+15 BBB accredited');
    }
    if (data.website?.meta?.description) {
        score += 15;
        breakdown.push('+15 Meta description set');
    }
    if (data.website?.meta?.ogImage) {
        score += 15;
        breakdown.push('+15 Open Graph image set');
    }
    return { score: cap(score), weight: 0, breakdown };
}

function scoreContent(data: AnalysisInput): DimensionResult {
    const breakdown: string[] = [];
    let score = 0;
    if (data.website?.pages?.hasFAQ) { score += 20; breakdown.push('+20 FAQ pages detected'); }
    if (data.website?.hasFAQSchema) { score += 10; breakdown.push('+10 FAQ schema'); }
    if (data.website?.hasLlmsTxt) { score += 15; breakdown.push('+15 llms.txt published'); }
    if (data.website?.pages?.hasComparison) { score += 20; breakdown.push('+20 Comparison pages'); }
    if ((data.website?.pages?.useCaseCount ?? 0) >= 3) { score += 15; breakdown.push('+15 ≥3 use case pages'); }
    if (data.website?.pages?.hasGlossary) { score += 10; breakdown.push('+10 Glossary/learn hub'); }
    if (data.website?.pages?.hasAbout) { score += 10; breakdown.push('+10 About page'); }
    return { score: cap(score), weight: 0, breakdown };
}

function scoreAuthority(data: AnalysisInput): DimensionResult {
    const t1 = data.mentions?.byTier.tier1 ?? 0;
    const t2 = data.mentions?.byTier.tier2 ?? 0;
    const t3 = data.mentions?.byTier.tier3 ?? 0;
    const score = Math.min(100, t1 * 12 + t2 * 4 + t3 * 1);
    return {
        score: cap(score),
        weight: 0,
        breakdown: [
            `${t1} tier-1 mentions × 12`,
            `${t2} tier-2 mentions × 4`,
            `${t3} tier-3 mentions × 1`,
        ],
    };
}

function scoreSocialReputation(data: AnalysisInput): DimensionResult {
    const components: Array<{ value: number; weight: number; label: string }> = [];

    if (data.bbb && data.bbb.bbbScore > 0) {
        components.push({ value: data.bbb.bbbScore, weight: 1.2, label: `BBB ${data.bbb.bbbRating} (${data.bbb.bbbScore})` });
    }
    if (data.glassdoor?.summary) {
        const s = data.glassdoor.summary;
        const v = (s.avgRating / 5) * 70 + s.recommendRate * 15 + s.responseRate * 15;
        components.push({ value: v, weight: 1, label: `Glassdoor ${s.avgRating.toFixed(1)}/5 (recommend ${(s.recommendRate * 100) | 0}%, response ${(s.responseRate * 100) | 0}%)` });
    }
    if (data.multiPlatform?.summary) {
        for (const [platform, p] of Object.entries(data.multiPlatform.summary)) {
            if (p.avgRating == null) continue;
            const v = (p.avgRating / 5) * 80 + p.responseRate * 20;
            components.push({ value: v, weight: 1, label: `${platform} ${p.avgRating.toFixed(1)}/5 (response ${(p.responseRate * 100) | 0}%)` });
        }
    }
    if (data.sentiment) {
        components.push({
            value: (data.sentiment.sentimentScore + 1) * 50,
            weight: 1,
            label: `Aggregate sentiment ${data.sentiment.sentimentScore.toFixed(2)}`,
        });
    }

    if (components.length === 0) {
        return { score: 0, weight: 0, breakdown: ['No reputation sources available'] };
    }

    const totalW = components.reduce((s, c) => s + c.weight, 0);
    const weighted = components.reduce((s, c) => s + c.value * c.weight, 0);
    const score = cap(weighted / totalW);
    return {
        score,
        weight: 0,
        breakdown: components.map((c) => c.label),
    };
}

function scoreTechnicalSignals(data: AnalysisInput): DimensionResult {
    const breakdown: string[] = [];
    let score = 0;
    if (data.website?.aiCrawlable) { score += 50; breakdown.push('+50 AI bots not blocked'); }
    else if (data.website) { breakdown.push('AI bots blocked in robots.txt'); }
    if ((data.website?.schemaTypes.length ?? 0) >= 3) { score += 25; breakdown.push('+25 ≥3 schema.org types'); }
    if (data.website?.hasProductSchema) { score += 15; breakdown.push('+15 Product schema'); }
    if ((data.website?.pagesCrawled ?? 0) >= 10) { score += 10; breakdown.push('+10 ≥10 pages crawled'); }
    return { score: cap(score), weight: 0, breakdown };
}

function scoreLlmPresence(data: AnalysisInput): DimensionResult {
    if (!data.llmProbe) {
        return { score: 0, weight: 0, breakdown: ['LLM probe unavailable'] };
    }
    const rate = data.llmProbe.llmRecommendationRate;
    const score = cap(rate * 100);
    const breakdown = [
        `Appeared in ${data.llmProbe.appearances}/${data.llmProbe.promptsRun} prompts (${(rate * 100).toFixed(0)}%)`,
    ];
    if (data.llmProbe.avgPosition != null) {
        breakdown.push(`Avg position when listed: ${data.llmProbe.avgPosition.toFixed(1)}`);
    }
    return { score, weight: 0, breakdown };
}

export function labelFor(total: number): string {
    if (total >= 85) return 'Top 10% — Reference level';
    if (total >= 75) return 'Strong — Top 25%';
    if (total >= 60) return 'Above average';
    if (total >= 45) return 'Average — improvement room';
    if (total >= 30) return 'Below average — urgent gaps';
    return 'Weak — major rebuild needed';
}

export function calculateScore(data: AnalysisInput, sector: Sector): ScoreResult {
    const weights = SECTOR_WEIGHTS[sector] ?? SECTOR_WEIGHTS.default;

    const dimensions: Record<DimensionKey, DimensionResult> = {
        entity: scoreEntity(data),
        content: scoreContent(data),
        authority: scoreAuthority(data),
        socialReputation: scoreSocialReputation(data),
        technicalSignals: scoreTechnicalSignals(data),
        llmPresence: scoreLlmPresence(data),
    };

    let total = 0;
    (Object.keys(dimensions) as DimensionKey[]).forEach((k) => {
        dimensions[k].weight = weights[k];
        total += dimensions[k].score * weights[k];
    });

    const rounded = Math.round(total);
    return {
        total: rounded,
        label: labelFor(rounded),
        dimensions,
    };
}
