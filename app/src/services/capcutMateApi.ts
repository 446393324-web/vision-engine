/**
 * CapCut Mate API Service
 * Local FastAPI service default: http://localhost:30000
 * Docs: http://localhost:30000/docs
 */

const DEFAULT_HOST = 'http://localhost:30000';
const API_PREFIX = '/openapi/capcut-mate/v1';

function getBaseUrl() {
  const saved = localStorage.getItem('capcut-mate-host');
  return saved || DEFAULT_HOST;
}

export function setCapcutHost(host: string) {
  localStorage.setItem('capcut-mate-host', host);
}

export function getCapcutHost(): string {
  return getBaseUrl();
}

async function apiPost(endpoint: string, body: Record<string, unknown>) {
  const res = await fetch(`${getBaseUrl()}${API_PREFIX}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    throw new Error(err.detail || `请求失败: ${res.status}`);
  }
  return res.json();
}

async function apiGet(endpoint: string) {
  const res = await fetch(`${getBaseUrl()}${API_PREFIX}${endpoint}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    throw new Error(err.detail || `请求失败: ${res.status}`);
  }
  return res.json();
}

/* ===== Health Check ===== */
export async function checkCapcutConnection(): Promise<boolean> {
  try {
    const res = await fetch(`${getBaseUrl()}/docs`, { method: 'GET', signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

/* ===== 1. Create Draft ===== */
export async function createDraft(width = 1080, height = 1920) {
  return apiPost('/create_draft', { width, height });
}

/* ===== 2. Create Timelines ===== */
export async function createTimelines(duration: number, num: number, start = 0, type = 'equal') {
  // duration in microseconds
  return apiPost('/timelines', { duration, num, start, type });
}

/* ===== 3. Generate Image Infos ===== */
export async function generateImageInfos(
  imgs: string[],
  timelines: Array<{ start: number; end: number }>,
  height = 1920,
  width = 1080,
) {
  return apiPost('/imgs_infos', {
    imgs,
    timelines,
    height,
    width,
  });
}

/* ===== 4. Add Images to Draft ===== */
export async function addImages(draftUrl: string, imageInfos: string) {
  return apiPost('/add_images', {
    draft_url: draftUrl,
    image_infos: imageInfos,
  });
}

/* ===== 5. Add Videos to Draft ===== */
export async function addVideos(draftUrl: string, videoInfos: string) {
  return apiPost('/add_videos', {
    draft_url: draftUrl,
    video_infos: videoInfos,
  });
}

/* ===== 6. Add Audios to Draft ===== */
export async function addAudios(draftUrl: string, audioInfos: string) {
  return apiPost('/add_audios', {
    draft_url: draftUrl,
    audio_infos: audioInfos,
  });
}

/* ===== 7. Add Captions ===== */
export async function addCaptions(
  draftUrl: string,
  captions: Array<{
    start: number;
    end: number;
    text: string;
    keyword?: string;
    keyword_color?: string;
  }>,
  options?: {
    text_color?: string;
    font_size?: number;
  },
) {
  return apiPost('/add_captions', {
    draft_url: draftUrl,
    captions: JSON.stringify(captions),
    text_color: options?.text_color || '#ffffff',
    font_size: options?.font_size || 15,
  });
}

/* ===== 8. Save Draft ===== */
export async function saveDraft(draftUrl: string) {
  return apiPost('/save_draft', { draft_url: draftUrl });
}

/* ===== 9. Generate Video (render) ===== */
export async function generateVideo(draftUrl: string) {
  return apiPost('/gen_video', { draft_url: draftUrl });
}

/* ===== 10. Check Video Generation Status ===== */
export async function getVideoStatus(taskId: string) {
  return apiPost('/gen_video_status', { task_id: taskId });
}

/* ===== 11. Get Draft Info ===== */
export async function getDraft(draftId: string) {
  return apiGet(`/get_draft?draft_id=${encodeURIComponent(draftId)}`);
}

/* ===== Complete Workflow: One-click video ===== */
export interface OneClickVideoParams {
  imageUrls: string[];
  captions?: string[];
  width?: number;
  height?: number;
}

export async function oneClickVideo(params: OneClickVideoParams) {
  const { imageUrls, captions, width = 1080, height = 1920 } = params;

  // Step 1: Create draft
  const draftRes = await createDraft(width, height);
  const draftUrl = draftRes.draft_url;
  const draftId = draftRes.draft_id;

  // Step 2: Create timelines for images
  const totalDuration = imageUrls.length * 3000000; // 3s per image in microseconds
  const timelineRes = await createTimelines(totalDuration, imageUrls.length);
  const timelines = timelineRes.timelines;

  // Step 3: Generate image infos
  const imgInfoRes = await generateImageInfos(imageUrls, timelines, height, width);

  // Step 4: Add images to draft
  await addImages(draftUrl, imgInfoRes.image_infos);

  // Step 5: Add captions if provided
  if (captions && captions.length > 0) {
    const captionData = captions.map((text, i) => {
      const t = timelines[i] || timelines[0];
      return { start: t.start, end: t.end, text };
    });
    await addCaptions(draftUrl, captionData);
  }

  // Step 6: Save draft
  await saveDraft(draftUrl);

  // Step 7: Start rendering
  const genRes = await generateVideo(draftUrl);

  return {
    draftId,
    draftUrl,
    taskId: genRes.task_id,
    message: '视频渲染任务已启动',
  };
}
