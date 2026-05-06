import { ApifyClient } from 'apify-client';

let _client: ApifyClient | null = null;

export function getApifyClient(): ApifyClient {
    if (_client) return _client;
    const token = process.env.APIFY_TOKEN;
    if (!token) throw new Error('APIFY_TOKEN missing in environment');
    _client = new ApifyClient({ token });
    return _client;
}

/**
 * Run an actor and return its dataset items. Defensive: catches errors and
 * returns an empty array rather than crashing the whole pipeline.
 */
export async function runActor<T = unknown>(
    actorId: string,
    input: Record<string, unknown>,
    opts: { timeoutSecs?: number; memoryMbytes?: number } = {}
): Promise<{ ok: true; items: T[]; runId: string } | { ok: false; error: string }> {
    try {
        const client = getApifyClient();
        const run = await client.actor(actorId).call(input, {
            timeout: opts.timeoutSecs,
            memory: opts.memoryMbytes,
        });
        const { items } = await client.dataset(run.defaultDatasetId).listItems();
        return { ok: true, items: items as T[], runId: run.id };
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[apify] actor ${actorId} failed: ${message}`);
        return { ok: false, error: message };
    }
}
