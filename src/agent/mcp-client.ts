import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { dynamicTool, jsonSchema, type Tool } from 'ai';

export interface ApifyMCP {
    tools: Record<string, Tool>;
    close: () => Promise<void>;
}

const DEFAULT_URL = 'https://mcp.apify.com';

/**
 * Connect to the Apify MCP server and adapt its tools to AI SDK format.
 * Uses the official @modelcontextprotocol/sdk and AI SDK's `dynamicTool`.
 */
export async function createApifyMCP(opts: { url?: string; token?: string } = {}): Promise<ApifyMCP> {
    const token = opts.token ?? process.env.APIFY_TOKEN;
    if (!token) throw new Error('APIFY_TOKEN missing — required to connect to Apify MCP');

    const url = new URL(opts.url ?? DEFAULT_URL);
    const transport = new StreamableHTTPClientTransport(url, {
        requestInit: {
            headers: { Authorization: `Bearer ${token}` },
        },
    });

    const client = new Client(
        { name: 'repscore-agent', version: '0.1.0' },
        { capabilities: {} }
    );
    await client.connect(transport);

    const list = await client.listTools();
    const tools: Record<string, Tool> = {};

    for (const t of list.tools) {
        const safeName = t.name.replace(/[^a-zA-Z0-9_-]/g, '_');
        tools[safeName] = dynamicTool({
            description: t.description ?? `Apify MCP tool: ${t.name}`,
            inputSchema: jsonSchema(t.inputSchema ?? { type: 'object' }),
            execute: async (args: unknown) => {
                const result = await client.callTool({
                    name: t.name,
                    arguments: (args ?? {}) as Record<string, unknown>,
                });
                return result;
            },
        });
    }

    return {
        tools,
        close: async () => {
            try {
                await client.close();
            } catch {
                /* ignore */
            }
        },
    };
}
