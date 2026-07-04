import { useAppStore } from '@/store';
import { useState, useEffect, useRef } from 'react';
import {
  Play, Image as ImageIcon, BoxSelect, Circle, Cylinder, Layers, Grid3X3,
  Sparkles, TrendingUp, Clock, Send, Bot, Upload, FileText, Wand2, AlertTriangle,
  Monitor, Palette, Sun, ImagePlus, Aperture, Hash, FolderOpen, Link2, X, Loader2, Eye, CheckCircle, Check
} from 'lucide-react';
import WorkflowPanel from '@/components/WorkflowPanel';
import type { ComfyWorkflow } from '@/store';
import { generateTripo3D, getTripoStatus, getComfyImageUrl, getComfyHistory } from '@/services/veApi';

/* ===== Data ===== */
const skills = [
  { name: '产品展示', desc: '电商产品高光展示', icon: 'P' },
  { name: '口播种草', desc: '真人出镜推荐', icon: 'M' },
  { name: '使用测评', desc: '真实体验分享', icon: 'R' },
  { name: '开箱视频', desc: '拆箱第一印象', icon: 'U' },
  { name: '场景展示', desc: 'lifestyle生活化', icon: 'L' },
  { name: '对比评测', desc: '竞品横向对比', icon: 'V' },
];
// No hardcoded videos — generated videos come from Store generatedVideos
const primitives = [
  { id: 'cube', name: '立方体', icon: BoxSelect },
  { id: 'sphere', name: '球体', icon: Circle },
  { id: 'cylinder', name: '圆柱体', icon: Cylinder },
];
const colors3d = ['#FF6B35', '#F97316', '#22c55e', '#FFD700', '#a855f7', '#ef4444', '#ec4899', '#FFFFFF'];


/* ===== Image Gen Config Options ===== */
const imgSizes = [
  { label: '1:1', w: 1024, h: 1024, desc: '头像/Logo' },
  { label: '3:4', w: 768, h: 1024, desc: '小红书/抖音' },
  { label: '4:3', w: 1024, h: 768, desc: 'Banner' },
  { label: '9:16', w: 576, h: 1024, desc: '短视频封面' },
  { label: '16:9', w: 1024, h: 576, desc: '海报/展示' },
  { label: '2:3', w: 683, h: 1024, desc: '电商主图' },
];

const qualityLevels = [
  { id: 'sd', label: '标准', steps: 20, desc: '快速生成' },
  { id: 'hd', label: '高清', steps: 30, desc: '平衡速度质量' },
  { id: 'uhd', label: '超高清', steps: 50, desc: '最佳画质' },
  { id: 'raw', label: 'RAW', steps: 60, desc: '最高细节' },
];
const genStyles = [
  { id: 'realistic', label: '写实', desc: '照片级真实感' },
  { id: 'studio', label: '影棚', desc: '专业布光效果' },
  { id: 'lifestyle', label: '生活', desc: '自然生活场景' },
  { id: 'minimal', label: '极简', desc: '干净简约风格' },
  { id: 'luxury', label: '奢华', desc: '高端品牌调性' },
  { id: 'neon', label: '霓虹', desc: '赛博朋克风格' },
];
const bgOptions = [
  { id: 'white', label: '纯白', desc: '电商标准' },
  { id: 'transparent', label: '透明', desc: '可抠图' },
  { id: 'gradient', label: '渐变', desc: '柔和过渡' },
  { id: 'scene', label: '场景', desc: '环境背景' },
  { id: 'blur', label: '虚化', desc: '浅景深' },
];

/* ===== Types ===== */
interface Msg { id: string; role: 'user' | 'agent'; content: string; }
// Chat messages start empty — users begin the conversation

const GLOW_BORDER = 'linear-gradient(#000000, #000000) padding-box, linear-gradient(135deg, #FF6B35, #C41E3A) border-box';
const GLOW_SHADOW = '0 0 20px rgba(255,107,53,0.2), 0 0 40px rgba(196,30,58,0.15), inset 0 1px 0 rgba(255,255,255,0.05)';

/* ===== CSS 3D Shape ===== */
function CSS3DShape({ shape, color, wireframe }: { shape: string; color: string; wireframe: boolean }) {
  if (shape === 'sphere') {
    return (
      <div className="flex items-center justify-center" style={{ perspective: 600 }}>
        <div style={{ width: 160, height: 160, transformStyle: 'preserve-3d', animation: 'spin3d 8s linear infinite' }}>
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} style={{ position: 'absolute', width: 160, height: 160, borderRadius: '50%', border: `3px solid ${color}`, backgroundColor: wireframe ? 'transparent' : color + '18', transform: `rotateY(${i * 30}deg)` }} />
          ))}
        </div>
      </div>
    );
  }
  if (shape === 'cylinder') {
    return (
      <div className="flex items-center justify-center" style={{ perspective: 600 }}>
        <div style={{ width: 160, height: 160, transformStyle: 'preserve-3d', animation: 'spin3d 8s linear infinite' }}>
          <div style={{ position: 'absolute', width: 160, height: 160, borderRadius: '50%', border: `3px solid ${color}`, backgroundColor: wireframe ? 'transparent' : color + '18', transform: 'translateZ(40px)' }} />
          <div style={{ position: 'absolute', width: 160, height: 160, borderRadius: '50%', border: `3px solid ${color}`, backgroundColor: wireframe ? 'transparent' : color + '18', transform: 'translateZ(-40px)' }} />
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} style={{ position: 'absolute', width: 40, height: 160, backgroundColor: wireframe ? 'transparent' : color + '88', border: `2px solid ${color}`, opacity: 0.7, transform: `rotateY(${i * 45}deg) translateZ(80px)` }} />
          ))}
        </div>
      </div>
    );
  }
  const faces = ['translateZ(80px)', 'rotateY(180deg) translateZ(80px)', 'rotateY(90deg) translateZ(80px)', 'rotateY(-90deg) translateZ(80px)', 'rotateX(90deg) translateZ(80px)', 'rotateX(-90deg) translateZ(80px)'];
  return (
    <div className="flex items-center justify-center" style={{ perspective: 600 }}>
      <div style={{ width: 160, height: 160, transformStyle: 'preserve-3d', animation: 'spin3d 8s linear infinite' }}>
        {faces.map((t, i) => (
          <div key={i} style={{ position: 'absolute', width: 160, height: 160, backgroundColor: wireframe ? 'transparent' : color + 'cc', border: `2px solid ${color}`, opacity: 0.85, transform: t, backfaceVisibility: 'hidden' }} />
        ))}
      </div>
    </div>
  );
}

/* ===== Main Page ===== */
export default function StudioPage() {
  const { workflows, currentWorkflow, setCurrentWorkflow, importCombinedWorkflow, pendingPrompt, setPendingPrompt, generatedVideos, scriptTemplates: storeScriptTemplates, addScriptTemplate } = useAppStore();
  const [studioMode, setStudioMode] = useState<'video' | 'image'>('video');
  const [imageSubMode, setImageSubMode] = useState<'image-gen' | '3d-gen'>('image-gen');

  /* Video */
  const [heroInput, setHeroInput] = useState('');

  /* Image */
  const [pos, setPos] = useState('');
  const [neg, setNeg] = useState('');
  const [heroImg, setHeroImg] = useState('');
  const [imgSize, setImgSize] = useState('1:1');

  const [quality, setQuality] = useState('hd');
  const [genStyle, setGenStyle] = useState('studio');
  const [bgType, setBgType] = useState('white');
  const [imgCount, setImgCount] = useState(4);
  const [uploadedImg, setUploadedImg] = useState<string | null>(null);
  const [refScriptOpen, setRefScriptOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoImgFileRef = useRef<HTMLInputElement>(null);

  // Script templates loaded from user's saved templates in Store

  /* 3D */
  const [shape3d, setShape3d] = useState('cube');
  const [color3d, setColor3d] = useState('#FF6B35');
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [tripoApiKey, setTripoApiKey] = useState('');
  const [tripoPrompt, setTripoPrompt] = useState('');
  const [tripoTaskId, setTripoTaskId] = useState('');
  const [tripoStatus, setTripoStatus] = useState<'idle' | 'generating' | 'done' | 'error'>('idle');
  const [tripoResultUrl, setTripoResultUrl] = useState('');
  const bgColor3d = '#000000';
  const [genPreviewUrls, setGenPreviewUrls] = useState<string[]>([]);
  const [checkingPreview, setCheckingPreview] = useState(false);

  /* Chat per mode */
  const [videoMsgs, setVideoMsgs] = useState<Msg[]>([]);
  const [imageMsgs, setImageMsgs] = useState<Msg[]>([]);
  const [d3Msgs, setD3Msgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');

  /* Workflow import */
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const wfFileRef = useRef<HTMLInputElement>(null);
  // Combined workflow preview state
  const [importPreview, setImportPreview] = useState<Array<{ id: string; name: string; category: string; nodeCount: number; selected: boolean }> | null>(null);
  const [pendingImportJson, setPendingImportJson] = useState<any>(null);
  const [pendingImportName, setPendingImportName] = useState<string>('');
  const [importing, setImporting] = useState(false);

  const videoWfs = workflows.filter((w: ComfyWorkflow) => w.category === 'video');
  const imgWfs = workflows.filter((w: ComfyWorkflow) => w.category === 'image');

  const msgs = studioMode === 'video' ? videoMsgs : imageSubMode === 'image-gen' ? imageMsgs : d3Msgs;
  const setMsgs = studioMode === 'video' ? setVideoMsgs : imageSubMode === 'image-gen' ? setImageMsgs : setD3Msgs;
  const currentWfs = studioMode === 'video' ? videoWfs : imgWfs;

  // Auto-switch workflow
  useEffect(() => {
    const targetCategory = studioMode === 'video' ? 'video' : 'image';
    const matchingWf = workflows.find((w: ComfyWorkflow) => w.category === targetCategory);
    if (matchingWf) setCurrentWorkflow(matchingWf);
  }, [studioMode, workflows, setCurrentWorkflow]);

  // Close reference script dropdown on click outside
  useEffect(() => {
    if (!refScriptOpen) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.ref-script-dropdown')) setRefScriptOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [refScriptOpen]);

  const handleChat = async () => {
    const m = input.trim(); if (!m || chatLoading) return;
    setMsgs((p) => [...p, { id: Date.now().toString(), role: 'user', content: m }]);
    setInput('');
    setChatLoading(true);
    const { apiModels } = useAppStore.getState();
    if (apiModels.length === 0) {
      setMsgs((p) => [...p, { id: (Date.now() + 1).toString(), role: 'agent', content: 'No LLM model configured. Please add a model in Settings → API Model Management.' }]);
      setChatLoading(false);
      return;
    }
    const model = apiModels[0];
    try {
      const result = await chatWithLLM({
        provider: model.providerId, apiKey: model.apiKey, baseUrl: model.baseUrl, model: model.modelName,
        messages: [
          { role: 'system', content: `You are ${agentName}, an AI creative assistant for ${studioMode === 'video' ? 'video' : imageSubMode === 'image-gen' ? 'image' : '3D'} generation. Help users improve their creative prompts and provide professional suggestions. Respond concisely in the same language as the user.` },
          { role: 'user', content: m },
        ],
      });
      const reply = result?.content || result?.reply || 'No response from LLM.';
      setMsgs((p) => [...p, { id: (Date.now() + 1).toString(), role: 'agent', content: reply }]);
    } catch (err: any) {
      setMsgs((p) => [...p, { id: (Date.now() + 1).toString(), role: 'agent', content: `Error: ${err.message || 'LLM call failed'}` }]);
    }
    setChatLoading(false);
  };

  const agentName = studioMode === 'video' ? '视频助手 · 周导' : imageSubMode === 'image-gen' ? '图片助手' : '3D助手';

  const handleImgFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => setUploadedImg(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const detectCombinedWorkflow = (json: any): Array<{ id: string; name: string; category: string; nodeCount: number; selected: boolean }> | null => {
    // Quick detection: does this look like a combined workflow?
    if (Array.isArray(json) && json.length > 1) {
      return json.map((item, idx) => ({
        id: `preview-${idx}`,
        name: item.name || item.title || item.scene_name || item.workflow_name || `子工作流 #${idx + 1}`,
        category: item.category || (String(item.name).toLowerCase().includes('video') ? 'video' : 'image'),
        nodeCount: item.nodes?.length || Object.keys(item).length || 0,
        selected: true,
      }));
    }
    if (json && typeof json === 'object') {
      const arr = json.workflows || json.scenes || json.sub_workflows;
      if (Array.isArray(arr) && arr.length > 1) {
        return arr.map((item: any, idx: number) => ({
          id: `preview-${idx}`,
          name: item.name || item.title || item.scene_name || item.workflow_name || `子工作流 #${idx + 1}`,
          category: item.category || (String(item.name).toLowerCase().includes('video') ? 'video' : 'image'),
          nodeCount: item.nodes?.length || Object.keys(item).length || 0,
          selected: true,
        }));
      }
    }
    return null;
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setImporting(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string);
        const preview = detectCombinedWorkflow(json);
        if (preview) {
          // Combined workflow detected - show preview for selection
          setImportPreview(preview);
          setPendingImportJson(json);
          setPendingImportName(file.name.replace('.json', ''));
        } else {
          // Single workflow - import directly
          const result = importCombinedWorkflow(json, file.name.replace('.json', ''));
          if (result.count > 0) {
            setCurrentWorkflow(result.workflows[0]);
            setShowImport(false);
            alert(`工作流「${result.workflows[0].name}」导入成功！\n${result.count > 1 ? `（共 ${result.count} 个子工作流已导入）` : ''}`);
          } else {
            alert('导入失败：无法解析工作流文件');
          }
        }
      } catch { alert('导入失败：无效的JSON文件'); }
      setImporting(false);
    };
    reader.readAsText(file);
  };

  const handleImportUrl = () => {
    if (!importUrl.trim()) return;
    setImporting(true);
    fetch(importUrl)
      .then((r) => r.json())
      .then((json) => {
        const preview = detectCombinedWorkflow(json);
        if (preview) {
          setImportPreview(preview);
          setPendingImportJson(json);
          setPendingImportName(importUrl);
        } else {
          const result = importCombinedWorkflow(json, importUrl);
          if (result.count > 0) {
            setCurrentWorkflow(result.workflows[0]);
            setShowImport(false); setImportUrl('');
            alert(`工作流「${result.workflows[0].name}」导入成功！\n${result.count > 1 ? `（共 ${result.count} 个子工作流已导入）` : ''}`);
          } else {
            alert('导入失败：无法解析工作流');
          }
        }
        setImporting(false);
      })
      .catch(() => { alert('导入失败：无法获取URL内容'); setImporting(false); });
  };

  const confirmImportSelected = () => {
    if (!importPreview || !pendingImportJson) return;
    const selectedIndices = new Set(
      importPreview.map((p, idx) => p.selected ? idx : -1).filter((i) => i >= 0)
    );
    if (selectedIndices.size === 0) { alert('请至少选择一个子工作流'); return; }

    let result: { workflows: ComfyWorkflow[]; count: number };

    // Re-parse with only selected items
    if (Array.isArray(pendingImportJson)) {
      const filtered = pendingImportJson.filter((_: any, idx: number) => selectedIndices.has(idx));
      result = importCombinedWorkflow(filtered, pendingImportName);
    } else if (pendingImportJson.workflows) {
      const filtered = pendingImportJson.workflows.filter((_: any, idx: number) => selectedIndices.has(idx));
      result = importCombinedWorkflow({ ...pendingImportJson, workflows: filtered }, pendingImportName);
    } else if (pendingImportJson.scenes) {
      const filtered = pendingImportJson.scenes.filter((_: any, idx: number) => selectedIndices.has(idx));
      result = importCombinedWorkflow({ ...pendingImportJson, scenes: filtered }, pendingImportName);
    } else if (pendingImportJson.sub_workflows) {
      const filtered = pendingImportJson.sub_workflows.filter((_: any, idx: number) => selectedIndices.has(idx));
      result = importCombinedWorkflow({ ...pendingImportJson, sub_workflows: filtered }, pendingImportName);
    } else {
      result = importCombinedWorkflow(pendingImportJson, pendingImportName);
    }

    if (result.count > 0) {
      setCurrentWorkflow(result.workflows[0]);
      setImportPreview(null);
      setPendingImportJson(null);
      setShowImport(false);
      alert(`成功导入 ${result.count} 个工作流！\n\n${result.workflows.map((w) => `• ${w.name} (${w.category === 'video' ? '视频' : '图片'} · ${w.nodes.length} 节点)`).join('\n')}`);
    }
  };

  const cancelImportPreview = () => {
    setImportPreview(null);
    setPendingImportJson(null);
  };

  const togglePreviewSelection = (id: string) => {
    setImportPreview((prev) => prev?.map((p) => p.id === id ? { ...p, selected: !p.selected } : p) || null);
  };

  /* ===== Tripo 3D Generation ===== */
  const handleTripoGenerate = async () => {
    if (!tripoApiKey.trim()) { alert('请输入 Tripo API Key'); return; }
    setTripoStatus('generating');
    try {
      const result = await generateTripo3D(tripoApiKey, tripoPrompt || undefined, uploadedImg || undefined);
      if (result?.taskId) {
        setTripoTaskId(result.taskId);
        // Poll for status
        const poll = setInterval(async () => {
          try {
            const status = await getTripoStatus(result.taskId, tripoApiKey);
            if (status?.status === 'success' || status?.status === 'done') {
              clearInterval(poll);
              setTripoStatus('done');
              if (status?.modelUrl) setTripoResultUrl(status.modelUrl);
            } else if (status?.status === 'error' || status?.status === 'failed') {
              clearInterval(poll);
              setTripoStatus('error');
            }
          } catch (e) { /* ignore poll errors */ }
        }, 5000);
        // Auto stop polling after 5 minutes
        setTimeout(() => clearInterval(poll), 300000);
      } else {
        setTripoStatus('error');
      }
    } catch (err: any) {
      alert(`生成失败: ${err.message || '未知错误'}`);
      setTripoStatus('error');
    }
  };

  /* ===== Check ComfyUI Generation Results ===== */
  const checkGenerationResults = async () => {
    setCheckingPreview(true);
    try {
      const history = await getComfyHistory();
      if (history?.outputs && Array.isArray(history.outputs)) {
        const urls = history.outputs
          .filter((o: any) => o.filename && (o.type === 'image' || o.type === 'video' || o.filename.match(/\.(png|jpg|jpeg|webp|mp4|gif)$/i)))
          .map((o: any) => getComfyImageUrl(o.filename, o.subfolder));
        setGenPreviewUrls(urls);
        if (urls.length === 0) {
          alert('暂无生成结果。请先在 ComfyUI 中执行生成任务。');
        }
      } else {
        alert('暂无生成结果。请先在 ComfyUI 中执行生成任务。');
      }
    } catch (err: any) {
      alert(`获取预览失败: ${err.message || '请检查 ComfyUI 是否已启动'}`);
    }
    setCheckingPreview(false);
  };

  const skillTemplates: Record<string, string> = {
    '产品展示': '一个高端产品展示视频，纯白影棚背景，柔和灯光，产品360度旋转展示，突出细节质感，15秒',
    '口播种草': '真人出镜口播推荐视频，自然生活场景，博主手持产品详细介绍使用感受，表情真诚热情，30秒',
    '使用测评': '产品真实使用测评视频，展示产品使用前后的对比效果，配合字幕说明关键数据，45秒',
    '开箱视频': '精心包装的开箱视频，展示拆包装的全过程，强调包装的精致感和开箱的仪式感，20秒',
    '场景展示': 'lifestyle生活化场景展示，产品在真实使用环境中的展示，温暖自然的光线，营造生活氛围，20秒',
    '对比评测': '两款热门产品的横向对比评测视频，分屏展示两款产品的外观和功能差异，客观公正的评测态度，60秒',
  };

  const applySkill = (name: string) => {
    const tmpl = skillTemplates[name];
    if (tmpl) setHeroInput(tmpl);
  };

  return (
    <div className="flex h-full" style={{ background: '#000000' }}>
      {/* ===== LEFT: Main Content (shared, ~60%) ===== */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* --- Mode Switcher: only Video / Image --- */}
        <div className="shrink-0 px-10 pt-8 pb-0">
          <div className="flex items-center gap-3 mb-6">
            {[
              { id: 'video' as const, label: '视频工作室', icon: Play },
              { id: 'image' as const, label: '图片工作室', icon: ImageIcon },
            ].map((m) => {
              const Icon = m.icon;
              const isActive = studioMode === m.id;
              return (
                <button key={m.id} onClick={() => setStudioMode(m.id)} className="flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium transition-all duration-200"
                  style={{
                    borderRadius: '24px',
                    background: isActive ? 'linear-gradient(90deg, #FF6B35, #C41E3A)' : 'transparent',
                    color: isActive ? '#FFFFFF' : '#64748B',
                    border: isActive ? 'none' : '1px solid #222222',
                    boxShadow: isActive ? '0 0 20px rgba(255,107,53,0.3)' : 'none',
                  }}>
                  <Icon className="w-4 h-4" />{m.label}
                </button>
              );
            })}
            <div className="flex items-center gap-2 ml-auto">
              <select value={currentWorkflow?.id || ''} onChange={(e) => { const wf = workflows.find((w: ComfyWorkflow) => w.id === e.target.value); if (wf) setCurrentWorkflow(wf); }}
                className="text-[12px] px-3 py-2 outline-none cursor-pointer"
                style={{ background: '#0A0A0A', border: '1px solid #222222', color: '#A0AEC0', borderRadius: '12px' }}>
                {currentWfs.map((w: ComfyWorkflow) => <option key={w.id} value={w.id} style={{ background: '#0A0A0A' }}>{w.name}</option>)}
              </select>
              <button onClick={() => setShowImport((p) => !p)} className="flex items-center gap-1.5 px-3 py-2 text-[11px] transition-all"
                style={{ borderRadius: '12px', background: showImport ? 'rgba(255,107,53,0.1)' : '#0A0A0A', color: '#FF6B35', border: `1px solid ${showImport ? 'rgba(255,107,53,0.2)' : '#222222'}` }}>
                <FolderOpen className="w-3.5 h-3.5" />导入
              </button>
            </div>
          </div>
        </div>

        {/* Workflow Import Panel */}
        {showImport && (
          <div className="shrink-0 px-10 pb-4">
            <div className="p-4" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #222222' }}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[13px] font-semibold text-white">
                  {importPreview ? `📦 组合工作流 — ${importPreview.length} 个子工作流` : '导入 ComfyUI 工作流'}
                </h3>
                <button onClick={() => { setShowImport(false); cancelImportPreview(); }} className="p-1" style={{ color: '#64748B' }}>✕</button>
              </div>

              {/* Import source area - hidden when previewing */}
              {!importPreview && (
                <>
                  <div className="flex items-center gap-3 mb-3">
                    <input type="file" ref={wfFileRef} className="hidden" accept=".json" onChange={handleImportFile} />
                    <button onClick={() => wfFileRef.current?.click()} disabled={importing}
                      className="flex items-center gap-2 px-4 py-2.5 text-[12px] transition-all"
                      style={{ borderRadius: '12px', background: '#111111', border: '1px solid #333333', color: '#FFFFFF', opacity: importing ? 0.5 : 1 }}>
                      {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: '#FF6B35' }} /> : <Upload className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />}
                      {importing ? '解析中...' : '选择 .json 文件'}
                    </button>
                    <span className="text-[11px]" style={{ color: '#64748B' }}>支持组合工作流</span>
                  </div>
                  <div className="flex gap-2">
                    <input value={importUrl} onChange={(e) => setImportUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !importing && handleImportUrl()}
                      placeholder="https://example.com/workflow.json" className="flex-1 px-3 py-2 text-[12px] outline-none"
                      style={{ borderRadius: '10px', background: '#111111', border: '1px solid #333333', color: '#FFFFFF' }} />
                    <button onClick={handleImportUrl} disabled={importing} className="flex items-center gap-1.5 px-4 py-2 text-[12px]"
                      style={{ borderRadius: '10px', background: '#FF6B35', color: '#FFFFFF', opacity: importing ? 0.5 : 1 }}>
                      {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}导入
                    </button>
                  </div>
                </>
              )}

              {/* Combined workflow preview */}
              {importPreview && (
                <div>
                  <p className="text-[11px] mb-3" style={{ color: '#64748B' }}>
                    检测到组合工作流，请选择要导入的子工作流：
                  </p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto mb-3 scrollbar-none">
                    {importPreview.map((item) => (
                      <div key={item.id}
                        onClick={() => togglePreviewSelection(item.id)}
                        className="flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-all"
                        style={{
                          borderRadius: '10px',
                          background: item.selected ? 'rgba(255,107,53,0.06)' : '#111111',
                          border: `1px solid ${item.selected ? 'rgba(255,107,53,0.2)' : '#222222'}`,
                        }}>
                        <div className="w-4 h-4 flex items-center justify-center shrink-0 transition-all"
                          style={{
                            borderRadius: '4px',
                            background: item.selected ? '#FF6B35' : 'transparent',
                            border: `1px solid ${item.selected ? '#FF6B35' : '#64748B'}`,
                          }}>
                          {item.selected && <Check className="w-3 h-3" style={{ color: '#FFFFFF' }} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[12px] font-medium truncate" style={{ color: item.selected ? '#FF6B35' : '#FFFFFF' }}>{item.name}</p>
                        </div>
                        <span className="text-[9px] px-1.5 py-0.5 shrink-0" style={{
                          borderRadius: '4px',
                          background: item.category === 'video' ? 'rgba(255,107,53,0.08)' : 'rgba(59,130,246,0.08)',
                          color: item.category === 'video' ? '#FF6B35' : '#3B82F6',
                        }}>
                          {item.category === 'video' ? '视频' : '图片'}
                        </span>
                        <span className="text-[10px] shrink-0" style={{ color: '#64748B' }}>{item.nodeCount} 节点</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={confirmImportSelected}
                      className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium transition-all"
                      style={{ borderRadius: '10px', background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
                      <Check className="w-3.5 h-3.5" />
                      导入选中 ({importPreview.filter((p) => p.selected).length})
                    </button>
                    <button onClick={cancelImportPreview}
                      className="flex items-center gap-1.5 px-4 py-2 text-[12px] transition-all"
                      style={{ borderRadius: '10px', background: '#111111', color: '#64748B', border: '1px solid #222222' }}>
                      <X className="w-3.5 h-3.5" />取消
                    </button>
                    <button onClick={() => setImportPreview((prev) => prev?.map((p) => ({ ...p, selected: true })) || null)}
                      className="ml-auto text-[11px] px-2 py-1 transition-all" style={{ color: '#A0AEC0', borderRadius: '6px' }}>
                      全选
                    </button>
                    <button onClick={() => setImportPreview((prev) => prev?.map((p) => ({ ...p, selected: false })) || null)}
                      className="text-[11px] px-2 py-1 transition-all" style={{ color: '#64748B', borderRadius: '6px' }}>
                      全不选
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========== VIDEO MODE ========== */}
        {studioMode === 'video' && (
          <div className="flex-1 overflow-y-auto scrollbar-none">
            <div className="px-10 pb-8">
              <h1 className="text-[28px] font-bold mb-1" style={{ color: '#FFFFFF' }}>输入想法，生成视频</h1>
              <p className="text-[14px] mb-6" style={{ color: '#64748B' }}>描述你的视频创意，Agent 会帮你完善并生成</p>

              <div className="relative mb-8" style={{ border: '1px solid transparent', background: GLOW_BORDER, boxShadow: GLOW_SHADOW, borderRadius: '24px' }}>
                <div className="p-5 pr-16">
                  {/* Uploaded image preview */}
                  {uploadedImg && (
                    <div className="flex items-center gap-3 mb-3 pb-3" style={{ borderBottom: '1px solid #111111' }}>
                      <div className="relative">
                        <img src={uploadedImg} className="w-14 h-14 object-cover" style={{ borderRadius: '10px', border: '1px solid #222222' }} />
                        <button onClick={() => setUploadedImg(null)}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 flex items-center justify-center"
                          style={{ borderRadius: '50%', background: '#ef4444', color: '#FFFFFF', fontSize: '10px' }}>×</button>
                      </div>
                      <div>
                        <p className="text-[12px] text-white">商品参考图已加载</p>
                        <p className="text-[10px]" style={{ color: '#64748B' }}>AI将以这张图为视觉基准生成视频</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 mb-3 pb-3" style={{ borderBottom: '1px solid #111111' }}>
                    {/* Upload product image - REAL */}
                    <input type="file" ref={videoImgFileRef} className="hidden" accept="image/*"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onload = (ev) => setUploadedImg(ev.target?.result as string); r.readAsDataURL(f); } }} />
                    <button onClick={() => videoImgFileRef.current?.click()}
                      className="flex items-center gap-1.5 transition-all"
                      style={{ color: uploadedImg ? '#FF6B35' : '#64748B' }}>
                      <Upload className="w-3.5 h-3.5" /><span className="text-[12px]">{uploadedImg ? '更换商品图' : '上传商品图'}</span>
                    </button>

                    <div className="w-px h-3 mx-2" style={{ background: '#222222' }} />

                    {/* Reference script dropdown */}
                    <div className="relative">
                      <button onClick={() => setRefScriptOpen((p) => !p)}
                        className="flex items-center gap-1.5 transition-all" style={{ color: refScriptOpen ? '#FF6B35' : '#64748B' }}>
                        <FileText className="w-3.5 h-3.5" /><span className="text-[12px]">参考脚本</span>
                      </button>
                      {refScriptOpen && (
                        <div className="ref-script-dropdown absolute top-full left-0 mt-2 z-50 py-2" style={{ background: '#111111', border: '1px solid #222222', borderRadius: '12px', minWidth: '320px', boxShadow: '0 8px 32px rgba(0,0,0,0.6)' }}>
                          <div className="flex items-center justify-between px-3 pb-2" style={{ borderBottom: '1px solid #222222' }}>
                            <span className="text-[10px]" style={{ color: '#374151' }}>选择脚本模板</span>
                            <div className="flex items-center gap-2">
                              {storeScriptTemplates.length > 0 && <span className="text-[9px]" style={{ color: '#64748B' }}>{storeScriptTemplates.length} 个</span>}
                              <button onClick={() => setRefScriptOpen(false)} className="p-0.5" style={{ color: '#64748B' }}><X className="w-3 h-3" /></button>
                            </div>
                          </div>
                          {storeScriptTemplates.length === 0 ? (
                            <div className="px-3 py-4 text-center">
                              <p className="text-[11px] mb-2" style={{ color: '#64748B' }}>暂无保存的脚本模板</p>
                              <button onClick={() => { const t = heroInput.trim(); if (t) { addScriptTemplate(t); setRefScriptOpen(false); } else alert('请先输入内容再保存'); }} className="text-[10px] px-2 py-1" style={{ borderRadius: '4px', background: 'rgba(249,115,22,0.08)', color: '#F97316' }}>将当前内容存为模板</button>
                            </div>
                          ) : (
                            storeScriptTemplates.map((s, i) => (
                              <button key={i} onClick={() => { setHeroInput(s); setRefScriptOpen(false); }}
                                className="w-full text-left px-3 py-2.5 text-[11px] leading-relaxed transition-colors whitespace-pre-line"
                                style={{ color: '#A0AEC0' }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,107,53,0.05)'; e.currentTarget.style.color = '#FFFFFF'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#A0AEC0'; }}>
                                {s.slice(0, 40)}...
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <textarea value={heroInput} onChange={(e) => setHeroInput(e.target.value)}
                    placeholder="描述你想要的视频内容，比如：一个15秒的防晒喷雾电商展示视频，夏天海滩场景..."
                    className="w-full h-24 bg-transparent resize-none outline-none text-[15px] leading-relaxed scrollbar-none"
                    style={{ color: '#FFFFFF' }} />
                </div>
                <div className="absolute right-5 bottom-5 flex items-center gap-2">
                  {/* Preview results button */}
                  <button onClick={checkGenerationResults} disabled={checkingPreview}
                    className="w-10 h-10 flex items-center justify-center transition-all hover:scale-105"
                    style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222', opacity: checkingPreview ? 0.5 : 1 }}
                    title="查看 ComfyUI 生成结果">
                    {checkingPreview ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#FF6B35' }} /> : <Eye className="w-4 h-4" style={{ color: '#FF6B35' }} />}
                  </button>
                  <button onClick={async () => {
                    const host = 'http://127.0.0.1:8188';
                    try {
                      const prompt: Record<string, any> = {};
                      if (currentWorkflow) {
                        currentWorkflow.nodes.forEach((node, idx) => {
                          const inputs: Record<string, any> = {};
                          node.params.forEach((p) => { inputs[p.key] = p.value; });
                          if (node.name === 'CLIP Text Encode' && inputs.text !== undefined) inputs.text = heroInput || inputs.text;
                          prompt[String(idx)] = { inputs, class_type: node.name, _meta: { title: node.name } };
                        });
                      }
                      const res = await fetch(`${host}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, client_id: 've-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) }) });
                      if (!res.ok) throw new Error(`HTTP ${res.status}`);
                      const data = await res.json();
                      alert(`✅ 已提交到 ComfyUI\n\n任务ID: ${data.prompt_id}\n工作流: ${currentWorkflow?.name || '默认'}\n\nComfyUI 正在渲染，完成后点击 👁 按钮查看结果。`);
                    } catch (err: any) {
                      alert(`❌ 提交失败: ${err.message}\n\n请检查:\n1. ComfyUI 是否已启动\n2. 地址 ${host} 是否正确`);
                    }
                  }}
                    className="w-10 h-10 flex items-center justify-center transition-all hover:scale-105"
                    style={{ borderRadius: '14px', background: 'linear-gradient(135deg, #FF6B35, #C41E3A)', boxShadow: '0 0 20px rgba(255,107,53,0.4)' }}>
                    <Sparkles className="w-5 h-5 text-white" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4" style={{ color: '#FF6B35' }} />
                <span className="text-[14px] font-semibold" style={{ color: '#FFFFFF' }}>热门 Skills</span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-3 scrollbar-none">
                {skills.map((s) => (
                  <button key={s.name} onClick={() => applySkill(s.name)}
                    className="flex-shrink-0 flex items-center gap-3 px-5 py-3.5 text-left transition-all duration-200 cursor-pointer"
                    style={{ borderRadius: '16px', background: skillTemplates[s.name] && heroInput.includes(skillTemplates[s.name].slice(0, 10)) ? 'rgba(255,107,53,0.08)' : '#000000', border: `1px solid ${skillTemplates[s.name] && heroInput.includes(skillTemplates[s.name].slice(0, 10)) ? 'rgba(255,107,53,0.25)' : '#222222'}` }}
                    onMouseEnter={(e) => { if (!heroInput.includes(skillTemplates[s.name]?.slice(0, 10) || '')) { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.background = GLOW_BORDER; e.currentTarget.style.boxShadow = GLOW_SHADOW; }}}
                    onMouseLeave={(e) => { if (!heroInput.includes(skillTemplates[s.name]?.slice(0, 10) || '')) { e.currentTarget.style.borderColor = '#222222'; e.currentTarget.style.background = '#000000'; e.currentTarget.style.boxShadow = 'none'; }}}>
                    <span className="w-8 h-8 flex items-center justify-center text-[12px] font-bold shrink-0"
                      style={{ borderRadius: '10px', background: 'rgba(255,107,53,0.1)', color: '#FF6B35' }}>{s.icon}</span>
                    <div>
                      <div className="text-[13px]" style={{ color: '#FFFFFF' }}>{s.name}</div>
                      <div className="text-[11px]" style={{ color: '#64748B' }}>{s.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="px-10 pb-10">
              <div className="flex items-center gap-3 mb-5">
                <span className="text-[14px] font-semibold" style={{ color: '#FFFFFF' }}>Vision TV</span>
                <span className="text-[12px]" style={{ color: '#64748B' }}>最近生成的视频</span>
              </div>
              {generatedVideos.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <div className="w-12 h-12 flex items-center justify-center mb-4" style={{ borderRadius: '14px', background: 'rgba(255,107,53,0.06)', border: '1px solid rgba(255,107,53,0.1)' }}>
                    <Play className="w-6 h-6" style={{ color: '#FF6B35' }} />
                  </div>
                  <p className="text-[14px] font-medium text-white mb-1">暂无生成视频</p>
                  <p className="text-[12px] text-center max-w-sm" style={{ color: '#64748B' }}>在上方配置参数并点击生成，你的视频将出现在这里</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-4">
                  {generatedVideos.map((v) => (
                    <div key={v.id} className="overflow-hidden cursor-pointer group transition-all duration-200"
                      style={{ borderRadius: '16px', background: '#000000', border: '1px solid #222222' }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.background = GLOW_BORDER; e.currentTarget.style.boxShadow = GLOW_SHADOW; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#222222'; e.currentTarget.style.background = '#000000'; e.currentTarget.style.boxShadow = 'none'; }}>
                      <div className="aspect-video relative overflow-hidden" style={{ borderRadius: '16px 16px 0 0' }}>
                        {v.thumbnail ? (
                          <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center" style={{ background: '#0A0A0A' }}>
                            <Play className="w-8 h-8" style={{ color: '#222222' }} />
                          </div>
                        )}
                        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)' }} />
                        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-2 py-1" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', borderRadius: '6px' }}>
                          <Clock className="w-3 h-3" style={{ color: '#A0AEC0' }} /><span className="text-[10px]" style={{ color: '#A0AEC0' }}>{v.duration}</span>
                        </div>
                      </div>
                      <div className="p-4">
                        <h3 className="text-[13px] truncate" style={{ color: '#FFFFFF' }}>{v.title}</h3>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-[11px] px-2 py-0.5" style={{ borderRadius: '4px', background: 'rgba(255,107,53,0.12)', color: '#FF6B35' }}>{v.tag}</span>
                          <span className="text-[11px]" style={{ color: '#64748B' }}>{v.created}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ComfyUI Generation Preview */}
            {genPreviewUrls.length > 0 && (
              <div className="px-10 pb-10">
                <div className="flex items-center gap-3 mb-5">
                  <Eye className="w-4 h-4" style={{ color: '#FF6B35' }} />
                  <span className="text-[14px] font-semibold" style={{ color: '#FFFFFF' }}>ComfyUI 生成结果</span>
                  <span className="text-[12px]" style={{ color: '#64748B' }}>{genPreviewUrls.length} 个文件</span>
                  <button onClick={() => setGenPreviewUrls([])} className="ml-auto text-[11px] px-2 py-1" style={{ borderRadius: '6px', background: '#111111', color: '#64748B' }}>清除</button>
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {genPreviewUrls.map((url, i) => (
                    <div key={i} className="overflow-hidden group" style={{ borderRadius: '12px', border: '1px solid #222222', background: '#0A0A0A' }}>
                      <img src={url} alt={`生成结果 ${i + 1}`} className="w-full aspect-square object-cover group-hover:scale-105 transition-transform duration-500" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========== IMAGE MODE ========== */}
        {studioMode === 'image' && (
          <div className="flex-1 flex min-w-0 overflow-hidden">
            {/* Central Work Area */}
            <div className="flex-1 flex flex-col items-center overflow-y-auto scrollbar-none py-6 px-6">

              {/* Big Preview Area */}
              <div className="shrink-0" style={{ width: 600, height: 400, borderRadius: '16px', background: '#0A0A0A', border: '1px solid #222222', overflow: 'hidden', position: 'relative' }}>
                {imageSubMode === 'image-gen' ? (
                  uploadedImg ? (
                    <img src={uploadedImg} className="w-full h-full object-contain" style={{ background: '#050505' }} />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center">
                      <div className="w-14 h-14 flex items-center justify-center mb-3" style={{ borderRadius: '14px', background: 'rgba(255,107,53,0.08)' }}>
                        <ImageIcon className="w-6 h-6" style={{ color: '#FF6B35' }} />
                      </div>
                      <p className="text-[13px]" style={{ color: '#64748B' }}>图片预览区</p>
                      <p className="text-[11px] mt-1" style={{ color: '#374151' }}>{imgSizes.find((s) => s.label === imgSize)?.w}×{imgSizes.find((s) => s.label === imgSize)?.h} · {qualityLevels.find((q) => q.id === quality)?.label}</p>
                    </div>
                  )
                ) : (
                  <div className="w-full h-full relative flex items-center justify-center" style={{ backgroundColor: bgColor3d }}>
                    <style>{`@keyframes spin3d { from { transform: rotateX(-15deg) rotateY(0deg); } to { transform: rotateX(-15deg) rotateY(360deg); } }`}</style>
                    {showGrid && (
                      <div className="absolute inset-x-0 bottom-0 h-1/2 opacity-10 pointer-events-none"
                        style={{ backgroundImage: `linear-gradient(rgba(255,107,53,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(255,107,53,0.1) 1px, transparent 1px)`, backgroundSize: '40px 40px', transform: 'perspective(400px) rotateX(60deg)', transformOrigin: 'center bottom' }} />
                    )}
                    <CSS3DShape shape={shape3d} color={color3d} wireframe={wireframe} />
                    <div className="absolute top-4 left-4 px-3.5 py-2" style={{ background: 'rgba(10,10,10,0.7)', backdropFilter: 'blur(12px)', borderRadius: '14px', border: '1px solid #222222' }}>
                      <p className="text-[10px]" style={{ color: '#64748B' }}>Vision 3D Studio</p>
                      <p className="text-[12px] text-white">{primitives.find((p) => p.id === shape3d)?.name} · CSS 3D</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Parameter Panel - max-width 600px */}
              <div className="w-full shrink-0" style={{ maxWidth: 600, marginTop: '16px' }}>

                {/* Sub-toggle: Image Gen / 3D Gen */}
                <div className="flex overflow-hidden mb-4" style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222' }}>
                  <button onClick={() => setImageSubMode('image-gen')} className="flex-1 py-2 text-[12px] font-medium transition-all"
                    style={{ background: imageSubMode === 'image-gen' ? 'rgba(255,107,53,0.1)' : 'transparent', color: imageSubMode === 'image-gen' ? '#FF6B35' : '#64748B' }}>图片生成</button>
                  <button onClick={() => setImageSubMode('3d-gen')} className="flex-1 py-2 text-[12px] font-medium transition-all"
                    style={{ background: imageSubMode === '3d-gen' ? 'rgba(255,107,53,0.1)' : 'transparent', color: imageSubMode === '3d-gen' ? '#FF6B35' : '#64748B' }}>3D生成</button>
                </div>

                {imageSubMode === 'image-gen' ? (
                  <div className="space-y-4">
                    {/* Row: Workflow select + Upload image */}
                    <div className="flex gap-3">
                      {/* Workflow / 商品套图 */}
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 mb-2">
                          <FolderOpen className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>商品套图</span>
                        </div>
                        <select value={currentWorkflow?.id || ''} onChange={(e) => { const wf = workflows.find((w: ComfyWorkflow) => w.id === e.target.value); if (wf) setCurrentWorkflow(wf); }}
                          className="w-full text-[12px] px-3 py-2.5 outline-none cursor-pointer"
                          style={{ background: '#0A0A0A', border: '1px solid #222222', color: '#A0AEC0', borderRadius: '8px' }}>
                          {imgWfs.map((w: ComfyWorkflow) => <option key={w.id} value={w.id} style={{ background: '#0A0A0A' }}>{w.name}</option>)}
                        </select>
                      </div>

                      {/* Upload product image */}
                      <div style={{ width: 180 }}>
                        <div className="flex items-center gap-1.5 mb-2">
                          <ImagePlus className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>加载商品图</span>
                          {uploadedImg && <span className="text-[9px] ml-auto" style={{ color: '#22c55e' }}>已上传</span>}
                        </div>
                        <input type="file" ref={fileInputRef} className="hidden" accept="image/*"
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImgFile(f); }} />
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full flex flex-col items-center justify-center cursor-pointer transition-all"
                          style={{
                            height: 40,
                            borderRadius: '8px',
                            border: uploadedImg ? '1px solid rgba(255,107,53,0.3)' : '1px dashed #374151',
                            background: uploadedImg ? 'rgba(255,107,53,0.05)' : '#0A0A0A',
                          }}>
                          {uploadedImg ? (
                            <div className="flex items-center gap-2">
                              <img src={uploadedImg} className="w-6 h-6 object-cover" style={{ borderRadius: '4px' }} />
                              <span className="text-[10px]" style={{ color: '#FF6B35' }}>点击更换</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" style={{ color: '#64748B' }} />
                              <span className="text-[10px]" style={{ color: '#64748B' }}>点击上传</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Pending prompt notification */}
                    {pendingPrompt && (
                      <div className="p-3 flex items-center justify-between" style={{ borderRadius: '8px', background: 'rgba(255,107,53,0.05)', border: '1px solid rgba(255,107,53,0.15)' }}>
                        <div>
                          <p className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>收到来自提示词生成的提示词</p>
                          <p className="text-[10px] truncate" style={{ color: '#A0AEC0', maxWidth: 320 }}>{pendingPrompt.positive.slice(0, 50)}...</p>
                        </div>
                        <div className="flex gap-1.5">
                          <button onClick={() => { setHeroImg(pendingPrompt.positive); setPos(pendingPrompt.positive); setNeg(pendingPrompt.negative); setPendingPrompt(null); }}
                            className="px-2.5 py-1.5 text-[10px]" style={{ borderRadius: '6px', background: '#FF6B35', color: '#FFFFFF' }}>应用</button>
                          <button onClick={() => setPendingPrompt(null)}
                            className="px-2.5 py-1.5 text-[10px]" style={{ borderRadius: '6px', background: '#111111', color: '#64748B' }}>忽略</button>
                        </div>
                      </div>
                    )}

                    {/* Agent Description */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-2">
                        <Bot className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                        <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>Agent 描述</span>
                        <span className="text-[10px] ml-auto" style={{ color: '#374151' }}>{heroImg.length} 字</span>
                      </div>
                      <textarea value={heroImg} onChange={(e) => setHeroImg(e.target.value)}
                        placeholder="描述你想要的图片效果，比如：一张高端化妆品的产品展示图，白色大理石背景，柔和的自然光..."
                        className="w-full h-20 p-3 text-[12px] resize-none outline-none scrollbar-none leading-relaxed"
                        style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#FFFFFF' }} />
                    </div>

                    {/* Row: Positive + Negative Prompt */}
                    <div className="flex gap-3">
                      {/* Positive Prompt */}
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Wand2 className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>正向提示词</span>
                          <span className="text-[10px] ml-auto" style={{ color: '#374151' }}>{pos.length} 字</span>
                        </div>
                        <textarea value={pos} onChange={(e) => setPos(e.target.value)}
                          placeholder="画面细节，如：studio lighting, soft shadows, luxury brand..."
                          className="w-full h-20 p-3 text-[12px] resize-none outline-none scrollbar-none leading-relaxed"
                          style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#FFFFFF' }} />
                      </div>

                      {/* Negative Prompt */}
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 mb-2">
                          <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>反向提示词</span>
                          <span className="text-[10px] ml-auto" style={{ color: '#374151' }}>{neg.length} 字</span>
                        </div>
                        <textarea value={neg} onChange={(e) => setNeg(e.target.value)}
                          placeholder="不想要的元素，如：blurry, low quality, watermark..."
                          className="w-full h-20 p-3 text-[12px] resize-none outline-none scrollbar-none leading-relaxed"
                          style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#A0AEC0' }} />
                      </div>
                    </div>

                    {/* Row: Image Size + Quality + Style + Background */}
                    <div className="flex gap-3">
                      {/* Image Size */}
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Monitor className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>尺寸</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {imgSizes.map((s) => (
                            <button key={s.label} onClick={() => setImgSize(s.label)}
                              className="text-left px-2 py-1.5 transition-all"
                              style={{
                                borderRadius: '8px',
                                background: imgSize === s.label ? 'rgba(255,107,53,0.08)' : '#0A0A0A',
                                border: `1px solid ${imgSize === s.label ? 'rgba(255,107,53,0.2)' : '#222222'}`,
                              }}>
                              <div className="text-[10px] font-medium" style={{ color: imgSize === s.label ? '#FF6B35' : '#FFFFFF' }}>{s.label}</div>
                              <div className="text-[9px]" style={{ color: '#64748B' }}>{s.w}×{s.h}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Quality */}
                      <div style={{ width: 140 }}>
                        <div className="flex items-center gap-1.5 mb-2">
                          <Aperture className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>画质</span>
                        </div>
                        <div className="space-y-1">
                          {qualityLevels.map((q) => (
                            <button key={q.id} onClick={() => setQuality(q.id)}
                              className="w-full flex items-center justify-between px-2 py-1 transition-all"
                              style={{
                                borderRadius: '8px',
                                background: quality === q.id ? 'rgba(255,107,53,0.08)' : '#0A0A0A',
                                border: `1px solid ${quality === q.id ? 'rgba(255,107,53,0.2)' : '#222222'}`,
                              }}>
                              <span className="text-[10px]" style={{ color: quality === q.id ? '#FF6B35' : '#FFFFFF' }}>{q.label}</span>
                              <span className="text-[9px]" style={{ color: '#64748B' }}>{q.steps}步</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Style + BG */}
                      <div style={{ width: 140 }}>
                        <div className="flex items-center gap-1.5 mb-2">
                          <Palette className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>风格</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 mb-3">
                          {genStyles.map((s) => (
                            <button key={s.id} onClick={() => setGenStyle(s.id)}
                              className="py-1 transition-all"
                              style={{
                                borderRadius: '8px',
                                background: genStyle === s.id ? 'rgba(255,107,53,0.08)' : '#0A0A0A',
                                border: `1px solid ${genStyle === s.id ? 'rgba(255,107,53,0.2)' : '#222222'}`,
                              }}>
                              <div className="text-[10px]" style={{ color: genStyle === s.id ? '#FF6B35' : '#FFFFFF' }}>{s.label}</div>
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 mb-2">
                          <Sun className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                          <span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}>背景</span>
                        </div>
                        <div className="flex gap-1">
                          {bgOptions.map((b) => (
                            <button key={b.id} onClick={() => setBgType(b.id)}
                              className="flex-1 py-1 transition-all"
                              style={{
                                borderRadius: '8px',
                                background: bgType === b.id ? 'rgba(255,107,53,0.08)' : '#0A0A0A',
                                border: `1px solid ${bgType === b.id ? 'rgba(255,107,53,0.2)' : '#222222'}`,
                              }}>
                              <div className="text-[9px]" style={{ color: bgType === b.id ? '#FF6B35' : '#FFFFFF' }}>{b.label}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Image Count + Generate + Preview */}
                    <div className="flex items-center gap-4 pt-2" style={{ borderTop: '1px solid #111111' }}>
                      <div className="flex items-center gap-2">
                        <Hash className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                        <span className="text-[11px]" style={{ color: '#FF6B35' }}>{imgCount} 张</span>
                        <input type="range" min={1} max={8} step={1} value={imgCount}
                          onChange={(e) => setImgCount(Number(e.target.value))}
                          className="w-20 h-[3px] ml-1" style={{ accentColor: '#FF6B35' }} />
                      </div>

                      <button onClick={checkGenerationResults} disabled={checkingPreview}
                        className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-[12px] font-medium transition-all hover:opacity-90"
                        style={{ borderRadius: '10px', background: '#111111', color: '#FF6B35', border: '1px solid #222222' }}
                        title="查看 ComfyUI 生成结果">
                        {checkingPreview ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                        结果
                      </button>

                      <button onClick={async () => {
                        const host = 'http://127.0.0.1:8188';
                        try {
                          const prompt: Record<string, any> = {};
                          if (currentWorkflow) {
                            currentWorkflow.nodes.forEach((node, idx) => {
                              const inputs: Record<string, any> = {};
                              node.params.forEach((p) => { inputs[p.key] = p.value; });
                              if (node.name === 'CLIP Text Encode' && inputs.text !== undefined) inputs.text = pos || heroImg || inputs.text;
                              prompt[String(idx)] = { inputs, class_type: node.name, _meta: { title: node.name } };
                            });
                          }
                          const res = await fetch(`${host}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, client_id: 've-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) }) });
                          if (!res.ok) throw new Error(`HTTP ${res.status}`);
                          const data = await res.json();
                          alert(`✅ 已提交到 ComfyUI\n\n任务ID: ${data.prompt_id}\n生成 ${imgCount} 张图片\n\nComfyUI 正在渲染，完成后点击「结果」按钮查看。`);
                        } catch (err: any) {
                          alert(`❌ 提交失败: ${err.message}\n\n请检查 ComfyUI 是否已启动 (python main.py)`);
                        }
                      }}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[13px] font-medium transition-all hover:opacity-90"
                        style={{ borderRadius: '10px', background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF', boxShadow: '0 0 20px rgba(255,107,53,0.3)' }}>
                        <Sparkles className="w-4 h-4" />生成 {imgCount} 张图片
                      </button>
                    </div>
                  </div>
                ) : (
                  /* 3D Gen Mode Parameters */
                  <div className="space-y-4">
                    {/* Shapes */}
                    <div>
                      <h3 className="text-[10px] uppercase tracking-wider mb-3" style={{ color: '#374151' }}>基础形状</h3>
                      <div className="grid grid-cols-3 gap-2">
                        {primitives.map((p) => {
                          const Icon = p.icon;
                          return (
                            <button key={p.id} onClick={() => setShape3d(p.id)} className="flex flex-col items-center gap-1 py-2.5 transition-all"
                              style={{ borderRadius: '8px', background: shape3d === p.id ? 'rgba(255,107,53,0.08)' : '#0A0A0A', border: `1px solid ${shape3d === p.id ? 'rgba(255,107,53,0.25)' : '#222222'}`, color: shape3d === p.id ? '#FF6B35' : '#64748B' }}>
                              <Icon className="w-4 h-4" /><span className="text-[10px]">{p.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Colors */}
                    <div>
                      <h3 className="text-[10px] uppercase tracking-wider mb-3" style={{ color: '#374151' }}>材质颜色</h3>
                      <div className="flex gap-2 flex-wrap">
                        {colors3d.map((c) => (
                          <button key={c} onClick={() => setColor3d(c)} className="w-7 h-7 rounded-full transition-all"
                            style={{ backgroundColor: c, border: `2px solid ${color3d === c ? '#FFFFFF' : 'transparent'}`, boxShadow: color3d === c ? `0 0 10px ${c}80` : 'none', transform: color3d === c ? 'scale(1.15)' : 'scale(1)' }} />
                        ))}
                      </div>
                    </div>

                    {/* Toggles */}
                    <div className="flex gap-3">
                      {[
                        { label: '线框模式', value: wireframe, set: setWireframe, icon: Layers },
                        { label: '网格地面', value: showGrid, set: setShowGrid, icon: Grid3X3 },
                      ].map((t) => {
                        const Icon = t.icon;
                        return (
                          <button key={t.label} onClick={() => t.set(!t.value)} className="flex-1 flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-all"
                            style={{ borderRadius: '8px', background: t.value ? 'rgba(255,107,53,0.05)' : '#0A0A0A', border: `1px solid ${t.value ? 'rgba(255,107,53,0.15)' : '#222222'}`, color: t.value ? '#FF6B35' : '#64748B' }}>
                            <Icon className="w-4 h-4" /><span>{t.label}</span>
                            <div className="ml-auto w-7 h-4 rounded-full relative transition-all" style={{ background: t.value ? '#FF6B35' : '#64748B40' }}>
                              <div className="absolute top-0.5 w-3 h-3 rounded-full transition-all" style={{ left: t.value ? '14px' : '2px', background: '#FFFFFF' }} />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Tripo API Key */}
                    <div>
                      <h3 className="text-[10px] uppercase tracking-wider mb-3" style={{ color: '#374151' }}>Tripo API 密钥</h3>
                      <input
                        type="password"
                        value={tripoApiKey}
                        onChange={(e) => setTripoApiKey(e.target.value)}
                        placeholder="sk-..."
                        className="w-full px-3 py-2 text-[11px] outline-none"
                        style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#FFFFFF' }}
                      />
                    </div>

                    {/* Tripo Prompt */}
                    <div>
                      <h3 className="text-[10px] uppercase tracking-wider mb-3" style={{ color: '#374151' }}>描述 / 提示词</h3>
                      <textarea
                        value={tripoPrompt}
                        onChange={(e) => setTripoPrompt(e.target.value)}
                        placeholder="描述你想生成的3D模型，如：a cute robot character..."
                        className="w-full h-16 p-3 text-[11px] resize-none outline-none leading-relaxed"
                        style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#FFFFFF' }}
                      />
                      {uploadedImg && (
                        <p className="text-[10px] mt-1" style={{ color: '#22c55e' }}>✓ 将使用已上传的图片作为参考</p>
                      )}
                    </div>

                    {/* Status */}
                    {tripoStatus !== 'idle' && (
                      <div className="p-3" style={{ borderRadius: '8px', background: tripoStatus === 'done' ? 'rgba(34,197,94,0.05)' : tripoStatus === 'error' ? 'rgba(239,68,68,0.05)' : 'rgba(255,107,53,0.05)', border: `1px solid ${tripoStatus === 'done' ? 'rgba(34,197,94,0.2)' : tripoStatus === 'error' ? 'rgba(239,68,68,0.2)' : 'rgba(255,107,53,0.15)'}` }}>
                        <div className="flex items-center gap-2">
                          {tripoStatus === 'generating' && <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: '#FF6B35' }} />}
                          {tripoStatus === 'done' && <CheckCircle className="w-3.5 h-3.5" style={{ color: '#22c55e' }} />}
                          {tripoStatus === 'error' && <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#ef4444' }} />}
                          <span className="text-[11px]" style={{ color: tripoStatus === 'done' ? '#22c55e' : tripoStatus === 'error' ? '#ef4444' : '#FF6B35' }}>
                            {tripoStatus === 'generating' ? `生成中... ${tripoTaskId ? '(任务: ' + tripoTaskId.slice(0, 8) + '...)' : ''}` : tripoStatus === 'done' ? '生成完成！' : '生成失败'}
                          </span>
                        </div>
                        {tripoResultUrl && (
                          <a href={tripoResultUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] mt-1 block" style={{ color: '#3B82F6' }}>查看模型 →</a>
                        )}
                      </div>
                    )}

                    <button onClick={handleTripoGenerate} disabled={tripoStatus === 'generating'}
                      className="w-full flex items-center justify-center gap-2 py-2.5 text-[13px] font-medium transition-all hover:opacity-90"
                      style={{ borderRadius: '10px', background: tripoStatus === 'generating' ? 'rgba(255,255,255,0.05)' : 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF', boxShadow: tripoStatus === 'generating' ? 'none' : '0 0 20px rgba(255,107,53,0.3)', opacity: tripoStatus === 'generating' ? 0.6 : 1 }}>
                      {tripoStatus === 'generating' ? <><Loader2 className="w-4 h-4 animate-spin" />生成中...</> : <><Sparkles className="w-4 h-4" />Tripo 3D 生成</>}
                    </button>
                  </div>
                )}
              </div>
            </div>

          </div>
        )}
      </div>

      {/* ===== RIGHT: Shared 320px Agent Chat + WorkflowPanel ===== */}
      <div className="w-[320px] shrink-0 flex flex-col" style={{ background: '#000000', borderLeft: '1px solid #222222' }}>
        <div className="flex flex-col h-full m-3"
          style={{ border: '1px solid transparent', background: GLOW_BORDER, boxShadow: GLOW_SHADOW, borderRadius: '20px', overflow: 'hidden' }}>

          {/* Agent Header */}
          <div className="shrink-0 px-4 py-3 flex items-center gap-3" style={{ borderBottom: '1px solid #111111' }}>
            <div className="w-8 h-8 flex items-center justify-center shrink-0"
              style={{ borderRadius: '12px', background: 'rgba(255,107,53,0.1)', border: '1px solid rgba(255,107,53,0.2)' }}>
              <Bot className="w-4 h-4" style={{ color: '#FF6B35' }} />
            </div>
            <div>
              <h3 className="text-[12px] font-semibold" style={{ color: '#FFFFFF' }}>{agentName}</h3>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#22c55e', boxShadow: '0 0 4px #22c55e' }} />
                <span className="text-[10px]" style={{ color: '#22c55e' }}>实时</span>
              </div>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="h-[180px] shrink-0 overflow-y-auto p-3 space-y-2.5 scrollbar-none">
            {msgs.map((m) => (
              <div key={m.id} className={`flex gap-2 ${m.role === 'user' && 'flex-row-reverse'}`}>
                {m.role === 'agent' ? (
                  <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold"
                    style={{ background: 'rgba(255,107,53,0.1)', color: '#FF6B35' }}>D</div>
                ) : (
                  <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold"
                    style={{ background: '#222222', color: '#FF6B35' }}>U</div>
                )}
                <div className="max-w-[78%] px-3 py-2 text-[11px] leading-relaxed"
                  style={{
                    borderRadius: '12px',
                    background: m.role === 'agent' ? '#0A0A0A' : 'rgba(255,107,53,0.06)',
                    border: `1px solid ${m.role === 'agent' ? '#222222' : 'rgba(255,107,53,0.15)'}`,
                    color: m.role === 'agent' ? '#A0AEC0' : '#FF6B35',
                  }}>{m.content}</div>
              </div>
            ))}
          </div>

          {/* Chat Input */}
          <div className="shrink-0 px-3 pb-3 pt-1" style={{ borderBottom: '1px solid #111111' }}>
            <div className="flex gap-2">
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleChat()}
                placeholder={studioMode === 'video' ? '描述视频创意...' : imageSubMode === 'image-gen' ? '描述图片效果...' : '描述3D模型...'}
                className="flex-1 px-3 py-2 text-[11px] outline-none"
                style={{ background: '#0A0A0A', border: '1px solid #222222', borderRadius: '10px', color: '#FFFFFF' }} />
              <button onClick={handleChat} disabled={!input.trim()}
                className="px-3 py-2 flex items-center justify-center shrink-0 transition-all"
                style={{
                  borderRadius: '10px',
                  background: !input.trim() ? '#222222' : 'linear-gradient(135deg, #FF6B35, #C41E3A)',
                  opacity: !input.trim() ? 0.5 : 1,
                }}>
                <Send className="w-3.5 h-3.5" style={{ color: !input.trim() ? '#64748B' : '#FFFFFF' }} />
              </button>
            </div>
          </div>

          {/* WorkflowPanel */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <WorkflowPanel workflow={currentWorkflow} mode={studioMode === 'video' ? 'video' : imageSubMode === 'image-gen' ? 'image' : '3d'} referenceImage={uploadedImg} />
          </div>
        </div>
      </div>
    </div>
  );
}
