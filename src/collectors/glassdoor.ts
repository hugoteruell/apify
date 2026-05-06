import { runActor } from './client.js';
import type { GlassdoorData, GlassdoorReview } from '../analysis/types.js';

const ACTOR_ID = 'nexgendata/glassdoor-review-scraper';

interface RawReview {
    rating?: number;
    overallRating?: number;
    title?: string;
    summary?: string;
    pros?: string;
    cons?: string;
    date?: string;
    reviewDate?: string;
    role?: string;
    jobTitle?: string;
    recommendsToFriend?: boolean;
    recommends?: boolean;
    ceoApproval?: string;
    employerResponse?: unknown;
    response?: unknown;
    location?: string;
}

function pick<T>(obj: any, keys: string[], fallback: T): T {
    for (const k of keys) {
        if (obj?.[k] != null) return obj[k] as T;
    }
    return fallback;
}

function normalize(raw: RawReview): GlassdoorReview {
    return {
        rating: Number(pick(raw, ['rating', 'overallRating'], 0)) || 0,
        title: String(pick(raw, ['title', 'summary'], '')),
        pros: String(pick(raw, ['pros'], '')),
        cons: String(pick(raw, ['cons'], '')),
        date: String(pick(raw, ['date', 'reviewDate'], '')),
        role: String(pick(raw, ['role', 'jobTitle'], '')),
        recommends: Boolean(pick(raw, ['recommends', 'recommendsToFriend'], false)),
        ceoApproval: String(pick(raw, ['ceoApproval'], 'unknown')),
        employerResponse: Boolean(pick(raw, ['employerResponse', 'response'], false)),
        location: String(pick(raw, ['location'], '')),
    };
}

function summarize(reviews: GlassdoorReview[]): GlassdoorData['summary'] {
    if (reviews.length === 0) {
        return {
            totalReviews: 0,
            avgRating: 0,
            recommendRate: 0,
            ceoApprovalRate: 0,
            responseRate: 0,
            last90DaysCount: 0,
            negativeRecent: 0,
        };
    }
    const total = reviews.length;
    const avg = reviews.reduce((s, r) => s + r.rating, 0) / total;
    const recommend = reviews.filter((r) => r.recommends).length / total;
    const ceo = reviews.filter((r) => /approve/i.test(r.ceoApproval)).length / total;
    const response = reviews.filter((r) => r.employerResponse).length / total;
    const ninetyDays = Date.now() - 90 * 24 * 60 * 60 * 1000;
    const recent = reviews.filter((r) => {
        const t = Date.parse(r.date);
        return Number.isFinite(t) && t >= ninetyDays;
    });
    const negativeRecent = recent.filter((r) => r.rating <= 2).length;
    return {
        totalReviews: total,
        avgRating: Number(avg.toFixed(2)),
        recommendRate: Number(recommend.toFixed(2)),
        ceoApprovalRate: Number(ceo.toFixed(2)),
        responseRate: Number(response.toFixed(2)),
        last90DaysCount: recent.length,
        negativeRecent,
    };
}

export async function collectGlassdoor(
    input: { name: string; url?: string }
): Promise<GlassdoorData | null> {
    const result = await runActor<RawReview>(ACTOR_ID, {
        companyName: input.name,
        startUrls: input.url ? [{ url: input.url }] : undefined,
        maxReviews: 100,
        sortBy: 'DATE_DESC',
    });
    if (!result.ok) return null;
    if (result.items.length === 0) return null;
    const reviews = result.items.map(normalize);
    return { reviews, summary: summarize(reviews) };
}
