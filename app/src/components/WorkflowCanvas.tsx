/**
 * WorkflowCanvas - Visual Node Editor with drag-drop node creation,
 * connection editing, execution engine, and node library panel.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  X, ZoomIn, ZoomOut, Move, Maximize2, Play, Circle, Square,
  Triangle, Hexagon, Type, Image, Video, Sparkles, Brain, Database,
  Settings, Trash2, Copy, Undo, Redo, Download, Upload, Plus,
  Cable, Zap, RotateCcw, ChevronRight, RefreshCw,
} from 'lucide-react';
import type { ComfyWorkflow, ComfyNode } from '@/store';

/* ===== Types ===== */
interface CanvasNode extends ComfyNode {
  x: number;
  y: number;
  width: number;
  height: number;
  selected?: boolean;
  executing?: boolean;
  executed?: boolean;
  error?: string;
}

interface CanvasConnection {
  id: string;
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
}

interface NodeTemplate {
  type: string;
  name: string;
  category: string;
  icon: React.ElementType;
  color: string;
  inputs: string[];
  outputs: string[];
  params: Array<{ label: string; key: string; value: any; type?: string }>;
}

/* ===== Node Library ===== */
const NODE_LIBRARY: NodeTemplate[] = [
  // Inputs
  { type: 'text-input', name: 'Text Input', category: 'Input', icon: Type, color: '#F97316', inputs: [], outputs: ['TEXT'], params: [{ label: 'Text', key: 'text', value: '', type: 'textarea' }] },
  { type: 'image-input', name: 'Image Input', category: 'Input', icon: Image, color: '#FF6B35', inputs: [], outputs: ['IMAGE'], params: [{ label: 'Path', key: 'path', value: '', type: 'file' }] },
  { type: 'video-input', name: 'Video Input', category: 'Input', icon: Video, color: '#C41E3A', inputs: [], outputs: ['VIDEO'], params: [{ label: 'Path', key: 'path', value: '', type: 'file' }] },
  { type: 'number-input', name: 'Number', category: 'Input', icon: Circle, color: '#FFD700', inputs: [], outputs: ['FLOAT'], params: [{ label: 'Value', key: 'value', value: 1.0, type: 'float' }] },

  // AI Processing
  { type: 'llm-prompt', name: 'LLM Prompt', category: 'AI', icon: Brain, color: '#a855f7', inputs: ['SYSTEM', 'USER'], outputs: ['TEXT'], params: [{ label: 'Model', key: 'model', value: 'gpt-4o' }, { label: 'Temperature', key: 'temperature', value: 0.7, type: 'float' }] },
  { type: 'image-gen', name: 'Image Generate', category: 'AI', icon: Sparkles, color: '#FF6B35', inputs: ['PROMPT', 'NEGATIVE'], outputs: ['IMAGE'], params: [{ label: 'Width', key: 'width', value: 1024, type: 'int' }, { label: 'Height', key: 'height', value: 1024, type: 'int' }, { label: 'Steps', key: 'steps', value: 30, type: 'int' }] },
  { type: 'video-gen', name: 'Video Generate', category: 'AI', icon: Video, color: '#C41E3A', inputs: ['PROMPT', 'IMAGE'], outputs: ['VIDEO'], params: [{ label: 'Duration', key: 'duration', value: 5, type: 'int' }, { label: 'FPS', key: 'fps', value: 24, type: 'int' }] },
  { type: 'upscale', name: 'Upscale', category: 'AI', icon: ZoomIn, color: '#22c55e', inputs: ['IMAGE'], outputs: ['IMAGE'], params: [{ label: 'Scale', key: 'scale', value: 2, type: 'int' }, { label: 'Denoise', key: 'denoise', value: 0.3, type: 'float' }] },

  // Processing
  { type: 'prompt-enhance', name: 'Prompt Enhance', category: 'Process', icon: Sparkles, color: '#3B82F6', inputs: ['PROMPT'], outputs: ['PROMPT'], params: [{ label: 'Style', key: 'style', value: 'professional' }] },
  { type: 'image-composite', name: 'Composite', category: 'Process', icon: Layers, color: '#ec4899', inputs: ['BASE', 'OVERLAY'], outputs: ['IMAGE'], params: [{ label: 'Blend', key: 'blend', value: 'normal' }, { label: 'Opacity', key: 'opacity', value: 1.0, type: 'float' }] },
  { type: 'batch-process', name: 'Batch', category: 'Process', icon: Database, color: '#64748B', inputs: ['INPUT'], outputs: ['OUTPUT'], params: [{ label: 'Count', key: 'count', value: 4, type: 'int' }] },

  // Output
  { type: 'image-output', name: 'Image Output', category: 'Output', icon: Image, color: '#22c55e', inputs: ['IMAGE'], outputs: [], params: [{ label: 'Format', key: 'format', value: 'png' }] },
  { type: 'video-output', name: 'Video Output', category: 'Output', icon: Video, color: '#22c55e', inputs: ['VIDEO'], outputs: [], params: [{ label: 'Format', key: 'format', value: 'mp4' }] },
  { type: 'preview', name: 'Preview', category: 'Output', icon: Play, color: '#FFD700', inputs: ['INPUT'], outputs: [], params: [] },
];

/* ===== Categorize nodes ===== */
const NODE_CATEGORIES = ['Input', 'AI', 'Process', 'Output'];

interface Props {
  workflow: ComfyWorkflow | null;
  onClose: () => void;
}

export default function WorkflowCanvas({ workflow, onClose }: Props) {
  /* -- Refs -- */
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animFrame = useRef<number>(0);

  /* -- View state -- */
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });

  /* -- Nodes & Connections -- */
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [connections, setConnections] = useState<CanvasConnection[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });

  /* -- Connection mode -- */
  const [connectingFrom, setConnectingFrom] = useState<{ nodeId: string; port: string } | null>(null);
  const [connectingTo, setConnectingTo] = useState<{ x: number; y: number } | null>(null);

  /* -- UI panels -- */
  const [showLibrary, setShowLibrary] = useState(true);
  const [showProperties, setShowProperties] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [executionLog, setExecutionLog] = useState<string[]>([]);
  const [searchLib, setSearchLib] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  /* -- Refs sync -- */
  const offsetRef = useRef(offset);
  const zoomRef = useRef(zoom);
  const nodesRef = useRef(nodes);
  const connectionsRef = useRef(connections);
  useEffect(() => { offsetRef.current = offset; }, [offset]);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { nodesRef.current = nodes; }, [nodes]);
  useEffect(() => { connectionsRef.current = connections; }, [connections]);

  /* -- Initialize from workflow prop -- */
  useEffect(() => {
    if (workflow) {
      const initialNodes: CanvasNode[] = workflow.nodes.map((n, i) => ({
        ...n,
        id: n.id || `node-${i}-${Date.now()}`,
        x: 150 + i * 280,
        y: 200 + (i % 2) * 120,
        width: 200,
        height: Math.max(80, 44 + n.params.length * 28),
        category: n.category || 'process',
      }));
      setNodes(initialNodes);
      setConnections(workflow.connections.map((c, i) => ({
        id: `conn-${i}`,
        from: c.from,
        to: c.to,
      })));
    }
  }, [workflow]);

  /* -- Keyboard shortcuts -- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (connectingFrom) { setConnectingFrom(null); setConnectingTo(null); }
        else if (selectedNodeId) setSelectedNodeId(null);
        else onClose();
      }
      if (e.key === 'Delete' && selectedNodeId) deleteNode(selectedNodeId);
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') { e.preventDefault(); duplicateNode(selectedNodeId); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNodeId, connectingFrom, onClose]);

  /* ===== Node operations ===== */
  const addNode = useCallback((template: NodeTemplate, cx?: number, cy?: number) => {
    const container = containerRef.current;
    const x = cx ?? (container ? container.clientWidth / 2 - offsetRef.current.x : 300);
    const y = cy ?? (container ? container.clientHeight / 2 - offsetRef.current.y : 200);
    const newNode: CanvasNode = {
      id: `${template.type}-${Date.now()}`,
      name: template.name,
      type: template.type,
      category: template.category.toLowerCase(),
      x, y,
      width: 200,
      height: Math.max(80, 52 + template.params.length * 30),
      params: template.params.map(p => ({ label: p.label, key: p.key, value: p.value })),
      inputs: template.inputs,
      outputs: template.outputs,
      selected: false,
    };
    setNodes(prev => [...prev, newNode]);
    setSelectedNodeId(newNode.id);
    setShowProperties(true);
  }, []);

  const deleteNode = useCallback((nodeId: string) => {
    setNodes(prev => prev.filter(n => n.id !== nodeId));
    setConnections(prev => prev.filter(c => c.from !== nodeId && c.to !== nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  }, [selectedNodeId]);

  const duplicateNode = useCallback((nodeId: string | null) => {
    if (!nodeId) return;
    const node = nodesRef.current.find(n => n.id === nodeId);
    if (!node) return;
    const newNode: CanvasNode = {
      ...node,
      id: `${node.type}-copy-${Date.now()}`,
      name: `${node.name} (Copy)`,
      x: node.x + 30,
      y: node.y + 30,
      selected: false,
      executing: false,
      executed: false,
      error: undefined,
    };
    setNodes(prev => [...prev, newNode]);
    setSelectedNodeId(newNode.id);
  }, []);

  const updateNodeParam = useCallback((nodeId: string, key: string, value: any) => {
    setNodes(prev => prev.map(n =>
      n.id === nodeId ? { ...n, params: n.params.map(p => p.key === key ? { ...p, value } : p) } : n
    ));
  }, []);

  const updateNodePos = useCallback((nodeId: string, x: number, y: number) => {
    setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, x, y } : n));
  }, []);

  /* ===== Connection operations ===== */
  const addConnection = useCallback((fromId: string, toId: string) => {
    // Prevent duplicate connections and self-connections
    if (fromId === toId) return;
    const exists = connectionsRef.current.some(c => c.from === fromId && c.to === toId);
    if (exists) return;
    setConnections(prev => [...prev, { id: `conn-${Date.now()}`, from: fromId, to: toId }]);
  }, []);

  /* ===== Execution engine ===== */
  const executeWorkflow = useCallback(async () => {
    setExecuting(true);
    setExecutionLog(['Starting workflow execution...']);

    const allNodes = nodesRef.current;
    const allConns = connectionsRef.current;

    // Build execution order (topological sort)
    const inDegree: Record<string, number> = {};
    allNodes.forEach(n => { inDegree[n.id] = 0; });
    allConns.forEach(c => { inDegree[c.to] = (inDegree[c.to] || 0) + 1; });

    const queue = allNodes.filter(n => (inDegree[n.id] || 0) === 0).map(n => n.id);
    const executed = new Set<string>();
    const executionOrder: string[] = [];

    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      executionOrder.push(nodeId);
      executed.add(nodeId);

      const outgoing = allConns.filter(c => c.from === nodeId);
      for (const conn of outgoing) {
        inDegree[conn.to] = (inDegree[conn.to] || 0) - 1;
        if (inDegree[conn.to] === 0 && !executed.has(conn.to)) {
          queue.push(conn.to);
        }
      }
    }

    // Execute nodes in order
    for (const nodeId of executionOrder) {
      const node = allNodes.find(n => n.id === nodeId);
      if (!node) continue;

      // Mark as executing
      setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, executing: true } : n));
      setExecutionLog(prev => [...prev, `Executing: ${node.name}...`]);

      // Simulate execution (replace with real API calls)
      await new Promise(r => setTimeout(r, 500 + Math.random() * 800));

      // Mark as executed
      setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, executing: false, executed: true } : n));
      setExecutionLog(prev => [...prev, `  Complete: ${node.name}`]);
    }

    setExecutionLog(prev => [...prev, 'Workflow execution complete!']);
    setExecuting(false);
  }, []);

  const resetExecution = useCallback(() => {
    setNodes(prev => prev.map(n => ({ ...n, executing: false, executed: false, error: undefined })));
    setExecutionLog([]);
  }, []);

  /* ===== Canvas rendering ===== */
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    const tx = offsetRef.current.x;
    const ty = offsetRef.current.y;
    const z = zoomRef.current;

    // Draw grid
    const gridSize = 40 * z;
    const gridOffsetX = tx % gridSize;
    const gridOffsetY = ty % gridSize;
    ctx.strokeStyle = 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 1;
    for (let x = gridOffsetX; x < cw; x += gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke();
    }
    for (let y = gridOffsetY; y < ch; y += gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
    }

    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(z, z);

    // Draw connections
    connectionsRef.current.forEach(conn => {
      const fromNode = nodesRef.current.find(n => n.id === conn.from);
      const toNode = nodesRef.current.find(n => n.id === conn.to);
      if (!fromNode || !toNode) return;

      const x1 = fromNode.x + fromNode.width;
      const y1 = fromNode.y + fromNode.height / 2;
      const x2 = toNode.x;
      const y2 = toNode.y + toNode.height / 2;
      const cpOffset = Math.min(100, Math.abs(x2 - x1) * 0.5);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(x1 + cpOffset, y1, x2 - cpOffset, y2, x2, y2);

      // Animated flow for executed connections
      const isExecuted = fromNode.executed;
      ctx.strokeStyle = isExecuted ? 'rgba(34,197,94,0.5)' : 'rgba(255,107,53,0.3)';
      ctx.lineWidth = isExecuted ? 3 : 2;
      ctx.stroke();

      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(x2 - 8, y2 - 4);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2 - 8, y2 + 4);
      ctx.fillStyle = isExecuted ? 'rgba(34,197,94,0.6)' : 'rgba(255,107,53,0.4)';
      ctx.fill();
    });

    // Draw active connection line
    if (connectingFrom && connectingTo) {
      const fromNode = nodesRef.current.find(n => n.id === connectingFrom.nodeId);
      if (fromNode) {
        const sx = (fromNode.x + fromNode.width) * z + tx;
        const sy = (fromNode.y + fromNode.height / 2) * z + ty;
        const ex = connectingTo.x;
        const ey = connectingTo.y;

        ctx.restore();
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        const cpx = (sx + ex) / 2;
        ctx.bezierCurveTo(cpx, sy, cpx, ey, ex, ey);
        ctx.strokeStyle = '#FF6B35';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.save();
        ctx.translate(tx, ty);
        ctx.scale(z, z);
      }
    }

    // Draw nodes
    nodesRef.current.forEach(node => {
      const isSelected = node.id === selectedNodeId;
      const nh = node.height;
      const template = NODE_LIBRARY.find(t => t.type === node.type);
      const color = template?.color || '#A0AEC0';

      // Shadow for selected
      if (isSelected) {
        ctx.shadowColor = color + '40';
        ctx.shadowBlur = 12;
      }

      // Background
      ctx.fillStyle = node.executed ? 'rgba(34,197,94,0.06)' : node.error ? 'rgba(239,68,68,0.06)' : 'rgba(10,10,10,0.95)';
      roundRect(ctx, node.x, node.y, node.width, nh, 10);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Border
      ctx.strokeStyle = node.executing ? color : isSelected ? color : color + '30';
      ctx.lineWidth = node.executing ? 2.5 : isSelected ? 2 : 1;
      if (node.executing) {
        const pulse = Math.sin(Date.now() / 200) * 0.3 + 0.7;
        ctx.strokeStyle = color + Math.floor(pulse * 255).toString(16).padStart(2, '0');
      }
      roundRect(ctx, node.x, node.y, node.width, nh, 10);
      ctx.stroke();

      // Header bar
      ctx.fillStyle = color + '12';
      roundRect(ctx, node.x, node.y, node.width, 30, { tl: 10, tr: 10, bl: 0, br: 0 });
      ctx.fill();

      // Category dot
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(node.x + 14, node.y + 15, 5, 0, Math.PI * 2);
      ctx.fill();

      // Executed checkmark
      if (node.executed) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(node.x + node.width - 14, node.y + 15, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('\u2713', node.x + node.width - 17, node.y + 19);
      }

      // Node name
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px sans-serif';
      const label = node.name.length > 14 ? node.name.slice(0, 13) + '..' : node.name;
      ctx.fillText(label, node.x + 26, node.y + 20);

      // Params
      node.params.forEach((p, pi) => {
        const py = node.y + 46 + pi * 28;
        ctx.fillStyle = '#64748B';
        ctx.font = '10px sans-serif';
        ctx.fillText(`${p.label}:`, node.x + 10, py);
        ctx.fillStyle = '#A0AEC0';
        ctx.font = '10px monospace';
        const valStr = String(p.value).length > 16 ? String(p.value).slice(0, 15) + '..' : String(p.value);
        ctx.fillText(valStr, node.x + 80, py);
      });

      // Input port (left)
      if (node.inputs && node.inputs.length > 0) {
        node.inputs.forEach((inp, i) => {
          const portY = node.y + 30 + (nh - 30) * (i + 1) / (node.inputs.length + 1);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(node.x, portY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          // Label
          ctx.fillStyle = '#64748B';
          ctx.font = '8px sans-serif';
          ctx.fillText(inp, node.x + 10, portY + 3);
        });
      }

      // Output port (right)
      if (node.outputs && node.outputs.length > 0) {
        node.outputs.forEach((out, i) => {
          const portY = node.y + 30 + (nh - 30) * (i + 1) / (node.outputs.length + 1);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(node.x + node.width, portY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#64748B';
          ctx.font = '8px sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(out, node.x + node.width - 10, portY + 3);
          ctx.textAlign = 'left';
        });
      }
    });

    ctx.restore();
  }, [selectedNodeId, connectingFrom, connectingTo]);

  // Animation loop
  useEffect(() => {
    const loop = () => { render(); animFrame.current = requestAnimationFrame(loop); };
    animFrame.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animFrame.current);
  }, [render]);

  /* ===== Mouse handlers ===== */
  const screenToWorld = (sx: number, sy: number) => ({
    x: (sx - offset.x) / zoom,
    y: (sy - offset.y) / zoom,
  });

  const getNodeAt = (sx: number, sy: number) => {
    const world = screenToWorld(sx, sy);
    // Check in reverse order (top first)
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (world.x >= n.x && world.x <= n.x + n.width && world.y >= n.y && world.y <= n.y + n.height) {
        return n;
      }
    }
    return null;
  };

  const onMouseDown = (e: React.MouseEvent) => {
    const node = getNodeAt(e.clientX, e.clientY);
    if (node) {
      // Check if clicking on output port
      const world = screenToWorld(e.clientX, e.clientY);
      const isOutputPort = node.outputs.some((_, i) => {
        const portY = node.y + 30 + (node.height - 30) * (i + 1) / (node.outputs.length + 1);
        return Math.abs(world.x - (node.x + node.width)) < 10 && Math.abs(world.y - portY) < 10;
      });
      if (isOutputPort) {
        setConnectingFrom({ nodeId: node.id, port: 'output' });
        setConnectingTo({ x: e.clientX, y: e.clientY });
        return;
      }

      setSelectedNodeId(node.id);
      setDraggingNodeId(node.id);
      dragOffset.current = { x: world.x - node.x, y: world.y - node.y };
    } else {
      setSelectedNodeId(null);
      setIsPanning(true);
      panStart.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    }
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (connectingFrom) {
      setConnectingTo({ x: e.clientX, y: e.clientY });
      return;
    }
    if (draggingNodeId) {
      const world = screenToWorld(e.clientX, e.clientY);
      updateNodePos(draggingNodeId, world.x - dragOffset.current.x, world.y - dragOffset.current.y);
    }
    if (isPanning) {
      setOffset({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
    }
  };

  const onMouseUp = (e: React.MouseEvent) => {
    if (connectingFrom && connectingTo) {
      const targetNode = getNodeAt(e.clientX, e.clientY);
      if (targetNode && targetNode.id !== connectingFrom.nodeId) {
        addConnection(connectingFrom.nodeId, targetNode.id);
      }
      setConnectingFrom(null);
      setConnectingTo(null);
    }
    setDraggingNodeId(null);
    setIsPanning(false);
  };

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.12 : 0.12;
    setZoom(z => Math.max(0.2, Math.min(3, z + delta)));
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    const node = getNodeAt(e.clientX, e.clientY);
    if (node) {
      setSelectedNodeId(node.id);
      setShowProperties(true);
    }
  };

  const centerView = () => {
    if (nodes.length === 0) { setOffset({ x: 0, y: 0 }); setZoom(1); return; }
    const bounds = nodes.reduce((acc, n) => ({
      minX: Math.min(acc.minX, n.x), minY: Math.min(acc.minY, n.y),
      maxX: Math.max(acc.maxX, n.x + n.width), maxY: Math.max(acc.maxY, n.y + n.height),
    }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
    const container = containerRef.current;
    if (!container) return;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const bw = bounds.maxX - bounds.minX + 100;
    const bh = bounds.maxY - bounds.minY + 100;
    const z = Math.min(cw / bw, ch / bh, 1.5);
    setZoom(z);
    setOffset({
      x: (cw - bw * z) / 2 - bounds.minX * z + 50 * z,
      y: (ch - bh * z) / 2 - bounds.minY * z + 50 * z,
    });
  };

  // Selected node for properties panel
  const selectedNode = nodes.find(n => n.id === selectedNodeId) || null;

  // Filtered library
  const filteredLib = NODE_LIBRARY.filter(n => {
    const matchSearch = n.name.toLowerCase().includes(searchLib.toLowerCase());
    const matchCat = activeCategory === 'All' || n.category === activeCategory;
    return matchSearch && matchCat;
  });

  if (!workflow) return null;

  return (
    <div className="fixed inset-0 z-[100]" style={{ background: '#050505' }}>
      {/* Canvas */}
      <div ref={containerRef} className="absolute inset-0"
        style={{ cursor: isPanning ? 'grabbing' : draggingNodeId ? 'grabbing' : connectingFrom ? 'crosshair' : 'default' }}
        onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp} onWheel={onWheel} onDoubleClick={onDoubleClick}>
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
      </div>

      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.85), transparent)' }}>
        <div className="flex items-center gap-3 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-2"
            style={{ borderRadius: '12px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222' }}>
            <span className="w-2 h-2 rounded-full" style={{ background: '#FF6B35' }} />
            <span className="text-[13px] font-semibold text-white">{workflow.name}</span>
            <span className="text-[10px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: 'rgba(255,107,53,0.1)', color: '#FF6B35' }}>
              {workflow.category === 'video' ? 'Video' : 'Image'}
            </span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2"
            style={{ borderRadius: '12px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222' }}>
            <span className="text-[11px]" style={{ color: '#64748B' }}>{nodes.length} nodes</span>
            <span className="text-[11px]" style={{ color: '#374151' }}>·</span>
            <span className="text-[11px]" style={{ color: '#64748B' }}>{connections.length} connections</span>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Execution controls */}
          <div className="flex items-center gap-1 px-2 py-1.5"
            style={{ borderRadius: '10px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222' }}>
            <button onClick={executeWorkflow} disabled={executing || nodes.length === 0}
              className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium disabled:opacity-40"
              style={{ borderRadius: '6px', background: executing ? '#1A1A1A' : 'linear-gradient(135deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
              {executing ? <><Loader className="w-3 h-3 animate-spin" />Running</> : <><Play className="w-3 h-3" />Run</>}
            </button>
            <button onClick={resetExecution} disabled={executing}
              className="p-1.5 disabled:opacity-40" style={{ color: '#64748B', borderRadius: '6px' }}
              onMouseEnter={e => { e.currentTarget.style.background = '#1A1A1A'; e.currentTarget.style.color = '#A0AEC0'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748B'; }}>
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1 px-2 py-1.5"
            style={{ borderRadius: '10px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222' }}>
            <button onClick={() => setZoom(z => Math.max(0.2, z - 0.2))} className="p-1" style={{ color: '#A0AEC0' }}>
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono w-10 text-center" style={{ color: '#A0AEC0' }}>{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(z => Math.min(3, z + 0.2))} className="p-1" style={{ color: '#A0AEC0' }}>
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button onClick={centerView} className="flex items-center gap-1.5 px-3 py-2 text-[11px]"
            style={{ borderRadius: '10px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222', color: '#A0AEC0' }}>
            <Maximize2 className="w-3.5 h-3.5" />Fit
          </button>

          <button onClick={onClose} className="flex items-center gap-1.5 px-3 py-2 text-[11px]"
            style={{ borderRadius: '10px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222', color: '#F97316' }}>
            <X className="w-3.5 h-3.5" />Close
          </button>
        </div>
      </div>

      {/* Node Library Panel (Left) */}
      {showLibrary && (
        <div className="absolute left-4 top-20 bottom-8 w-56 flex flex-col pointer-events-auto"
          style={{ borderRadius: '14px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222', backdropFilter: 'blur(10px)' }}>
          <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #1A1A1A' }}>
            <span className="text-[12px] font-semibold text-white flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />Node Library
            </span>
            <button onClick={() => setShowLibrary(false)} className="p-0.5" style={{ color: '#64748B' }}><X className="w-3 h-3" /></button>
          </div>
          {/* Search */}
          <div className="px-3 py-2" style={{ borderBottom: '1px solid #1A1A1A' }}>
            <input value={searchLib} onChange={e => setSearchLib(e.target.value)} placeholder="Search nodes..."
              className="w-full px-3 py-1.5 text-[11px]" style={{ borderRadius: '8px', background: '#1A1A1A', border: '1px solid #2A2A2A', color: '#FFFFFF' }} />
          </div>
          {/* Categories */}
          <div className="flex gap-1 px-3 py-2 overflow-x-auto" style={{ borderBottom: '1px solid #1A1A1A' }}>
            {['All', ...NODE_CATEGORIES].map(cat => (
              <button key={cat} onClick={() => setActiveCategory(cat)}
                className="px-2 py-0.5 text-[10px] whitespace-nowrap"
                style={{
                  borderRadius: '4px',
                  background: activeCategory === cat ? 'rgba(255,107,53,0.1)' : '#1A1A1A',
                  color: activeCategory === cat ? '#FF6B35' : '#64748B',
                  border: `1px solid ${activeCategory === cat ? 'rgba(255,107,53,0.2)' : 'transparent'}`,
                }}>{cat}</button>
            ))}
          </div>
          {/* Node list */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredLib.map(template => {
              const TIcon = template.icon;
              return (
                <button key={template.type}
                  onClick={() => addNode(template)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-all"
                  style={{ borderRadius: '10px', background: 'transparent', border: '1px solid transparent' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent'; }}>
                  <div className="w-7 h-7 flex items-center justify-center shrink-0" style={{ borderRadius: '8px', background: template.color + '15' }}>
                    <TIcon className="w-3.5 h-3.5" style={{ color: template.color }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-white truncate">{template.name}</p>
                    <p className="text-[9px]" style={{ color: '#64748B' }}>{template.category}</p>
                  </div>
                  <ChevronRight className="w-3 h-3 ml-auto shrink-0" style={{ color: '#374151' }} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Show library button (when hidden) */}
      {!showLibrary && (
        <button onClick={() => setShowLibrary(true)}
          className="absolute left-4 top-20 px-3 py-2 pointer-events-auto"
          style={{ borderRadius: '10px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222', color: '#A0AEC0' }}>
          <Plus className="w-4 h-4" />
        </button>
      )}

      {/* Properties Panel (Right) */}
      {showProperties && selectedNode && (
        <div className="absolute right-4 top-20 bottom-8 w-60 flex flex-col pointer-events-auto"
          style={{ borderRadius: '14px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222', backdropFilter: 'blur(10px)' }}>
          <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #1A1A1A' }}>
            <span className="text-[12px] font-semibold text-white">Properties</span>
            <button onClick={() => setShowProperties(false)} className="p-0.5" style={{ color: '#64748B' }}><X className="w-3 h-3" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Node info */}
            <div>
              <label className="text-[10px] block mb-1" style={{ color: '#64748B' }}>Name</label>
              <input value={selectedNode.name}
                onChange={e => setNodes(prev => prev.map(n => n.id === selectedNode.id ? { ...n, name: e.target.value } : n))}
                className="w-full px-3 py-2 text-[12px]"
                style={{ borderRadius: '8px', background: '#1A1A1A', border: '1px solid #2A2A2A', color: '#FFFFFF' }} />
            </div>
            {/* Params */}
            {selectedNode.params.map(p => (
              <div key={p.key}>
                <label className="text-[10px] block mb-1" style={{ color: '#64748B' }}>{p.label}</label>
                {p.type === 'textarea' ? (
                  <textarea value={String(p.value)}
                    onChange={e => updateNodeParam(selectedNode.id, p.key, e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 text-[11px] resize-none"
                    style={{ borderRadius: '8px', background: '#1A1A1A', border: '1px solid #2A2A2A', color: '#FFFFFF' }} />
                ) : (
                  <input value={String(p.value)}
                    type={p.type === 'float' || p.type === 'int' ? 'number' : 'text'}
                    step={p.type === 'float' ? 0.1 : 1}
                    onChange={e => updateNodeParam(selectedNode.id, p.key, p.type === 'float' ? parseFloat(e.target.value) : p.type === 'int' ? parseInt(e.target.value) : e.target.value)}
                    className="w-full px-3 py-2 text-[12px]"
                    style={{ borderRadius: '8px', background: '#1A1A1A', border: '1px solid #2A2A2A', color: '#FFFFFF' }} />
                )}
              </div>
            ))}
            {/* Actions */}
            <div className="flex gap-2 pt-2" style={{ borderTop: '1px solid #1A1A1A' }}>
              <button onClick={() => duplicateNode(selectedNode.id)}
                className="flex-1 flex items-center justify-center gap-1 py-2 text-[11px]"
                style={{ borderRadius: '8px', background: '#1A1A1A', border: '1px solid #2A2A2A', color: '#A0AEC0' }}>
                <Copy className="w-3 h-3" />Copy
              </button>
              <button onClick={() => deleteNode(selectedNode.id)}
                className="flex-1 flex items-center justify-center gap-1 py-2 text-[11px]"
                style={{ borderRadius: '8px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#ef4444' }}>
                <Trash2 className="w-3 h-3" />Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Show properties button */}
      {(!showProperties || !selectedNode) && selectedNodeId && (
        <button onClick={() => setShowProperties(true)}
          className="absolute right-4 top-20 px-3 py-2 pointer-events-auto"
          style={{ borderRadius: '10px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222', color: '#A0AEC0' }}>
          <Settings className="w-4 h-4" />
        </button>
      )}

      {/* Execution Log (Bottom) */}
      {executionLog.length > 0 && (
        <div className="absolute bottom-4 left-72 right-72 pointer-events-auto max-h-40 overflow-hidden"
          style={{ borderRadius: '12px', background: 'rgba(10,10,10,0.95)', border: '1px solid #222222' }}>
          <div className="px-4 py-2 flex items-center justify-between" style={{ borderBottom: '1px solid #1A1A1A' }}>
            <span className="text-[11px] font-medium text-white flex items-center gap-1.5">
              <Zap className="w-3 h-3" style={{ color: '#FF6B35' }} />Execution Log
            </span>
            <button onClick={() => setExecutionLog([])} className="p-0.5" style={{ color: '#64748B' }}><X className="w-3 h-3" /></button>
          </div>
          <div className="p-3 overflow-y-auto max-h-28 space-y-0.5">
            {executionLog.map((log, i) => (
              <p key={i} className="text-[10px] font-mono" style={{ color: log.includes('Complete') ? '#22c55e' : log.includes('error') ? '#ef4444' : '#A0AEC0' }}>
                {log}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Bottom hint */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2 pointer-events-none"
        style={{ borderRadius: '10px', background: 'rgba(10,10,10,0.85)', border: '1px solid #222222' }}>
        <Move className="w-3 h-3" style={{ color: '#64748B' }} />
        <span className="text-[10px]" style={{ color: '#64748B' }}>Pan · Scroll zoom · ESC close · DEL delete · Dbl-click edit</span>
      </div>
    </div>
  );
}

/* ===== Canvas helpers ===== */
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | { tl: number; tr: number; bl: number; br: number }) {
  ctx.beginPath();
  if (typeof r === 'number') {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else {
    ctx.moveTo(x + r.tl, y);
    ctx.lineTo(x + w - r.tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r.tr);
    ctx.lineTo(x + w, y + h - r.br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
    ctx.lineTo(x + r.bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r.bl);
    ctx.lineTo(x, y + r.tl);
    ctx.quadraticCurveTo(x, y, x + r.tl, y);
  }
  ctx.closePath();
}

// Loader uses RefreshCw directly
