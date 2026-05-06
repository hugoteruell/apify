// Centralized Anthropic model IDs.
//
// Use dated snapshot IDs (not bare aliases) so behavior stays pinned and
// callsites don't drift apart. Aliases like `claude-sonnet-4-5` are also
// listed by /v1/models but using the dated form is more predictable.
//
// Verify availability at any time with:
//   curl -H "x-api-key: $ANTHROPIC_API_KEY" -H "anthropic-version: 2023-06-01" \
//     https://api.anthropic.com/v1/models
//
// Last verified: 2026-05-06.

/** High-quality reasoning + Apify MCP tool calls (the agent). */
export const OPUS_MODEL = 'claude-opus-4-5-20251101';

/** Cost-efficient: sentiment, prompt generation, LLM probe, formatter. */
export const SONNET_MODEL = 'claude-sonnet-4-5-20250929';
