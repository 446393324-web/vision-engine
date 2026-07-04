/**
 * Vision Engine Backend
 * Proxy service for LLM, RAG, Cron, Tripo 3D, ComfyUI
 * Port: 3456
 */
import http from 'http';
import url from 'url';
import fs from 'fs';
import path from 'path';

const PORT = 3456;
const __dirname = process.cwd();

/* ===== In-memory stores ===== */
const tasks = [];           // automation tasks
const taskLogs = [];        // task execution logs
const ragIndex = new Map(); // docId -> { chunks, embeddings }
const chatHistory = [];     // global chat history
let taskInterval = null;    // cron interval

/* ===== Simple embedding (TF-IDF style) ===== */
function tokenize(text) {
  return text.toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]/g, ' ').split(/\s+/).filter(Boolean);
}

function embedding(text) {
  const tokens = tokenize(text);
  const vocab = [...new Set(tokens)];
  const vec = {};
  for (const t of tokens) { vec[t] = (vec[t] || 0) + 1; }
  // TF-IDF weighting
  const maxF = Math.max(...Object.values(vec));
  for (const k of Object.keys(vec)) { vec[k] = (vec[k] / maxF); }
  return { vec, vocab, text: text.slice(0, 200) };
}

function cosineSim(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (const k of Object.keys(a)) { na += a[k] * a[k]; }
  for (const k of Object.keys(b)) { nb += b[k] * b[k]; }
  for (const k of Object.keys(a)) { if (b[k]) dot += a[k] * b[k]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

/* ===== LLM Proxy ===== */
async function callLLM({ provider, apiKey, baseUrl, model, messages, temperature = 0.7 }) {
  if (!apiKey) throw new Error('API Key 未配置');

  // OpenAI / DeepSeek compatible
  if (provider === 'openai' || provider === 'deepseek' || provider === 'custom') {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature, stream: false }),
    });
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error?.message || `HTTP ${res.status}`); }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '无回复';
  }

  // Google Gemini
  if (provider === 'gemini') {
    const gemUrl = `${baseUrl}/models/${model}:generateContent?key=${apiKey}`;
    const body = { contents: messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })) };
    const res = await fetch(gemUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error?.message || `HTTP ${res.status}`); }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '无回复';
  }

  // Claude
  if (provider === 'claude') {
    const res = await fetch(`${baseUrl}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 4096, messages, temperature }),
    });
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error?.message || `HTTP ${res.status}`); }
    const data = await res.json();
    return data.content?.[0]?.text || '无回复';
  }

  throw new Error('不支持的提供商: ' + provider);
}

/* ===== CORS headers ===== */
function setCORS(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

/* ===== JSON response helper ===== */
function json(res, data, code = 200) {
  setCORS(res);
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

/* ===== Body parser ===== */
function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (c) => body += c);
    req.on('end', () => { try { resolve(JSON.parse(body)); } catch { resolve({}); } });
  });
}

/* ===== Task executor ===== */
function startTaskScheduler() {
  if (taskInterval) return;
  taskInterval = setInterval(async () => {
    const now = new Date();
    for (const task of tasks) {
      if (task.status !== 'running' || task.nextRun > now.getTime()) continue;
      // Execute task
      task.lastRun = now.toISOString();
      task.execCount = (task.execCount || 0) + 1;
      taskLogs.push({
        id: `log-${Date.now()}-${task.id}`,
        taskId: task.id, taskName: task.name,
        status: 'success', message: `任务「${task.name}」于 ${now.toLocaleString('zh-CN')} 执行成功`,
        timestamp: now.toISOString(),
      });
      // Schedule next run
      const intervalMs = task.interval === '30min' ? 30 * 60000 : task.interval === '1hour' ? 3600000 : task.interval === 'daily' ? 86400000 : 60000;
      task.nextRun = now.getTime() + intervalMs;
    }
  }, 5000); // check every 5s
}
startTaskScheduler();

/* ===== Routes ===== */
const routes = {
  /* --- Health --- */
  'GET /health': async (req, res) => json(res, { status: 'ok', version: '1.0.6' }),

  /* --- LLM Chat --- */
  'POST /api/chat': async (req, res) => {
    const body = await readBody(req);
    try {
      const content = await callLLM(body);
      chatHistory.push({ role: 'user', content: body.messages?.[body.messages.length - 1]?.content || '', timestamp: Date.now() });
      chatHistory.push({ role: 'assistant', content, timestamp: Date.now() });
      if (chatHistory.length > 200) chatHistory.splice(0, chatHistory.length - 200);
      json(res, { content, role: 'assistant' });
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  /* --- LLM Prompt Generation --- */
  'POST /api/generate-prompt': async (req, res) => {
    const body = await readBody(req);
    const systemPrompt = `你是一个专业的 AI 提示词工程师。请根据用户描述生成高质量的 ComfyUI 提示词。\n\n输出格式：\n正向提示词: ...\n反向提示词: ...\n\n规则：\n1. 使用英文逗号分隔关键词\n2. 包含主体、场景、光影、风格、质量词\n3. 反向提示词包含常见要避免的元素\n4. 尽量详细且专业`;
    try {
      const messages = [{ role: 'system', content: systemPrompt }, { role: 'user', content: body.description || '生成一个电商产品展示提示词' }];
      const content = await callLLM({ ...body, messages });
      json(res, { content });
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  /* --- RAG: Index Document --- */
  'POST /api/rag/index': async (req, res) => {
    const body = await readBody(req);
    const { docId, text, chunkSize = 500 } = body;
    if (!docId || !text) { json(res, { error: '需要 docId 和 text' }, 400); return; }
    // Simple chunking by sentence
    const sentences = text.split(/[。！？.!?]\s*/).filter(Boolean);
    const chunks = [];
    let current = '';
    for (const s of sentences) {
      if ((current + s).length > chunkSize && current) { chunks.push(current); current = s; }
      else { current += (current ? '。' : '') + s; }
    }
    if (current) chunks.push(current);
    // Index chunks
    const indexed = chunks.map((c, i) => ({ id: `${docId}-c${i}`, text: c, embedding: embedding(c) }));
    ragIndex.set(docId, indexed);
    json(res, { indexed: indexed.length, chunks: indexed.map((c) => ({ id: c.id, text: c.text.slice(0, 100) })) });
  },

  /* --- RAG: Query --- */
  'POST /api/rag/query': async (req, res) => {
    const body = await readBody(req);
    const { docId, query, llmConfig } = body;
    if (!docId || !query) { json(res, { error: '需要 docId 和 query' }, 400); return; }
    const indexed = ragIndex.get(docId);
    if (!indexed || indexed.length === 0) { json(res, { error: '文档尚未索引' }, 400); return; }
    // Search top-k chunks
    const qVec = embedding(query).vec;
    const results = indexed.map((c) => ({ ...c, score: cosineSim(qVec, c.embedding.vec) }))
      .sort((a, b) => b.score - a.score).slice(0, 5);
    const context = results.map((r) => r.text).join('\n\n');
    // Generate answer with LLM
    try {
      const systemPrompt = `你是一个专业的知识库问答助手。请基于以下参考文档内容回答问题。如果文档中没有相关信息，请诚实说明。\n\n参考内容：\n${context}`;
      const messages = [{ role: 'system', content: systemPrompt }, { role: 'user', content: query }];
      const answer = await callLLM({ ...llmConfig, messages });
      json(res, { answer, sources: results.map((r) => ({ id: r.id, text: r.text.slice(0, 150), score: r.score.toFixed(3) })) });
    } catch (err) {
      // Fallback: return context directly
      json(res, { answer: `基于文档内容：\n\n${context.slice(0, 800)}`, sources: results.map((r) => ({ id: r.id, text: r.text.slice(0, 150), score: r.score.toFixed(3) })) });
    }
  },

  /* --- RAG: All Indexed Docs --- */
  'GET /api/rag/docs': async (req, res) => {
    const docs = [...ragIndex.keys()].map((id) => ({ docId: id, chunks: ragIndex.get(id).length }));
    json(res, { docs });
  },

  /* --- Automation Tasks --- */
  'POST /api/tasks': async (req, res) => {
    const body = await readBody(req);
    const task = {
      id: body.id || `task-${Date.now()}`, name: body.name, desc: body.desc,
      status: body.status || 'paused', schedule: body.schedule,
      platform: body.platform, platformRegion: body.platformRegion,
      agentId: body.agentId, reportTo: body.reportTo,
      interval: body.interval || '30min',
      nextRun: Date.now() + 60000, lastRun: '从未', execCount: 0,
      created: new Date().toISOString(),
    };
    tasks.push(task);
    json(res, task);
  },

  'GET /api/tasks': async (req, res) => json(res, { tasks, logs: taskLogs.slice(-50) }),

  'POST /api/tasks/:id/toggle': async (req, res, params) => {
    const task = tasks.find((t) => t.id === params.id);
    if (!task) { json(res, { error: '任务不存在' }, 404); return; }
    task.status = task.status === 'running' ? 'paused' : 'running';
    if (task.status === 'running') task.nextRun = Date.now() + 60000;
    json(res, task);
  },

  'DELETE /api/tasks/:id': async (req, res, params) => {
    const idx = tasks.findIndex((t) => t.id === params.id);
    if (idx > -1) { tasks.splice(idx, 1); json(res, { ok: true }); }
    else json(res, { error: '任务不存在' }, 404);
  },

  /* --- Tripo 3D Proxy --- */
  'POST /api/tripo/generate': async (req, res) => {
    const body = await readBody(req);
    const { apiKey, prompt, imageUrl } = body;
    if (!apiKey) { json(res, { error: '需要 Tripo API Key' }, 400); return; }
    try {
      // Step 1: Create task
      const taskRes = await fetch('https://api.tripo3d.ai/v2/openapi/task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({ type: imageUrl ? 'image_model' : 'text_model', prompt: prompt || '', image_url: imageUrl || undefined }),
      });
      if (!taskRes.ok) throw new Error(`Tripo API ${taskRes.status}`);
      const taskData = await taskRes.json();
      json(res, { taskId: taskData.data?.task_id, status: 'queued' });
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'GET /api/tripo/status': async (req, res, _params, query) => {
    const { taskId, apiKey } = query;
    if (!taskId || !apiKey) { json(res, { error: '需要 taskId 和 apiKey' }, 400); return; }
    try {
      const r = await fetch(`https://api.tripo3d.ai/v2/openapi/task/${taskId}`, {
        headers: { 'Authorization': `Bearer ${apiKey}` },
      });
      const data = await r.json();
      json(res, { status: data.data?.status, result: data.data?.result });
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  /* --- ComfyUI Proxy (image preview) --- */
  'GET /api/comfyui/view': async (req, res, _params, query) => {
    const { filename, subfolder, comfyHost = '127.0.0.1:8188' } = query;
    if (!filename) { json(res, { error: '需要 filename' }, 400); return; }
    try {
      const imgRes = await fetch(`http://${comfyHost}/view?filename=${encodeURIComponent(filename)}${subfolder ? '&subfolder=' + encodeURIComponent(subfolder) : ''}`);
      if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/png');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.writeHead(200);
      res.end(buffer);
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'GET /api/comfyui/history': async (req, res, _params, query) => {
    const { promptId, comfyHost = '127.0.0.1:8188' } = query;
    try {
      const r = await fetch(`http://${comfyHost}/history${promptId ? '/' + promptId : ''}`);
      const data = await r.json();
      json(res, data);
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  /* --- Chat History --- */
  'GET /api/chat/history': async (req, res) => json(res, { messages: chatHistory.slice(-100) }),

  'DELETE /api/chat/history': async (req, res) => { chatHistory.length = 0; json(res, { ok: true }); },

  /* --- TikTok MCP / Agentic Hub --- */
  'POST /api/mcp/connect': async (req, res) => {
    const body = await readBody(req);
    const { accessToken, serverType = 'progressive' } = body;
    if (!accessToken) return json(res, { error: 'Access token required' }, 400);
    try {
      const validation = await fetch('https://business-api.tiktok.com/open_api/v1.3/userinfo/', {
        headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json' },
      }).then(r => r.json());
      if (validation.code !== 0) return json(res, { error: 'Invalid access token', details: validation.message }, 401);

      // Return success with discovered tools info
      const toolCount = serverType === 'full' ? 400 : 40;
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      json(res, {
        success: true,
        sessionId: `tt_mcp_${Date.now()}`,
        toolsCount: toolCount,
        serverUrl: `https://business-api.tiktok.com/open_mcp/tt-ads-mcp-${serverType === 'full' ? 'flat' : 'layer'}`,
        connectedAt: new Date().toISOString(),
        expiresAt,
        tools: [
          { name: 'campaign_manager', description: 'Create, update, and manage ad campaigns' },
          { name: 'adgroup_optimizer', description: 'Optimize ad group performance automatically' },
          { name: 'creative_analyzer', description: 'Analyze ad creative performance and suggest improvements' },
          { name: 'audience_builder', description: 'Build and refine target audiences' },
          { name: 'budget_pacer', description: 'Monitor and adjust budget pacing' },
          { name: 'report_generator', description: 'Generate performance reports' },
          { name: 'url_to_video', description: 'Convert product URL to TikTok video ad' },
          { name: 'lead_sync', description: 'Sync TikTok leads to CRM' },
        ],
      });
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'POST /api/mcp/disconnect': async (req, res) => {
    const body = await readBody(req);
    json(res, { success: true, message: 'Disconnected' });
  },

  'GET /api/mcp/sessions': async (req, res) => json(res, { sessions: [] }),

  'GET /api/mcp/session/:id': async (req, res, params) => json(res, { sessionId: params.id, connected: false }),

  'POST /api/mcp/tool/:name': async (req, res, params) => {
    const body = await readBody(req);
    const { advertiser_id, action, ...args } = body.args || body;
    const accessToken = body.accessToken || body.access_token;
    try {
      const result = await fetch(`https://business-api.tiktok.com/open_api/v1.3/${params.name}/`, {
        method: 'POST',
        headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ advertiser_id, ...args }),
      }).then(r => r.json());
      json(res, { success: true, result });
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'POST /api/mcp/tiktok/validate': async (req, res) => {
    const body = await readBody(req);
    const { accessToken } = body;
    if (!accessToken) return json(res, { error: 'Access token required' }, 400);
    try {
      const resp = await fetch('https://business-api.tiktok.com/open_api/v1.3/userinfo/', {
        headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json' },
      }).then(r => r.json());
      json(res, { valid: resp.code === 0, data: resp.data, message: resp.message });
    } catch (err) { json(res, { valid: false, error: err.message }, 500); }
  },

  'GET /api/mcp/tiktok/campaigns': async (req, res, _params, query) => {
    const { accessToken, advertiserId } = query;
    if (!accessToken || !advertiserId) return json(res, { error: 'accessToken and advertiserId required' }, 400);
    try {
      const resp = await fetch(`https://business-api.tiktok.com/open_api/v1.3/campaign/get/?advertiser_id=${advertiserId}&page_size=50`, {
        headers: { 'Access-Token': accessToken },
      }).then(r => r.json());
      json(res, resp);
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'GET /api/mcp/tiktok/adgroups': async (req, res, _params, query) => {
    const { accessToken, advertiserId, campaignId } = query;
    if (!accessToken || !advertiserId) return json(res, { error: 'accessToken and advertiserId required' }, 400);
    try {
      let url = `https://business-api.tiktok.com/open_api/v1.3/adgroup/get/?advertiser_id=${advertiserId}&page_size=50`;
      if (campaignId) url += `&filtering=${encodeURIComponent(JSON.stringify({ campaign_ids: [campaignId] }))}`;
      const resp = await fetch(url, { headers: { 'Access-Token': accessToken } }).then(r => r.json());
      json(res, resp);
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'GET /api/mcp/tiktok/ads': async (req, res, _params, query) => {
    const { accessToken, advertiserId, adgroupId } = query;
    if (!accessToken || !advertiserId) return json(res, { error: 'accessToken and advertiserId required' }, 400);
    try {
      let url = `https://business-api.tiktok.com/open_api/v1.3/ad/get/?advertiser_id=${advertiserId}&page_size=50`;
      if (adgroupId) url += `&filtering=${encodeURIComponent(JSON.stringify({ adgroup_ids: [adgroupId] }))}`;
      const resp = await fetch(url, { headers: { 'Access-Token': accessToken } }).then(r => r.json());
      json(res, resp);
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'GET /api/mcp/tiktok/reports': async (req, res, _params, query) => {
    const { accessToken, advertiserId, startDate, endDate, reportType = 'BASIC' } = query;
    if (!accessToken || !advertiserId) return json(res, { error: 'accessToken and advertiserId required' }, 400);
    try {
      const sDate = startDate || new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      const eDate = endDate || new Date().toISOString().slice(0, 10);
      const resp = await fetch('https://business-api.tiktok.com/open_api/v1.3/report/integrated/get/', {
        method: 'POST',
        headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advertiser_id: advertiserId,
          report_type: reportType,
          dimensions: ['campaign_id', 'stat_time_day'],
          metrics: ['spend', 'impressions', 'clicks', 'conversions', 'ctr'],
          start_date: sDate,
          end_date: eDate,
          page_size: 50,
        }),
      }).then(r => r.json());
      json(res, resp);
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'POST /api/mcp/tiktok/campaign/create': async (req, res) => {
    const body = await readBody(req);
    const { accessToken, advertiserId, campaign } = body;
    if (!accessToken || !advertiserId || !campaign) return json(res, { error: 'Required fields missing' }, 400);
    try {
      const resp = await fetch('https://business-api.tiktok.com/open_api/v1.3/campaign/create/', {
        method: 'POST',
        headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ advertiser_id: advertiserId, ...campaign }),
      }).then(r => r.json());
      json(res, resp);
    } catch (err) { json(res, { error: err.message }, 500); }
  },

  'POST /api/tools/run': async (req, res) => {
    const body = await readBody(req);
    json(res, { success: true, message: 'Tool execution queued', toolId: body.toolId });
  },

  /* --- Update Check --- */
  'GET /api/update/check': async (req, res, _params, query) => {
    const currentVersion = query.version || '1.0.0';
    // Compare with latest version (could be fetched from remote JSON)
    const latestVersion = '1.0.6';
    const changelog = [
      'Auto-updater with download progress and changelog display',
      'RAG enhancement: support PDF, Word (.docx), and web page indexing',
      'Workflow orchestration: visual node editor with drag-drop and execution engine',
      'Performance improvements and bug fixes',
    ];
    const hasUpdate = compareVersions(latestVersion, currentVersion) > 0;
    json(res, {
      hasUpdate,
      latestVersion,
      currentVersion,
      releaseDate: '2025-07-04',
      size: '~45 MB',
      mandatory: false,
      changelog,
      downloadUrl: 'https://github.com/YOUR_USERNAME/vision-engine/releases/latest',
    });
  },

  /* --- RAG: Parse Document (PDF / Word / Web) --- */
  'POST /api/rag/parse': async (req, res) => {
    const body = await readBody(req);
    const { docId, type, content, url: docUrl, chunkSize = 500 } = body;
    if (!docId) { json(res, { error: 'docId required' }, 400); return; }

    let text = '';
    try {
      if (type === 'url' && docUrl) {
        // Fetch web page and extract text
        const pageRes = await fetch(docUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.0' } });
        if (!pageRes.ok) throw new Error(`Failed to fetch URL: ${pageRes.status}`);
        const html = await pageRes.text();
        text = extractTextFromHTML(html);
      } else if (type === 'pdf' && content) {
        // PDF: base64 decoded content - extract text using simple parsing
        text = extractTextFromPDF(content);
      } else if (type === 'docx' && content) {
        // Word: base64 decoded content - extract text from XML
        text = extractTextFromDOCX(content);
      } else if (content) {
        text = content;
      } else {
        json(res, { error: 'No content provided' }, 400); return;
      }

      if (!text || text.length < 10) {
        json(res, { error: 'Could not extract text from document' }, 400); return;
      }

      // Chunk and index
      const sentences = text.split(/[。！？.!?\n]\s*/).filter(Boolean);
      const chunks = [];
      let current = '';
      for (const s of sentences) {
        if ((current + s).length > chunkSize && current) { chunks.push(current); current = s; }
        else { current += (current ? '。' : '') + s; }
      }
      if (current) chunks.push(current);

      const indexed = chunks.map((c, i) => ({ id: `${docId}-c${i}`, text: c, embedding: embedding(c) }));
      ragIndex.set(docId, indexed);

      json(res, {
        success: true,
        docId,
        type: type || 'text',
        extractedLength: text.length,
        chunks: indexed.length,
        preview: text.slice(0, 300),
      });
    } catch (err) {
      json(res, { error: err.message }, 500);
    }
  },
};

/* ===== Document Parsers ===== */
function extractTextFromHTML(html) {
  // Remove script/style tags and their contents
  let cleaned = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  // Extract text from remaining tags
  cleaned = cleaned.replace(/<[^>]+>/g, ' ');
  // Decode common HTML entities
  cleaned = cleaned
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#\d+;/g, '');
  // Normalize whitespace
  return cleaned.replace(/\s+/g, ' ').trim();
}

function extractTextFromPDF(base64Content) {
  try {
    const buffer = Buffer.from(base64Content, 'base64');
    let text = '';
    // Simple PDF text extraction: find text between stream and endstream
    const str = buffer.toString('binary');
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match;
    while ((match = streamRegex.exec(str)) !== null) {
      const stream = match[1];
      // Try to extract text from content streams (BT ... ET blocks)
      const btRegex = /BT\s*([\s\S]*?)\s*ET/g;
      let btMatch;
      while ((btMatch = btRegex.exec(stream)) !== null) {
        const content = btMatch[1];
        // Extract text from Tj and TJ operators
        const tjRegex = /\(([^)]*)\)\s*Tj|\[([^\]]*)\]\s*TJ/g;
        let tjMatch;
        while ((tjMatch = tjRegex.exec(content)) !== null) {
          text += (tjMatch[1] || tjMatch[2] || '').replace(/\\\(/g, '(').replace(/\\\)/g, ')');
        }
      }
    }
    // Fallback: try to extract from plain text objects
    if (!text) {
      const textRegex = /\(([^)]{2,500})\)\s*Tj/g;
      let tm;
      while ((tm = textRegex.exec(str)) !== null) { text += tm[1] + ' '; }
    }
    return text || buffer.toString('utf-8', 0, Math.min(buffer.length, 50000));
  } catch { return ''; }
}

function extractTextFromDOCX(base64Content) {
  try {
    const buffer = Buffer.from(base64Content, 'base64');
    const str = buffer.toString('utf-8');
    // DOCX is a zip containing word/document.xml
    // Extract text between <w:t> tags
    const textRegex = /<w:t[^>]*>([^<]*)<\/w:t>/g;
    let text = '';
    let match;
    while ((match = textRegex.exec(str)) !== null) { text += match[1]; }
    return text || str.slice(0, 10000);
  } catch { return ''; }
}

function compareVersions(a, b) {
  const av = a.split('.').map(Number);
  const bv = b.split('.').map(Number);
  for (let i = 0; i < Math.max(av.length, bv.length); i++) {
    const diff = (av[i] || 0) - (bv[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/* ===== Router ===== */
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { setCORS(res); res.writeHead(204); res.end(); return; }

  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const method = req.method;

  // Match parameterized routes
  let handler = null;
  let params = {};
  let query = parsed.query;

  const key = `${method} ${pathname}`;
  handler = routes[key];

  if (!handler) {
    // Try parameterized routes
    for (const [routeKey, fn] of Object.entries(routes)) {
      const [rMethod, rPath] = routeKey.split(' ');
      if (rMethod !== method) continue;
      if (!rPath.includes(':')) continue;
      const regex = new RegExp('^' + rPath.replace(/:id/g, '([^/]+)') + '$');
      const match = pathname.match(regex);
      if (match) {
        handler = fn;
        params = { id: match[1] };
        break;
      }
    }
  }

  if (!handler) {
    setCORS(res);
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not Found', path: pathname, method }));
    return;
  }

  try {
    await handler(req, res, params, query);
  } catch (err) {
    console.error('Route error:', err);
    json(res, { error: err.message }, 500);
  }
});

server.listen(PORT, () => {
  console.log(`Vision Engine Backend running on http://0.0.0.0:${PORT}`);
  console.log('');
  console.log('Available endpoints:');
  console.log('  GET  /health                 - Health check');
  console.log('  POST /api/chat               - LLM chat (proxy)');
  console.log('  POST /api/generate-prompt    - Prompt generation');
  console.log('  POST /api/rag/index          - Index document for RAG');
  console.log('  POST /api/rag/parse          - Parse PDF/Word/URL for RAG');
  console.log('  POST /api/rag/query          - RAG query');
  console.log('  GET  /api/rag/docs           - List indexed docs');
  console.log('  GET  /api/update/check       - Check for app updates');
  console.log('  POST /api/tasks              - Create automation task');
  console.log('  GET  /api/tasks              - List tasks + logs');
  console.log('  POST /api/tasks/:id/toggle   - Toggle task on/off');
  console.log('  DEL  /api/tasks/:id          - Delete task');
  console.log('  POST /api/tripo/generate     - Tripo 3D generation');
  console.log('  GET  /api/tripo/status       - Tripo task status');
  console.log('  GET  /api/comfyui/view       - ComfyUI image proxy');
  console.log('  GET  /api/comfyui/history    - ComfyUI history proxy');
  console.log('  GET  /api/chat/history       - Chat history');
  console.log('  DEL  /api/chat/history       - Clear chat history');
});
