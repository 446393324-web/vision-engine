import { useState } from 'react';
import { useAppStore } from '@/store';
import { FileVideo, ImageIcon, Play, Wand2, AlertTriangle, Send, Bot, BoxSelect, Circle, Cylinder, Layers, RotateCcw, Grid3X3, Loader2 } from 'lucide-react';
import WorkflowPanel from '@/components/WorkflowPanel';
import { chatWithLLM, queuePrompt } from '@/services/veApi';
import type { ComfyWorkflow } from '@/store';
import '../App.css';

const colors = ['#F97316', '#F97316', '#22c55e', '#FFD700', '#a855f7', '#ef4444', '#ec4899', '#FFFFFF'];
const bgColors = ['#000000', '#1a1210', '#140e0a', '#1a1025', '#0d2818', '#000000'];
const primitives = [
  { id: 'cube', name: '立方体', icon: BoxSelect },
  { id: 'sphere', name: '球体', icon: Circle },
  { id: 'cylinder', name: '圆柱体', icon: Cylinder },
];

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

interface Msg { id: string; role: 'user' | 'agent'; content: string; }
// Chat starts empty — users begin the conversation

export default function ImageStudioPage() {
  const { workflows, currentWorkflow, setCurrentWorkflow, setCurrentPage } = useAppStore();
  const [mode, setMode] = useState<'image' | '3d'>('image');
  const [pos, setPos] = useState(''); const [neg, setNeg] = useState(''); const [hero, setHero] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([]); const [input, setInput] = useState('');
  const [shape, setShape] = useState('cube'); const [color, setColor] = useState('#F97316');
  const [wireframe, setWireframe] = useState(false); const [showGrid, setShowGrid] = useState(true);
  const [bgColor, setBgColor] = useState('#000000');
  const imgWfs = workflows.filter((w: ComfyWorkflow) => w.category === 'image');

  const [chatLoading, setChatLoading] = useState(false);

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
          { role: 'system', content: 'You are an AI image generation assistant. Help users improve their image prompts and provide creative suggestions. Respond concisely in the same language as the user.' },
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

  return (
    <div className="flex h-full">
      {/* LEFT */}
      <div className="w-[240px] shrink-0 flex flex-col" style={{ background: '#000000', borderRight: '1px solid #222222' }}>
        <div className="px-5 py-4" style={{ borderBottom: '1px solid #222222' }}>
          <div className="flex items-center gap-2 mb-3">
            <button onClick={() => setCurrentPage('video-studio')} className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#A0AEC0] hover:text-[#FFFFFF] transition-colors" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #222222' }}><FileVideo className="w-3 h-3" />视频</button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium" style={{ borderRadius: '12px', background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.15)', color: '#F97316' }}><ImageIcon className="w-3 h-3" />图片</button>
          </div>
          <select value={currentWorkflow?.id || ''} onChange={(e) => { const wf = workflows.find((w: ComfyWorkflow) => w.id === e.target.value); if (wf) setCurrentWorkflow(wf); }} className="w-full text-[11px] text-white px-2.5 py-2" style={{ background: '#0A0A0A', border: '1px solid #222222', borderRadius: '12px' }}>
            {imgWfs.map((w: ComfyWorkflow) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>

        {/* Mode toggle */}
        <div className="px-5 py-3" style={{ borderBottom: '1px solid #222222' }}>
          <div className="flex overflow-hidden" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #222222' }}>
            <button onClick={() => setMode('image')} className="flex-1 py-2 text-[11px] font-medium transition-all"
              style={{ background: mode === 'image' ? 'rgba(249,115,22,0.1)' : 'transparent', color: mode === 'image' ? '#F97316' : '#A0AEC0' }}>图片生成</button>
            <button onClick={() => setMode('3d')} className="flex-1 py-2 text-[11px] font-medium transition-all"
              style={{ background: mode === '3d' ? 'rgba(249,115,22,0.1)' : 'transparent', color: mode === '3d' ? '#F97316' : '#A0AEC0' }}>3D生成</button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {mode === 'image' ? (
            <>
              <div><div className="flex items-center gap-1.5 mb-1.5"><Bot className="w-3.5 h-3.5" style={{ color: '#F97316' }} /><span className="text-[11px]" style={{ color: '#F97316' }}>Agent 描述</span></div>
                <textarea value={hero} onChange={(e) => setHero(e.target.value)} placeholder="描述你想要的图片效果..." className="ve-input w-full h-16 p-3 text-[12px] resize-none" />
              </div>
              <div><div className="flex items-center gap-1.5 mb-1.5"><Wand2 className="w-3.5 h-3.5" style={{ color: '#F97316' }} /><span className="text-[11px]" style={{ color: '#F97316' }}>正向提示词</span></div>
                <textarea value={pos} onChange={(e) => setPos(e.target.value)} placeholder="描述你想要的画面..." className="ve-input w-full h-14 p-3 text-[12px] resize-none" />
              </div>
              <div><div className="flex items-center gap-1.5 mb-1.5"><AlertTriangle className="w-3.5 h-3.5" style={{ color: '#F97316' }} /><span className="text-[11px]" style={{ color: '#F97316' }}>反向提示词</span></div>
                <textarea value={neg} onChange={(e) => setNeg(e.target.value)} placeholder="描述你不想要的..." className="ve-input w-full h-14 p-3 text-[12px] text-[#A0AEC0] resize-none" />
              </div>
              <button
                onClick={async () => {
                  if (!pos.trim()) { alert('请输入正向提示词'); return; }
                  const { apiModels, settings } = useAppStore.getState();
                  if (apiModels.length === 0) { alert('请先配置 LLM 模型'); return; }
                  try {
                    const model = apiModels[0];
                    const result = await queuePrompt(settings.engineHost || 'http://127.0.0.1:8188', {
                      positive: pos,
                      negative: neg,
                      model: model.modelName,
                    });
                    alert(`图片生成任务已提交！\n\nPrompt ID: ${result.prompt_id}\n请前往 ComfyUI 查看生成进度。`);
                  } catch (err: any) {
                    alert(`提交失败: ${err.message}\n\n请检查:\n1. ComfyUI 是否已启动 (${settings.engineHost || 'http://127.0.0.1:8188'})\n2. 网络连接是否正常`);
                  }
                }}
                className="ve-btn-primary w-full flex items-center justify-center gap-2 py-3 text-[13px]"
              ><Play className="w-4 h-4" />生成图片</button>
            </>
          ) : (
            <>
              <div>
                <h3 className="text-[10px] uppercase tracking-wider mb-2" style={{ color: '#A0AEC0' }}>基础形状</h3>
                <div className="grid grid-cols-3 gap-2">
                  {primitives.map((p) => {
                    const Icon = p.icon;
                    return (
                      <button key={p.id} onClick={() => setShape(p.id)} className="flex flex-col items-center gap-1 py-2.5 transition-all"
                        style={{ borderRadius: '12px', background: shape === p.id ? 'rgba(249,115,22,0.08)' : '#0A0A0A', border: `1px solid ${shape === p.id ? 'rgba(249,115,22,0.25)' : 'rgba(255,255,255,0.04)'}`, color: shape === p.id ? '#F97316' : '#A0AEC0' }}>
                        <Icon className="w-4 h-4" /><span className="text-[10px]">{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <h3 className="text-[10px] uppercase tracking-wider mb-2" style={{ color: '#A0AEC0' }}>材质颜色</h3>
                <div className="flex gap-2 flex-wrap">
                  {colors.map((c) => (
                    <button key={c} onClick={() => setColor(c)} className="w-7 h-7 rounded-full transition-all"
                      style={{ backgroundColor: c, border: `2px solid ${color === c ? '#FFFFFF' : 'transparent'}`, boxShadow: color === c ? `0 0 10px ${c}80` : 'none', transform: color === c ? 'scale(1.15)' : 'scale(1)' }} />
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                {[
                  { label: '线框模式', value: wireframe, set: setWireframe, icon: Layers },
                  { label: '自动旋转', value: true, set: () => {}, icon: RotateCcw },
                  { label: '网格地面', value: showGrid, set: setShowGrid, icon: Grid3X3 },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button key={t.label} onClick={() => t.set(!t.value)} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-all"
                      style={{ borderRadius: '12px', background: t.value ? 'rgba(249,115,22,0.05)' : '#0A0A0A', border: `1px solid ${t.value ? 'rgba(249,115,22,0.15)' : 'rgba(255,255,255,0.04)'}`, color: t.value ? '#F97316' : '#A0AEC0' }}>
                      <Icon className="w-4 h-4" /><span>{t.label}</span>
                      <div className="ml-auto w-7 h-4 rounded-full relative transition-all" style={{ background: t.value ? '#F97316' : '#A0AEC040' }}>
                        <div className="absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all" style={{ left: t.value ? '14px' : '2px' }} />
                      </div>
                    </button>
                  );
                })}
              </div>
              <div>
                <h3 className="text-[10px] uppercase tracking-wider mb-2" style={{ color: '#A0AEC0' }}>背景</h3>
                <div className="flex gap-2">
                  {bgColors.map((c) => (
                    <button key={c} onClick={() => setBgColor(c)} className="w-7 h-7 rounded-full transition-all"
                      style={{ backgroundColor: c, border: `2px solid ${bgColor === c ? '#F97316' : 'rgba(255,255,255,0.08)'}`, boxShadow: bgColor === c ? '0 0 8px rgba(249,115,22,0.3)' : 'none' }} />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* CENTER */}
      <div className="flex-1 flex flex-col min-w-0">
        {mode === 'image' ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="w-full max-w-xl aspect-video flex flex-col items-center justify-center cursor-pointer group transition-all"
              style={{ borderRadius: '20px', border: '1px solid #222222', background: '#0A0A0A', boxShadow: '0 0 20px rgba(249,115,22,0.08), inset 0 1px 0 rgba(255,255,255,0.03)' }}>
              <div className="w-16 h-16 flex items-center justify-center mb-3 transition-all group-hover:scale-110"
                style={{ borderRadius: '16px', background: '#222222' }}>
                <ImageIcon className="w-7 h-7" style={{ color: '#A0AEC0' }} />
              </div>
              <p className="text-[15px]" style={{ color: '#A0AEC0' }}>拖拽图片到这里</p>
              <p className="text-[12px] mt-1" style={{ color: '#A0AEC0', opacity: 0.6 }}>支持 JPG、PNG、WEBP</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 relative flex items-center justify-center" style={{ backgroundColor: bgColor }}>
            <style>{`@keyframes spin3d { from { transform: rotateX(-15deg) rotateY(0deg); } to { transform: rotateX(-15deg) rotateY(360deg); } }`}</style>
            {showGrid && (
              <div className="absolute inset-x-0 bottom-0 h-1/2 opacity-10 pointer-events-none"
                style={{ backgroundImage: `linear-gradient(rgba(249,115,22,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(249,115,22,0.1) 1px, transparent 1px)`, backgroundSize: '40px 40px', transform: 'perspective(400px) rotateX(60deg)', transformOrigin: 'center bottom' }} />
            )}
            <CSS3DShape shape={shape} color={color} wireframe={wireframe} />
            <div className="absolute top-4 left-4 px-3.5 py-2" style={{ background: 'rgba(10,10,10,0.7)', backdropFilter: 'blur(12px)', borderRadius: '14px', border: '1px solid #222222' }}>
              <p className="text-[10px]" style={{ color: '#A0AEC0' }}>Vision 3D Studio</p>
              <p className="text-[12px] text-white">{primitives.find((p) => p.id === shape)?.name} · CSS 3D</p>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT */}
      <div className="flex">
        <div className="w-[280px] shrink-0 flex flex-col" style={{ background: '#000000', borderLeft: '1px solid #222222' }}>
          <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: '1px solid #222222' }}>
            <div className="w-8 h-8 flex items-center justify-center shrink-0"
              style={{ borderRadius: '12px', background: 'linear-gradient(135deg, rgba(249,115,22,0.15), rgba(249,115,22,0.1))', border: '1px solid rgba(249,115,22,0.12)' }}>
              <Bot className="w-4 h-4" style={{ color: '#F97316' }} />
            </div>
            <div>
              <h3 className="text-[12px] font-semibold text-white">{mode === 'image' ? '图片助手' : '3D助手'}</h3>
              <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" style={{ boxShadow: '0 0 4px #22c55e' }} /><span className="text-[10px] text-[#22c55e]">实时</span></div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-5 space-y-3 min-h-0">
            {msgs.map((m) => (
              <div key={m.id} className={`flex gap-2.5 ${m.role === 'user' && 'flex-row-reverse'}`}>
                {m.role === 'agent' ? (
                  <div className="w-7 h-7 flex items-center justify-center shrink-0" style={{ borderRadius: '10px', background: 'linear-gradient(135deg, rgba(249,115,22,0.1), rgba(249,115,22,0.08))', border: '1px solid rgba(249,115,22,0.1)' }}>
                    <Bot className="w-3.5 h-3.5" style={{ color: '#F97316' }} />
                  </div>
                ) : (
                  <div className="w-7 h-7 flex items-center justify-center shrink-0 text-[11px] font-bold" style={{ borderRadius: '10px', background: '#0A0A0A', color: '#F97316' }}>U</div>
                )}
                <div className={`max-w-[80%] px-3.5 py-2.5 text-[12px] leading-relaxed ${m.role === 'agent' ? 'text-white' : ''}`}
                  style={{ borderRadius: '14px', background: m.role === 'agent' ? '#0A0A0A' : 'rgba(249,115,22,0.08)', border: `1px solid ${m.role === 'agent' ? 'rgba(255,255,255,0.05)' : 'rgba(249,115,22,0.15)'}` }}>
                  {m.content}
                </div>
              </div>
            ))}
          </div>
          <div className="p-4 shrink-0" style={{ borderTop: '1px solid #222222' }}>
            <div className="flex gap-2">
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleChat()} placeholder={mode === 'image' ? "描述图片效果..." : "描述3D模型..."}
                className="ve-input flex-1 px-3.5 py-2.5 text-[12px]" />
              <button onClick={handleChat} className="ve-btn-primary px-3 py-2.5 flex items-center justify-center shrink-0" style={{ borderRadius: '12px' }}>
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        <WorkflowPanel workflow={currentWorkflow} />
      </div>
    </div>
  );
}
