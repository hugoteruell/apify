import 'server-only';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { API_BASE, type AnalyzeResult } from './api';

async function readLocalMock(slug: string): Promise<AnalyzeResult | null> {
    try {
        const path = join(process.cwd(), '..', 'data', `mock-${slug}.json`);
        const raw = await readFile(path, 'utf-8');
        return JSON.parse(raw) as AnalyzeResult;
    } catch {
        return null;
    }
}

export async function fetchResult(slug: string): Promise<AnalyzeResult | null> {
    // 1) Try the backend API (it has its own mock fallback for known slugs).
    try {
        const res = await fetch(`${API_BASE}/api/cache/${slug}`, { cache: 'no-store' });
        if (res.ok) return (await res.json()) as AnalyzeResult;
    } catch {
        /* backend down — fall through */
    }
    // 2) Local mock JSON in ../data/mock-<slug>.json so the dashboard works
    //    even when the backend is offline.
    return await readLocalMock(slug);
}
