'use client';

import {
    Radar,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    PolarRadiusAxis,
    ResponsiveContainer,
    Legend,
    Tooltip,
} from 'recharts';

interface CompetitorScore {
    name: string;
    total: number;
    dimensions: Record<string, number>;
}

interface Props {
    competitorScores: CompetitorScore[];
    primaryName: string;
}

const DIM_LABELS: Record<string, string> = {
    entity: 'Entity',
    content: 'Content',
    authority: 'Authority',
    socialReputation: 'Social Reputation',
    technicalSignals: 'Technical Signals',
    llmPresence: 'LLM Presence',
};

const DIM_KEYS = [
    'entity',
    'content',
    'authority',
    'socialReputation',
    'technicalSignals',
    'llmPresence',
];

const SHAPE_COLORS = [
    '#a78bfa', // primary purple (Postman)
    '#fb923c', // orange (Insomnia)
    '#34d399', // green (Hoppscotch)
    '#60a5fa', // blue (Bruno)
];

export function CompetitorRadar({ competitorScores, primaryName }: Props) {
    if (!competitorScores || competitorScores.length === 0) return null;

    // Pivot from "one row per competitor" to "one row per dimension".
    const data = DIM_KEYS.map((key) => {
        const row: Record<string, string | number> = { dimension: DIM_LABELS[key] };
        for (const c of competitorScores) {
            row[c.name] = c.dimensions[key] ?? 0;
        }
        return row;
    });

    // Order: primary first (filled), then competitors (outline).
    const ordered = [
        ...competitorScores.filter((c) => c.name === primaryName),
        ...competitorScores.filter((c) => c.name !== primaryName),
    ].slice(0, 4);

    return (
        <div style={{ width: '100%', height: 460 }}>
            <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={data} outerRadius="75%">
                    <PolarGrid stroke="rgba(255,255,255,0.12)" />
                    <PolarAngleAxis
                        dataKey="dimension"
                        tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 12 }}
                    />
                    <PolarRadiusAxis
                        angle={90}
                        domain={[0, 100]}
                        tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }}
                        stroke="rgba(255,255,255,0.10)"
                    />
                    {ordered.map((c, i) => {
                        const isPrimary = c.name === primaryName;
                        const color = SHAPE_COLORS[i % SHAPE_COLORS.length];
                        return (
                            <Radar
                                key={c.name}
                                name={`${c.name} (${c.total})`}
                                dataKey={c.name}
                                stroke={color}
                                fill={color}
                                fillOpacity={isPrimary ? 0.45 : 0.08}
                                strokeWidth={isPrimary ? 2.5 : 1.5}
                                strokeOpacity={isPrimary ? 1 : 0.9}
                                isAnimationActive={false}
                            />
                        );
                    })}
                    <Legend
                        wrapperStyle={{
                            paddingTop: 16,
                            color: 'rgba(255,255,255,0.7)',
                            fontSize: 12,
                        }}
                    />
                    <Tooltip
                        contentStyle={{
                            background: '#11131c',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: 8,
                            color: '#e6e9f2',
                            fontSize: 12,
                        }}
                    />
                </RadarChart>
            </ResponsiveContainer>
        </div>
    );
}
