import type { HistoryPoint } from './types.js';

/**
 * Mock history generator — produces a 6-month trend that lands on the
 * current score. Useful for the trend mini-chart in the dashboard until a
 * real time-series store is wired up.
 */
export function generateMockHistory(currentScore: number): HistoryPoint[] {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    return months.map((m, i) => ({
        month: m,
        score: Math.max(
            40,
            Math.min(
                95,
                currentScore -
                    (months.length - 1 - i) * 2 +
                    Math.round((Math.random() - 0.5) * 4)
            )
        ),
    }));
}
