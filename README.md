# RepScore Agent

> An MVP for the Apify Hackathon. Measure how often AI assistants recommend
> a company, then have a Claude agent (connected to Apify MCP) write a
> prioritized action plan to close the gap.

The product has **two layers** — a determinstic Apify pipeline (Layer 1) for a
fair, comparable score, and an autonomous Claude agent (Layer 2) for the
analysis. Keep them separate.

```
.
├── src/                          ← backend (TypeScript, deployable as Apify Actor)
│   ├── main.ts                   ← Apify Actor entry point
│   ├── orchestrator.ts           ← Layer 1 + Layer 2 wiring + cache
│   ├── analysis/                 ← score, sentiment, history, types + Zod
│   ├── collectors/               ← 6 Apify Actor wrappers
│   ├── agent/                    ← Claude + Apify MCP runner + fallback
│   └── api/                      ← Express SSE server + PDF endpoint
├── .actor/                       ← Apify Actor packaging
├── data/                         ← cached results + mock-postman-com.json
└── frontend/                     ← Next.js 16 + shadcn + recharts
    ├── app/                      ← /, /results/[slug], /results/[slug]/print, /preview-radar
    ├── components/dashboard/     ← Hero, Radar, Leadership, Execution, Methodology
    └── lib/                      ← API client (split: client-safe vs server-only)
```

## 1. Setup

```bash
# Backend
cd repscore-agent
cp .env.example .env
npm install

# Frontend
cd frontend
cp .env.local.example .env.local
npm install
```

Set the two tokens in `.env`:

```
APIFY_TOKEN=apify_api_xxxxxxxxxxxxx
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxx
```

* `APIFY_TOKEN` — required for both the deterministic pipeline (apify-client)
  and the agent's Apify MCP connection. Get one at
  <https://console.apify.com/account/integrations>.
* `ANTHROPIC_API_KEY` — used by AI SDK v6 for sentiment analysis and the
  agent. Get one at <https://console.anthropic.com>.

`USE_CACHE=true` (default) returns cached JSON from `data/{slug}-*.json` if
fresher than 24h. Set to `false` to force a fresh run.

## 2. Run end-to-end locally

In **two terminals**:

```bash
# Terminal A — backend (port 3001)
cd repscore-agent
npm run dev          # tsx watch src/api/server.ts

# Terminal B — frontend (port 3000)
cd repscore-agent/frontend
npm run dev
```

Then open <http://localhost:3000>, fill in the form (defaults to Postman),
click **Analyze**, and watch the SSE progress stream. The agent steps light
up as the agent reasons and calls Apify MCP tools. The page redirects to
`/results/{slug}` when finished.

### Without an analysis run

The dashboard works even without the backend running. The frontend falls
back to `data/mock-{slug}.json`. Visit
<http://localhost:3000/results/postman-com> directly.

### Pages

| Path | Purpose |
|---|---|
| `/` | Input form + live SSE progress + agent steps |
| `/results/[slug]` | Full dashboard (Hero, Leadership banner, radar, gaps, AI visibility, Execution tabs by area, Methodology) |
| `/results/[slug]/print` | Flat version for PDF (no tabs, no buttons, all collapsibles open) |
| `/preview-radar` | Radar chart preview against the mock — for fast visual debugging |

### Export PDF

Click **Export PDF** on `/results/[slug]`. The frontend hits
`GET /api/pdf/:slug` on the backend, which uses Puppeteer to render the
print page from the same dev server and returns an A4 PDF. Both the
backend (3001) and the frontend (3000) must be running for this.

## 3. Deploy as an Apify Actor

```bash
# from repscore-agent/
apify login
apify push
```

The Actor reads its input from `Actor.getInput()` and pushes the full
result to its default dataset. The input schema lives in
`.actor/input_schema.json`.

## 4. Architecture — why two layers

The deterministic pipeline (`src/orchestrator.ts`) runs all six Apify
collectors in parallel via `Promise.allSettled`. Same actors, same input
shape, every time — so two scores from two companies are comparable. **No
LLM in this layer.**

After the data is collected and the score is computed, the agent
(`src/agent/runner.ts`) takes over. It:

1. Connects to <https://mcp.apify.com> using the official
   `@modelcontextprotocol/sdk` (Streamable HTTP transport)
2. Adapts every tool the MCP server exposes into AI SDK v6 dynamic tools
3. Streams reasoning + tool calls (`tool-call`, `tool-result`) — the
   frontend rebroadcasts these as `agent_step` SSE events
4. Hands off the final prose to a second pass with `generateObject` to
   structure it into the `actionPlanSchema` (leadership + execution + agentTrace)

If the MCP connection fails, `src/agent/fallback.ts` runs `generateObject`
directly with no tool calls so the dashboard always has an action plan.

## 5. Apify Actors used (Layer 1)

| Collector | Actor |
|---|---|
| Glassdoor reviews | `nexgendata/glassdoor-review-scraper` |
| BBB profile | `scraped/better-business-bureau-bbb-scraper` |
| G2 / Capterra / Trustpilot / Reddit / Gartner | `focused_vanguard/multi-platform-reviews-scraper` |
| Google Search (media mentions) | `apify/google-search-scraper` |
| Website crawler | `apify/website-content-crawler` |

Layer 2 actors are discovered dynamically via `search-actors` on the MCP.

## 6. Score model

Six dimensions with sector-specific weights (B2B SaaS / E-commerce /
Professional Services / Default) — see `src/analysis/score.ts` and
`Methodology` panel in the dashboard. Total = weighted sum, 0–100.

## 7. Stack

- TypeScript everywhere, Node 20+, ES modules
- Backend: Express, AI SDK v6, `@ai-sdk/anthropic` v3,
  `@modelcontextprotocol/sdk`, `apify-client`, `cheerio`, `puppeteer`, `zod`
- Frontend: Next.js 16 App Router, React 19, Tailwind v4, shadcn/ui
  (Base UI primitives), recharts 2

## 8. Known cost & flake notes

- A real run costs ~$2 of Apify compute and ~$1–2 of Anthropic tokens.
  Cache is on by default for a reason.
- Glassdoor through Cloudflare can be slow. The collector returns `null`
  on failure rather than crashing the pipeline.
- AI SDK v6 + recharts 3 had a measurement bug on Next 16 + React 19 — we
  pin recharts 2.x.
- The PDF endpoint requires the frontend dev server (port 3000) to be
  reachable from the backend process.

## 9. Definition of done — current state

Done in this MVP:

1. ✅ `npm install` + `npm run dev` brings up the backend
2. ✅ `npm run dev` in `frontend/` brings up the UI
3. ✅ Form submission opens an SSE stream and live-renders progress
4. ✅ Agent steps are visible as the agent runs
5. ✅ `/results/[slug]` renders score, dimensions, radar, LLM probe,
   action plan grouped by area, and the agent trace
6. ✅ End-to-end works against the Postman mock without any tokens set
7. ✅ Six Apify Actors implemented + fallback for any of them
8. ✅ Agent connects to Apify MCP and surfaces tool calls into the trace
9. ✅ `apify run` packaging in `.actor/`
