import '../env.js'; // MUST be first — populates process.env from .env with override
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import type { AnalyzeInput } from '../analysis/types.js';
import { analyzeCompany } from '../orchestrator.js';
import { generatePDF } from './pdf.js';

const app = express();
app.use(cors({ origin: ['http://localhost:3000'], credentials: false }));
app.use(express.json({ limit: '4mb' }));

const DATA_DIR = join(process.cwd(), 'data');

app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
});

app.get('/api/companies', (_req, res) => {
    if (!existsSync(DATA_DIR)) return res.json({ items: [] });
    const items = readdirSync(DATA_DIR)
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.replace(/\.json$/, ''));
    res.json({ items });
});

app.get('/api/cache/:slug', (req, res) => {
    const slug = req.params.slug;
    if (!existsSync(DATA_DIR)) return res.status(404).json({ error: 'no data' });
    const matches = readdirSync(DATA_DIR)
        .filter((f) => f.startsWith(`${slug}-`) && f.endsWith('.json'))
        .sort()
        .reverse();
    if (matches.length === 0) {
        // try mock
        const mock = join(DATA_DIR, `mock-${slug}.json`);
        if (existsSync(mock)) {
            return res.json(JSON.parse(readFileSync(mock, 'utf-8')));
        }
        return res.status(404).json({ error: 'not found' });
    }
    return res.json(JSON.parse(readFileSync(join(DATA_DIR, matches[0]), 'utf-8')));
});

app.get('/api/pdf/:slug', async (req, res) => {
    try {
        const pdf = await generatePDF(req.params.slug);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="repscore-${req.params.slug}.pdf"`);
        res.end(pdf);
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        res.status(500).json({ error: 'pdf generation failed', detail: msg });
    }
});

app.get('/api/mock/:slug', (req, res) => {
    const file = join(DATA_DIR, `mock-${req.params.slug}.json`);
    if (!existsSync(file)) return res.status(404).json({ error: 'no mock' });
    res.json(JSON.parse(readFileSync(file, 'utf-8')));
});

function writeSse(res: Response, event: string, payload: unknown) {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function parseInput(query: Request['query']): AnalyzeInput | null {
    if (typeof query.name !== 'string' || typeof query.domain !== 'string') return null;
    const competitorsRaw = query.competitors;
    const competitors = typeof competitorsRaw === 'string' && competitorsRaw.length > 0
        ? competitorsRaw.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    return {
        name: query.name,
        domain: query.domain.replace(/^https?:\/\//, '').replace(/\/$/, ''),
        sector: ((query.sector as string) || 'default') as AnalyzeInput['sector'],
        location: typeof query.location === 'string' ? query.location : undefined,
        glassdoorUrl: typeof query.glassdoorUrl === 'string' ? query.glassdoorUrl : undefined,
        competitors,
    };
}

app.get('/api/analyze', async (req, res) => {
    const input = parseInput(req.query);
    if (!input) {
        res.status(400).json({ error: 'missing name or domain' });
        return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const heartbeat = setInterval(() => {
        try { res.write(': ping\n\n'); } catch { /* ignore */ }
    }, 15_000);

    try {
        await analyzeCompany(input, (event, payload) => {
            writeSse(res, event, payload);
        });
        writeSse(res, 'done', { ok: true });
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        writeSse(res, 'error', { message: msg });
    } finally {
        clearInterval(heartbeat);
        res.end();
    }
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => {
    console.log(`🚀 RepScore API listening on http://localhost:${port}`);
});
