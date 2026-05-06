'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Textarea } from '@/components/ui/textarea';
import { SectionBanner } from './LeadershipSection';

type Action = {
    priority: number;
    title: string;
    dimension: string;
    area: 'Content' | 'PR & Media' | 'Technical SEO' | 'Reputation Management' | 'Community';
    owner: string;
    impact: 'high' | 'medium' | 'low';
    effort: 'low' | 'medium' | 'high';
    estimatedScoreGain: number;
    whyItMatters: string;
    description: string;
    concreteSteps: string[];
    successMetric: string;
    timeframe: '1 week' | '1 month' | '3 months';
    exampleCompany?: string;
    evidenceFromData: string;
};

interface Props {
    slug: string;
    execution: {
        actionPlan: Action[];
        quickWins30Days: string[];
        longTermBets90Days: string[];
    };
    flat?: boolean;
}

const AREAS: Action['area'][] = [
    'Content', 'PR & Media', 'Technical SEO', 'Reputation Management', 'Community',
];

export function ExecutionSection({ slug, execution, flat = false }: Props) {
    const groups: Record<Action['area'], Action[]> = {
        Content: [], 'PR & Media': [], 'Technical SEO': [], 'Reputation Management': [], Community: [],
    };
    for (const a of execution.actionPlan) {
        groups[a.area]?.push(a);
    }

    return (
        <section className="space-y-6">
            <SectionBanner emoji="🛠️" title="Execution Plan" sub="The detail your team needs to ship." />

            {execution.quickWins30Days.length > 0 && (
                <Card className="border-emerald-500/30 bg-emerald-500/5">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base flex items-center gap-2">
                            <span>⚡</span> Quick wins · 30 days
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="grid gap-2 md:grid-cols-2">
                            {execution.quickWins30Days.map((q, i) => (
                                <li key={i} className="text-sm text-emerald-100/90 flex gap-2">
                                    <span className="text-emerald-400 mt-0.5">✓</span>
                                    <span>{q}</span>
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            )}

            {flat ? (
                <div className="space-y-6">
                    {AREAS.filter((a) => groups[a].length > 0).map((area) => (
                        <div key={area} className="space-y-3">
                            <h3 className="text-sm uppercase tracking-widest text-muted-foreground">{area}</h3>
                            {groups[area].map((a) => (
                                <ActionItem key={a.priority} action={a} slug={slug} flat />
                            ))}
                        </div>
                    ))}
                </div>
            ) : (
                <Tabs defaultValue={AREAS.find((a) => groups[a].length > 0) ?? 'Content'}>
                    <TabsList className="flex-wrap h-auto">
                        {AREAS.map((a) => (
                            <TabsTrigger key={a} value={a} disabled={groups[a].length === 0}>
                                {a}
                                {groups[a].length > 0 && (
                                    <span className="ml-2 text-[10px] text-muted-foreground">{groups[a].length}</span>
                                )}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    {AREAS.map((a) => (
                        <TabsContent key={a} value={a} className="space-y-3">
                            {groups[a].map((act) => (
                                <ActionItem key={act.priority} action={act} slug={slug} />
                            ))}
                        </TabsContent>
                    ))}
                </Tabs>
            )}

            {execution.longTermBets90Days.length > 0 && (
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base flex items-center gap-2">
                            <span>🎯</span> Long-term bets · 90 days
                        </CardTitle>
                        <CardDescription>Plays that compound but don't fit a 30-day window.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-3 md:grid-cols-2">
                            {execution.longTermBets90Days.map((b, i) => (
                                <Card key={i} className="bg-muted/30">
                                    <CardContent className="p-4 text-sm">{b}</CardContent>
                                </Card>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}
        </section>
    );
}

function impactColor(impact: Action['impact']) {
    return impact === 'high'
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : impact === 'medium'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-muted text-muted-foreground border-border';
}

function effortColor(effort: Action['effort']) {
    return effort === 'low'
        ? 'bg-blue-500/15 text-blue-200 border-blue-500/30'
        : effort === 'medium'
        ? 'bg-purple-500/15 text-purple-200 border-purple-500/30'
        : 'bg-rose-500/15 text-rose-200 border-rose-500/30';
}

function ActionItem({ action, slug, flat = false }: { action: Action; slug: string; flat?: boolean }) {
    const [open, setOpen] = useState(flat);
    const [note, setNote] = useState('');
    const noteKey = `note-${slug}-${action.priority}`;

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const v = localStorage.getItem(noteKey);
            if (v) setNote(v);
        } catch {}
    }, [noteKey]);

    return (
        <Collapsible open={open} onOpenChange={flat ? undefined : setOpen}>
            <Card className="action-card">
                <CollapsibleTrigger className="w-full text-left p-4 cursor-pointer hover:bg-card/60 transition rounded-t-lg">
                    <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                        <Badge variant="outline" className="font-mono">#{action.priority}</Badge>
                        <Badge className="bg-purple-500/15 text-purple-200 border border-purple-500/30">+{action.estimatedScoreGain} pts</Badge>
                        <Badge className={`border ${impactColor(action.impact)}`}>{action.impact} impact</Badge>
                        <Badge className={`border ${effortColor(action.effort)}`}>{action.effort} effort</Badge>
                        <Badge variant="secondary" className="capitalize">{action.timeframe}</Badge>
                        <span className="ml-auto text-muted-foreground">{action.area}</span>
                    </div>
                    <h3 className="text-base font-semibold tracking-tight">{action.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{action.whyItMatters}</p>
                </CollapsibleTrigger>
                <CollapsibleContent>
                    <div className="px-4 pb-4 space-y-4 border-t border-border/60 pt-4">
                        <p className="text-sm leading-relaxed">{action.description}</p>

                        <div className="grid gap-3 sm:grid-cols-2 text-xs">
                            <div>
                                <p className="uppercase tracking-widest text-muted-foreground mb-1">Owner</p>
                                <p>{action.owner}</p>
                            </div>
                            <div>
                                <p className="uppercase tracking-widest text-muted-foreground mb-1">Success metric</p>
                                <p>{action.successMetric}</p>
                            </div>
                        </div>

                        <div>
                            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Concrete steps</p>
                            <ol className="space-y-1.5 text-sm list-decimal list-inside">
                                {action.concreteSteps.map((s, i) => <li key={i}>{s}</li>)}
                            </ol>
                        </div>

                        {action.exampleCompany && (
                            <div className="rounded-md border border-border bg-muted/20 p-3 text-xs">
                                <p className="uppercase tracking-widest text-muted-foreground mb-1">Example</p>
                                <p>{action.exampleCompany}</p>
                            </div>
                        )}

                        <div className="rounded-md bg-muted/20 px-3 py-2 text-xs font-mono text-muted-foreground">
                            evidence · {action.evidenceFromData}
                        </div>

                        <div className="print:hidden">
                            <label className="text-xs uppercase tracking-widest text-muted-foreground">Internal note</label>
                            <Textarea
                                className="mt-1"
                                value={note}
                                onChange={(e) => {
                                    setNote(e.target.value);
                                    try { localStorage.setItem(noteKey, e.target.value); } catch {}
                                }}
                                placeholder="Notes for your team — stored locally on your device."
                            />
                        </div>
                    </div>
                </CollapsibleContent>
            </Card>
        </Collapsible>
    );
}
