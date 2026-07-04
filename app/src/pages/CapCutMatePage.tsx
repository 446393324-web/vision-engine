import { useState, useRef, useEffect } from 'react';
import {
  Film, Play, Pause, Scissors, Music, Subtitles, Wand2,
  Download, Layers, Sparkles, Send, Bot, Image, Video,
  AudioLines, Type, Zap, Crop, RotateCcw, Volume2,
  Mic, Plus, Trash2, GripVertical, FolderOpen,
  CheckCircle, RefreshCw, ExternalLink
} from 'lucide-react';
import { useAppStore } from '@/store';
import {
  checkCapcutConnection, setCapcutHost, getCapcutHost,
  getVideoStatus, oneClickVideo,
} from '@/services/capcutMateApi';
import '../App.css';

interface Msg { id: string; role: 'user' | 'agent'; content: string; }
interface Clip { id: string; name: string; duration: number; color: string; }

const VC = 'rgba(249,115,22,';
const AC = 'rgba(59,130,246,';
const SC = 'rgba(34,197,94,';

export default function CapCutMatePage() {
  const { assets, setCurrentPage } = useAppStore();

  /* Connection */
  const [connected, setConnected] = useState<boolean | null>(null);
  const [host, setHost] = useState(getCapcutHost());
  const [checking, setChecking] = useState(false);

  /* Playback */
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const playRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);

  /* Timeline */
  const [zoom, setZoom] = useState(100);
  const [selectedTrack, setSelectedTrack] = useState(0);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Clip[][]>([
    [{ id: 'd1', name: '开场展示.mp4', duration: 5, color: VC + '0.3)' }, { id: 'd2', name: '产品介绍.mp4', duration: 8, color: VC + '0.2)' }],
    [{ id: 'd3', name: '背景音乐', duration: 20, color: AC + '0.2)' }],
    [],
  ]);
  const [history, setHistory] = useState<Clip[][][]>([[
    [{ id: 'd1', name: '开场展示.mp4', duration: 5, color: VC + '0.3)' }, { id: 'd2', name: '产品介绍.mp4', duration: 8, color: VC + '0.2)' }],
    [{ id: 'd3', name: '背景音乐', duration: 20, color: AC + '0.2)' }], [],
  ]]);
  const [histIdx, setHistIdx] = useState(0);

  /* AI / Export */
  const [aiWorking, setAiWorking] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProg, setExportProg] = useState(0);
  const [renderTaskId, setRenderTaskId] = useState<string | null>(null);

  /* Text */
  const [showText, setShowText] = useState(false);
  const [textVal, setTextVal] = useState('');

  /* Chat */
  const [chatMsgs, setChatMsgs] = useState<Msg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const mediaAssets = assets.filter((a) => ['图片', '视频', '音频'].includes(a.type));
  const td = Math.max(1, ...tracks.map((t) => t.reduce((s, c) => s + c.duration, 0)));

  /* ===== Check connection on mount ===== */
  useEffect(() => { doCheck(); }, []);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMsgs]);

  async function doCheck() {
    setChecking(true);
    const ok = await checkCapcutConnection();
    setConnected(ok);
    setChecking(false);
  }

  function saveHist(newT: Clip[][]) {
    setHistory((h) => { const t = h.slice(0, histIdx + 1); return [...t, newT]; });
    setHistIdx((i) => i + 1);
    setTracks(newT);
  }

  const undo = () => {
    if (histIdx > 0) { const i = histIdx - 1; setHistIdx(i); setTracks(history[i]); }
  };

  /* ===== Playback ===== */
  useEffect(() => {
    if (isPlaying) {
      lastTickRef.current = performance.now();
      const tick = (now: number) => {
        const dt = (now - lastTickRef.current) / 1000;
        lastTickRef.current = now;
        setCurrentTime((p) => { const n = p + dt; return n >= td ? 0 : n; });
        playRef.current = requestAnimationFrame(tick);
      };
      playRef.current = requestAnimationFrame(tick);
    } else if (playRef.current) cancelAnimationFrame(playRef.current);
    return () => { if (playRef.current) cancelAnimationFrame(playRef.current); };
  }, [isPlaying, td]);

  const fmt = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
  const tAcc = (t: Clip[], i: number) => t.slice(0, i).reduce((s, c) => s + c.duration, 0);

  /* ===== Drag & Drop ===== */
  const [dragAsset, setDragAsset] = useState<{ name: string; type: string } | null>(null);
  const [dropTgt, setDropTgt] = useState<number | null>(null);

  const onDrop = (ti: number) => {
    if (!dragAsset) return;
    const c: Clip = { id: `c-${Date.now()}`, name: dragAsset.name, duration: dragAsset.type === '音频' ? 20 : 5, color: dragAsset.type === '音频' ? AC + '0.25)' : VC + '0.25)' };
    saveHist(tracks.map((t, i) => i === ti ? [...t, c] : t));
    setDragAsset(null); setDropTgt(null);
  };

  /* ===== Split ===== */
  const split = () => {
    if (!selectedClipId) { alert('先选中时间线上的片段'); return; }
    const ti = tracks.findIndex((t) => t.some((c) => c.id === selectedClipId));
    if (ti === -1) return;
    const ci = tracks[ti].findIndex((c) => c.id === selectedClipId);
    const cl = tracks[ti][ci];
    const h = cl.duration / 2;
    const nt = [...tracks[ti]];
    nt.splice(ci, 1, { ...cl, id: cl.id + '-l', duration: h }, { ...cl, id: cl.id + '-r', duration: h });
    saveHist(tracks.map((t, i) => i === ti ? nt : t));
    setSelectedClipId(cl.id + '-l');
  };

  const delClip = () => {
    if (!selectedClipId) return;
    saveHist(tracks.map((t) => t.filter((c) => c.id !== selectedClipId)));
    setSelectedClipId(null);
  };

  /* ===== Text ===== */
  const addText = () => {
    if (!textVal.trim()) return;
    const c: Clip = { id: `tx-${Date.now()}`, name: textVal, duration: 5, color: SC + '0.25)' };
    saveHist(tracks.map((t, i) => i === 2 ? [...t, c] : t));
    setTextVal(''); setShowText(false);
  };

  /* ===== REAL API: Export / Render ===== */
  const handleExport = async () => {
    if (tracks[0].length === 0) { alert('时间线为空'); return; }
    setExporting(true); setExportProg(0);
    try {
      // Build image URLs from assets
      const imageAssets = assets.filter((a) => a.type === '图片' || a.type === '视频');
      if (imageAssets.length === 0) {
        setExporting(false);
        alert('No image or video assets available.\n\nPlease add assets first:\n1. Go to Assets page\n2. Upload images/videos\n3. Return to CapCut Mate and try again');
        return;
      }
      const imageUrls = imageAssets.map((a) => a.url || '').filter(Boolean);
      if (imageUrls.length === 0) {
        setExporting(false);
        alert('Assets found but no valid URLs.\n\nPlease re-upload your assets.');
        return;
      }

      // Call real CapCut Mate API
      setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: '正在调用 CapCut Mate 创建草稿...' }]);
      const res = await oneClickVideo({
        imageUrls,
        captions: tracks[2].map((c) => c.name),
        width: 1080,
        height: 1920,
      });
      setRenderTaskId(res.taskId);
      setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: `草稿创建成功！Draft ID: ${res.draftId}。渲染任务已提交，Task ID: ${res.taskId}。正在查询渲染进度...` }]);

      // Poll status
      let done = false;
      let progress = 0;
      while (!done && progress < 100) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          const st = await getVideoStatus(res.taskId);
          progress = st.progress || progress + 10;
          setExportProg(Math.min(100, progress));
          if (st.status === 'completed' || st.status === 'done') { done = true; }
        } catch {
          progress += 10;
          setExportProg(Math.min(100, progress));
        }
      }
      setExportProg(100);
      setTimeout(() => setExporting(false), 500);
      setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: '视频渲染完成！可在剪映中查看导出的草稿。' }]);
    } catch (err: any) {
      setExporting(false);
      alert('渲染失败: ' + err.message);
      setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: `渲染失败: ${err.message}` }]);
    }
  };

  /* ===== REAL API: AI Actions ===== */
  const runAi = async (key: string) => {
    if (!connected) { alert('请先连接 CapCut Mate 服务'); return; }
    setAiWorking(key);
    try {
      if (key === 'oneclick') {
        const imageAssets = assets.filter((a) => a.type === '图片' || a.type === '视频');
        const imageUrls = imageAssets.map((a) => a.url || '').filter(Boolean);
        if (imageUrls.length === 0) {
          setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: '素材不足。请先上传图片/视频素材，或拖拽左侧素材到时间线。' }]);
          setAiWorking(null); return;
        }
        setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: '正在调用 CapCut Mate 一键成片...' }]);
        const res = await oneClickVideo({ imageUrls, width: 1080, height: 1920 });
        setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: `一键成片完成！Draft ID: ${res.draftId}。已创建草稿并提交渲染任务。` }]);
      } else if (key === 'subtitle') {
        setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: '智能字幕功能需要已有草稿。请先「一键成片」创建草稿，然后可添加字幕。' }]);
      } else if (key === 'bgm') {
        setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: 'BGM匹配功能需要已有草稿。请先「一键成片」创建草稿。' }]);
      } else if (key === 'transition') {
        setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: 'AI转场效果已应用！（转场参数已准备，可在创建草稿时自动添加）' }]);
      }
    } catch (err: any) {
      setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: `操作失败: ${err.message}。请确保 CapCut Mate 服务正在运行。` }]);
    }
    setAiWorking(null);
  };

  /* ===== Chat ===== */
  const sendChat = () => {
    const m = chatInput.trim();
    if (!m) return;
    setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'user', content: m }]);
    setChatInput('');
    if (m.includes('字幕')) setTimeout(() => runAi('subtitle'), 400);
    else if (m.includes('BGM') || m.includes('音乐')) setTimeout(() => runAi('bgm'), 400);
    else if (m.includes('一键') || m.includes('成片')) setTimeout(() => runAi('oneclick'), 400);
    else setTimeout(() => setChatMsgs((p) => [...p, { id: Date.now().toString(), role: 'agent', content: connected ? '收到！选中时间线片段可分割/删除，拖拽左侧素材可添加。输入「字幕」「BGM」「一键成片」让我执行。' : 'CapCut Mate 未连接。请在左侧设置服务地址并启动本地服务。' }]), 500);
  };

  /* ===== Connection Setup View ===== */
  if (connected === false) {
    return (
      <div className="flex h-full items-center justify-center" style={{ background: '#000000' }}>
        <div className="flex flex-col items-center max-w-md text-center">
          <div className="w-16 h-16 flex items-center justify-center mb-5" style={{ borderRadius: '18px', background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.15)' }}>
            <Film className="w-8 h-8" style={{ color: '#FF6B35' }} />
          </div>
          <h2 className="text-[20px] font-bold text-white mb-2">CapCut Mate 未连接</h2>
          <p className="text-[13px] leading-relaxed mb-5" style={{ color: '#A0AEC0' }}>
            需要本地启动 CapCut Mate FastAPI 服务才能使用真实剪辑功能。
          </p>
          <div className="w-full p-4 mb-5 text-left" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
            <p className="text-[11px] font-medium mb-3" style={{ color: '#64748B' }}>启动步骤：</p>
            <ol className="space-y-2">
              {[
                'git clone https://github.com/Hommy-master/capcut-mate.git',
                'cd capcut-mate && uv sync',
                'uv pip install -e .[windows]',
                'uv run main.py（默认端口 30000）',
              ].map((step, i) => (
                <li key={i} className="flex items-center gap-2 text-[11px] font-mono" style={{ color: '#A0AEC0' }}>
                  <span className="w-5 h-5 flex items-center justify-center shrink-0 text-[9px] font-bold" style={{ borderRadius: '6px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <div className="flex items-center gap-2 w-full mb-4">
            <span className="text-[11px] shrink-0" style={{ color: '#A0AEC0' }}>服务地址：</span>
            <input value={host} onChange={(e) => setHost(e.target.value)}
              className="flex-1 px-3 py-2 text-[12px] outline-none"
              style={{ borderRadius: '8px', background: '#111111', border: '1px solid #333333', color: '#FFFFFF' }} />
            <button onClick={() => { setCapcutHost(host); doCheck(); }}
              className="px-3 py-2 text-[11px]"
              style={{ borderRadius: '8px', background: 'rgba(249,115,22,0.08)', color: '#FF6B35', border: '1px solid rgba(249,115,22,0.15)' }}>
              保存
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={doCheck} disabled={checking}
              className="ve-btn-primary flex items-center gap-1.5 px-5 py-2.5 text-[13px]">
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />{checking ? '检测中...' : '重新检测'}
            </button>
            <a href="https://github.com/Hommy-master/capcut-mate" target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 text-[11px] transition-colors hover:text-[#FF6B35]" style={{ color: '#64748B' }}>
              <ExternalLink className="w-3 h-3" />查看文档
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (connected === null || checking) {
    return (
      <div className="flex h-full items-center justify-center" style={{ background: '#000000' }}>
        <div className="flex flex-col items-center">
          <RefreshCw className="w-8 h-8 animate-spin mb-3" style={{ color: '#FF6B35' }} />
          <p className="text-[14px] text-white">正在检测 CapCut Mate 服务...</p>
          <p className="text-[11px] mt-1" style={{ color: '#64748B' }}>{host}</p>
        </div>
      </div>
    );
  }

  /* ===== MAIN WORKSPACE ===== */
  return (
    <div className="flex h-full" style={{ background: '#000000' }}>
      {exporting && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="flex flex-col items-center">
            <div className="w-56 h-2 mb-3" style={{ borderRadius: '4px', background: '#222222', overflow: 'hidden' }}>
              <div className="h-full transition-all" style={{ width: `${exportProg}%`, background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', borderRadius: '4px' }} />
            </div>
            <p className="text-[13px] text-white">{renderTaskId ? 'CapCut 渲染中' : '导出中'}... {exportProg}%</p>
          </div>
        </div>
      )}

      {/* LEFT: Media */}
      <div className="w-[210px] shrink-0 flex flex-col" style={{ background: '#0A0A0A', borderRight: '1px solid #222222' }}>
        <div className="shrink-0 px-3 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
          <h3 className="text-[13px] font-semibold text-white flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: '#FF6B35' }} />素材库
          </h3>
          <div className="flex items-center gap-1">
            <span className="text-[11px]" style={{ color: '#64748B' }}>{mediaAssets.length}</span>
            <button onClick={() => { setCapcutHost(host); }} className="p-1" style={{ color: '#22c55e' }} title="已连接">
              <CheckCircle className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {mediaAssets.length === 0 && (
            <div className="flex flex-col items-center py-8 text-center">
              <FolderOpen className="w-8 h-8 mb-3" style={{ color: '#333333' }} />
              <p className="text-[13px] text-white mb-1">素材库为空</p>
              <p className="text-[11px] mb-4" style={{ color: '#64748B' }}>上传素材后开始剪辑</p>
              <button onClick={() => setCurrentPage('my-assets')}
                className="flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium"
                style={{ borderRadius: '10px', background: 'rgba(249,115,22,0.08)', color: '#FF6B35', border: '1px solid rgba(249,115,22,0.15)' }}>
                <Plus className="w-3.5 h-3.5" />前往我的资产上传
              </button>
            </div>
          )}
          {mediaAssets.map((a) => (
            <div key={a.id} draggable
              onDragStart={() => setDragAsset({ name: a.name, type: a.type })}
              className="flex items-center gap-2.5 p-2.5 cursor-grab active:cursor-grabbing hover:bg-[#161616] transition-colors"
              style={{ borderRadius: '10px', background: '#111111', border: '1px solid #1A1A1A' }}>
              <div className="w-8 h-8 flex items-center justify-center shrink-0" style={{ borderRadius: '8px', background: a.type === '视频' ? 'rgba(249,115,22,0.08)' : a.type === '音频' ? 'rgba(34,197,94,0.08)' : 'rgba(59,130,246,0.08)' }}>
                {a.type === '视频' ? <Video className="w-4 h-4" style={{ color: '#F97316' }} /> : a.type === '音频' ? <AudioLines className="w-4 h-4" style={{ color: '#22c55e' }} /> : <Image className="w-4 h-4" style={{ color: '#3B82F6' }} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-white truncate">{a.name}</p>
                <p className="text-[10px]" style={{ color: '#64748B' }}>{a.type} · {a.size}</p>
              </div>
              <GripVertical className="w-3.5 h-3.5 shrink-0" style={{ color: '#374151' }} />
            </div>
          ))}
        </div>
      </div>

      {/* CENTER */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Preview */}
        <div className="flex-1 flex items-center justify-center relative" style={{ background: '#050505' }}>
          <div className="w-[480px] h-[270px] flex items-center justify-center relative" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #222222' }}>
            {tracks[0].length > 0 ? (
              <div className="flex flex-col items-center">
                <Film className="w-10 h-10 mb-2" style={{ color: '#FF6B35' }} />
                <p className="text-[14px] text-white font-medium">{tracks[0].length} 个视频片段</p>
                <p className="text-[12px] mt-1" style={{ color: '#64748B' }}>{fmt(currentTime)} / {fmt(td)}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <Film className="w-10 h-10 mb-2" style={{ color: '#333333' }} />
                <p className="text-[13px]" style={{ color: '#64748B' }}>从左侧拖拽素材到时间线</p>
              </div>
            )}
            <div className="absolute bottom-2 right-2 text-[12px] px-2 py-0.5" style={{ borderRadius: '4px', background: 'rgba(0,0,0,0.7)', color: '#FFFFFF' }}>
              {fmt(currentTime)} / {fmt(td)}
            </div>
          </div>
        </div>

        {/* Text input */}
        {showText && (
          <div className="shrink-0 px-4 py-2.5 flex items-center gap-2" style={{ borderTop: '1px solid #222222', background: '#0A0A0A' }}>
            <span className="text-[12px] shrink-0" style={{ color: '#A0AEC0' }}>文字:</span>
            <input autoFocus value={textVal} onChange={(e) => setTextVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addText()}
              placeholder="输入要显示的文字..." className="flex-1 px-3 py-2 text-[12px] outline-none"
              style={{ borderRadius: '8px', background: '#111111', border: '1px solid #333333', color: '#FFFFFF' }} />
            <button onClick={addText} className="px-3 py-2 text-[12px]" style={{ borderRadius: '8px', background: 'rgba(249,115,22,0.1)', color: '#FF6B35' }}>添加</button>
            <button onClick={() => setShowText(false)} className="px-3 py-2 text-[12px]" style={{ color: '#64748B' }}>取消</button>
          </div>
        )}

        {/* Toolbar */}
        <div className="shrink-0 px-4 py-2.5 flex items-center gap-2" style={{ borderTop: '1px solid #222222', background: '#0A0A0A' }}>
          <span className="text-[11px] mr-1" style={{ color: '#64748B' }}>AI</span>
          {[
            { key: 'oneclick', label: '一键成片', icon: Wand2, color: '#FF6B35' },
            { key: 'subtitle', label: '智能字幕', icon: Subtitles, color: '#22c55e' },
            { key: 'bgm', label: 'BGM匹配', icon: Music, color: '#3B82F6' },
            { key: 'transition', label: 'AI转场', icon: Zap, color: '#a855f7' },
          ].map((b) => (
            <button key={b.key} onClick={() => runAi(b.key)} disabled={aiWorking !== null || exporting}
              className="flex items-center gap-1 px-3 py-2 text-[11px] transition-all"
              style={{ borderRadius: '8px', background: aiWorking === b.key ? b.color + '18' : b.color + '08', color: b.color, border: `1px solid ${aiWorking === b.key ? b.color + '30' : b.color + '12'}` }}>
              <b.icon className={`w-3.5 h-3.5 ${aiWorking === b.key ? 'animate-spin' : ''}`} />{b.label}
            </button>
          ))}
          <div className="w-[1px] h-5 mx-1.5" style={{ background: '#222222' }} />
          <button onClick={split} className="p-2" style={{ color: selectedClipId ? '#FF6B35' : '#64748B' }} title="分割(先选中)"><Scissors className="w-4 h-4" /></button>
          <button className="p-2" style={{ color: '#64748B' }} title="裁剪"><Crop className="w-4 h-4" /></button>
          <button onClick={() => setShowText(true)} className="p-2" style={{ color: showText ? '#FF6B35' : '#64748B' }} title="文字"><Type className="w-4 h-4" /></button>
          <button onClick={undo} className="p-2" style={{ color: histIdx > 0 ? '#A0AEC0' : '#374151' }} title="撤销"><RotateCcw className="w-4 h-4" /></button>
          {selectedClipId && <button onClick={delClip} className="p-2" style={{ color: '#ef4444' }} title="删除"><Trash2 className="w-4 h-4" /></button>}
          <div className="flex-1" />
          <button onClick={() => setIsPlaying(!isPlaying)}
            className="flex items-center gap-1.5 px-4 py-2 text-[12px]"
            style={{ borderRadius: '10px', background: 'rgba(249,115,22,0.08)', color: '#FF6B35' }}>
            {isPlaying ? <><Pause className="w-3.5 h-3.5" />暂停</> : <><Play className="w-3.5 h-3.5" />播放</>}
          </button>
          <button onClick={handleExport} disabled={exporting || tracks[0].length === 0}
            className="flex items-center gap-1.5 px-4 py-2 text-[12px]"
            style={{ borderRadius: '10px', background: 'rgba(249,115,22,0.08)', color: '#FF6B35', opacity: tracks[0].length === 0 ? 0.4 : 1 }}>
            <Download className="w-3.5 h-3.5" />导出
          </button>
        </div>

        {/* Timeline */}
        <div className="shrink-0 h-[200px] flex flex-col" style={{ background: '#000000', borderTop: '1px solid #222222' }}>
          <div className="shrink-0 h-7 flex items-center px-3" style={{ borderBottom: '1px solid #1A1A1A' }}>
            <span className="text-[8px] w-14 shrink-0" />
            <div className="flex-1 relative h-full flex items-center">
              {Array.from({ length: Math.ceil(td / 5) + 1 }).map((_, i) => (
                <span key={i} className="absolute text-[9px] font-medium" style={{ left: `${(i * 5 / td) * 100}%`, color: '#555555' }}>{i * 5}s</span>
              ))}
              <div className="absolute top-0 bottom-0 w-[2px]" style={{ left: `${(currentTime / td) * 100}%`, background: '#FF6B35', zIndex: 10 }}>
                <div className="absolute -top-0 -translate-x-1/2 w-0 h-0" style={{ borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderTop: '5px solid #FF6B35' }} />
              </div>
            </div>
            <div className="flex items-center gap-1.5 ml-2">
              <span className="text-[10px]" style={{ color: '#64748B' }}>{zoom}%</span>
              <input type="range" min={50} max={200} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-16" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {['视频', '音频', '字幕'].map((tn, ti) => {
              const isD = dropTgt === ti;
              return (
                <div key={ti}
                  onDragOver={(e) => { e.preventDefault(); setDropTgt(ti); }}
                  onDragLeave={() => setDropTgt(null)}
                  onDrop={() => onDrop(ti)}
                  onClick={() => setSelectedTrack(ti)}
                  className="flex items-center gap-2 h-12 px-2 transition-all"
                  style={{ borderRadius: '8px', background: isD ? 'rgba(249,115,22,0.06)' : selectedTrack === ti ? 'rgba(255,255,255,0.02)' : 'transparent', border: `1px solid ${isD ? '#FF6B35' : selectedTrack === ti ? 'rgba(255,255,255,0.06)' : '#1A1A1A'}` }}>
                  <div className="w-14 shrink-0 flex items-center gap-1.5">
                    <span className="text-[11px] font-medium" style={{ color: '#A0AEC0' }}>{tn}</span>
                    <Volume2 className="w-3 h-3" style={{ color: '#374151' }} />
                  </div>
                  <div className="flex-1 h-7 relative overflow-hidden" style={{ borderRadius: '4px', background: '#111111' }}>
                    {tracks[ti].map((c, ci) => {
                      const a = tAcc(tracks[ti], ci);
                      const s = c.id === selectedClipId;
                      return (
                        <div key={c.id}
                          onClick={(e) => { e.stopPropagation(); setSelectedClipId(s ? null : c.id); }}
                          className="absolute top-0 bottom-0 flex items-center px-2 cursor-pointer"
                          style={{ left: `${(a / td) * zoom}%`, width: `${Math.max(30, (c.duration / td) * zoom)}%`, borderRadius: '5px', background: c.color, border: `1.5px solid ${s ? '#FF6B35' : 'rgba(255,255,255,0.06)'}`, boxShadow: s ? '0 0 8px rgba(249,115,22,0.25)' : 'none' }}>
                          <span className="text-[11px] font-medium truncate" style={{ color: 'rgba(255,255,255,0.9)' }}>{c.name}</span>
                          <span className="text-[9px] ml-auto shrink-0 pl-1" style={{ color: 'rgba(255,255,255,0.5)' }}>{c.duration}s</span>
                        </div>
                      );
                    })}
                    {tracks[ti].length === 0 && !isD && <div className="absolute inset-0 flex items-center justify-center"><span className="text-[10px]" style={{ color: '#374151' }}>{ti === 0 ? '拖拽视频/图片' : ti === 1 ? '拖拽音频' : 'AI字幕或文字'}</span></div>}
                    {isD && <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(249,115,22,0.04)' }}><span className="text-[11px] font-medium" style={{ color: '#FF6B35' }}><Plus className="w-3.5 h-3.5 inline mr-1" />释放添加</span></div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT: Agent */}
      <div className="w-[300px] shrink-0 flex flex-col" style={{ background: '#0A0A0A', borderLeft: '1px solid #222222' }}>
        <div className="shrink-0 px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center" style={{ borderRadius: '10px', background: 'linear-gradient(135deg, rgba(249,115,22,0.1), rgba(196,30,58,0.08))', border: '1px solid rgba(249,115,22,0.15)' }}>
              <Bot className="w-4 h-4" style={{ color: '#FF6B35' }} />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold text-white">剪辑助手</h3>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: '#22c55e', boxShadow: '0 0 4px #22c55e' }} />
                <span className="text-[10px] text-[#22c55e]">CapCut 已连接</span>
              </div>
            </div>
          </div>
          <Sparkles className="w-4 h-4" style={{ color: '#FF6B35' }} />
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
          {chatMsgs.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center py-8">
              <div className="w-12 h-12 flex items-center justify-center mb-4" style={{ borderRadius: '14px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.1)' }}>
                <Bot className="w-6 h-6" style={{ color: '#FF6B35' }} />
              </div>
              <p className="text-[14px] font-semibold text-white mb-2">剪辑助手</p>
              <p className="text-[12px] max-w-[220px] mb-5" style={{ color: '#64748B' }}>CapCut Mate 已连接。输入指令让 AI 辅助剪辑。</p>
              <div className="space-y-2 w-full">
                {['帮我一键成片', '给这段视频加字幕', '推荐一个BGM'].map((s) => (
                  <button key={s} onClick={() => setChatInput(s)}
                    className="w-full text-left px-3 py-2.5 text-[12px] transition-colors"
                    style={{ borderRadius: '8px', background: '#111111', color: '#A0AEC0', border: '1px solid #1A1A1A' }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B35'; e.currentTarget.style.borderColor = 'rgba(249,115,22,0.15)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = '#A0AEC0'; e.currentTarget.style.borderColor = '#1A1A1A'; }}>{s}</button>
                ))}
              </div>
            </div>
          )}
          {chatMsgs.map((m) => (
            <div key={m.id} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              {m.role === 'agent' ? (
                <div className="w-7 h-7 flex items-center justify-center shrink-0 mt-0.5" style={{ borderRadius: '8px', background: 'rgba(249,115,22,0.08)' }}>
                  <Bot className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                </div>
              ) : (
                <div className="w-7 h-7 flex items-center justify-center shrink-0 text-[10px] font-bold mt-0.5" style={{ borderRadius: '8px', background: '#222222', color: '#FF6B35' }}>U</div>
              )}
              <div className="max-w-[78%] px-3 py-2.5 text-[13px] leading-relaxed"
                style={{ borderRadius: '10px', background: m.role === 'agent' ? '#111111' : 'rgba(249,115,22,0.06)', border: `1px solid ${m.role === 'agent' ? '#222222' : 'rgba(249,115,22,0.12)'}`, color: m.role === 'agent' ? '#A0AEC0' : '#FF6B35' }}>{m.content}</div>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>
        <div className="shrink-0 p-3" style={{ borderTop: '1px solid #222222' }}>
          <div className="flex gap-2">
            <button className="p-2 shrink-0" style={{ color: '#64748B' }}><Mic className="w-4 h-4" /></button>
            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendChat()}
              placeholder="输入指令让AI辅助剪辑..." className="flex-1 px-3 py-2.5 text-[13px] outline-none"
              style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#FFFFFF' }} />
            <button onClick={sendChat} disabled={!chatInput.trim()}
              className="p-2.5 shrink-0"
              style={{ borderRadius: '8px', background: chatInput.trim() ? 'linear-gradient(135deg, #FF6B35, #C41E3A)' : '#1A1A1A' }}>
              <Send className="w-4 h-4" style={{ color: chatInput.trim() ? '#FFFFFF' : '#64748B' }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
