import { runActor } from './client.js';
import type { WebsiteData } from '../analysis/types.js';
import * as cheerio from 'cheerio';

const ACTOR_ID = 'apify/website-content-crawler';
const AI_BOTS = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'CCBot'];

interface CrawledPage {
    url: string;
    html?: string;
    text?: string;
    markdown?: string;
    metadata?: { title?: string; description?: string };
}

function detectSchemaTypes(html: string): { types: string[]; products: boolean; faqs: boolean } {
    const $ = cheerio.load(html);
    const types: string[] = [];
    let products = false;
    let faqs = false;
    $('script[type="application/ld+json"]').each((_, el) => {
        const raw = $(el).contents().text();
        if (!raw) return;
        try {
            const parsed = JSON.parse(raw);
            const flat = Array.isArray(parsed) ? parsed : [parsed];
            for (const node of flat) {
                const t = node?.['@type'];
                if (!t) continue;
                const arr = Array.isArray(t) ? t : [t];
                for (const tt of arr) {
                    types.push(tt);
                    if (/product|softwareapplication/i.test(tt)) products = true;
                    if (/faq|qapage/i.test(tt)) faqs = true;
                }
            }
        } catch {
            /* ignore broken JSON-LD */
        }
    });
    return { types: Array.from(new Set(types)), products, faqs };
}

function detectMeta(html: string) {
    const $ = cheerio.load(html);
    return {
        title: $('title').first().text().trim() || $('meta[property="og:title"]').attr('content') || '',
        description: $('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content') || '',
        ogTitle: $('meta[property="og:title"]').attr('content') || '',
        ogImage: $('meta[property="og:image"]').attr('content') || '',
    };
}

function detectPagesFromUrls(urls: string[]) {
    const lc = urls.map((u) => u.toLowerCase());
    const has = (regex: RegExp) => lc.some((u) => regex.test(u));
    const useCaseCount = lc.filter((u) =>
        /\/(use-case|use_cases|solutions|industries)/i.test(u)
    ).length;
    return {
        hasAbout: has(/\/(about|company)(\/|$)/i),
        hasFAQ: has(/\/(faq|questions)(\/|$)/i),
        hasComparison: has(/\/(vs[\/-]|compare|alternatives)/i),
        useCaseCount,
        hasGlossary: has(/\/(glossary|learn|resources)(\/|$)/i),
    };
}

async function fetchOptional(url: string): Promise<string | null> {
    try {
        const ctrl = AbortSignal.timeout(8000);
        const res = await fetch(url, { signal: ctrl });
        if (!res.ok) return null;
        return await res.text();
    } catch {
        return null;
    }
}

function detectBlockedAIBots(robots: string): string[] {
    if (!robots) return [];
    const blocked: string[] = [];
    const lines = robots.split(/\r?\n/);
    let currentAgent = '';
    for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const m = /^User-agent:\s*(.+)$/i.exec(line);
        if (m) {
            currentAgent = m[1].trim();
            continue;
        }
        const d = /^Disallow:\s*(.+)$/i.exec(line);
        if (d && d[1].trim() === '/' && AI_BOTS.includes(currentAgent)) {
            blocked.push(currentAgent);
        }
    }
    return Array.from(new Set(blocked));
}

export async function analyzeWebsite(domain: string): Promise<WebsiteData | null> {
    const startUrl = `https://${domain}`;
    const result = await runActor<CrawledPage>(ACTOR_ID, {
        startUrls: [{ url: startUrl }],
        maxCrawlPages: 15,
        crawlerType: 'playwright:chrome',
        saveHtml: true,
        saveMarkdown: true,
        htmlTransformer: 'readableText',
        maxCrawlDepth: 2,
    });

    let pages: CrawledPage[] = [];
    if (result.ok) pages = result.items;

    const allHtml = pages.map((p) => p.html ?? '').join('\n');
    const schema = detectSchemaTypes(allHtml);
    const homepage = pages.find((p) => p.url.replace(/\/$/, '') === startUrl) ?? pages[0];
    const meta = homepage?.html ? detectMeta(homepage.html) : { title: '', description: '', ogTitle: '', ogImage: '' };
    const pagesDetected = detectPagesFromUrls(pages.map((p) => p.url));

    const [llmsTxt, robotsTxt] = await Promise.all([
        fetchOptional(`https://${domain}/llms.txt`),
        fetchOptional(`https://${domain}/robots.txt`),
    ]);
    const blockedAIBots = robotsTxt ? detectBlockedAIBots(robotsTxt) : [];
    const aiCrawlable = blockedAIBots.length === 0;

    const contentSamples = pages
        .filter((p) => (p.text || p.markdown || '').length > 100)
        .slice(0, 5)
        .map((p) => ({
            url: p.url,
            title: p.metadata?.title ?? '',
            excerpt: ((p.text ?? p.markdown ?? '').replace(/\s+/g, ' ').trim()).slice(0, 280),
        }));

    return {
        pagesCrawled: pages.length,
        schemaTypes: schema.types,
        hasOrganizationSchema: schema.types.some((t) => /organization/i.test(t)),
        hasFAQSchema: schema.faqs,
        hasProductSchema: schema.products,
        meta,
        pages: pagesDetected,
        hasLlmsTxt: Boolean(llmsTxt),
        blockedAIBots,
        aiCrawlable,
        contentSamples,
    };
}
