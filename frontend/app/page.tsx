'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { API_BASE } from '@/lib/api';

interface ProgressEvent {
    step: string;
    status: 'started' | 'done' | 'error' | 'hit';
    error?: string;
}
interface AgentStep {
    step: number;
    reasoning: string;
    toolCalled?: string;
    toolResult?: string;
}

const PIPELINE_STEPS: Array<{ id: string; label: string }> = [
    { id: 'glassdoor',     label: 'Fetching Glassdoor reviews' },
    { id: 'bbb',           label: 'Checking BBB profile' },
    { id: 'multiplatform', label: 'Scraping G2, Capterra, Trustpilot, Reddit' },
    { id: 'mentions',      label: 'Searching media mentions' },
    { id: 'website',       label: 'Crawling the company website' },
    { id: 'llmprobe',      label: 'Probing LLM recommendation rate' },
    { id: 'sentiment',     label: 'Analyzing sentiment with Claude' },
    { id: 'agent',         label: 'Agent reasoning + Apify MCP tool calls' },
];

function slugify(s: string) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function HomePage() {
    const router = useRouter();
    const [name, setName] = useState('Postman');
    const [domain, setDomain] = useState('postman.com');
    const [sector, setSector] = useState<'b2b_saas' | 'ecommerce' | 'professional_services' | 'apify_marketplace' | 'default'>('b2b_saas');
    const [location, setLocation] = useState('San Francisco, CA');
    const [competitors, setCompetitors] = useState('Insomnia, Hoppscotch, Bruno');
    const [running, setRunning] = useState(false);
    const [progress, setProgress] = useState<Record<string, ProgressEvent['status']>>({});
    const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
    const [error, setError] = useState<string | null>(null);

    const startRun = () => {
        if (!name.trim() || !domain.trim()) {
            setError('Provide both a company name and a domain.');
            return;
        }
        setRunning(true);
        setError(null);
        setProgress({});
        setAgentSteps([]);

        const params = new URLSearchParams({ name, domain, sector, location, competitors });
        const es = new EventSource(`${API_BASE}/api/analyze?${params.toString()}`);

        es.addEventListener('progress', (e) => {
            try {
                const data = JSON.parse((e as MessageEvent).data) as ProgressEvent;
                setProgress((prev) => ({ ...prev, [data.step]: data.status }));
            } catch {}
        });
        es.addEventListener('agent_step', (e) => {
            try {
                const data = JSON.parse((e as MessageEvent).data) as AgentStep;
                setAgentSteps((prev) => {
                    const idx = prev.findIndex((s) => s.step === data.step);
                    if (idx >= 0) {
                        const copy = [...prev];
                        copy[idx] = { ...copy[idx], ...data };
                        return copy;
                    }
                    return [...prev, data];
                });
            } catch {}
        });
        es.addEventListener('result', (e) => {
            try {
                const data = JSON.parse((e as MessageEvent).data);
                es.close();
                setRunning(false);
                router.push(`/results/${data.slug}`);
            } catch {}
        });
        es.addEventListener('error', (e) => {
            const detail = e instanceof MessageEvent && e.data ? e.data : 'Stream error';
            setError(typeof detail === 'string' ? detail : 'Stream error');
            es.close();
            setRunning(false);
        });
        es.addEventListener('done', () => es.close());
    };

    return (
        <main className="space-y-10 animate-fade-in">
            {!running && (
                <section className="space-y-3">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">RepScore Agent</p>
                    <h1 className="text-4xl font-semibold tracking-tight">Are AI assistants recommending your company?</h1>
                    <p className="text-muted-foreground max-w-2xl">
                        Enter a domain. We collect reputation signals from BBB, Glassdoor, G2, Capterra, Trustpilot,
                        Reddit and the open web through Apify Actors. A Claude agent connected to the Apify MCP
                        server then writes a prioritized action plan grounded in the evidence.
                    </p>
                </section>
            )}

            {!running ? (
                <Card>
                    <CardHeader>
                        <CardTitle>Analyze a company</CardTitle>
                        <CardDescription>~60–120 seconds. Cached for 24h.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="name">Company name</Label>
                                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Postman" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="domain">Domain</Label>
                                <Input id="domain" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="postman.com" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="sector">Sector</Label>
                                <Select value={sector} onValueChange={(v) => setSector(v as typeof sector)}>
                                    <SelectTrigger id="sector"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="b2b_saas">B2B SaaS</SelectItem>
                                        <SelectItem value="ecommerce">E-commerce</SelectItem>
                                        <SelectItem value="professional_services">Professional Services</SelectItem>
                                        <SelectItem value="apify_marketplace">Apify Marketplace (Web Scraping &amp; Data Extraction)</SelectItem>
                                        <SelectItem value="default">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="location">Location</Label>
                                <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="San Francisco, CA" />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="competitors">Competitors (comma-separated)</Label>
                                <Input id="competitors" value={competitors} onChange={(e) => setCompetitors(e.target.value)} placeholder="Insomnia, Hoppscotch, Bruno" />
                            </div>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-xs text-muted-foreground">
                                Already analyzed?{' '}
                                <a className="underline" href={`/results/${slugify(domain) || 'postman-com'}`}>
                                    Jump to /results/{slugify(domain) || 'postman-com'}
                                </a>
                            </p>
                            <Button onClick={startRun} size="lg">Analyze</Button>
                        </div>
                        {error && (
                            <Alert variant="destructive">
                                <AlertTitle>Error</AlertTitle>
                                <AlertDescription>{error}</AlertDescription>
                            </Alert>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <ProgressView progress={progress} agentSteps={agentSteps} />
            )}
        </main>
    );
}

function ProgressView({
    progress,
    agentSteps,
}: {
    progress: Record<string, ProgressEvent['status']>;
    agentSteps: AgentStep[];
}) {
    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Analyzing…</CardTitle>
                    <CardDescription>
                        Layer 1 (deterministic Apify pipeline) → Layer 2 (autonomous Claude agent)
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                    {PIPELINE_STEPS.map((s) => {
                        const status = progress[s.id];
                        const icon =
                            status === 'done' ? '✓' :
                            status === 'error' ? '✗' :
                            status === 'started' ? '…' :
                            status === 'hit' ? '⚡' : '·';
                        const cls =
                            status === 'done' ? 'text-emerald-400' :
                            status === 'error' ? 'text-red-400' :
                            status === 'started' ? 'text-purple-300 animate-pulse-soft' :
                            'text-muted-foreground';
                        return (
                            <div key={s.id} className={`flex items-center gap-3 text-sm ${cls}`}>
                                <span className="font-mono w-4 text-center">{icon}</span>
                                <span>{s.label}</span>
                            </div>
                        );
                    })}
                </CardContent>
            </Card>

            {agentSteps.length > 0 && (
                <Card className="border-purple-500/30 shadow-[0_0_60px_-30px_rgba(124,92,255,0.5)]">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant="default" className="text-[10px]">AGENT</Badge>
                            <CardTitle className="text-base">Live reasoning + Apify MCP tool calls</CardTitle>
                        </div>
                        <CardDescription>The agent decides on demand which extra Apify Actors to call.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {agentSteps.map((s) => (
                            <div key={s.step} className="rounded-md border border-purple-500/20 bg-purple-500/5 p-3 animate-fade-in">
                                <div className="text-xs text-purple-300/80 font-mono">step {s.step}</div>
                                <p className="text-sm mt-1">{s.reasoning}</p>
                                {s.toolCalled && (
                                    <div className="mt-2 space-y-1 text-xs">
                                        <div>
                                            <span className="text-muted-foreground">tool:</span>{' '}
                                            <span className="font-mono">{s.toolCalled}</span>
                                        </div>
                                        {s.toolResult && (
                                            <div className="text-muted-foreground line-clamp-2">→ {s.toolResult}</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
