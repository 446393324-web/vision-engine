import { useEffect, useRef, useState } from 'react';
import type { ComfyWorkflow } from '@/store';
import { useAppStore } from '@/store';
import { SlidersHorizontal, Play, Loader2, Maximize2 } from 'lucide-react';
import WorkflowCanvas from './WorkflowCanvas';

interface Props {
  workflow: ComfyWorkflow | null;
  mode?: 'video' | 'image' | '3d';
  referenceImage?: string | null;
}

const catColors: Record<string, string> = {
  input: '#F97316', sampling: '#F97316', conditioning: '#A0AEC0',
  latent: '#FFD700', decode: '#A0AEC0', output: '#22c55e',
  image: '#FF6B35', video: '#FF6B35', control: '#FFD700',
};

/**
 * Resolve select options from store modelRegistry at render time.
 * Returns ALL models of matching category (not just installed ones),
 * with installed models listed first.
 * This is a plain function — NOT a React component — so it can be called inside loops.
 */
function resolveOptions(
  label: string,
  nodeName: string,
  mode: string,
  modelRegistry: Array<{ name: string; fileName: string; category: string; installed: boolean }>,
  fallbackOptions?: string[]
): string[] {
  // Load Checkpoint → ALL checkpoint or video models (installed first)
  if (label === '大模型' || nodeName === 'Load Checkpoint') {
    const cat = mode === 'video' ? 'video' : 'checkpoint';
    const installed = modelRegistry
      .filter((m) => m.category === cat && m.installed)
      .map((m) => m.fileName);
    const available = modelRegistry
      .filter((m) => m.category === cat && !m.installed)
      .map((m) => m.fileName + ' [未安装]');
    const all = [...installed, ...available];
    return all.length > 0 ? all : (fallbackOptions || []);
  }
  // ControlNet model → ALL controlnet models (installed first)
  if (label === 'ControlNet模型' || nodeName.includes('ControlNet')) {
    const installed = modelRegistry
      .filter((m) => m.category === 'controlnet' && m.installed)
      .map((m) => m.fileName);
    const available = modelRegistry
      .filter((m) => m.category === 'controlnet' && !m.installed)
      .map((m) => m.fileName + ' [未安装]');
    const all = [...installed, ...available];
    return all.length > 0 ? all : (fallbackOptions || []);
  }
  return fallbackOptions || [];
}

export default function WorkflowPanel({ workflow, mode = 'video', referenceImage }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [paramValues, setParamValues] = useState<Record<string, any>>({});
  const [canvasOpen, setCanvasOpen] = useState(false);
  // Single source of truth — read modelRegistry once at component top level
  const modelRegistry = useAppStore((s) => s.modelRegistry);

  // Initialize param values when workflow changes
  useEffect(() => {
    if (workflow) {
      const init: Record<string, any> = {};
      workflow.nodes.forEach((n) => {
        n.params.forEach((p) => {
          init[`${n.id}_${p.key}`] = p.value;
        });
      });
      setParamValues(init);
    }
  }, [workflow?.id]);

  // Draw node graph canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !workflow) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = 140;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const nodeW = 100;
    const nodeH = 32;
    const gap = 20;
    const totalW = workflow.nodes.length * nodeW + (workflow.nodes.length - 1) * gap;
    const startX = Math.max(10, (w - totalW) / 2);
    const startY = h / 2 - nodeH / 2;

    // Draw connections
    workflow.connections.forEach((conn) => {
      const fromIdx = workflow.nodes.findIndex((n) => n.id === conn.from);
      const toIdx = workflow.nodes.findIndex((n) => n.id === conn.to);
      if (fromIdx === -1 || toIdx === -1) return;
      const x1 = startX + fromIdx * (nodeW + gap) + nodeW;
      const y1 = startY + nodeH / 2;
      const x2 = startX + toIdx * (nodeW + gap);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(x1 + gap / 2, y1, x2 - gap / 2, y1, x2, y1);
      ctx.strokeStyle = 'rgba(249,115,22,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Draw nodes
    workflow.nodes.forEach((node, i) => {
      const x = startX + i * (nodeW + gap);
      const y = startY;
      const color = catColors[node.category] || '#A0AEC0';
      ctx.fillStyle = '#0A0A0A';
      ctx.strokeStyle = color + '50';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, nodeW, nodeH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + 10, y + nodeH / 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px sans-serif';
      const label = node.name.length > 5 ? node.name.slice(0, 4) + '..' : node.name;
      ctx.fillText(label, x + 18, y + nodeH / 2 + 3);
    });
  }, [workflow]);

  const handleParamChange = (nodeId: string, key: string, value: any) => {
    setParamValues((prev) => ({ ...prev, [`${nodeId}_${key}`]: value }));
  };

  /* ===== Real ComfyUI API call ===== */
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    if (generating) return;
    const host = 'http://127.0.0.1:8188';
    setGenerating(true);
    try {
      // Step 1: Get workflow JSON from store or construct from paramValues
      const prompt: Record<string, any> = {};
      let clientId = 've-' + Date.now();

      // Build nodes from workflow definition + paramValues
      if (workflow) {
        workflow.nodes.forEach((node, idx) => {
          const inputs: Record<string, any> = {};
          node.params.forEach((p) => {
            const key = `${node.id}_${p.key}`;
            inputs[p.key] = paramValues[key] !== undefined ? paramValues[key] : p.value;
          });
          prompt[String(idx)] = {
            inputs,
            class_type: node.name,
            _meta: { title: node.name },
          };
        });
      }

      // Step 2: Queue prompt to ComfyUI
      const queueRes = await fetch(`${host}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, client_id: clientId }),
      });
      if (!queueRes.ok) throw new Error(`ComfyUI 队列提交失败: ${queueRes.status}`);
      const queueData = await queueRes.json();
      const promptId = queueData.prompt_id;

      // Step 3: Poll for completion via WebSocket or HTTP history
      let done = false;
      let attempts = 0;
      const maxAttempts = 120; // 2 minutes
      while (!done && attempts < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1000));
        try {
          const histRes = await fetch(`${host}/history/${promptId}`);
          if (histRes.ok) {
            const hist = await histRes.json();
            if (hist[promptId]) {
              const outputs = hist[promptId].outputs;
              if (outputs && Object.keys(outputs).length > 0) {
                done = true;
                // Extract output filenames
                const files: string[] = [];
                Object.values(outputs).forEach((out: any) => {
                  if (out.images) out.images.forEach((img: any) => files.push(img.filename));
                  if (out.gifs) out.gifs.forEach((g: any) => files.push(g.filename));
                });
                alert(`生成完成！\n\n任务ID: ${promptId}\n输出文件: ${files.join(', ') || '查看 ComfyUI 输出目录'}\n\n可在 ComfyUI 界面查看结果。`);
              }
            }
          }
        } catch { /* polling */ }
        attempts++;
      }
      if (!done) {
        alert(`生成任务已提交，正在后台处理中...\n\n任务ID: ${promptId}\n\nComfyUI 正在渲染，完成后可在输出目录查看。`);
      }
    } catch (err: any) {
      alert(`生成失败: ${err.message}\n\n请检查:\n1. ComfyUI 是否已启动 (python main.py)\n2. 地址是否正确 (${host})\n3. 网络连接是否正常`);
    } finally {
      setGenerating(false);
    }
  };

  if (!workflow) return null;

  const editNodes = workflow.nodes.filter((n) => n.visible && n.editable);
  const generateLabel =
    mode === 'video' ? '生成视频' : mode === 'image' ? '生成图片' : '生成3D模型';

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 shrink-0" style={{ borderBottom: '1px solid #222222' }}>
        <div className="flex items-center gap-2 mb-1">
          <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: '#F97316' }} />
          <span className="text-[12px] font-semibold text-white">参数面板</span>
        </div>
        <span className="text-[10px]" style={{ color: '#A0AEC0' }}>
          {workflow.name}
        </span>
      </div>

      {/* Node graph + params */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div className="ve-card p-3" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px]" style={{ color: '#A0AEC0' }}>
              节点链路
            </span>
            <button
              onClick={() => setCanvasOpen(true)}
              className="flex items-center gap-1 text-[9px] px-2 py-1 transition-all"
              style={{ borderRadius: '6px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35', border: '1px solid rgba(255,107,53,0.15)' }}
              title="在无限画布中查看完整节点图谱"
            >
              <Maximize2 className="w-3 h-3" />打开画布
            </button>
          </div>
          <canvas ref={canvasRef} className="w-full" style={{ height: 70 }} />
          <p className="text-[9px] mt-1.5" style={{ color: '#64748B' }}>
            {workflow.nodes.length} 节点 · {workflow.connections.length} 连接 · 点击"打开画布"查看完整图谱
          </p>
        </div>

        {editNodes.map((node) => (
          <div key={node.id} className="ve-card p-3" style={{ borderRadius: '12px' }}>
            <div className="flex items-center gap-2 mb-2">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: catColors[node.category] || '#A0AEC0' }}
              />
              <span className="text-[11px] text-white">{node.name}</span>
            </div>
            {node.params.map((p) => (
              <ParamRow
                key={p.key}
                node={node}
                param={p}
                mode={mode}
                referenceImage={referenceImage}
                value={paramValues[`${node.id}_${p.key}`] ?? p.value}
                onChange={(val) => handleParamChange(node.id, p.key, val)}
                modelRegistry={modelRegistry}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Generate button */}
      <div className="shrink-0 p-3" style={{ borderTop: '1px solid #222222' }}>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="ve-btn-primary w-full flex items-center justify-center gap-2 py-2.5 text-[12px] relative"
          style={{ opacity: generating ? 0.7 : 1 }}
        >
          {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          {generating ? 'ComfyUI 渲染中...' : generateLabel}
        </button>
      </div>

      {/* Full-screen infinite canvas overlay */}
      {canvasOpen && (
        <WorkflowCanvas workflow={workflow} onClose={() => setCanvasOpen(false)} />
      )}
    </div>
  );
}

/* ===== ParamRow — plain rendering, NO hooks inside ===== */
function ParamRow({
  node,
  param: p,
  mode,
  referenceImage,
  value,
  onChange,
  modelRegistry,
}: {
  node: ComfyWorkflow['nodes'][0];
  param: ComfyWorkflow['nodes'][0]['params'][0];
  mode: string;
  referenceImage?: string | null;
  value: any;
  onChange: (v: any) => void;
  modelRegistry: Array<{ name: string; fileName: string; category: string; installed: boolean }>;
}) {
  // Resolve dynamic options — plain function call, not a hook
  const effectiveOptions =
    p.type === 'select' && p.options
      ? resolveOptions(p.label, node.name, mode, modelRegistry, p.options)
      : p.options;

  return (
    <div className="mb-2 last:mb-0">
      {/* Label row */}
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px]" style={{ color: '#A0AEC0' }}>
          {p.label}
        </span>
        {p.type === 'slider' && (
          <span className="text-[10px] font-mono" style={{ color: '#F97316' }}>
            {value}
          </span>
        )}
      </div>

      {/* Slider — with free-input override for duration params */}
      {p.type === 'slider' && (
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={p.min}
            max={p.max}
            step={p.step}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 h-[3px]"
            style={{ accentColor: '#F97316' }}
          />
          <input
            type="number"
            min={p.min}
            step={p.step}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-14 text-[10px] px-1.5 py-0.5 text-center font-mono"
            style={{
              background: '#1A1A1A',
              border: '1px solid #333333',
              borderRadius: '6px',
              color: '#F97316',
            }}
          />
        </div>
      )}

      {/* Select — with dynamic options from modelRegistry */}
      {p.type === 'select' && effectiveOptions && effectiveOptions.length > 0 && (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full text-[10px] px-2 py-1"
          style={{
            background: '#222222',
            border: '1px solid #333333',
            borderRadius: '8px',
            color: '#FFFFFF',
          }}
        >
          {effectiveOptions.map((o: string) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      )}

      {/* Empty select — no installed models */}
      {p.type === 'select' && (!effectiveOptions || effectiveOptions.length === 0) && (
        <div
          className="w-full text-[10px] px-2 py-1"
          style={{
            background: '#1A1A1A',
            border: '1px dashed #374151',
            borderRadius: '8px',
            color: '#64748B',
          }}
        >
          请前往后台管理安装模型
        </div>
      )}

      {/* Reference image display */}
      {p.type === 'text' &&
        (node.name === '加载参考图' ||
          node.name === '加载商品图' ||
          p.label === '参考图片') && (
          <div>
            {referenceImage ? (
              <div className="flex items-center gap-2">
                <img
                  src={referenceImage}
                  className="w-10 h-10 object-cover"
                  style={{
                    borderRadius: '6px',
                    border: '1px solid rgba(255,107,53,0.3)',
                  }}
                />
                <span className="text-[10px]" style={{ color: '#FF6B35' }}>
                  已加载参考图
                </span>
              </div>
            ) : (
              <div
                className="flex items-center gap-1.5 py-1.5 px-2"
                style={{
                  borderRadius: '8px',
                  background: '#0A0A0A',
                  border: '1px dashed #374151',
                }}
              >
                <span className="text-[10px]" style={{ color: '#64748B' }}>
                  请在左侧上传商品图
                </span>
              </div>
            )}
          </div>
        )}

      {/* Prompt textareas */}
      {p.type === 'text' &&
        (p.label === '正向提示词' || p.label === '反向提示词') && (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full text-[10px] px-2 py-1.5 resize-none scrollbar-none leading-relaxed"
            style={{
              background: '#222222',
              border: '1px solid #333333',
              borderRadius: '8px',
              color: '#FFFFFF',
              minHeight: p.label === '正向提示词' ? '56px' : '36px',
            }}
            rows={p.label === '正向提示词' ? 3 : 2}
          />
        )}

      {/* Regular text input */}
      {p.type === 'text' &&
        node.name !== '加载参考图' &&
        node.name !== '加载商品图' &&
        p.label !== '参考图片' &&
        p.label !== '正向提示词' &&
        p.label !== '反向提示词' && (
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full text-[10px] px-2 py-1"
            style={{
              background: '#222222',
              border: '1px solid #333333',
              borderRadius: '8px',
              color: '#FFFFFF',
            }}
          />
        )}

      {/* Seed */}
      {p.type === 'seed' && (
        <div className="flex gap-1">
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 text-[10px] px-2 py-1"
            style={{
              background: '#222222',
              border: '1px solid #333333',
              borderRadius: '8px',
              color: '#FFFFFF',
            }}
          />
          <button
            onClick={() => onChange(Math.floor(Math.random() * 9999999))}
            className="px-2 py-1 text-[9px]"
            style={{
              background: '#222222',
              border: '1px solid #333333',
              borderRadius: '8px',
              color: '#64748B',
            }}
          >
            🎲
          </button>
        </div>
      )}
    </div>
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
