/**
 * MCP API Service - TikTok Agentic Hub
 */
import { getBackendUrl } from './veApi';

const API = getBackendUrl();

async function mcpFetch(method: string, endpoint: string, body?: any) {
  const options: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body) options.body = JSON.stringify(body);

  const resp = await fetch(`${API}${endpoint}`, options);
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${resp.status}`);
  }
  return resp.json();
}

/* ===== MCP Connection ===== */
export async function connectMCP(accessToken: string, serverType: 'full' | 'progressive' = 'progressive') {
  return mcpFetch('POST', '/api/mcp/connect', { accessToken, serverType });
}

export async function disconnectMCP(sessionId: string) {
  return mcpFetch('POST', '/api/mcp/disconnect', { sessionId });
}

export async function getMCPSessions() {
  return mcpFetch('GET', '/api/mcp/sessions');
}

export async function getMCPSession(sessionId: string) {
  return mcpFetch('GET', `/api/mcp/session/${sessionId}`);
}

/* ===== MCP Tool Calls ===== */
export async function callMCPTool(sessionId: string, toolName: string, args: Record<string, any>) {
  return mcpFetch('POST', `/api/mcp/tool/${toolName}`, { sessionId, args });
}

/* ===== TikTok API Proxy ===== */
export async function validateTikTokToken(accessToken: string) {
  return mcpFetch('POST', '/api/mcp/tiktok/validate', { accessToken });
}

export async function getCampaigns(accessToken: string, advertiserId: string) {
  const params = new URLSearchParams({ accessToken, advertiserId });
  return mcpFetch('GET', `/api/mcp/tiktok/campaigns?${params}`);
}

export async function getAdGroups(accessToken: string, advertiserId: string, campaignId?: string) {
  const params = new URLSearchParams({ accessToken, advertiserId });
  if (campaignId) params.append('campaignId', campaignId);
  return mcpFetch('GET', `/api/mcp/tiktok/adgroups?${params}`);
}

export async function getAds(accessToken: string, advertiserId: string, adgroupId?: string) {
  const params = new URLSearchParams({ accessToken, advertiserId });
  if (adgroupId) params.append('adgroupId', adgroupId);
  return mcpFetch('GET', `/api/mcp/tiktok/ads?${params}`);
}

export async function getReports(
  accessToken: string,
  advertiserId: string,
  startDate?: string,
  endDate?: string,
  reportType?: string
) {
  const params = new URLSearchParams({ accessToken, advertiserId });
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);
  if (reportType) params.append('reportType', reportType);
  return mcpFetch('GET', `/api/mcp/tiktok/reports?${params}`);
}

export async function createCampaign(accessToken: string, advertiserId: string, campaign: any) {
  return mcpFetch('POST', '/api/mcp/tiktok/campaign/create', { accessToken, advertiserId, campaign });
}

/* ===== Available Skills (hardcoded from Agentic Hub) ===== */
export const AGENTIC_SKILLS = [
  {
    id: 'ad-group-optimizer',
    name: 'Ad Group Optimizer',
    developer: 'Kochava',
    category: 'Ads Management, Measurement',
    description: 'Intelligent performance optimization agent that analyzes ad group performance and recommends bid, budget, and targeting optimizations.',
    icon: 'Zap',
  },
  {
    id: 'budget-pacing-monitor',
    name: 'Budget Pacing Monitor',
    developer: 'Kochava',
    category: 'Ads Management, Measurement',
    description: 'Real-time budget tracking and forecasting agent that monitors spend velocity and alerts on pacing issues.',
    icon: 'TrendingUp',
  },
  {
    id: 'campaign-health-auditor',
    name: 'Campaign Health Auditor',
    developer: 'Kochava',
    category: 'Ads Management, Audience',
    description: 'Comprehensive diagnostic agent that conducts multi-dimensional campaign health checks.',
    icon: 'Activity',
  },
  {
    id: 'yf-url-to-video',
    name: 'URL to Video',
    developer: 'MADHOUSE',
    category: 'Creative',
    description: 'Paste a product link, get a ready-to-run TikTok ad. Built for cross-border DTC.',
    icon: 'Video',
  },
  {
    id: 'yf-launch-ecom',
    name: 'Launch E-com Campaign',
    developer: 'MADHOUSE',
    category: 'Ads Management, Measurement',
    description: 'Launch TikTok Smart+ ads in minutes, no experience needed.',
    icon: 'Rocket',
  },
  {
    id: 'audience-mining',
    name: 'Audience Mining',
    developer: 'TT4B',
    category: 'Audience',
    description: 'Identify high-potential re-purchase audiences for remarketing.',
    icon: 'Users',
  },
  {
    id: 'tiktok-to-hubspot',
    name: 'HubSpot Lead Sync',
    developer: 'HubSpot',
    category: 'Ads Management, Accounts',
    description: 'Sync leads from TikTok Instant Forms into HubSpot CRM.',
    icon: 'Sync',
  },
  {
    id: 'ad-creative-agent',
    name: 'Ad Creative Agent',
    developer: 'Storyverse',
    category: 'Product Catalog, Creative',
    description: 'AI creative strategist for TikTok ad content optimization.',
    icon: 'Palette',
  },
];
