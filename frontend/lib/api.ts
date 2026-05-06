// Client-safe API helpers. NEVER import 'fs' or 'path' here — this module is
// pulled into client bundles. Server-only fallbacks live in `lib/api.server.ts`.

export const API_BASE =
    process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface AnalyzeResult {
    input: {
        name: string;
        domain: string;
        sector: string;
        location?: string;
        competitors: string[];
    };
    generatedAt: string;
    slug: string;
    score: {
        total: number;
        label: string;
        dimensions: Record<
            string,
            { score: number; weight: number; breakdown: string[] }
        >;
    };
    history?: Array<{ month: string; score: number }>;
    competitorScores?: Array<{
        name: string;
        total: number;
        dimensions: Record<string, number>;
    }>;
    raw: any;
    actionPlan: any;
}
