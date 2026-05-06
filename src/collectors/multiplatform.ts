import { runActor } from './client.js';
import type { MultiPlatformData } from '../analysis/types.js';

const ACTOR_ID = 'focused_vanguard/multi-platform-reviews-scraper';

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

function platformOf(item: any): string {
    const raw = String(
        item.platform ?? item.source ?? item.site ?? ''
    ).toLowerCase();
    if (raw.includes('g2')) return 'g2';
    if (raw.includes('capterra')) return 'capterra';
    if (raw.includes('trustpilot')) return 'trustpilot';
    if (raw.includes('gartner')) return 'gartner';
    if (raw.includes('software') && raw.includes('advice')) return 'softwareadvice';
    if (raw.includes('reddit')) return 'reddit';
    return raw || 'other';
}

export async function collectMultiPlatformReviews(
    domain: string
): Promise<MultiPlatformData | null> {
    const result = await runActor<any>(ACTOR_ID, {
        companyDomain: domain,
        domain,
        maxReviewsPerPlatform: 50,
    });
    if (!result.ok) return null;

    const items = result.items;
    const byPlatform: Record<string, any[]> = {};
    for (const it of items) {
        const p = platformOf(it);
        (byPlatform[p] ??= []).push(it);
    }

    const summary: MultiPlatformData['summary'] = {};
    const now = Date.now();
    for (const [platform, group] of Object.entries(byPlatform)) {
        const ratings = group
            .map((g) => Number(g.rating ?? g.stars ?? g.score ?? 0))
            .filter((n) => n > 0);
        const recentNeg = group.filter((g) => {
            const t = Date.parse(g.date ?? g.reviewDate ?? '');
            const r = Number(g.rating ?? g.stars ?? 0);
            return Number.isFinite(t) && now - t < NINETY_DAYS_MS && r > 0 && r <= 2;
        }).length;
        const responses = group.filter(
            (g) => g.response ?? g.employerResponse ?? g.companyResponse
        ).length;
        summary[platform] = {
            count: group.length,
            avgRating:
                ratings.length === 0
                    ? null
                    : Number(
                        (ratings.reduce((s, n) => s + n, 0) / ratings.length).toFixed(2)
                    ),
            recentNegative: recentNeg,
            responseRate: group.length === 0 ? 0 : Number((responses / group.length).toFixed(2)),
        };
    }

    return {
        raw: items,
        byPlatform,
        summary,
        totalReviews: items.length,
    };
}
