import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AITool {
  id: string; name: string; icon: string;
  description: string; category: string; status: 'ready' | 'running' | 'error';
}

export interface ComfyParam {
  key: string; label: string; type: 'slider' | 'select' | 'text' | 'seed';
  value: any; min?: number; max?: number; step?: number; options?: string[];
}

export interface ComfyNode {
  id: string; name: string; category: string;
  params: ComfyParam[]; visible: boolean; editable: boolean;
}

export interface ComfyWorkflow {
  id: string; name: string; description: string; category: 'video' | 'image';
  nodes: ComfyNode[]; connections: { from: string; to: string }[];
}

export interface ChatMessage {
  id: string; role: 'user' | 'agent';
  content: string; agentName?: string; agentColor?: string; agentIcon?: string;
  timestamp: number;
}

export interface PromptEntry {
  id: string; name: string; positive: string; negative: string;
  category: string; tags: string[]; starred: boolean;
}

export interface AutomationTask {
  id: string; name: string; desc: string;
  status: 'running' | 'paused' | 'completed' | 'error';
  schedule: string; lastRun: string; nextRun: string;
  // Platform (domestic / international)
  platform: string;          // e.g. "抖音", "TikTok", "自定义:xxx"
  platformRegion: 'domestic' | 'international';
  // Assigned agent
  agentId: string;           // which agent executes this task
  // Report destination
  reportTo: string;          // where to report after completion
}

export interface KnowledgeDoc {
  id: string; name: string; type: string; size: string;
  chunks: number; uploaded: string; status: 'ready' | 'indexing' | 'error';
}

/* ===== Installed Models (synced with Admin resource library) ===== */
export const INSTALLED_MODELS = {
  checkpoints: [
    'FLUX1.1-Pro-fp8.safetensors',
    'FLUX2.0-fp8.safetensors',
    '真境写真XL-v2.safetensors',
    'RealVisXL-V5.0.safetensors',
    'JuggernautXL.safetensors',
  ],
  videoModels: [
    'wan2.7_i2v_720p_14B_fp8.safetensors',
    'wan2.7_i2v_480p_14B_fp8.safetensors',
    'LTXV_2.3.safetensors',
  ],
};

/* ===== 2026 Real ComfyUI Node Definitions ===== */
const videoWorkflowNodes: ComfyWorkflow = {
  id: 'wf-video-1', name: '电商产品展示视频', description: 'Wan 2.7 I2V + 运镜 + 高清放大', category: 'video',
  nodes: [
    { id: 'v1', name: '加载参考图', category: 'input', visible: true, editable: true, params: [
      { key: 'image', label: '参考图片', type: 'text', value: '' },
    ]},
    { id: 'v2', name: 'BiRefNet抠图', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用抠图', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'refine_edge', label: '边缘精修', type: 'slider', value: 0.85, min: 0, max: 1, step: 0.05 },
    ]},
    { id: 'v3', name: 'Load Checkpoint', category: 'sampling', visible: true, editable: true, params: [
      { key: 'ckpt', label: '大模型', type: 'select', value: INSTALLED_MODELS.videoModels[0], options: INSTALLED_MODELS.videoModels },
    ]},
    { id: 'v4', name: 'CLIP Text Encode', category: 'sampling', visible: true, editable: true, params: [
      { key: 'positive', label: '正向提示词', type: 'text', value: 'product showcase, smooth camera movement, professional studio lighting, 8k uhd' },
      { key: 'negative', label: '反向提示词', type: 'text', value: 'blurry, shaky, low quality, watermark, text overlay' },
    ]},
    { id: 'v5', name: 'KSampler', category: 'sampling', visible: true, editable: true, params: [
      { key: 'seed', label: '种子', type: 'seed', value: -1 },
      { key: 'steps', label: '采样步数', type: 'slider', value: 25, min: 1, max: 50, step: 1 },
      { key: 'cfg', label: 'CFG Scale', type: 'slider', value: 7, min: 1, max: 20, step: 0.5 },
      { key: 'sampler', label: '采样器', type: 'select', value: 'dpmpp_2m', options: ['dpmpp_2m','euler','dpmpp_sde','uni_pc','heun'] },
      { key: 'scheduler', label: '调度器', type: 'select', value: 'karras', options: ['karras','normal','exponential','simple'] },
    ]},
    { id: 'v6', name: '运镜控制', category: 'video', visible: true, editable: true, params: [
      { key: 'motion_type', label: '运动类型', type: 'select', value: 'push_in', options: ['push_in','pull_out','pan_left','pan_right','tilt_up','tilt_down','orbit','static'] },
      { key: 'motion_strength', label: '运动强度', type: 'slider', value: 0.5, min: 0, max: 1, step: 0.05 },
      { key: 'zoom', label: '缩放幅度', type: 'slider', value: 0.3, min: -1, max: 1, step: 0.1 },
      { key: 'pan_x', label: '水平平移', type: 'slider', value: 0, min: -1, max: 1, step: 0.1 },
      { key: 'pan_y', label: '垂直平移', type: 'slider', value: 0, min: -1, max: 1, step: 0.1 },
    ]},
    { id: 'v7', name: 'Wan Video I2V', category: 'video', visible: true, editable: true, params: [
      { key: 'fps', label: '帧率', type: 'select', value: '24', options: ['12','24','30','60'] },
      { key: 'duration', label: '时长(秒)', type: 'slider', value: 5, min: 1, max: 300, step: 1 },
      { key: 'resolution', label: '分辨率', type: 'select', value: '720p', options: ['480p','720p','1080p'] },
      { key: 'flow_edit', label: 'FlowEdit强度', type: 'slider', value: 0.6, min: 0, max: 1, step: 0.05 },
    ]},
    { id: 'v8', name: 'Topaz Astra 2', category: 'video', visible: true, editable: true, params: [
      { key: 'enable_upscale', label: '启用高清放大', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'scale', label: '放大倍数', type: 'select', value: '2x', options: ['1x','2x','4x'] },
      { key: 'creativity', label: '创意度', type: 'slider', value: 0.3, min: 0, max: 1, step: 0.05 },
    ]},
    { id: 'v9', name: 'RIFE补帧', category: 'video', visible: true, editable: true, params: [
      { key: 'enable', label: '启用补帧', type: 'select', value: 'false', options: ['true','false'] },
      { key: 'multiplier', label: '倍率', type: 'select', value: '2x', options: ['2x','4x'] },
    ]},
    { id: 'v10', name: '保存视频', category: 'output', visible: true, editable: true, params: [
      { key: 'filename', label: '文件名前缀', type: 'text', value: 'VE_' },
      { key: 'format', label: '格式', type: 'select', value: 'mp4', options: ['mp4','webm','mov'] },
      { key: 'codec', label: '编码器', type: 'select', value: 'h264', options: ['h264','h265','av1'] },
    ]},
  ],
  connections: [
    {from:'v1',to:'v2'},{from:'v2',to:'v3'},{from:'v3',to:'v5'},{from:'v4',to:'v5'},
    {from:'v5',to:'v6'},{from:'v6',to:'v7'},{from:'v7',to:'v8'},{from:'v8',to:'v9'},{from:'v9',to:'v10'},
  ],
};

const imageWorkflowNodes: ComfyWorkflow = {
  id: 'wf-image-1', name: '商品套图生成', description: 'BiRefNet+FLUX+IPAdapter+SUPIR完整链路', category: 'image',
  nodes: [
    { id: 'i1', name: '加载商品图', category: 'input', visible: true, editable: true, params: [
      { key: 'image', label: '商品图片', type: 'text', value: '' },
    ]},
    { id: 'i2', name: 'BiRefNet抠图', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用抠图', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'refine_edge', label: '边缘精修', type: 'slider', value: 0.9, min: 0, max: 1, step: 0.05 },
      { key: 'output_type', label: '输出类型', type: 'select', value: 'transparent', options: ['transparent','white_bg','mask_only'] },
    ]},
    { id: 'i3', name: 'Load Checkpoint', category: 'sampling', visible: true, editable: true, params: [
      { key: 'ckpt', label: '大模型', type: 'select', value: INSTALLED_MODELS.checkpoints[0], options: INSTALLED_MODELS.checkpoints },
    ]},
    { id: 'i4', name: 'CLIP Text Encode', category: 'sampling', visible: true, editable: true, params: [
      { key: 'positive', label: '正向提示词', type: 'text', value: 'product photography, clean white background, studio lighting, soft shadows, 8k uhd, highly detailed' },
      { key: 'negative', label: '反向提示词', type: 'text', value: 'blurry, low quality, watermark, text, ugly, deformed, bad anatomy' },
    ]},
    { id: 'i5', name: 'IPAdapter风格迁移', category: 'control', visible: true, editable: true, params: [
      { key: 'enable', label: '启用IPAdapter', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'weight', label: '风格权重', type: 'slider', value: 0.7, min: 0, max: 1, step: 0.05 },
      { key: 'mode', label: '模式', type: 'select', value: 'style', options: ['full','style','composition','face'] },
      { key: 'model', label: 'IPAdapter模型', type: 'select', value: 'ip-adapter_sdxl_vit-h.safetensors', options: ['ip-adapter_sdxl_vit-h.safetensors','ip-adapter-faceid-plusv2_sdxl'] },
    ]},
    { id: 'i6', name: 'ControlNet Depth', category: 'control', visible: true, editable: true, params: [
      { key: 'enable', label: '启用ControlNet', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'strength', label: '控制强度', type: 'slider', value: 0.6, min: 0, max: 1, step: 0.05 },
      { key: 'start', label: '起始步', type: 'slider', value: 0.2, min: 0, max: 1, step: 0.05 },
      { key: 'end', label: '结束步', type: 'slider', value: 0.8, min: 0, max: 1, step: 0.05 },
      { key: 'model', label: 'ControlNet模型', type: 'select', value: 'control_v11f1p_sd15_depth.pth', options: ['control_v11f1p_sd15_depth.pth','control_v11p_sd15_canny.pth','control_v11p_sd15_openpose.pth'] },
    ]},
    { id: 'i7', name: 'IC-Light重打光', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用IC-Light', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'light_source', label: '光源方向', type: 'select', value: 'left', options: ['left','right','top','bottom','front','back','ambient'] },
      { key: 'intensity', label: '光照强度', type: 'slider', value: 0.7, min: 0, max: 1, step: 0.05 },
      { key: 'color_temp', label: '色温', type: 'slider', value: 5500, min: 2700, max: 7500, step: 100 },
    ]},
    { id: 'i8', name: 'KSampler', category: 'sampling', visible: true, editable: true, params: [
      { key: 'seed', label: '种子', type: 'seed', value: -1 },
      { key: 'steps', label: '采样步数', type: 'slider', value: 30, min: 1, max: 60, step: 1 },
      { key: 'cfg', label: 'CFG Scale', type: 'slider', value: 7, min: 1, max: 20, step: 0.5 },
      { key: 'sampler', label: '采样器', type: 'select', value: 'dpmpp_2m', options: ['dpmpp_2m','euler','dpmpp_sde','uni_pc','heun','dpmpp_2m_sde'] },
      { key: 'scheduler', label: '调度器', type: 'select', value: 'karras', options: ['karras','normal','exponential','simple','sgm_uniform'] },
      { key: 'denoise', label: '重绘幅度', type: 'slider', value: 0.75, min: 0, max: 1, step: 0.05 },
    ]},
    { id: 'i9', name: 'Empty Latent Image', category: 'sampling', visible: true, editable: true, params: [
      { key: 'width', label: '宽度', type: 'select', value: '1024', options: ['512','768','1024','1280','1536'] },
      { key: 'height', label: '高度', type: 'select', value: '1024', options: ['512','768','1024','1280','1536'] },
      { key: 'batch_size', label: '批次数量', type: 'slider', value: 4, min: 1, max: 8, step: 1 },
    ]},
    { id: 'i10', name: 'SUPIR超分放大', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用SUPIR', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'scale', label: '放大倍数', type: 'select', value: '2x', options: ['1x','2x','4x'] },
      { key: 'quality', label: '画质等级', type: 'select', value: 'high', options: ['fast','medium','high','ultra'] },
      { key: 'linear_stage2', label: '线性 stage2', type: 'slider', value: 0.5, min: 0, max: 1, step: 0.05 },
    ]},
    { id: 'i11', name: 'ADetailer细节修复', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用ADetailer', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'model', label: '检测模型', type: 'select', value: 'face_yolov8n.pt', options: ['face_yolov8n.pt','hand_yolov8n.pt','person_yolov8n.pt'] },
      { key: 'confidence', label: '置信度', type: 'slider', value: 0.3, min: 0, max: 1, step: 0.05 },
      { key: 'denoise', label: '修复幅度', type: 'slider', value: 0.4, min: 0, max: 1, step: 0.05 },
    ]},
    { id: 'i12', name: '保存图片', category: 'output', visible: true, editable: true, params: [
      { key: 'filename', label: '文件名前缀', type: 'text', value: 'VE_' },
      { key: 'format', label: '格式', type: 'select', value: 'png', options: ['png','jpg','webp'] },
      { key: 'quality', label: 'JPG质量', type: 'slider', value: 95, min: 50, max: 100, step: 5 },
    ]},
  ],
  connections: [
    {from:'i1',to:'i2'},{from:'i2',to:'i3'},{from:'i3',to:'i8'},{from:'i4',to:'i8'},
    {from:'i5',to:'i8'},{from:'i6',to:'i8'},{from:'i7',to:'i8'},{from:'i9',to:'i8'},
    {from:'i8',to:'i10'},{from:'i10',to:'i11'},{from:'i11',to:'i12'},
  ],
};

const modelChangeWorkflow: ComfyWorkflow = {
  id: 'wf-image-2', name: 'AI模特换装', description: 'InstantID+IPAdapter+FLUX模特换装', category: 'image',
  nodes: [
    { id: 'm1', name: '加载服装图', category: 'input', visible: true, editable: true, params: [{ key: 'image', label: '服装图片', type: 'text', value: '' }] },
    { id: 'm2', name: '加载模特图', category: 'input', visible: true, editable: true, params: [{ key: 'model', label: '模特参考', type: 'text', value: '' }] },
    { id: 'm3', name: 'BiRefNet服装分割', category: 'image', visible: true, editable: true, params: [
      { key: 'refine_edge', label: '边缘精修', type: 'slider', value: 0.92, min: 0, max: 1, step: 0.05 },
      { key: 'garment_only', label: '仅保留服装', type: 'select', value: 'true', options: ['true','false'] },
    ]},
    { id: 'm4', name: 'SAM 3.1人体分割', category: 'image', visible: true, editable: true, params: [
      { key: 'model', label: 'SAM模型', type: 'select', value: 'sam3.1_hiera_large.pt', options: ['sam3.1_hiera_large.pt','sam3.1_hiera_base.pt'] },
      { key: 'points_per_side', label: '每边采样点', type: 'slider', value: 32, min: 8, max: 64, step: 8 },
    ]},
    { id: 'm5', name: 'InstantID面部锁定', category: 'control', visible: true, editable: true, params: [
      { key: 'enable', label: '启用InstantID', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'identity_weight', label: '身份权重', type: 'slider', value: 0.8, min: 0, max: 1, step: 0.05 },
      { key: 'insightface_model', label: '人脸模型', type: 'select', value: 'antelopev2', options: ['antelopev2','buffalo_l'] },
    ]},
    { id: 'm6', name: 'IPAdapter姿势控制', category: 'control', visible: true, editable: true, params: [
      { key: 'weight', label: '权重', type: 'slider', value: 0.75, min: 0, max: 1, step: 0.05 },
      { key: 'mode', label: '模式', type: 'select', value: 'composition', options: ['full','style','composition'] },
    ]},
    { id: 'm7', name: 'Load Checkpoint', category: 'sampling', visible: true, editable: true, params: [
      { key: 'ckpt', label: '大模型', type: 'select', value: INSTALLED_MODELS.checkpoints[0], options: INSTALLED_MODELS.checkpoints.slice(0, 3) },
    ]},
    { id: 'm8', name: 'KSampler', category: 'sampling', visible: true, editable: true, params: [
      { key: 'seed', label: '种子', type: 'seed', value: -1 },
      { key: 'steps', label: '采样步数', type: 'slider', value: 30, min: 1, max: 50, step: 1 },
      { key: 'cfg', label: 'CFG Scale', type: 'slider', value: 6.5, min: 1, max: 20, step: 0.5 },
      { key: 'sampler', label: '采样器', type: 'select', value: 'dpmpp_2m', options: ['dpmpp_2m','euler','dpmpp_sde'] },
      { key: 'scheduler', label: '调度器', type: 'select', value: 'karras', options: ['karras','normal'] },
    ]},
    { id: 'm9', name: 'ADetailer修复', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'model', label: '检测模型', type: 'select', value: 'face_yolov8n.pt', options: ['face_yolov8n.pt','hand_yolov8n.pt'] },
    ]},
    { id: 'm10', name: '保存图片', category: 'output', visible: true, editable: true, params: [
      { key: 'format', label: '格式', type: 'select', value: 'png', options: ['png','jpg','webp'] },
    ]},
  ],
  connections: [
    {from:'m1',to:'m3'},{from:'m2',to:'m4'},{from:'m3',to:'m5'},{from:'m4',to:'m5'},
    {from:'m5',to:'m6'},{from:'m6',to:'m7'},{from:'m7',to:'m8'},{from:'m8',to:'m9'},{from:'m9',to:'m10'},
  ],
};

const posterWorkflow: ComfyWorkflow = {
  id: 'wf-image-3', name: '电商海报生成', description: 'FLUX+Ideogram文字渲染+海报排版', category: 'image',
  nodes: [
    { id: 'h1', name: '加载商品图', category: 'input', visible: true, editable: true, params: [{ key: 'image', label: '商品图片', type: 'text', value: '' }] },
    { id: 'h2', name: '文本输入', category: 'input', visible: true, editable: true, params: [
      { key: 'headline', label: '主标题', type: 'text', value: '限时特惠 5折起' },
      { key: 'subhead', label: '副标题', type: 'text', value: '品质好物 等你来抢' },
    ]},
    { id: 'h3', name: 'Load Checkpoint', category: 'sampling', visible: true, editable: true, params: [
      { key: 'ckpt', label: '大模型', type: 'select', value: 'FLUX1.1-Pro-fp8.safetensors', options: [...INSTALLED_MODELS.checkpoints.slice(0, 3), 'Ideogram3.safetensors'] },
    ]},
    { id: 'h4', name: 'KSampler', category: 'sampling', visible: true, editable: true, params: [
      { key: 'seed', label: '种子', type: 'seed', value: -1 },
      { key: 'steps', label: '采样步数', type: 'slider', value: 35, min: 1, max: 50, step: 1 },
      { key: 'cfg', label: 'CFG Scale', type: 'slider', value: 8, min: 1, max: 20, step: 0.5 },
    ]},
    { id: 'h5', name: 'Empty Latent Image', category: 'sampling', visible: true, editable: true, params: [
      { key: 'width', label: '宽度', type: 'select', value: '1200', options: ['800','1024','1200','1920'] },
      { key: 'height', label: '高度', type: 'select', value: '1600', options: ['600','1024','1200','1600'] },
    ]},
    { id: 'h6', name: 'SUPIR超分', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'scale', label: '放大倍数', type: 'select', value: '2x', options: ['1x','2x'] },
    ]},
    { id: 'h7', name: '保存图片', category: 'output', visible: true, editable: true, params: [
      { key: 'format', label: '格式', type: 'select', value: 'jpg', options: ['png','jpg','webp'] },
    ]},
  ],
  connections: [{from:'h1',to:'h3'},{from:'h2',to:'h3'},{from:'h3',to:'h4'},{from:'h5',to:'h4'},{from:'h4',to:'h6'},{from:'h6',to:'h7'}],
};

const sceneWorkflow: ComfyWorkflow = {
  id: 'wf-image-4', name: '场景图生成', description: 'BiRefNet+ControlNet Depth+IC-Light场景融合', category: 'image',
  nodes: [
    { id: 's1', name: '加载商品图', category: 'input', visible: true, editable: true, params: [{ key: 'image', label: '商品图片', type: 'text', value: '' }] },
    { id: 's2', name: '场景描述', category: 'input', visible: true, editable: true, params: [{ key: 'scene', label: '场景描述', type: 'text', value: '现代客厅, 大理石台面, 柔和自然光' }] },
    { id: 's3', name: 'BiRefNet抠图', category: 'image', visible: true, editable: true, params: [
      { key: 'refine_edge', label: '边缘精修', type: 'slider', value: 0.9, min: 0, max: 1, step: 0.05 },
      { key: 'output_type', label: '输出类型', type: 'select', value: 'transparent', options: ['transparent','mask_only'] },
    ]},
    { id: 's4', name: 'ControlNet Depth', category: 'control', visible: true, editable: true, params: [
      { key: 'strength', label: '控制强度', type: 'slider', value: 0.5, min: 0, max: 1, step: 0.05 },
      { key: 'start', label: '起始步', type: 'slider', value: 0.2, min: 0, max: 1, step: 0.05 },
      { key: 'end', label: '结束步', type: 'slider', value: 0.5, min: 0, max: 1, step: 0.05 },
    ]},
    { id: 's5', name: 'IC-Light重打光', category: 'image', visible: true, editable: true, params: [
      { key: 'light_source', label: '光源方向', type: 'select', value: 'ambient', options: ['left','right','top','ambient'] },
      { key: 'intensity', label: '光照强度', type: 'slider', value: 0.6, min: 0, max: 1, step: 0.05 },
      { key: 'color_temp', label: '色温', type: 'slider', value: 5500, min: 2700, max: 7500, step: 100 },
    ]},
    { id: 's6', name: 'Load Checkpoint', category: 'sampling', visible: true, editable: true, params: [
      { key: 'ckpt', label: '大模型', type: 'select', value: INSTALLED_MODELS.checkpoints[1], options: INSTALLED_MODELS.checkpoints.slice(0, 3) },
    ]},
    { id: 's7', name: 'KSampler', category: 'sampling', visible: true, editable: true, params: [
      { key: 'seed', label: '种子', type: 'seed', value: -1 },
      { key: 'steps', label: '采样步数', type: 'slider', value: 30, min: 1, max: 50, step: 1 },
      { key: 'cfg', label: 'CFG Scale', type: 'slider', value: 6.5, min: 1, max: 20, step: 0.5 },
      { key: 'sampler', label: '采样器', type: 'select', value: 'dpmpp_2m', options: ['dpmpp_2m','euler','dpmpp_sde'] },
    ]},
    { id: 's8', name: 'SUPIR超分', category: 'image', visible: true, editable: true, params: [
      { key: 'enable', label: '启用', type: 'select', value: 'true', options: ['true','false'] },
      { key: 'scale', label: '放大倍数', type: 'select', value: '2x', options: ['1x','2x','4x'] },
    ]},
    { id: 's9', name: '保存图片', category: 'output', visible: true, editable: true, params: [
      { key: 'format', label: '格式', type: 'select', value: 'jpg', options: ['png','jpg','webp'] },
    ]},
  ],
  connections: [
    {from:'s1',to:'s3'},{from:'s3',to:'s4'},{from:'s4',to:'s5'},{from:'s5',to:'s6'},
    {from:'s6',to:'s7'},{from:'s2',to:'s7'},{from:'s7',to:'s8'},{from:'s8',to:'s9'},
  ],
};

const demoWorkflows: ComfyWorkflow[] = [
  videoWorkflowNodes,
  imageWorkflowNodes,
  modelChangeWorkflow,
  posterWorkflow,
  sceneWorkflow,
];

const defaultPrompts: PromptEntry[] = [];

const defaultTasks: AutomationTask[] = [];

const defaultDocs: KnowledgeDoc[] = [];

export interface ModelEntry {
  id: string; name: string; fileName: string; category: string; installed: boolean;
  version: string; size: string; vram: string; desc: string; tags: string[];
  url?: string; nodes?: string[];
}

export interface ServerConfig {
  id: string; name: string; type: 'local' | 'runninghub';
  host: string; apiKey: string; gpu?: string;
  status: 'connected' | 'disconnected' | 'connecting';
}

interface AppState {
  currentPage: string; setCurrentPage: (page: string) => void;
  chatMessages: ChatMessage[]; addMessage: (msg: ChatMessage) => void;
  selectedAgent: string; setSelectedAgent: (id: string) => void;
  workflows: ComfyWorkflow[]; currentWorkflow: ComfyWorkflow | null; setCurrentWorkflow: (w: ComfyWorkflow | null) => void;
  promptLibrary: PromptEntry[]; toggleStarPrompt: (id: string) => void;
  aiTools: AITool[]; setAiToolStatus: (id: string, status: AITool['status']) => void; addAiTool: (tool: AITool) => void; removeAiTool: (id: string) => void;
  isSidebarOpen: boolean; setSidebarOpen: (v: boolean) => void;
  settings: {
    engineHost: string; apiKeys: Record<string, string>; autoSave: boolean; language: string;
    theme: 'dark' | 'dim'; fontSize: string; animations: boolean; sidebarCollapsed: boolean;
    defaultWorkflow: string; defaultQuality: string; parallelGen: number; autoExport: boolean;
    exportFormat: string; defaultResolution: string; defaultDuration: number;
    tiktokToken: string;
    shortcuts: Record<string, string>;
    notifGenComplete: boolean; notifExportComplete: boolean; notifTaskError: boolean;
    notifNewTrend: boolean; notifSound: boolean; notifDesktop: boolean;
    cacheSize: number; previewQuality: string; hardwareAccel: boolean; webgpu: boolean; autoCleanup: boolean;
    maskApiKeys: boolean; clearOnExit: boolean;
  }; updateSettings: (s: Partial<AppState['settings']>) => void;
  // Automation tasks
  automationTasks: AutomationTask[];
  addAutomationTask: (task: AutomationTask) => void;
  removeAutomationTask: (id: string) => void;
  updateAutomationTask: (id: string, updates: Partial<AutomationTask>) => void;
  // Knowledge docs
  knowledgeDocs: KnowledgeDoc[];
  addKnowledgeDoc: (doc: KnowledgeDoc) => void;
  removeKnowledgeDoc: (id: string) => void;
  updateKnowledgeDoc: (id: string, updates: Partial<KnowledgeDoc>) => void;
  // Workflow import (supports combined/batch workflows)
  importWorkflowFromJson: (json: any, name?: string) => ComfyWorkflow | null;
  importCombinedWorkflow: (json: any, sourceName?: string) => { workflows: ComfyWorkflow[]; count: number };
  addWorkflows: (workflows: ComfyWorkflow[]) => void;
  // Pending prompt for cross-page transfer
  pendingPrompt: { positive: string; negative: string } | null;
  setPendingPrompt: (p: { positive: string; negative: string } | null) => void;
  // Model registry — central model management
  modelRegistry: ModelEntry[];
  installModel: (id: string) => void;
  uninstallModel: (id: string) => void;
  getInstalledModels: (category: string) => string[];
  // Server management
  servers: ServerConfig[];
  activeServerId: string;
  setActiveServer: (id: string) => void;
  updateServerStatus: (id: string, status: ServerConfig['status'], apiKey?: string) => void;
  // TikTok API
  tiktokConnected: boolean;
  tiktokToken: string;
  tiktokVideos: Array<{
    id: string; title: string; author: string; views: number; likes: number;
    shares: number; duration: number; thumbnail: string; category: string;
    region: string; trendScore: number; productTags: string[];
  }>;
  connectTiktok: (token: string) => void;
  disconnectTiktok: () => void;
  // API Language Models
  apiModels: ApiModelConfig[];
  addApiModel: (model: ApiModelConfig) => void;
  updateApiModel: (id: string, updates: Partial<ApiModelConfig>) => void;
  removeApiModel: (id: string) => void;
  clearApiModels: () => void;
  // User-created Agents
  agents: Array<{ id: string; name: string; tagline: string; icon: string; color: string; category: string; status: 'online' | 'busy' | 'offline'; desc: string; skills: string[]; enabled: boolean; systemPrompt?: string; role?: string }>;
  addAgent: (agent: AppState['agents'][number]) => void;
  updateAgent: (id: string, updates: Partial<AppState['agents'][number]>) => void;
  removeAgent: (id: string) => void;
  // User Assets
  assets: Array<{ id: string; name: string; type: string; size: string; created: string; url?: string }>;
  addAsset: (asset: AppState['assets'][number]) => void;
  removeAsset: (id: string) => void;
  // Trending bookmarks
  bookmarkedIds: string[];
  toggleBookmark: (id: string) => void;
  // CapCut Mate projects
  capcutProjects: Array<{
    id: string; name: string; desc: string; status: 'editing' | 'rendering' | 'exported';
    created: string; duration: string; tracks: number; clips: number;
    subtitleEnabled: boolean; bgmMatched: boolean;
  }>;
  addCapcutProject: (p: AppState['capcutProjects'][number]) => void;
  updateCapcutProject: (id: string, updates: Partial<AppState['capcutProjects'][number]>) => void;
  removeCapcutProject: (id: string) => void;
  // Generated videos (from Video Studio)
  generatedVideos: Array<{
    id: string; title: string; thumbnail: string; tag: string; duration: string; created: string;
  }>;
  addGeneratedVideo: (v: AppState['generatedVideos'][number]) => void;
  removeGeneratedVideo: (id: string) => void;
  // Script templates
  scriptTemplates: string[];
  addScriptTemplate: (t: string) => void;
  removeScriptTemplate: (idx: number) => void;
}

export interface ApiModelConfig {
  id: string;
  providerId: string;
  providerLabel: string;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  imageInput: boolean;
  toolCall: boolean;
  reasoning: boolean;
  inputTokens: string;
  outputTokens: string;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      currentPage: 'video-studio', setCurrentPage: (page: string) => set({ currentPage: page }),
      chatMessages: [],
      addMessage: (msg: ChatMessage) => set({ chatMessages: [...get().chatMessages, msg] }),
      selectedAgent: 'zhou', setSelectedAgent: (id: string) => set({ selectedAgent: id }),
      workflows: demoWorkflows, currentWorkflow: demoWorkflows[0], setCurrentWorkflow: (w: ComfyWorkflow | null) => set({ currentWorkflow: w }),
      promptLibrary: defaultPrompts, toggleStarPrompt: (id: string) => set({ promptLibrary: get().promptLibrary.map((p: PromptEntry) => p.id === id ? { ...p, starred: !p.starred } : p) }),
      aiTools: [],
      setAiToolStatus: (id: string, status: AITool['status']) => set({
        aiTools: get().aiTools.map((t: AITool) => t.id === id ? { ...t, status } : t)
      }),
      addAiTool: (tool: AITool) => set({ aiTools: [...get().aiTools, tool] }),
      removeAiTool: (id: string) => set({ aiTools: get().aiTools.filter((t: AITool) => t.id !== id) }),
      isSidebarOpen: false, setSidebarOpen: (v: boolean) => set({ isSidebarOpen: v }),
      settings: {
        engineHost: 'http://127.0.0.1:8188', apiKeys: {}, autoSave: true, language: 'zh', theme: 'dark',
        fontSize: 'medium', animations: true, sidebarCollapsed: false,
        defaultWorkflow: 'video', defaultQuality: 'high', parallelGen: 1, autoExport: false,
        exportFormat: 'mp4', defaultResolution: '1080p', defaultDuration: 5,
        tiktokToken: '',
        shortcuts: {
          'new-project': 'Ctrl+N', 'save': 'Ctrl+S', 'undo': 'Ctrl+Z', 'redo': 'Ctrl+Y',
          'play': 'Space', 'split': 'C', 'delete': 'Delete', 'export': 'Ctrl+E',
          'ai-generate': 'Ctrl+G', 'screenshot': 'Ctrl+P', 'toggle-chat': 'Ctrl+/',
          'fullscreen': 'F', 'zoom-in': 'Ctrl+=', 'zoom-out': 'Ctrl+-',
        },
        notifGenComplete: true, notifExportComplete: true, notifTaskError: true,
        notifNewTrend: false, notifSound: true, notifDesktop: false,
        cacheSize: 500, previewQuality: 'medium', hardwareAccel: true, webgpu: false, autoCleanup: true,
        maskApiKeys: true, clearOnExit: false,
      },
      updateSettings: (s: Partial<AppState['settings']>) => set({ settings: { ...get().settings, ...s } }),
      // Automation
      automationTasks: defaultTasks,
      addAutomationTask: (task: AutomationTask) => set({ automationTasks: [...get().automationTasks, task] }),
      removeAutomationTask: (id: string) => set({ automationTasks: get().automationTasks.filter((t: AutomationTask) => t.id !== id) }),
      updateAutomationTask: (id: string, updates: Partial<AutomationTask>) => set({
        automationTasks: get().automationTasks.map((t: AutomationTask) => t.id === id ? { ...t, ...updates } : t)
      }),
      // Knowledge
      knowledgeDocs: defaultDocs,
      addKnowledgeDoc: (doc: KnowledgeDoc) => set({ knowledgeDocs: [...get().knowledgeDocs, doc] }),
      removeKnowledgeDoc: (id: string) => set({ knowledgeDocs: get().knowledgeDocs.filter((d: KnowledgeDoc) => d.id !== id) }),
      updateKnowledgeDoc: (id: string, updates: Partial<KnowledgeDoc>) => set({
        knowledgeDocs: get().knowledgeDocs.map((d: KnowledgeDoc) => d.id === id ? { ...d, ...updates } : d),
      }),
      // Pending prompt
      pendingPrompt: null,
      setPendingPrompt: (p: { positive: string; negative: string } | null) => set({ pendingPrompt: p }),
      // Model registry — all models with install status
      modelRegistry: [
        // Checkpoints
        { id: 'ck1', name: 'FLUX 1.1 Pro', fileName: 'FLUX1.1-Pro-fp8.safetensors', category: 'checkpoint', installed: true, version: '2026.6', size: '23.8 GB', vram: 'fp8: 12-16G', desc: '2026年主力开源大模型，产品几何精度高，颜色准确。', tags: ['产品图', '写实', '首选'], url: 'https://github.com/black-forest-labs/flux' },
        { id: 'ck2', name: 'FLUX 2.0', fileName: 'FLUX2.0-fp8.safetensors', category: 'checkpoint', installed: true, version: '2026.5', size: '23.8 GB', vram: 'fp8: 12-24G', desc: 'FLUX最新版本，KV缓存优化，潜在预览。', tags: ['产品图', '精修'], url: 'https://huggingface.co/black-forest-labs/FLUX.2' },
        { id: 'ck3', name: '真境写真XL-v2', fileName: '真境写真XL-v2.safetensors', category: 'checkpoint', installed: true, version: '2026.4', size: '6.9 GB', vram: '8-12G', desc: '专注电商摄影写实的SDXL融合模型。', tags: ['电商摄影', '服装'], url: 'https://civitai.com' },
        { id: 'ck4', fileName: 'RealVisXL-V5.0.safetensors', name: 'RealVisXL V5.0', category: 'checkpoint', installed: false, version: '2026.3', size: '6.9 GB', vram: '8-12G', desc: 'SDXL写实模型，摄影级真实感。', tags: ['写实', '产品图'], url: 'https://civitai.com' },
        { id: 'ck5', fileName: 'JuggernautXL.safetensors', name: 'JuggernautXL', category: 'checkpoint', installed: true, version: '2026.2', size: '6.9 GB', vram: '6-8G', desc: 'SDXL通用模型，速度快。', tags: ['通用', '快速'], url: 'https://civitai.com' },
        { id: 'ck6', fileName: 'HiDream-O1-Image.safetensors', name: 'HiDream-O1-Image', category: 'checkpoint', installed: false, version: '2026.5', size: '18 GB', vram: '12-16G', desc: '创意图像模型。', tags: ['创意'], url: 'https://github.com/HiDream-ai' },
        { id: 'ck7', fileName: 'Ideogram3.safetensors', name: 'Ideogram 3', category: 'checkpoint', installed: false, version: '2026.6', size: '12 GB', vram: '8-12G', desc: '擅长带文字的产品图、Logo。', tags: ['文字渲染', 'Logo'], url: 'https://ideogram.ai' },
        { id: 'ck8', fileName: 'NanoBanana2-v2.safetensors', name: 'NanoBanana2 v2', category: 'checkpoint', installed: false, version: '2026.6', size: '10 GB', vram: '8G+', desc: '产品图快速生成。', tags: ['快速'], url: 'https://comfy.org' },
        // Nodes
        { id: 'nd1', fileName: 'birefnet', name: 'BiRefNet', category: 'node', installed: true, version: 'v0.21.0', size: '-', vram: '-', desc: '背景移除核心节点，边缘干净。', tags: ['抠图', '必备'] },
        { id: 'nd2', fileName: 'fluxkvcache', name: 'FluxKVCache', category: 'node', installed: true, version: 'v0.20.0', size: '-', vram: '-', desc: 'FLUX加速生成。', tags: ['加速'] },
        { id: 'nd3', fileName: 'mathexpression', name: 'Math Expression', category: 'node', installed: true, version: 'v0.21.0', size: '-', vram: '-', desc: '数学运算节点。', tags: ['计算'] },
        { id: 'nd4', fileName: 'coreblueprints', name: 'Core Blueprints', category: 'node', installed: true, version: 'v0.21.0', size: '-', vram: '-', desc: '内置蓝图模板。', tags: ['模板'] },
        { id: 'nd5', fileName: 'SUPIR-v0', name: 'SUPIR', category: 'node', installed: true, version: 'v0.20.1', size: '2.5 GB', vram: '16G+', desc: '超分辨率放大。', tags: ['放大'] },
        { id: 'nd6', fileName: 'sam3.1_hiera_large.pt', name: 'SAM 3.1', category: 'node', installed: true, version: 'v0.20.1', size: '2.4 GB', vram: '4G', desc: '分割模型。', tags: ['分割'] },
        { id: 'nd7', fileName: 'ip-adapter_sdxl_vit-h', name: 'IPAdapter Advanced', category: 'node', installed: true, version: '2026', size: '1.2 GB', vram: '2G', desc: '风格迁移。', tags: ['风格迁移'] },
        { id: 'nd8', fileName: 'instantid', name: 'InstantID', category: 'node', installed: true, version: '2026', size: '1.5 GB', vram: '4G', desc: '人脸一致性。', tags: ['人脸'] },
        { id: 'nd9', fileName: 'iclight', name: 'IC-Light', category: 'node', installed: false, version: '2026', size: '1.8 GB', vram: '4G', desc: '智能重新打光。', tags: ['打光'] },
        { id: 'nd10', fileName: 'adetailer', name: 'ADetailer', category: 'node', installed: true, version: '2026', size: '500 MB', vram: '2G', desc: '自动细节修复。', tags: ['修复'] },
        { id: 'nd11', fileName: 'save3d', name: 'Save3D', category: 'node', installed: false, version: 'v0.21.1', size: '-', vram: '-', desc: '3D格式导出。', tags: ['3D'] },
        { id: 'nd12', fileName: 'rife', name: 'RIFE / FILM', category: 'node', installed: false, version: 'v0.20.1', size: '200 MB', vram: '2G', desc: '帧插值。', tags: ['帧插值'] },
        // Workflows
        { id: 'wf1', fileName: 'workflow-whitemain', name: '一键产品白底图', category: 'workflow', installed: true, version: '2026.6', size: '-', vram: '12G', desc: 'BiRefNet+FLUX+SUPIR白底主图。', tags: ['白底图'], nodes: ['BiRefNet', 'KSampler', 'SUPIR'] },
        { id: 'wf2', fileName: 'workflow-scenefusion', name: '产品场景融合', category: 'workflow', installed: true, version: '2026.6', size: '-', vram: '16G', desc: 'BiRefNet+FLUX+ControlNet+IC-Light。', tags: ['场景图'], nodes: ['BiRefNet', 'IPAdapter', 'ControlNet', 'IC-Light'] },
        { id: 'wf3', fileName: 'workflow-dresschange', name: '模特换装', category: 'workflow', installed: true, version: '2026.5', size: '-', vram: '16G', desc: 'InstantID+IPAdapter+FLUX。', tags: ['换装'], nodes: ['BiRefNet', 'InstantID', 'IPAdapter'] },
        { id: 'wf4', fileName: 'workflow-videogen', name: '产品视频生成', category: 'workflow', installed: true, version: '2026.6', size: '-', vram: '24G', desc: 'Wan 2.7 I2V+Topaz Astra 2。', tags: ['视频'], nodes: ['Wan 2.7', 'Topaz Astra 2'] },
        { id: 'wf5', fileName: 'workflow-batchsku', name: '批量SKU生成', category: 'workflow', installed: false, version: '2026.6', size: '-', vram: '12G', desc: 'ComfyGPT自动化。', tags: ['批量'], nodes: ['ComfyGPT'] },
        { id: 'wf6', fileName: 'workflow-3dproduct', name: '3D产品展示', category: 'workflow', installed: false, version: '2026.5', size: '-', vram: '16G', desc: 'Tripo 3.1+Save3D。', tags: ['3D'], nodes: ['Tripo 3.1', 'Save3D'] },
        // LoRAs
        { id: 'lr1', fileName: 'ecommerce-whitebg.safetensors', name: '电商白底图LoRA', category: 'lora', installed: true, version: '2026.3', size: '350 MB', vram: '500 MB', desc: '标准电商白底产品图。', tags: ['白底图'] },
        { id: 'lr2', fileName: 'tiktok-vibe.safetensors', name: 'TikTok氛围LoRA', category: 'lora', installed: true, version: '2026.2', size: '200 MB', vram: '300 MB', desc: '社媒风格。', tags: ['TikTok'] },
        { id: 'lr3', fileName: 'product-lighting.safetensors', name: '产品光影LoRA', category: 'lora', installed: true, version: '2026.4', size: '280 MB', vram: '400 MB', desc: '专业布光效果。', tags: ['光影'] },
        { id: 'lr4', fileName: 'amazon-style.safetensors', name: 'Amazon风格LoRA', category: 'lora', installed: false, version: '2026.1', size: '200 MB', vram: '300 MB', desc: 'Amazon主图规范。', tags: ['Amazon'] },
        { id: 'lr5', fileName: 'beauty-closeup.safetensors', name: '美妆特写LoRA', category: 'lora', installed: true, version: '2026.5', size: '240 MB', vram: '350 MB', desc: '化妆品质感增强。', tags: ['美妆'] },
        { id: 'lr6', fileName: 'fabric-texture.safetensors', name: '服装面料LoRA', category: 'lora', installed: false, version: '2026.3', size: '260 MB', vram: '400 MB', desc: '布料纹理真实感。', tags: ['服装'] },
        // ControlNet
        { id: 'cn1', fileName: 'control_v11p_sd15_canny.pth', name: 'ControlNet Canny', category: 'controlnet', installed: true, version: '2026', size: '1.2 GB', vram: '1.5G', desc: '边缘检测控制。', tags: ['边缘'] },
        { id: 'cn2', fileName: 'control_v11f1p_sd15_depth.pth', name: 'ControlNet Depth', category: 'controlnet', installed: true, version: '2026', size: '1.5 GB', vram: '1.5G', desc: '深度图控制。', tags: ['深度'] },
        { id: 'cn3', fileName: 'control_v11p_sd15_openpose.pth', name: 'ControlNet OpenPose', category: 'controlnet', installed: true, version: '2026', size: '1.5 GB', vram: '1.5G', desc: '姿态控制。', tags: ['姿态'] },
        { id: 'cn4', fileName: 'control_v11p_sd15_inpaint.pth', name: 'ControlNet Inpaint', category: 'controlnet', installed: true, version: '2026', size: '1.5 GB', vram: '1.5G', desc: '局部重绘控制。', tags: ['重绘'] },
        { id: 'cn5', fileName: 'control_v11f1e_sd15_tile.pth', name: 'ControlNet Tile', category: 'controlnet', installed: false, version: '2026', size: '1.5 GB', vram: '1.5G', desc: '分块控制。', tags: ['分块'] },
        // Video models
        { id: 'vm1', fileName: 'wan2.7_i2v_720p_14B_fp8.safetensors', name: 'Wan 2.7', category: 'video', installed: true, version: '2026.6', size: '30 GB', vram: '24G', desc: '开源视频模型，R2V角色一致性。', tags: ['开源'] },
        { id: 'vm2', fileName: 'kling-3.0', name: 'Kling 3.0', category: 'video', installed: false, version: '2026.6', size: '-', vram: 'API', desc: '首帧质量高，出片快。', tags: ['首帧质量'] },
        { id: 'vm3', fileName: 'LTXV_2.3.safetensors', name: 'LTX 2.3', category: 'video', installed: true, version: '2026.1', size: '12 GB', vram: '16G', desc: '产品动态展示。', tags: ['动态展示'] },
        { id: 'vm4', fileName: 'CogVideoX-5b-i2v.safetensors', name: 'CogVideoX', category: 'video', installed: false, version: '2026.5', size: '15 GB', vram: '16G', desc: '开源视频模型。', tags: ['开源'] },
        { id: 'vm5', fileName: 'wan-dancer-14B.safetensors', name: 'Wan-Dancer', category: 'video', installed: false, version: '2026.5', size: '15 GB', vram: '16G', desc: '舞蹈/动作视频。', tags: ['舞蹈'] },
        // Upscale
        { id: 'up1', fileName: 'SUPIR-v0-fp16.safetensors', name: 'SUPIR', category: 'upscale', installed: true, version: 'v0.20.1', size: '2.5 GB', vram: '16G+', desc: '超分辨率放大。', tags: ['超分辨率'] },
        { id: 'up2', fileName: 'topaz-astra-2', name: 'Topaz Astra 2', category: 'upscale', installed: false, version: 'v0.20.2', size: '-', vram: 'API', desc: '创意视频放大。', tags: ['视频放大'] },
        { id: 'up3', fileName: '4x-UltraSharp.pth', name: '4x-UltraSharp', category: 'upscale', installed: true, version: '2026', size: '65 MB', vram: '2G', desc: '经典ESRGAN放大。', tags: ['快速'] },
        { id: 'up4', fileName: '8x-NMKD-Superscale.pth', name: '8x-NMKD-Superscale', category: 'upscale', installed: false, version: '2026', size: '130 MB', vram: '4G', desc: '8倍放大。', tags: ['8倍'] },
        // LLM
        { id: 'll1', fileName: 'claude-llm-node', name: 'Claude LLM Node', category: 'llm', installed: false, version: 'v0.21.1', size: '-', vram: 'API', desc: 'Claude语言模型。', tags: ['Claude'] },
        { id: 'll2', fileName: 'gpt-5.5', name: 'GPT 5.5', category: 'llm', installed: false, version: 'v0.20.3', size: '-', vram: 'API', desc: 'GPT语言模型。', tags: ['GPT'] },
        { id: 'll3', fileName: 'comfygpt', name: 'ComfyGPT', category: 'llm', installed: false, version: 'v0.24.0', size: '-', vram: '-', desc: '自然语言自动生成工作流。', tags: ['革命性'] },
        { id: 'll4', fileName: 'gemma4-9b', name: 'Gemma4', category: 'llm', installed: false, version: '2026.5', size: '8 GB', vram: '8G', desc: '本地LLM。', tags: ['本地'] },
        { id: 'll5', fileName: 'deepseek-v3', name: 'DeepSeek-V3', category: 'llm', installed: false, version: '2026', size: '-', vram: 'API', desc: '电商文案生成。', tags: ['DeepSeek'] },
      ],
      installModel: (id: string) => set({
        modelRegistry: get().modelRegistry.map((m: ModelEntry) => m.id === id ? { ...m, installed: true } : m),
      }),
      uninstallModel: (id: string) => set({
        modelRegistry: get().modelRegistry.map((m: ModelEntry) => m.id === id ? { ...m, installed: false } : m),
      }),
      getInstalledModels: (category: string) => {
        return get().modelRegistry
          .filter((m: ModelEntry) => m.category === category && m.installed)
          .map((m: ModelEntry) => m.fileName);
      },
      // Server management
      servers: [
        { id: 'local', name: '本地 ComfyUI', type: 'local', host: 'http://127.0.0.1:8188', apiKey: '', status: 'disconnected' as const },
        { id: 'rh-48g', name: 'RunningHub 48G', type: 'runninghub', host: 'https://runninghub.ai/api', apiKey: '', gpu: 'RTX 4090 48G', status: 'disconnected' as const },
      ],
      activeServerId: 'local',
      setActiveServer: (id: string) => set({ activeServerId: id }),
      updateServerStatus: (id: string, status: ServerConfig['status'], apiKey?: string) => set({
        servers: get().servers.map((s: ServerConfig) => s.id === id ? { ...s, status, apiKey: apiKey ?? s.apiKey } : s),
      }),
      // TikTok API
      tiktokConnected: false,
      tiktokToken: '',
      tiktokVideos: [] as Array<{
        id: string; title: string; author: string; views: number; likes: number;
        shares: number; duration: number; thumbnail: string; category: string;
        region: string; trendScore: number; productTags: string[];
      }>,
      connectTiktok: (token: string) => set({ tiktokConnected: true, tiktokToken: token }),
      disconnectTiktok: () => set({ tiktokConnected: false, tiktokToken: '', tiktokVideos: [] }),
      // API Language Models
      apiModels: [] as ApiModelConfig[],
      addApiModel: (model: ApiModelConfig) => set({ apiModels: [...get().apiModels, model] }),
      updateApiModel: (id: string, updates: Partial<ApiModelConfig>) => set({
        apiModels: get().apiModels.map((m: ApiModelConfig) => m.id === id ? { ...m, ...updates } : m),
      }),
      removeApiModel: (id: string) => set({ apiModels: get().apiModels.filter((m: ApiModelConfig) => m.id !== id) }),
      clearApiModels: () => set({ apiModels: [] }),
      // User-created Agents
      agents: [] as AppState['agents'],
      addAgent: (agent: AppState['agents'][0]) => set({ agents: [...get().agents, agent] }),
      updateAgent: (id: string, updates: Partial<AppState['agents'][0]>) => set({
        agents: get().agents.map((a: AppState['agents'][0]) => a.id === id ? { ...a, ...updates } : a),
      }),
      removeAgent: (id: string) => set({ agents: get().agents.filter((a: AppState['agents'][0]) => a.id !== id) }),
      // User Assets
      assets: [] as AppState['assets'],
      addAsset: (asset: AppState['assets'][0]) => set({ assets: [...get().assets, asset] }),
      removeAsset: (id: string) => set({ assets: get().assets.filter((a: AppState['assets'][0]) => a.id !== id) }),
      // Trending bookmarks
      bookmarkedIds: [] as string[],
      toggleBookmark: (id: string) => {
        const current = get().bookmarkedIds;
        set({ bookmarkedIds: current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id] });
      },
      // CapCut Mate
      capcutProjects: [] as AppState['capcutProjects'],
      addCapcutProject: (p: AppState['capcutProjects'][0]) => set({ capcutProjects: [...get().capcutProjects, p] }),
      updateCapcutProject: (id: string, updates: Partial<AppState['capcutProjects'][0]>) => set({
        capcutProjects: get().capcutProjects.map((p: AppState['capcutProjects'][0]) => p.id === id ? { ...p, ...updates } : p),
      }),
      removeCapcutProject: (id: string) => set({ capcutProjects: get().capcutProjects.filter((p: AppState['capcutProjects'][0]) => p.id !== id) }),
      // Generated videos
      generatedVideos: [] as AppState['generatedVideos'],
      addGeneratedVideo: (v: AppState['generatedVideos'][0]) => set({ generatedVideos: [...get().generatedVideos, v] }),
      removeGeneratedVideo: (id: string) => set({ generatedVideos: get().generatedVideos.filter((v: AppState['generatedVideos'][0]) => v.id !== id) }),
      // Script templates
      scriptTemplates: [] as string[],
      addScriptTemplate: (t: string) => set({ scriptTemplates: [...get().scriptTemplates, t] }),
      removeScriptTemplate: (idx: number) => set({ scriptTemplates: get().scriptTemplates.filter((_: string, i: number) => i !== idx) }),
      // Workflow import
      importWorkflowFromJson: (json: any, name?: string) => {
        const result = get().importCombinedWorkflow(json, name);
        return result.count > 0 ? result.workflows[0] : null;
      },
      importCombinedWorkflow: (json: any, sourceName?: string) => {
        try {
          let wfData = json;
          if (typeof json === 'string') wfData = JSON.parse(json);
          if (!wfData || typeof wfData !== 'object') return { workflows: [], count: 0 };

          const extracted: ComfyWorkflow[] = [];

          // ====== COMBINED WORKFLOW DETECTION ======
          // Case 1: { workflows: [{...}, {...}] }
          // Case 2: { scenes: [{...}, {...}] }
          // Case 3: { sub_workflows: [{...}, {...}] }
          // Case 4: [{...}, {...}]  (root is an array of workflows)
          // Case 5: { nodes: [...], ... }  (single ComfyUI workflow)

          const isComfyUINodeMap = (obj: any) => {
            if (!obj || typeof obj !== 'object') return false;
            const keys = Object.keys(obj);
            if (keys.length === 0) return false;
            // ComfyUI workflow has numeric string keys with { inputs, class_type } structure
            const first = obj[keys[0]];
            return first && (first.inputs !== undefined || first.class_type !== undefined || first.type !== undefined);
          };

          const parseSingleWorkflow = (data: any, idx: number, fallbackName?: string): ComfyWorkflow | null => {
            const nodes: ComfyNode[] = [];
            let nodeMap: any = null;

            if (Array.isArray(data)) {
              nodeMap = data; // array of nodes
            } else if (data.nodes || data.workflow?.nodes) {
              nodeMap = data.nodes || data.workflow?.nodes;
            } else if (isComfyUINodeMap(data)) {
              nodeMap = data; // ComfyUI object format { "1": {...}, "2": {...} }
            } else if (data.prompt) {
              nodeMap = data.prompt; // API format { prompt: { "1": {...} } }
            }

            if (!nodeMap) return null;

            if (Array.isArray(nodeMap)) {
              nodeMap.forEach((n: any, nIdx: number) => {
                if (!n) return;
                const cat = n.type?.toLowerCase().includes('sampler') ? 'sampling' :
                  n.type?.toLowerCase().includes('save') ? 'output' :
                  n.type?.toLowerCase().includes('load') || n.type?.toLowerCase().includes('input') ? 'input' :
                  n.type?.toLowerCase().includes('latent') ? 'latent' : 'control';
                const params: ComfyParam[] = [];
                if (n.widgets_values) {
                  n.widgets_values.forEach((v: any, i: number) => {
                    if (typeof v === 'number') {
                      params.push({ key: `p${i}`, label: `参数${i + 1}`, type: 'slider', value: v, min: 0, max: v * 2 || 100, step: 1 });
                    } else if (typeof v === 'string') {
                      params.push({ key: `p${i}`, label: `参数${i + 1}`, type: 'text', value: v });
                    }
                  });
                }
                nodes.push({
                  id: `n${n.id || nIdx}`,
                  name: n.type || n.class_type || `节点${nIdx}`,
                  category: cat,
                  visible: true,
                  editable: params.length > 0,
                  params: params.length > 0 ? params : [{ key: 'config', label: '配置', type: 'text', value: '' }],
                });
              });
            } else if (typeof nodeMap === 'object') {
              Object.entries(nodeMap).forEach(([key, n]: [string, any], nIdx: number) => {
                if (!n) return;
                // ComfyUI API format
                if (n.inputs && n.class_type) {
                  const params: ComfyParam[] = [];
                  Object.entries(n.inputs).forEach(([ik, iv]: [string, any]) => {
                    if (typeof iv === 'number') {
                      params.push({ key: ik, label: ik, type: 'slider', value: iv, min: 0, max: iv * 2 || 100, step: iv < 1 ? 0.01 : 1 });
                    } else if (typeof iv === 'string') {
                      params.push({ key: ik, label: ik, type: 'text', value: iv });
                    } else if (typeof iv === 'boolean') {
                      params.push({ key: ik, label: ik, type: 'select', value: String(iv), options: ['true', 'false'] });
                    }
                  });
                  nodes.push({
                    id: `n${key}`,
                    name: n.class_type || `节点${nIdx}`,
                    category: n.class_type?.toLowerCase().includes('sampler') ? 'sampling' :
                      n.class_type?.toLowerCase().includes('save') ? 'output' :
                      n.class_type?.toLowerCase().includes('load') ? 'input' : 'control',
                    visible: true,
                    editable: params.length > 0,
                    params: params.length > 0 ? params : [{ key: 'config', label: '配置', type: 'text', value: '' }],
                  });
                } else {
                  const cat = n.type?.toLowerCase().includes('sampler') ? 'sampling' :
                    n.type?.toLowerCase().includes('save') ? 'output' :
                    n.type?.toLowerCase().includes('load') || n.type?.toLowerCase().includes('input') ? 'input' : 'control';
                  nodes.push({
                    id: `n${key}`,
                    name: n.type || n.class_type || `节点${nIdx}`,
                    category: cat,
                    visible: true,
                    editable: true,
                    params: [{ key: 'config', label: '配置', type: 'text', value: JSON.stringify(n).slice(0, 100) }],
                  });
                }
              });
            }

            if (nodes.length === 0) return null;

            const wfName = data.name || data.title || data.scene_name || data.workflow_name ||
              (fallbackName ? `${fallbackName} #${idx + 1}` : `导入工作流 ${idx + 1}`);
            const desc = data.description || data.desc || data.scene_desc || (sourceName ? `来自 ${sourceName}` : '从文件导入的ComfyUI工作流');
            const cat = data.category || (wfName.toLowerCase().includes('video') || wfName.toLowerCase().includes('vid') ? 'video' : 'image');

            return {
              id: `wf-import-${Date.now()}-${idx}`,
              name: wfName,
              description: desc,
              category: cat as 'video' | 'image',
              nodes,
              connections: data.connections || data.links || [],
            };
          };

          // ===== Detect combined workflow formats =====

          // Case 4: Root is array → each element is a workflow
          if (Array.isArray(wfData)) {
            wfData.forEach((item, idx) => {
              const wf = parseSingleWorkflow(item, idx, sourceName);
              if (wf) extracted.push(wf);
            });
          }
          // Case 1: { workflows: [...] }
          else if (Array.isArray(wfData.workflows)) {
            wfData.workflows.forEach((item: any, idx: number) => {
              const wf = parseSingleWorkflow(item, idx, sourceName);
              if (wf) extracted.push(wf);
            });
          }
          // Case 2: { scenes: [...] }
          else if (Array.isArray(wfData.scenes)) {
            wfData.scenes.forEach((item: any, idx: number) => {
              const wf = parseSingleWorkflow(item, idx, sourceName);
              if (wf) extracted.push(wf);
            });
          }
          // Case 3: { sub_workflows: [...] }
          else if (Array.isArray(wfData.sub_workflows)) {
            wfData.sub_workflows.forEach((item: any, idx: number) => {
              const wf = parseSingleWorkflow(item, idx, sourceName);
              if (wf) extracted.push(wf);
            });
          }
          // Case 5: Single workflow
          else {
            const wf = parseSingleWorkflow(wfData, 0, sourceName);
            if (wf) extracted.push(wf);
          }

          if (extracted.length > 0) {
            set({ workflows: [...get().workflows, ...extracted] });
          }
          return { workflows: extracted, count: extracted.length };
        } catch (e) {
          console.error('导入失败:', e);
          return { workflows: [], count: 0 };
        }
      },
      addWorkflows: (workflows: ComfyWorkflow[]) => {
        set({ workflows: [...get().workflows, ...workflows] });
      },
    }),
    { name: 've-v3', partialize: (s: AppState) => ({ settings: s.settings, promptLibrary: s.promptLibrary, automationTasks: s.automationTasks, knowledgeDocs: s.knowledgeDocs, tiktokConnected: s.tiktokConnected, tiktokToken: s.tiktokToken, apiModels: s.apiModels, chatMessages: s.chatMessages, agents: s.agents, assets: s.assets, bookmarkedIds: s.bookmarkedIds, aiTools: s.aiTools, capcutProjects: s.capcutProjects, generatedVideos: s.generatedVideos, scriptTemplates: s.scriptTemplates }) }
  )
);
