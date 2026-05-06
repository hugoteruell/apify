'use client';

import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { HistoryMiniChart } from './HistoryMiniChart';
import { API_BASE } from '@/lib/api';

interface Props {
    score: { total: number; label: string };
    history?: Array<{ month: string; score: number }>;
    headlineNumber?: string;
    companyName: string;
    slug: string;
    sector: string;
    showExport?: boolean;
}

function ScoreCircle({ value }: { value: number }) {
    const radius = 56;
    const circ = 2 * Math.PI * radius;
    const offset = circ - (value / 100) * circ;
    return (
        <div className="relative size-[140px]">
            <svg width={140} height={140} className="-rotate-90">
                <circle cx={70} cy={70} r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth={10} fill="none" />
                <circle
                    cx={70} cy={70} r={radius}
                    stroke="url(#g)"
                    strokeWidth={10}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                />
                <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%"  stopColor="#a78bfa" />
                        <stop offset="100%" stopColor="#7c5cff" />
                    </linearGradient>
                </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-bold tabular-nums">{value}</span>
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground">/ 100</span>
            </div>
        </div>
    );
}

export function ScoreHero({
    score, history, headlineNumber, companyName, slug, sector, showExport = true,
}: Props) {
    return (
        <Card className="overflow-hidden">
            <CardContent className="p-6 md:p-8">
                <div className="grid gap-6 md:grid-cols-[auto_1fr_auto] items-center">
                    <ScoreCircle value={score.total} />

                    <div className="space-y-2 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Badge variant="secondary" className="capitalize">{sector.replace('_', ' ')}</Badge>
                            <span>·</span>
                            <span>{score.label}</span>
                        </div>
                        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">{companyName}</h1>
                        {headlineNumber && (
                            <p className="text-base text-muted-foreground max-w-2xl">
                                {headlineNumber}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col items-end gap-3 print:hidden">
                        {showExport && (
                            <a
                                href={`${API_BASE}/api/pdf/${encodeURIComponent(slug)}`}
                                target="_blank"
                                rel="noreferrer"
                                className={cn(buttonVariants({ variant: 'default' }))}
                            >
                                Export PDF
                            </a>
                        )}
                        <a
                            href={`${API_BASE}/api/cache/${encodeURIComponent(slug)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-muted-foreground underline"
                        >
                            Download raw JSON
                        </a>
                    </div>
                </div>

                {history && history.length > 0 && (
                    <div className="mt-6 border-t border-border/60 pt-4">
                        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">6-month trend</p>
                        <HistoryMiniChart data={history} />
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
