import { runActor } from './client.js';
import type { BBBData } from '../analysis/types.js';

const ACTOR_ID = 'scraped/better-business-bureau-bbb-scraper';

const LETTER_TO_SCORE: Record<string, number> = {
    'A+': 100, A: 95, 'A-': 90,
    'B+': 85, B: 80, 'B-': 75,
    'C+': 70, C: 65, 'C-': 60,
    'D+': 55, D: 50, 'D-': 45,
    F: 20, NR: 0,
};

function letterToScore(letter: string | undefined | null): number {
    if (!letter) return 0;
    return LETTER_TO_SCORE[letter.trim().toUpperCase()] ?? 0;
}

export async function collectBBB(
    businessName: string,
    location?: string
): Promise<BBBData | null> {
    const result = await runActor<any>(ACTOR_ID, {
        searchQuery: businessName,
        location,
        maxResults: 1,
        includeReviews: true,
        includeComplaints: true,
    });
    if (!result.ok || result.items.length === 0) return null;
    const r = result.items[0];

    const rating: string = r.bbbRating ?? r.rating ?? r.grade ?? 'NR';
    const reviews = r.reviews ?? r.customerReviews ?? [];
    const complaints = r.complaints ?? [];
    const reviewRatings: number[] = (reviews as any[])
        .map((rev) => Number(rev.rating ?? rev.stars ?? 0))
        .filter((n) => n > 0);
    const customerReviewsAvg =
        reviewRatings.length > 0
            ? Number(
                (reviewRatings.reduce((s, n) => s + n, 0) / reviewRatings.length).toFixed(2)
            )
            : 0;

    return {
        bbbRating: rating,
        bbbScore: letterToScore(rating),
        accredited: Boolean(r.accredited ?? r.bbbAccredited ?? false),
        yearsInBusiness: Number(r.yearsInBusiness ?? 0) || 0,
        totalComplaints: Number(r.totalComplaints ?? complaints.length ?? 0),
        closedComplaints: Number(r.closedComplaints ?? 0),
        customerReviewsAvg,
        reviews,
        complaints,
    };
}
