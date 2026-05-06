import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CompetitorRadar } from './CompetitorRadar';
import { LLMVisibility } from './LLMVisibility';

interface Props {
    primaryName: string;
    competitorScores?: Array<{ name: string; total: number; dimensions: Record<string, number> }>;
    leadership: {
        executiveSummary: string;
        headlineNumber: string;
        topGaps: Array<{ area: string; diagnostic: string; evidenceFromData: string; gapVsCompetitor?: string }>;
        competitorInsight: string;
        aiVisibilityNarrative: string;
    };
    llmProbe?: {
        appearances: number;
        promptsRun: number;
        avgPosition: number | null;
        competitorBenchmark: Array<{ name: string; appearances: number; rate: number }>;
        perPrompt: Array<{ prompt: string; appeared: boolean; position: number | null; competitorsAppeared: string[]; rawAnswer: string }>;
    };
}

export function LeadershipSection({ primaryName, competitorScores, leadership, llmProbe }: Props) {
    return (
        <section className="space-y-6">
            <SectionBanner emoji="📊" title="For Leadership" sub="Strategic snapshot. Read this in 90 seconds." />

            {competitorScores && competitorScores.length > 0 && (
                <Card>
                    <CardHeader>
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                            <div>
                                <CardTitle>Competitor radar across the 6 dimensions</CardTitle>
                                <CardDescription>Filled shape = your company. Outlined shapes = competitors.</CardDescription>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {competitorScores.map((c) => (
                                    <Badge
                                        key={c.name}
                                        variant={c.name === primaryName ? 'default' : 'secondary'}
                                        className="text-xs"
                                    >
                                        {c.name} · {c.total}
                                    </Badge>
                                ))}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <CompetitorRadar competitorScores={competitorScores} primaryName={primaryName} />
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Executive summary</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-sm leading-relaxed">{leadership.executiveSummary}</p>
                </CardContent>
            </Card>

            {leadership.topGaps && leadership.topGaps.length > 0 && (
                <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">Top gaps</p>
                    <div className="grid gap-3 md:grid-cols-2">
                        {leadership.topGaps.slice(0, 4).map((g, i) => (
                            <Card key={i} className="animate-fade-in">
                                <CardContent className="p-4 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <h4 className="font-medium text-sm">{g.area}</h4>
                                        {g.gapVsCompetitor && (
                                            <Badge variant="outline" className="text-[10px]">vs competitor</Badge>
                                        )}
                                    </div>
                                    <p className="text-sm text-muted-foreground leading-relaxed">{g.diagnostic}</p>
                                    <div className="rounded-md bg-muted/30 px-2 py-1.5 text-xs font-mono text-muted-foreground">
                                        {g.evidenceFromData}
                                    </div>
                                    {g.gapVsCompetitor && (
                                        <div className="text-xs text-purple-300">{g.gapVsCompetitor}</div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}

            {llmProbe && (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">AI visibility snapshot</CardTitle>
                        <CardDescription>{leadership.aiVisibilityNarrative}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <LLMVisibility primaryName={primaryName} llmProbe={llmProbe} />
                    </CardContent>
                </Card>
            )}

            <Card className="border-purple-500/20 bg-purple-500/5">
                <CardContent className="p-5">
                    <p className="text-xs uppercase tracking-widest text-purple-300 mb-2">Competitor insight</p>
                    <blockquote className="text-sm leading-relaxed">
                        {leadership.competitorInsight}
                    </blockquote>
                </CardContent>
            </Card>
        </section>
    );
}

export function SectionBanner({ emoji, title, sub }: { emoji: string; title: string; sub: string }) {
    return (
        <div className="rounded-lg border border-border bg-card/40 px-5 py-4">
            <div className="flex items-center gap-2 text-xl font-semibold">
                <span>{emoji}</span>
                <span>{title}</span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">{sub}</p>
        </div>
    );
}

export function DimensionBars({ score }: { score: { dimensions: Record<string, { score: number; weight: number }> } }) {
    const dims = Object.entries(score.dimensions);
    return (
        <div className="grid gap-3 md:grid-cols-3">
            {dims.map(([k, v]) => (
                <Card key={k}>
                    <CardContent className="p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                            <p className="text-xs uppercase tracking-widest text-muted-foreground">
                                {k.replace(/([A-Z])/g, ' $1')}
                            </p>
                            <span className="text-sm font-mono font-semibold">{v.score}</span>
                        </div>
                        <Progress value={v.score} />
                        <p className="text-[10px] text-muted-foreground">weight {Math.round(v.weight * 100)}%</p>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
