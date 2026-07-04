/**
 * MCP Routes - TikTok Agentic Hub Integration
 */
import express from 'express';
import {
  createMCPConnection,
  callMCPTool,
  getMCPSession,
  listMCPSessions,
  disconnectMCP,
  validateTikTokToken,
  fetchTikTokAdsData,
} from '../mcp-client.js';

const router = express.Router();

// ===== MCP Connection Management =====

// POST /api/mcp/connect - Connect to TikTok MCP Server
router.post('/connect', async (req, res) => {
  try {
    const { accessToken, serverType = 'progressive' } = req.body;
    if (!accessToken) return res.status(400).json({ error: 'Access token required' });

    // Validate token first
    const validation = await validateTikTokToken(accessToken);
    if (!validation.valid) {
      return res.status(401).json({ error: 'Invalid access token', details: validation.error });
    }

    const result = await createMCPConnection({ accessToken, serverType });
    res.json({
      success: true,
      sessionId: result.sessionId,
      toolsCount: result.tools.length,
      connectedAt: result.connectedAt,
      expiresAt: result.expiresAt,
      tools: result.tools.map((t) => ({ name: t.name, description: t.description })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/mcp/disconnect - Disconnect MCP session
router.post('/disconnect', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).json({ error: 'Session ID required' });

    await disconnectMCP(sessionId);
    res.json({ success: true, message: 'Disconnected' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/mcp/sessions - List active MCP sessions
router.get('/sessions', (req, res) => {
  try {
    const sessions = listMCPSessions();
    res.json({ sessions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/mcp/session/:id - Get session details
router.get('/session/:id', (req, res) => {
  try {
    const session = getMCPSession(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/mcp/tool/:name - Call MCP tool
router.post('/tool/:name', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const toolName = req.params.name;
    const args = req.body.args || {};

    if (!sessionId) return res.status(400).json({ error: 'Session ID required' });

    const result = await callMCPTool(sessionId, toolName, args);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== TikTok API Proxy =====

// POST /api/mcp/tiktok/validate - Validate access token
router.post('/tiktok/validate', async (req, res) => {
  try {
    const { accessToken } = req.body;
    if (!accessToken) return res.status(400).json({ error: 'Access token required' });

    const result = await validateTikTokToken(accessToken);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/mcp/tiktok/campaigns - Get campaigns
router.get('/tiktok/campaigns', async (req, res) => {
  try {
    const { accessToken, advertiserId } = req.query;
    if (!accessToken || !advertiserId) {
      return res.status(400).json({ error: 'Access token and advertiser ID required' });
    }

    const data = await fetchTikTokAdsData(accessToken, 'campaign/get', {
      advertiser_id: advertiserId,
      page_size: 50,
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/mcp/tiktok/adgroups - Get ad groups
router.get('/tiktok/adgroups', async (req, res) => {
  try {
    const { accessToken, advertiserId, campaignId } = req.query;
    if (!accessToken || !advertiserId) {
      return res.status(400).json({ error: 'Access token and advertiser ID required' });
    }

    const params = { advertiser_id: advertiserId, page_size: 50 };
    if (campaignId) params.filtering = JSON.stringify({ campaign_ids: [campaignId] });

    const data = await fetchTikTokAdsData(accessToken, 'adgroup/get', params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/mcp/tiktok/ads - Get ads
router.get('/tiktok/ads', async (req, res) => {
  try {
    const { accessToken, advertiserId, adgroupId } = req.query;
    if (!accessToken || !advertiserId) {
      return res.status(400).json({ error: 'Access token and advertiser ID required' });
    }

    const params = { advertiser_id: advertiserId, page_size: 50 };
    if (adgroupId) params.filtering = JSON.stringify({ adgroup_ids: [adgroupId] });

    const data = await fetchTikTokAdsData(accessToken, 'ad/get', params);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/mcp/tiktok/reports - Get reports
router.get('/tiktok/reports', async (req, res) => {
  try {
    const { accessToken, advertiserId, startDate, endDate, reportType = 'BASIC' } = req.query;
    if (!accessToken || !advertiserId) {
      return res.status(400).json({ error: 'Access token and advertiser ID required' });
    }

    const data = await fetchTikTokAdsData(accessToken, 'report/integrated/get', {
      advertiser_id: advertiserId,
      report_type: reportType,
      start_date: startDate || new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10),
      end_date: endDate || new Date().toISOString().slice(0, 10),
      dimensions: JSON.stringify(['campaign_id', 'stat_time_day']),
      metrics: JSON.stringify(['spend', 'impressions', 'clicks', 'conversions', 'ctr', 'cpc', 'cost_per_conversion']),
      page_size: 50,
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/mcp/tiktok/campaign/create - Create campaign
router.post('/tiktok/campaign/create', async (req, res) => {
  try {
    const { accessToken, advertiserId, campaign } = req.body;
    if (!accessToken || !advertiserId || !campaign) {
      return res.status(400).json({ error: 'Access token, advertiser ID and campaign data required' });
    }

    const resp = await fetch('https://business-api.tiktok.com/open_api/v1.3/campaign/create/', {
      method: 'POST',
      headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ advertiser_id: advertiserId, ...campaign }),
    });
    const data = await resp.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
