import './env.js'; // MUST be first — populates process.env from .env with override
import { Actor } from 'apify';
import type { AnalyzeInput } from './analysis/types.js';
import { analyzeCompany } from './orchestrator.js';

await Actor.init();

try {
    const input = (await Actor.getInput<AnalyzeInput>()) ?? null;
    if (!input) throw new Error('Missing input — provide name, domain, sector, competitors.');
    if (!input.name || !input.domain) {
        throw new Error('Input must include both `name` and `domain`.');
    }
    const normalized: AnalyzeInput = {
        name: input.name,
        domain: input.domain.replace(/^https?:\/\//, '').replace(/\/$/, ''),
        sector: input.sector ?? 'default',
        location: input.location,
        glassdoorUrl: input.glassdoorUrl,
        competitors: input.competitors ?? [],
    };

    const result = await analyzeCompany(normalized);
    await Actor.pushData(result);
    console.log(`✅ Analysis complete — score ${result.score.total}/100`);
} catch (err) {
    console.error('❌ Actor failed', err);
    throw err;
} finally {
    await Actor.exit();
}
