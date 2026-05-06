'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Progress } from '@/components/ui/progress';

interface Props {
    primaryName: string;
    llmProbe: {
        appearances: number;
        promptsRun: number;
        avgPosition: number | null;
        competitorBenchmark: Array<{ name: string; appearances: number; rate: number }>;
        perPrompt: Array<{
            prompt: string;
            appeared: boolean;
            position: number | null;
            competitorsAppeared: string[];
            rawAnswer: string;
        }>;
    };
}

export function LLMVisibility({ primaryName, llmProbe }: Props) {
    const rate = Math.round((llmProbe.appearances / llmProbe.promptsRun) * 100);
    const benchmark = [
        { name: primaryName, appearances: llmProbe.appearances, rate: llmProbe.appearances / llmProbe.promptsRun },
        ...llmProbe.competitorBenchmark,
    ];
    const max = Math.max(...benchmark.map((b) => b.appearances)) || 1;

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-baseline gap-3">
                <div>
                    <span className="text-4xl font-bold tabular-nums">{llmProbe.appearances}</span>
                    <span className="text-2xl text-muted-foreground">/{llmProbe.promptsRun}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                    Times {primaryName} appeared in real AI recommendations ({rate}%).
                    {llmProbe.avgPosition != null && ` Average position when listed: ${llmProbe.avgPosition.toFixed(1)}.`}
                </p>
            </div>

            <div className="space-y-2">
                {benchmark.map((b) => (
                    <div key={b.name} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                            <span className={b.name === primaryName ? 'font-semibold' : 'text-muted-foreground'}>
                                {b.name}
                            </span>
                            <span className="font-mono text-xs">
                                {b.appearances}/{llmProbe.promptsRun} · {Math.round(b.rate * 100)}%
                            </span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                                className={b.name === primaryName ? 'h-full bg-purple-500' : 'h-full bg-muted-foreground/40'}
                                style={{ width: `${(b.appearances / max) * 100}%` }}
                            />
                        </div>
                    </div>
                ))}
            </div>

            <div className="space-y-2">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Per-prompt breakdown</p>
                <div className="space-y-1.5">
                    {llmProbe.perPrompt.map((p, i) => (
                        <PromptRow key={i} entry={p} />
                    ))}
                </div>
            </div>
        </div>
    );
}

function PromptRow({ entry }: { entry: Props['llmProbe']['perPrompt'][number] }) {
    const [open, setOpen] = useState(false);
    return (
        <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger className="w-full text-left rounded-md border border-border bg-card/30 hover:bg-card/60 transition px-3 py-2">
                <div className="flex items-center gap-3 text-sm">
                    <span className={entry.appeared ? 'text-emerald-400' : 'text-red-400'}>
                        {entry.appeared ? '✓' : '✗'}
                    </span>
                    <span className="flex-1 truncate">{entry.prompt}</span>
                    {entry.position != null && (
                        <Badge variant="outline" className="text-[10px]">#{entry.position}</Badge>
                    )}
                    {entry.competitorsAppeared.length > 0 && (
                        <Badge variant="secondary" className="text-[10px] hidden md:inline-flex">
                            +{entry.competitorsAppeared.length} competitors
                        </Badge>
                    )}
                </div>
            </CollapsibleTrigger>
            <CollapsibleContent>
                <div className="px-3 py-3 space-y-2 text-xs">
                    {entry.competitorsAppeared.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                            {entry.competitorsAppeared.map((c) => (
                                <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>
                            ))}
                        </div>
                    )}
                    <pre className="whitespace-pre-wrap font-sans text-muted-foreground leading-relaxed bg-muted/20 rounded-md p-3 max-h-72 overflow-auto">
                        {entry.rawAnswer || '(no raw answer captured)'}
                    </pre>
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}
