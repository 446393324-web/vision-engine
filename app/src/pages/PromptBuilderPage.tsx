import { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Copy, Send, Bot, Check, Bookmark, Wand2,
  Zap, Lightbulb, ArrowRight, Loader2,
  Layers, X, Star
} from 'lucide-react';
import { useAppStore } from '@/store';
import type { ApiModelConfig } from '@/store';
import { generatePrompt } from '@/services/veApi';

/* ===== Six Layers with Word Banks ===== */
interface LayerDef { id: string; name: string; icon: string; desc: string; wordBank: string[]; }

const layerDefs: LayerDef[] = [
  { id: 'subject', name: '主体', icon: '👤', desc: '画面核心对象', wordBank: ['premium wireless earbuds, matte black finish', 'young Asian woman, long black hair, elegant', 'luxury red lipstick, gold packaging', 'sleek smartwatch, rose gold case', 'high-end face cream, glass jar', 'designer handbag, leather texture'] },
  { id: 'light', name: '光源', icon: '💡', desc: '照明方式与氛围', wordBank: ['softbox lighting from 45 degree angle', 'golden hour sunlight, warm glow', 'ring light, even face illumination', 'dramatic side light, strong shadows', 'natural window light, soft and diffused', 'neon backlight, cyberpunk vibe'] },
  { id: 'scene', name: '场景', icon: '🏞', desc: '环境背景设定', wordBank: ['minimalist white studio background', 'cozy living room with green plants', 'marble countertop, luxury setting', 'beach sunset, golden sand', 'modern office desk, clean aesthetic', 'bedroom with fairy lights, warm tone'] },
  { id: 'action', name: '动作', icon: '🎬', desc: '主体姿态动作', wordBank: ['product shot with soft reflection surface', 'holding product near face, smiling naturally', 'applying skincare, gentle motion', 'unboxing gesture, excited expression', 'wearing and showing from multiple angles', 'pouring liquid, dynamic splash'] },
  { id: 'expression', name: '表情', icon: '😊', desc: '人物情绪神态', wordBank: ['genuine happy smile, bright eyes', 'confident professional look', 'surprised and delighted reaction', 'calm and serene expression', 'playful wink, energetic vibe', 'satisfied after-use glow'] },
  { id: 'depth', name: '景深', icon: '📷', desc: '焦距与虚化', wordBank: ['shallow depth of field, creamy bokeh', 'sharp focus on product, blurred background', 'deep depth of field, everything in focus', 'macro shot, extreme detail visible', 'tilt-shift effect, miniature look', 'panoramic depth, wide angle view'] },
];

/* ===== Style Presets ===== */
const stylePresets = [
  { name: '电商产品', pos: 'product photography, clean background, studio lighting, 8k, commercial', neg: 'messy background, poor lighting, blurry' },
  { name: '美妆人像', pos: 'beauty portrait, flawless skin, soft lighting, editorial style', neg: 'skin blemishes, harsh shadows, overexposed' },
  { name: '生活场景', pos: 'lifestyle photography, natural setting, warm tones, candid', neg: 'staged look, cold colors, artificial' },
  { name: '科技产品', pos: 'tech product shot, dark background, neon accents, futuristic', neg: 'cluttered, dated design, low resolution' },
  { name: '食品美食', pos: 'food photography, appetizing, steam rising, natural light', neg: 'unappetizing, dry, poor composition' },
];

/* ===== Favorite items ===== */
const defaultFavorites = [
  { id: 'f1', name: '电商口红特写', tags: ['口红', '特写', '美妆'], prompt: 'close-up of red lipstick on marble, studio lighting, soft shadows, luxury brand, warm golden tones, shallow depth of field, 8k uhd' },
  { id: 'f2', name: '古风言情场景', tags: ['古风', '言情'], prompt: 'ancient Chinese palace, heroine in hanfu, romantic, cherry blossoms, golden hour, cinematic, fantasy, 4k' },
];

/* ===== Types ===== */
interface ChatMsg { id: string; role: 'user' | 'agent'; content: string; }

const GLOW_BORDER = 'linear-gradient(#000000, #000000) padding-box, linear-gradient(135deg, #FF6B35, #C41E3A) border-box';
const GLOW_SHADOW = '0 0 20px rgba(255,107,53,0.2), 0 0 40px rgba(196,30,58,0.15), inset 0 1px 0 rgba(255,255,255,0.05)';

/* Get first available LLM config from store */
function getLLMConfig(apiModels: ApiModelConfig[]) {
  if (apiModels.length === 0) return null;
  const m = apiModels[0];
  return { provider: m.providerId, apiKey: m.apiKey, baseUrl: m.baseUrl, model: m.modelName };
}

export default function PromptBuilderPage() {
  const { setPendingPrompt, setCurrentPage, apiModels } = useAppStore();

  /* Layer states */
  const [vals, setVals] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [pos, setPos] = useState('');
  const [neg, setNeg] = useState('');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [activePreset, setActivePreset] = useState('');
  const [optimizing, setOptimizing] = useState(false);
  const [optimized, setOptimized] = useState(false);

  /* Chat */
  const [chatInput, setChatInput] = useState('');
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([
    { id: 'c1', role: 'agent', content: '你好！我是提示词助手。\n\n我可以帮你：\n1. 从词库选择关键词填充六层结构\n2. 根据风格预设一键生成完整提示词\n3. 优化你的描述为专业AI绘图提示词\n\n描述你想要的画面，我来帮你拆分和优化。\n\n💡 在「设置 → API 模型管理」中配置 LLM 后，我将使用 AI 为你生成更专业的提示词。' },
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  /* Favorites */
  const [favorites] = useState(defaultFavorites);

  /* Computed */
  const combined = Object.values(vals).filter(Boolean).join(', ');
  const filled = Object.values(vals).filter(Boolean).length;
  const hasContent = filled > 0 || pos || combined;

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMsgs]);

  const update = (id: string, v: string) => setVals((p) => ({ ...p, [id]: v }));
  const toggleExpand = (id: string) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  const applyWord = (layerId: string, word: string) => {
    setVals((p) => ({ ...p, [layerId]: word }));
  };

  const applyPreset = (preset: typeof stylePresets[0]) => {
    setActivePreset(preset.name);
    setPos(preset.pos);
    setNeg(preset.neg);
    setVals({
      subject: layerDefs[0].wordBank[preset.name === '电商产品' ? 0 : preset.name === '美妆人像' ? 2 : 1],
      light: layerDefs[1].wordBank[preset.name === '科技产品' ? 5 : 0],
      scene: layerDefs[2].wordBank[preset.name === '生活场景' ? 1 : 0],
      action: layerDefs[3].wordBank[0],
      expression: layerDefs[4].wordBank[preset.name === '美妆人像' ? 0 : 1],
      depth: layerDefs[5].wordBank[0],
    });
  };

  const buildFromLayers = () => {
    if (combined) setPos(combined);
  };

  const clearAll = () => {
    setPos(''); setNeg(''); setVals({}); setActivePreset('');
  };

  const handleChat = async () => {
    const m = chatInput.trim(); if (!m) return;
    setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'user' as const, content: m }]);
    setChatInput('');
    setChatLoading(true);

    const llmCfg = getLLMConfig(apiModels);
    if (!llmCfg) {
      setChatLoading(false);
      setChatMsgs((p) => [...p, { id: (Date.now() + 1).toString(), role: 'agent' as const, content: `No LLM model configured.\n\nPlease add a model in Settings → API Model Management to get AI-powered prompt generation.\n\nIn the meantime, you can:\n1. Use the word banks on the left to build prompts manually\n2. Apply style presets from the dropdown above\n3. Fill in each of the six layers: Subject, Light, Scene, Action, Expression, Depth` }]);
      return;
    }

    // Real LLM call
    try {
      const result = await generatePrompt({ ...llmCfg, description: m });
      setChatLoading(false);
      const reply = result?.prompt || result?.reply || result?.content || '';
      if (reply) {
        // Try to extract the positive prompt and auto-fill
        const cleaned = reply.replace(/^(Positive Prompt:|Prompt:|正向提示词：|提示词：)\s*/i, '').trim();
        if (cleaned && cleaned.length > 10) {
          setPos(cleaned);
          setNeg('blurry, low quality, watermark, ugly, deformed');
        }
        setChatMsgs((p) => [...p, { id: (Date.now() + 1).toString(), role: 'agent' as const, content: `🤖 AI 生成提示词：\n\n${reply}\n\n${cleaned && cleaned.length > 10 ? '已自动填充到正向提示词编辑区！' : ''}` }]);
      } else {
        setChatMsgs((p) => [...p, { id: (Date.now() + 1).toString(), role: 'agent' as const, content: '抱歉，AI 未能生成提示词。请尝试用更详细的中文描述你想要的画面。' }]);
      }
    } catch (err: any) {
      setChatLoading(false);
      setChatMsgs((p) => [...p, { id: (Date.now() + 1).toString(), role: 'agent' as const, content: `⚠️ 调用失败：${err.message || '未知错误'}\n\n请检查：\n1. 后端服务是否已启动\n2. API 密钥是否正确` }]);
    }
  };

  const handleSave = () => { setSaved(true); setTimeout(() => setSaved(false), 2000); };

  const applyFavorite = (fav: typeof favorites[0]) => {
    setPos(fav.prompt);
    setNeg('blurry, low quality, watermark, ugly');
  };

  return (
    <div className="flex h-full" style={{ background: '#000000' }}>
      {/* ===== CENTER: Main Work Area ===== */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top Info Bar */}
        <div className="shrink-0 px-6 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #111111' }}>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4" style={{ color: '#FF6B35' }} />
              <span className="text-[13px] font-semibold" style={{ color: '#FF6B35' }}>六层提示词</span>
              <span className="text-[11px] px-2 py-0.5 font-medium"
                style={{ borderRadius: '10px', background: 'rgba(255,107,53,0.1)', color: '#FF6B35' }}>{filled}/6</span>
            </div>
            <div className="w-px h-4 mx-2" style={{ background: '#222222' }} />
            <div>
              <span className="text-[13px] font-semibold text-white">提示词工作台</span>
              <span className="text-[11px] ml-2" style={{ color: '#64748B' }}>共 {filled} 层已填写</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={clearAll}
              className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 transition-all"
              style={{ borderRadius: '8px', color: '#64748B', background: '#111111', border: '1px solid #222222' }}>
              <X className="w-3 h-3" />清空
            </button>
            <button onClick={handleSave}
              className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 transition-all"
              style={{ borderRadius: '8px', background: saved ? 'rgba(34,197,94,0.1)' : '#111111', color: saved ? '#22c55e' : '#FF6B35', border: `1px solid ${saved ? 'rgba(34,197,94,0.2)' : 'rgba(255,107,53,0.15)'}` }}>
              {saved ? <Check className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}{saved ? '已保存' : '收藏'}
            </button>
          </div>
        </div>

        {/* Style Presets */}
        <div className="shrink-0 px-6 py-3">
          <div className="flex gap-2">
            {stylePresets.map((p) => (
              <button key={p.name} onClick={() => applyPreset(p)}
                className="text-[12px] px-3 py-1.5 transition-all"
                style={{
                  borderRadius: '6px',
                  background: activePreset === p.name ? '#FF6B35' : '#111111',
                  color: activePreset === p.name ? '#FFFFFF' : '#64748B',
                  border: 'none',
                }}>
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Core Work Area */}
        <div className="flex-1 overflow-y-auto px-6 pb-4 scrollbar-none">
          {!hasContent ? (
            /* Empty State */
            <div className="h-full flex flex-col items-center justify-center">
              <div className="w-full max-w-2xl p-8 flex flex-col items-center"
                style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                <div className="w-12 h-12 flex items-center justify-center mb-4"
                  style={{ borderRadius: '14px', background: 'rgba(255,107,53,0.08)' }}>
                  <Sparkles className="w-6 h-6" style={{ color: '#FF6B35' }} />
                </div>
                <p className="text-[18px] font-medium text-white mb-1">从左侧开始构建提示词</p>
                <p className="text-[13px] text-center" style={{ color: '#64748B' }}>选择风格预设或逐层填写，AI助手会帮你优化</p>
                <div className="flex gap-2 mt-5">
                  {stylePresets.slice(0, 3).map((p) => (
                    <button key={p.name} onClick={() => applyPreset(p)}
                      className="text-[12px] px-4 py-2 transition-all"
                      style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,107,53,0.3)'; e.currentTarget.style.color = '#FF6B35'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#222222'; e.currentTarget.style.color = '#A0AEC0'; }}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Filled State - Six Layer Grid + Preview */
            <div className="space-y-4 max-w-4xl mx-auto">
              {/* Six Layer Cards Grid: 2 rows x 3 cols */}
              <div className="grid grid-cols-3 gap-3">
                {layerDefs.map((l) => {
                  const hasVal = !!vals[l.id];
                  const isExp = !!expanded[l.id];
                  return (
                    <div key={l.id} className="transition-all"
                      style={{
                        borderRadius: '12px',
                        background: '#111111',
                        border: `1px solid ${hasVal ? 'rgba(255,107,53,0.15)' : '#222222'}`,
                        overflow: 'hidden',
                      }}>
                      {/* Card Header */}
                      <button onClick={() => toggleExpand(l.id)}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-left">
                        <span className="text-[13px]">{l.icon}</span>
                        <span className="text-[12px] font-medium" style={{ color: hasVal ? '#FF6B35' : '#FFFFFF' }}>{l.name}</span>
                        <span className="text-[10px]" style={{ color: '#64748B' }}>{l.desc}</span>
                        {hasVal && <Check className="w-3 h-3 ml-auto shrink-0" style={{ color: '#22c55e' }} />}
                      </button>

                      {/* Input Area */}
                      <div className="px-3 pb-3">
                        <textarea
                          value={vals[l.id] || ''}
                          onChange={(e) => update(l.id, e.target.value)}
                          placeholder={`描述${l.name}...`}
                          className="w-full h-14 p-2.5 text-[11px] resize-none outline-none scrollbar-none leading-relaxed"
                          style={{ borderRadius: '8px', background: '#1A1A1A', border: '1px solid #222222', color: '#FFFFFF' }}
                        />

                        {/* Word Bank Tags */}
                        {isExp && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {l.wordBank.map((w, i) => (
                              <button key={i} onClick={() => applyWord(l.id, w)}
                                className="text-[9px] px-2 py-1 transition-all"
                                style={{
                                  borderRadius: '6px',
                                  background: vals[l.id] === w ? 'rgba(255,107,53,0.15)' : '#1A1A1A',
                                  color: vals[l.id] === w ? '#FF6B35' : '#A0AEC0',
                                  border: 'none',
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B35'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.color = vals[l.id] === w ? '#FF6B35' : '#A0AEC0'; }}>
                                {w.length > 25 ? w.slice(0, 25) + '...' : w}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Toggle expand hint */}
                        {!isExp && (
                          <button onClick={() => toggleExpand(l.id)}
                            className="flex items-center gap-1 mt-1 text-[9px] transition-all"
                            style={{ color: '#374151' }}
                            onMouseEnter={(e) => { e.currentTarget.style.color = '#64748B'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.color = '#374151'; }}>
                            <Lightbulb className="w-2.5 h-2.5" />词库联想
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Combined Prompt Preview */}
              <div className="p-4" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                {/* Positive */}
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ background: '#FF6B35' }} />
                      <span className="text-[12px] font-medium" style={{ color: '#FF6B35' }}>正向提示词</span>
                    </div>
                    <button onClick={() => { navigator.clipboard.writeText(pos || combined); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                      className="flex items-center gap-1 text-[10px] transition-all" style={{ color: copied ? '#22c55e' : '#64748B' }}>
                      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}{copied ? '已复制' : '复制'}
                    </button>
                  </div>
                  <textarea value={pos || combined} onChange={(e) => setPos(e.target.value)}
                    className="w-full h-16 p-3 text-[12px] resize-none outline-none leading-relaxed scrollbar-none"
                    style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#FFFFFF' }} />
                </div>

                {/* Negative */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-2 h-2 rounded-full" style={{ background: '#F97316' }} />
                    <span className="text-[12px] font-medium" style={{ color: '#F97316' }}>反向提示词</span>
                  </div>
                  <textarea value={neg} onChange={(e) => setNeg(e.target.value)}
                    placeholder="描述你不想要的元素..."
                    className="w-full h-12 p-3 text-[12px] resize-none outline-none leading-relaxed scrollbar-none"
                    style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }} />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button onClick={buildFromLayers}
                  className="flex items-center gap-2 px-5 py-2.5 text-[12px] font-medium transition-all"
                  style={{ borderRadius: '8px', background: '#111111', color: '#A0AEC0', border: '1px solid #222222' }}>
                  <Zap className="w-3.5 h-3.5" />组合到正向提示词
                </button>
                <button onClick={() => {
                  const promptText = pos || combined;
                  if (!promptText.trim()) { alert('请先生成提示词'); return; }
                  setPendingPrompt({ positive: promptText, negative: neg });
                  setCurrentPage('video-studio');
                }}
                  className="flex items-center gap-2 px-5 py-2.5 text-[12px] font-medium transition-all hover:opacity-90"
                  style={{ borderRadius: '8px', background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
                  <ArrowRight className="w-3.5 h-3.5" />发送到图片工作室
                </button>
                <button onClick={async () => {
                  const promptText = pos || combined;
                  if (!promptText.trim()) { alert('请先生成提示词'); return; }
                  const llmCfg = getLLMConfig(apiModels);
                  if (!llmCfg) { alert('请先配置 LLM 模型才能使用 AI 优化'); return; }
                  setOptimizing(true);
                  try {
                    const result = await generatePrompt({
                      provider: llmCfg.provider, apiKey: llmCfg.apiKey, baseUrl: llmCfg.baseUrl, model: llmCfg.model,
                      description: `Optimize this prompt for better quality. Original: ${promptText}\n\nReturn ONLY a JSON object with two fields:\n- "positive": enhanced positive prompt\n- "negative": enhanced negative prompt\n\nKeep the core subject unchanged but enhance technical quality keywords.`,
                    });
                    const content = result?.content || result?.reply || '';
                    try {
                      const parsed = JSON.parse(content);
                      if (parsed.positive) setPos(parsed.positive);
                      if (parsed.negative) setNeg(parsed.negative);
                    } catch {
                      // If not valid JSON, append quality keywords
                      setPos(promptText + ', masterpiece, best quality, highly detailed, professional photography, 8k uhd');
                      setNeg((prev) => prev ? prev + ', lowres, bad anatomy, worst quality' : 'lowres, bad anatomy, worst quality');
                    }
                    setOptimized(true); setTimeout(() => setOptimized(false), 3000);
                  } catch (err: any) {
                    alert(`AI optimization failed: ${err.message}`);
                  }
                  setOptimizing(false);
                }}
                  className="flex items-center gap-2 px-5 py-2.5 text-[12px] transition-all"
                  style={{ borderRadius: '8px', background: optimizing ? 'rgba(255,107,53,0.1)' : '#111111', border: `1px solid ${optimizing || optimized ? 'rgba(255,107,53,0.2)' : '#222222'}`, color: optimizing || optimized ? '#FF6B35' : '#A0AEC0' }}>
                  {optimizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : optimized ? <Check className="w-3.5 h-3.5" /> : <Wand2 className="w-3.5 h-3.5" />}
                  {optimizing ? '优化中...' : optimized ? '已优化' : 'AI优化'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===== RIGHT: 280px Panel ===== */}
      <div className="w-[280px] shrink-0 flex flex-col" style={{ background: '#000000', borderLeft: '1px solid #222222' }}>
        <div className="flex flex-col h-full m-3"
          style={{ border: '1px solid transparent', background: GLOW_BORDER, boxShadow: GLOW_SHADOW, borderRadius: '20px', overflow: 'hidden' }}>

          {/* Upper: Prompt Assistant Chat */}
          <div className="shrink-0 h-[55%] flex flex-col" style={{ borderBottom: '1px solid #111111' }}>
            {/* Header */}
            <div className="shrink-0 px-4 py-3 flex items-center gap-3" style={{ borderBottom: '1px solid #111111' }}>
              <div className="w-8 h-8 flex items-center justify-center shrink-0"
                style={{ borderRadius: '12px', background: 'rgba(255,107,53,0.1)', border: '1px solid rgba(255,107,53,0.2)' }}>
                <Bot className="w-4 h-4" style={{ color: '#FF6B35' }} />
              </div>
              <div>
                <h3 className="text-[12px] font-semibold text-white">提示词助手</h3>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#22c55e', boxShadow: '0 0 4px #22c55e' }} />
                  <span className="text-[10px]" style={{ color: '#22c55e' }}>实时协助</span>
                </div>
              </div>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-none min-h-0">
              {chatLoading && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold"
                    style={{ background: 'rgba(255,107,53,0.1)', color: '#FF6B35' }}>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  </div>
                  <div className="px-3 py-2 text-[11px]" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #222222', color: '#64748B' }}>
                    AI 思考中...
                  </div>
                </div>
              )}
              {chatMsgs.map((m) => (
                <div key={m.id} className={`flex gap-2 ${m.role === 'user' && 'flex-row-reverse'}`}>
                  {m.role === 'agent' ? (
                    <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold"
                      style={{ background: 'rgba(255,107,53,0.1)', color: '#FF6B35' }}>D</div>
                  ) : (
                    <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold"
                      style={{ background: '#222222', color: '#FF6B35' }}>U</div>
                  )}
                  <div className="max-w-[78%] px-3 py-2 text-[11px] leading-relaxed whitespace-pre-line"
                    style={{
                      borderRadius: '12px',
                      background: m.role === 'agent' ? '#0A0A0A' : 'rgba(255,107,53,0.06)',
                      border: `1px solid ${m.role === 'agent' ? '#222222' : 'rgba(255,107,53,0.15)'}`,
                      color: m.role === 'agent' ? '#A0AEC0' : '#FF6B35',
                    }}>{m.content}</div>
                </div>
              ))}
              <div ref={endRef} />
            </div>

            {/* Chat Input */}
            <div className="shrink-0 px-3 pb-3 pt-1">
              <div className="flex gap-2">
                <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !chatLoading && handleChat()}
                  placeholder={chatLoading ? 'AI 思考中...' : '描述画面，AI帮你生成...'}
                  disabled={chatLoading}
                  className="flex-1 px-3 py-2 text-[11px] outline-none"
                  style={{ background: '#1A1A1A', border: '1px solid #222222', borderRadius: '20px', color: '#FFFFFF', opacity: chatLoading ? 0.5 : 1 }} />
                <button onClick={handleChat} disabled={!chatInput.trim() || chatLoading}
                  className="w-8 h-8 flex items-center justify-center shrink-0 transition-all"
                  style={{
                    borderRadius: '50%',
                    background: !chatInput.trim() || chatLoading ? '#222222' : 'linear-gradient(135deg, #FF6B35, #C41E3A)',
                    opacity: !chatInput.trim() || chatLoading ? 0.5 : 1,
                  }}>
                  {chatLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: '#64748B' }} /> : <Send className="w-3.5 h-3.5" style={{ color: !chatInput.trim() ? '#64748B' : '#FFFFFF' }} />}
                </button>
              </div>
            </div>
          </div>

          {/* Lower: Favorites / Quick Reference */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="shrink-0 px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid #111111' }}>
              <Star className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
              <span className="text-[12px] font-semibold text-white">我的收藏</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-none">
              {favorites.map((fav) => (
                <button key={fav.id} onClick={() => applyFavorite(fav)}
                  className="w-full text-left p-3 transition-all"
                  style={{ borderRadius: '8px', background: '#111111', border: '1px solid transparent' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = '#1A1A1A'; e.currentTarget.style.borderColor = '#222222'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = '#111111'; e.currentTarget.style.borderColor = 'transparent'; }}>
                  <div className="flex items-center gap-2 mb-1">
                    <Bookmark className="w-3 h-3 shrink-0" style={{ color: '#FF6B35' }} />
                    <span className="text-[11px] font-medium" style={{ color: '#A0AEC0' }}>{fav.name}</span>
                  </div>
                  <div className="flex gap-1">
                    {fav.tags.map((t) => (
                      <span key={t} className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: '#1A1A1A', color: '#64748B' }}>{t}</span>
                    ))}
                  </div>
                  <p className="text-[9px] mt-1 truncate" style={{ color: '#374151' }}>{fav.prompt}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
