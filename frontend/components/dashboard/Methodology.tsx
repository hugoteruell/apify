'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { API_BASE } from '@/lib/api';

const SECTOR_WEIGHTS: Record<string, Record<string, number>> = {
    b2b_saas: { entity: 0.12, content: 0.25, authority: 0.18, socialReputation: 0.20, technicalSignals: 0.10, llmPresence: 0.15 },
    ecommerce: { entity: 0.10, content: 0.15, authority: 0.15, socialReputation: 0.30, technicalSignals: 0.15, llmPresence: 0.15 },
    professional_services: { entity: 0.20, content: 0.20, authority: 0.25, socialReputation: 0.15, technicalSignals: 0.05, llmPresence: 0.15 },
    default: { entity: 0.15, content: 0.20, authority: 0.20, socialReputation: 0.20, technicalSignals: 0.10, llmPresence: 0.15 },
};

const ACTORS = [
    { id: 'nexgendata/glassdoor-review-scraper', label: 'Glassdoor reviews' },
    { id: 'scraped/better-business-bureau-bbb-scraper', label: 'BBB profile' },
    { id: 'focused_vanguard/multi-platform-reviews-scraper', label: 'G2 / Capterra / Trustpilot / Reddit / Gartner' },
    { id: 'apify/google-search-scraper', label: 'Google Search — media mentions' },
    { id: 'apify/website-content-crawler', label: 'Website crawler' },
];

interface Props {
    sector: string;
    slug: string;
    generatedAt: string;
    agentTrace?: Array<{ step: number; reasoning: string; toolCalled?: string; toolResult?: string }>;
    flat?: boolean;
}

export function Methodology({ sector, slug, generatedAt, agentTrace, flat = false }: Props) {
    const [open, setOpen] = useState(flat);
    const weights = SECTOR_WEIGHTS[sector] ?? SECTOR_WEIGHTS.default;

    const Body = (
        <CardContent className="space-y-6">
            <div>
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Sector weights · {sector}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
                    {Object.entries(weights).map(([k, v]) => (
                        <div key={k} className="rounded-md border border-border px-3 py-2">
                            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{k.replace(/([A-Z])/g, ' $1').trim()}</p>
                            <p className="font-mono">{Math.round(v * 100)}%</p>
                        </div>
                    ))}
                </div>
            </div>

            <div>
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Apify Actors used (Layer 1 pipeline)</p>
                <ul className="space-y-1.5 text-sm">
                    {ACTORS.map((a) => (
                        <li key={a.id}>
                            <a
                                href={`https://apify.com/${a.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="underline underline-offset-2 hover:text-purple-300"
                            >
                                {a.id}
                            </a>
                            <span className="text-muted-foreground"> — {a.label}</span>
                        </li>
                    ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                    Layer 2 actors are discovered dynamically by the Claude agent through the Apify MCP server (mcp.apify.com).
                </p>
            </div>

            {agentTrace && agentTrace.length > 0 && (
                <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Agent trace</p>
                    <div className="space-y-2">
                        {agentTrace.map((s) => (
                            <div key={s.step} className="rounded-md border border-purple-500/20 bg-purple-500/5 p-3">
                                <div className="text-[10px] font-mono text-purple-300/80">step {s.step}</div>
                                <p className="text-sm mt-1 leading-relaxed">{s.reasoning}</p>
                                {s.toolCalled && (
                                    <div className="mt-1.5 text-xs">
                                        <span className="text-muted-foreground">tool:</span>{' '}
                                        <span className="font-mono">{s.toolCalled}</span>
                                        {s.toolResult && (
                                            <p className="text-muted-foreground mt-1">→ {s.toolResult}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="text-xs text-muted-foreground space-y-1 print:hidden">
                <p>Generated: {new Date(generatedAt).toLocaleString()}</p>
                <p>Models: Claude Sonnet 4.5 (sentiment, agent), via Vercel AI SDK v6 + Apify MCP.</p>
                <p>
                    <a className="underline" href={`${API_BASE}/api/cache/${encodeURIComponent(slug)}`}>
                        Download raw analysis as JSON
                    </a>
                </p>
            </div>
        </CardContent>
    );

    if (flat) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Methodology</CardTitle>
                </CardHeader>
                {Body}
            </Card>
        );
    }

    return (
        <Collapsible open={open} onOpenChange={setOpen}>
            <Card>
                <CollapsibleTrigger className="w-full text-left">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">Methodology</CardTitle>
                        <Badge variant="secondary" className="text-[10px]">{open ? 'Hide' : 'Show'}</Badge>
                    </CardHeader>
                </CollapsibleTrigger>
                <CollapsibleContent>{Body}</CollapsibleContent>
            </Card>
        </Collapsible>
    );
}
