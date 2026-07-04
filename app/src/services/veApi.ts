/**
 * Vision Engine Backend API
 * Default: http://localhost:3456
 */
import { getApiBaseUrl } from '@/lib/tauri';

const API_BASE = (() => {
  const saved = localStorage.getItem('ve-backend-url');
  // Tauri 桌面环境自动使用正确地址
  return saved || getApiBaseUrl();
})();

export function setBackendUrl(url: string) { localStorage.setItem('ve-backend-url', url); }
export function getBackendUrl() { return API_BASE; }

async function api(method: string, path: string, body?: any) {
  const opts: RequestInit = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${API_BASE}${path}`, opts);
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || `HTTP ${res.status}`); }
  return res.json();
}

/* ===== Health ===== */
export async function checkBackend(): Promise<boolean> {
  try { const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(3000) }); return res.ok; }
  catch { return false; }
}

/* ===== LLM Chat ===== */
export async function chatWithLLM(config: { provider: string; apiKey: string; baseUrl: string; model: string; messages: Array<{ role: string; content: string }> }) {
  return api('POST', '/api/chat', config);
}

/* ===== Prompt Generation ===== */
export async function generatePrompt(config: { provider: string; apiKey: string; baseUrl: string; model: string; description: string }) {
  return api('POST', '/api/generate-prompt', config);
}

/* ===== RAG ===== */
export async function indexDocument(docId: string, text: string) {
  return api('POST', '/api/rag/index', { docId, text });
}

export async function ragQuery(docId: string, query: string, llmConfig: any) {
  return api('POST', '/api/rag/query', { docId, query, llmConfig });
}

export async function listIndexedDocs() {
  return api('GET', '/api/rag/docs');
}

/* ===== Automation Tasks ===== */
export async function createTask(task: any) { return api('POST', '/api/tasks', task); }
export async function listTasks() { return api('GET', '/api/tasks'); }
export async function toggleTask(id: string) { return api('POST', `/api/tasks/${id}/toggle`); }
export async function deleteTask(id: string) { return api('DELETE', `/api/tasks/${id}`); }

/* ===== Tripo 3D ===== */
export async function generateTripo3D(apiKey: string, prompt?: string, imageUrl?: string) {
  return api('POST', '/api/tripo/generate', { apiKey, prompt, imageUrl });
}
export async function getTripoStatus(taskId: string, apiKey: string) {
  const res = await fetch(`${API_BASE}/api/tripo/status?taskId=${taskId}&apiKey=${apiKey}`);
  return res.json();
}

/* ===== ComfyUI Image Proxy ===== */
export function getComfyImageUrl(filename: string, subfolder?: string, comfyHost?: string) {
  let url = `${API_BASE}/api/comfyui/view?filename=${encodeURIComponent(filename)}`;
  if (subfolder) url += `&subfolder=${encodeURIComponent(subfolder)}`;
  if (comfyHost) url += `&comfyHost=${encodeURIComponent(comfyHost)}`;
  return url;
}

export async function getComfyHistory(promptId?: string, comfyHost?: string) {
  let path = '/api/comfyui/history';
  if (promptId) path += `?promptId=${promptId}`;
  if (comfyHost) path += (promptId ? '&' : '?') + `comfyHost=${comfyHost}`;
  return api('GET', path);
}

/* ===== Tool Execution ===== */
export async function runToolTask(toolId: string, toolName: string, toolCategory: string) {
  return api('POST', '/api/tools/run', { toolId, toolName, toolCategory });
}
