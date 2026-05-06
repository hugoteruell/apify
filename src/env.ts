// Side-effect module: must be imported FIRST in any entry point so that
// `process.env` is populated before any other module body runs.
//
// `override: true` is critical because the host shell may inject empty values
// (e.g. an unset ANTHROPIC_API_KEY="") which would otherwise shadow the
// values written in .env.
import { config } from 'dotenv';

config({ override: true });

// Some host shells inject ANTHROPIC_BASE_URL=https://api.anthropic.com (without
// /v1) which makes @ai-sdk/anthropic build URLs like /messages → 404. Drop it
// so the provider falls back to its default `https://api.anthropic.com/v1`.
// We only drop it if it doesn't end with /v1 (or some other versioned path).
const baseUrl = process.env.ANTHROPIC_BASE_URL;
if (baseUrl && !/\/v\d+\/?$/.test(baseUrl.replace(/\/$/, ''))) {
    delete process.env.ANTHROPIC_BASE_URL;
}
