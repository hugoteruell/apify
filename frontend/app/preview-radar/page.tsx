import { readFile } from 'fs/promises';
import { join } from 'path';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CompetitorRadar } from '@/components/dashboard/CompetitorRadar';

export const dynamic = 'force-dynamic';

async function loadMock() {
    const path = join(process.cwd(), '..', 'data', 'mock-postman.json');
    const raw = await readFile(path, 'utf-8');
    return JSON.parse(raw);
}

export default async function PreviewRadarPage() {
    const mock = await loadMock();
    const primary = mock.input.name as string;
    const competitorScores = mock.competitorScores as Array<{
        name: string;
        total: number;
        dimensions: Record<string, number>;
    }>;

    return (
        <main className="space-y-8 animate-fade-in">
            <div>
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Preview · radar</p>
                <h1 className="text-3xl font-semibold tracking-tight">Competitor Radar — {primary}</h1>
                <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
                    Money-shot visual of the dashboard. Filled purple shape is the target company; outlined shapes
                    are competitors. Hover any vertex for the dimension score.
                </p>
            </div>

            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div>
                            <CardTitle>RepScore radar across the 6 dimensions</CardTitle>
                            <CardDescription>Sector: {mock.input.sector}</CardDescription>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {competitorScores.map((c) => (
                                <Badge
                                    key={c.name}
                                    variant={c.name === primary ? 'default' : 'secondary'}
                                    className="text-xs"
                                >
                                    {c.name} · {c.total}
                                </Badge>
                            ))}
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <CompetitorRadar competitorScores={competitorScores} primaryName={primary} />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Per-dimension data feeding the chart</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-muted-foreground">
                                    <th className="py-2 pr-4">Dimension</th>
                                    {competitorScores.map((c) => (
                                        <th key={c.name} className="py-2 pr-4">{c.name}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {(['entity','content','authority','socialReputation','technicalSignals','llmPresence'] as const).map((k) => (
                                    <tr key={k} className="border-t border-border/50">
                                        <td className="py-2 pr-4 capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</td>
                                        {competitorScores.map((c) => (
                                            <td key={c.name} className="py-2 pr-4 font-mono">{c.dimensions[k]}</td>
                                        ))}
                                    </tr>
                                ))}
                                <tr className="border-t border-border/50 font-semibold">
                                    <td className="py-2 pr-4">Total</td>
                                    {competitorScores.map((c) => (
                                        <td key={c.name} className="py-2 pr-4 font-mono">{c.total}</td>
                                    ))}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </main>
    );
}
