/**
 * TikTok for Business MCP Client
 * Handles MCP protocol communication with TikTok's MCP Server
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import fetch from 'node-fetch';

const MCP_SERVER_URLS = {
  full: 'https://business-api.tiktok.com/open_mcp/tt-ads-mcp-flat',
  progressive: 'https://business-api.tiktok.com/open_mcp/tt-ads-mcp-layer',
};

// Store active MCP sessions
const mcpSessions = new Map(); // sessionId -> { client, transport, auth, tools, connectedAt }

/**
 * Create MCP Client and connect to TikTok MCP Server
 */
export async function createMCPConnection({ accessToken, serverType = 'progressive' }) {
  const sessionId = `tt_mcp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const serverUrl = MCP_SERVER_URLS[serverType] || MCP_SERVER_URLS.progressive;

  try {
    const transport = new SSEClientTransport(new URL(serverUrl));

    // Set authorization header
    transport.onConnect = (conn) => {
      conn.send({
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'vision-engine', version: '1.0.0' },
        },
        id: 0,
      });
    };

    const client = new Client(
      { name: 'vision-engine', version: '1.0.0' },
      { capabilities: { tools: {} } }
    );

    await client.connect(transport);

    // Discover available tools
    const toolsResponse = await client.listTools();
    const tools = toolsResponse.tools || [];

    const session = {
      sessionId,
      client,
      transport,
      serverUrl,
      accessToken,
      tools,
      connectedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
    };

    mcpSessions.set(sessionId, session);
    return { sessionId, tools, connectedAt: session.connectedAt, expiresAt: session.expiresAt };
  } catch (err) {
    throw new Error(`MCP connection failed: ${err.message}`);
  }
}

/**
 * Call a tool through MCP
 */
export async function callMCPTool(sessionId, toolName, args = {}) {
  const session = mcpSessions.get(sessionId);
  if (!session) throw new Error('MCP session not found or expired');

  try {
    const result = await session.client.callTool({
      name: toolName,
      arguments: args,
    });
    return result;
  } catch (err) {
    throw new Error(`Tool call failed: ${err.message}`);
  }
}

/**
 * Get session info
 */
export function getMCPSession(sessionId) {
  const session = mcpSessions.get(sessionId);
  if (!session) return null;
  return {
    sessionId: session.sessionId,
    serverUrl: session.serverUrl,
    toolsCount: session.tools.length,
    connectedAt: session.connectedAt,
    expiresAt: session.expiresAt,
    toolNames: session.tools.map((t) => t.name),
  };
}

/**
 * List all active sessions
 */
export function listMCPSessions() {
  return Array.from(mcpSessions.entries()).map(([id, s]) => ({
    sessionId: id,
    serverUrl: s.serverUrl,
    toolsCount: s.tools.length,
    connectedAt: s.connectedAt,
    expiresAt: s.expiresAt,
  }));
}

/**
 * Disconnect MCP session
 */
export async function disconnectMCP(sessionId) {
  const session = mcpSessions.get(sessionId);
  if (!session) return false;

  try {
    await session.client.close();
    session.transport.close();
  } catch (err) {
    console.warn('Error closing MCP session:', err.message);
  }
  mcpSessions.delete(sessionId);
  return true;
}

/**
 * Validate TikTok access token
 */
export async function validateTikTokToken(accessToken) {
  try {
    const resp = await fetch('https://business-api.tiktok.com/open_api/v1.3/userinfo/', {
      headers: {
        'Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
    });
    const data = await resp.json();
    return { valid: data.code === 0, data: data.data };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * Fetch TikTok Advertising data
 */
export async function fetchTikTokAdsData(accessToken, endpoint, params = {}) {
  const queryString = new URLSearchParams(params).toString();
  const url = `https://business-api.tiktok.com/open_api/v1.3/${endpoint}/${queryString ? '?' + queryString : ''}`;

  try {
    const resp = await fetch(url, {
      headers: {
        'Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
    });
    return await resp.json();
  } catch (err) {
    throw new Error(`TikTok API error: ${err.message}`);
  }
}

// Cleanup expired sessions periodically
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of mcpSessions.entries()) {
    if (new Date(session.expiresAt).getTime() < now) {
      disconnectMCP(id).catch(() => {});
    }
  }
}, 60 * 60 * 1000); // Every hour
