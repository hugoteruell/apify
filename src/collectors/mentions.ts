import { runActor } from './client.js';
import type { MentionsData } from '../analysis/types.js';

const ACTOR_ID = 'apify/google-search-scraper';

const TIER_1 = [
    'forbes.com', 'wsj.com', 'nytimes.com', 'bloomberg.com', 'reuters.com',
    'cnbc.com', 'businessinsider.com', 'techcrunch.com', 'theverge.com',
    'wired.com', 'fortune.com', 'fastcompany.com', 'inc.com',
];
const TIER_2 = [
    'g2.com', 'capterra.com', 'trustpilot.com', 'gartner.com',
    'softwareadvice.com', 'producthunt.com', 'crunchbase.com', 'reddit.com',
    'medium.com', 'github.com', 'wikipedia.org', 'ycombinator.com', 'stackshare.io',
];

function tierOf(domain: string): number {
    if (TIER_1.some((d) => domain.endsWith(d))) return 1;
    if (TIER_2.some((d) => domain.endsWith(d))) return 2;
    return 3;
}

function domainOf(url: string): string {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

export async function collectMediaMentions(
    companyName: string
): Promise<MentionsData | null> {
    const queries = [
        `"${companyName}" review`,
        `"${companyName}" alternatives`,
        `"${companyName}" vs`,
        `best companies like "${companyName}"`,
        `"${companyName}" comparison`,
    ];

    const result = await runActor<any>(ACTOR_ID, {
        queries: queries.join('\n'),
        countryCode: 'us',
        languageCode: 'en',
        resultsPerPage: 10,
        maxPagesPerQuery: 1,
    });
    if (!result.ok) return null;

    type M = MentionsData['mentions'][number];
    const mentions: M[] = [];
    for (const item of result.items) {
        const query: string = item.searchQuery?.term ?? item.query ?? '';
        const organic = item.organicResults ?? item.results ?? [];
        for (const r of organic as any[]) {
            const url: string = r.url ?? r.link ?? '';
            if (!url) continue;
            const domain = domainOf(url);
            mentions.push({
                title: String(r.title ?? ''),
                url,
                domain,
                description: String(r.description ?? r.snippet ?? ''),
                query,
                tier: tierOf(domain),
            });
        }
    }

    const byTier = { tier1: 0, tier2: 0, tier3: 0 };
    const byDomain: Record<string, number> = {};
    for (const m of mentions) {
        if (m.tier === 1) byTier.tier1++;
        else if (m.tier === 2) byTier.tier2++;
        else byTier.tier3++;
        byDomain[m.domain] = (byDomain[m.domain] ?? 0) + 1;
    }

    return {
        totalMentions: mentions.length,
        byTier,
        byDomain,
        mentions,
    };
}
