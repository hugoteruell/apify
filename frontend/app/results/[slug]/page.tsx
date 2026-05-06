import { notFound } from 'next/navigation';
import { fetchResult } from '@/lib/api.server';
import { ScoreHero } from '@/components/dashboard/ScoreHero';
import { LeadershipSection, DimensionBars } from '@/components/dashboard/LeadershipSection';
import { ExecutionSection } from '@/components/dashboard/ExecutionSection';
import { Methodology } from '@/components/dashboard/Methodology';

export const dynamic = 'force-dynamic';

export default async function ResultsPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const result = await fetchResult(slug);
    if (!result) notFound();

    return (
        <main className="space-y-10 animate-fade-in">
            <ScoreHero
                score={result.score}
                history={result.history}
                headlineNumber={result.actionPlan.leadership?.headlineNumber}
                companyName={result.input.name}
                slug={slug}
                sector={result.input.sector}
            />

            <DimensionBars score={result.score} />

            <LeadershipSection
                primaryName={result.input.name}
                competitorScores={result.competitorScores}
                leadership={result.actionPlan.leadership}
                llmProbe={result.raw?.llmProbe}
            />

            <ExecutionSection slug={slug} execution={result.actionPlan.execution} />

            <Methodology
                sector={result.input.sector}
                slug={slug}
                generatedAt={result.generatedAt}
                agentTrace={result.actionPlan.agentTrace}
            />
        </main>
    );
}
