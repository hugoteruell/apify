'use client';

import {
    LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid,
} from 'recharts';

export function HistoryMiniChart({ data }: { data: Array<{ month: string; score: number }> }) {
    return (
        <div style={{ width: '100%', height: 90 }}>
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 6, right: 12, bottom: 6, left: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }}
                    />
                    <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
                    <Tooltip
                        contentStyle={{
                            background: '#11131c',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: 8,
                            color: '#e6e9f2',
                            fontSize: 12,
                        }}
                    />
                    <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#a78bfa"
                        strokeWidth={2.5}
                        dot={{ r: 3, stroke: '#a78bfa', fill: '#a78bfa' }}
                        activeDot={{ r: 5 }}
                        isAnimationActive={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
