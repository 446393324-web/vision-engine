import { useAppStore } from '@/store';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, X, ChevronDown, Compass, MapPin, Lightbulb, Wand2, Clapperboard, Image, BookOpen, TrendingUp, ShoppingCart, FolderOpen, Settings, Bot, Sparkles, Zap, Users, MessageSquare, Loader2 } from 'lucide-react';
import { chatWithLLM } from '@/services/veApi';
import type { ApiModelConfig } from '@/store';

/* ===== Page Knowledge Base ===== */
const pageKnowledge: Record<string, { name: string; icon: typeof Compass; desc: string; features: string[]; tips: string[] }> = {
  'video-studio': {
    name: '创作工作室',
    icon: Clapperboard,
    desc: '视频/图片/3D 生成核心工作区，基于 ComfyUI 工作流驱动',
    features: ['视频生成（Wan 2.7 I2V）', '商品套图生成（FLUX+IPAdapter）', '3D 模型生成（Tripo 3.1）', 'ComfyUI 工作流导入'],
    tips: ['先上传商品参考图，再写提示词', '右侧参数面板可调 KSampler 步数和 CFG', '切换工作流会改变可用参数'],
  },
  'image-studio': {
    name: '图片工作室',
    icon: Image,
    desc: 'FLUX 商品套图生成，支持多种模板风格',
    features: ['白底图生成', '场景图融合', '海报排版', '模特换装'],
    tips: ['上传商品图后选择模板风格', '可调整背景类型和风格', '支持批量生成 SKU 图片'],
  },
  'prompt-builder': {
    name: '提示词生成',
    icon: Sparkles,
    desc: 'AI 辅助编写 ComfyUI 提示词',
    features: ['自然语言转提示词', '提示词模板库', '收藏常用提示词'],
    tips: ['用中文描述效果，AI 会转成英文提示词', '右侧助手面板有常用模板'],
  },
  'prompt-lib': {
    name: '提示词中心',
    icon: BookOpen,
    desc: '浏览和管理提示词模板库',
    features: ['按分类浏览提示词', '收藏/复制提示词', '搜索关键词'],
    tips: ['电商美妆、场景图、视频等分类', '点击使用可直接填入工作室'],
  },
  'trending': {
    name: '爆款社区',
    icon: TrendingUp,
    desc: 'TikTok 爆款视频分析和竞对监控',
    features: ['搜索爆款视频', '竞对账号监控', '我的灵感库', '精选案例'],
    tips: ['需要先在后台管理连接 TikTok API', '可按商品类目和国家筛选'],
  },
  'ecommerce': {
    name: '电商运营',
    icon: ShoppingCart,
    desc: 'TikTok Shop 数据监控中心',
    features: ['商品数据分析', '订单监控', '推广效果追踪'],
    tips: ['需要先在后台管理连接 TikTok Shop API', '关联店铺后自动同步数据'],
  },
  'automation': {
    name: 'AutoControl',
    icon: Zap,
    desc: '自动化任务调度中心',
    features: ['定时采集爆款', '商品图批量生成', '视频定时发布', '数据日报生成'],
    tips: ['每个任务可关联平台和执行 Agent', '任务完成后可设置汇报位置'],
  },
  'ai-tools': {
    name: 'AI 工具箱',
    icon: Wand2,
    desc: 'AI 图像/视频/音频处理工具集合',
    features: ['图片放大', '背景移除', '智能补帧', '画质修复', '视频转绘', '语音克隆'],
    tips: ['点击添加工具创建自定义工具', '每个工具可独立运行'],
  },
  'capcut-mate': {
    name: 'CapCut Mate',
    icon: Clapperboard,
    desc: '智能视频剪辑工作台，调用本地 CapCut',
    features: ['多轨道时间线编辑', '一键成片', '智能字幕', 'BGM 匹配', 'AI 转场'],
    tips: ['需要本地启动 CapCut Mate 服务', '从素材库拖拽素材到时间线', '右侧 Agent 可辅助剪辑操作'],
  },
  'agent': {
    name: 'Agent 群聊',
    icon: MessageSquare,
    desc: '多 Agent 协作对话空间',
    features: ['@Agent 名称召唤特定 Agent', '多 Agent 同时在线协作'],
    tips: ['先在智能体中心创建 Agent', '输入 @ 加 Agent 名可指定回复'],
  },
  'agents-center': {
    name: '智能体中心',
    icon: Users,
    desc: '创建和管理 AI Agent',
    features: ['创建自定义 Agent', '配置技能和角色', '启用/禁用 Agent'],
    tips: ['选择角色类型：创作型/分析型/编辑型', '配置系统提示词定义行为'],
  },
  'agent-builder': {
    name: '创建智能体',
    icon: Bot,
    desc: '自定义专属 AI Agent',
    features: ['设置名称和标语', '选择角色类型', '编写系统提示词', '选择技能'],
    tips: ['角色类型决定 Agent 的图标颜色', '系统提示词越详细 Agent 越智能'],
  },
  'my-assets': {
    name: '我的资产',
    icon: FolderOpen,
    desc: '图片/视频/音频/3D 素材管理',
    features: ['拖拽上传文件', '网格/列表视图切换', '预览和全屏查看'],
    tips: ['素材全局共享，创作工作室和 CapCut Mate 都能使用', '支持图片、视频、音频、3D 模型'],
  },
  'knowledge': {
    name: '知识库',
    icon: BookOpen,
    desc: 'RAG 文档管理和问答',
    features: ['上传 PDF/MD/TXT/CSV', '自动分块索引', 'AI 问答'],
    tips: ['上传产品手册后可直接提问', '文档状态显示索引进度'],
  },
  'settings': {
    name: '设置',
    icon: Settings,
    desc: '系统配置和 API 管理',
    features: ['ComfyUI 服务器配置', 'API 模型管理', '自动保存开关'],
    tips: ['添加 API 模型后点识别获取模型列表', 'CapCut Mate 地址在页面内配置'],
  },
  'admin': {
    name: '后台管理',
    icon: Settings,
    desc: '系统管理面板',
    features: ['用户管理', '资源管理', '工作流管理', 'API 连接'],
    tips: ['模型管理显示所有已安装和未安装模型', 'TikTok API 在此配置'],
  },
};

/* ===== Quick Actions per page ===== */
const quickActions: Record<string, Array<{ label: string; action: string }>> = {
  'video-studio': [
    { label: '教我生成视频', action: 'teach_video' },
    { label: '怎么导入工作流', action: 'teach_workflow' },
    { label: '参数怎么调', action: 'teach_params' },
  ],
  'capcut-mate': [
    { label: '怎么添加素材', action: 'teach_material' },
    { label: '一键成片怎么用', action: 'teach_oneclick' },
    { label: '怎么导出视频', action: 'teach_export' },
  ],
  'automation': [
    { label: '创建定时任务', action: 'teach_task' },
    { label: '关联平台设置', action: 'teach_platform' },
  ],
  'ai-tools': [
    { label: '添加自定义工具', action: 'teach_addtool' },
  ],
  'agents-center': [
    { label: '创建 Agent', action: 'teach_create_agent' },
  ],
  'agent-builder': [
    { label: '怎么写系统提示词', action: 'teach_prompt' },
  ],
};

/* ===== Agent response engine ===== */
function generateResponse(input: string, pageId: string, pageName: string, _agents: Array<{ name: string; skills: string[] }>): string {
  const lower = input.toLowerCase();
  const pk = pageKnowledge[pageId];

  // Navigation commands
  if (lower.includes('去哪') || lower.includes('在哪') || lower.includes('怎么打开') || lower.includes('导航')) {
    if (lower.includes('剪辑')) return 'CapCut Mate 是视频剪辑工具，我来帮你导航过去。';
    if (lower.includes('生成') || lower.includes('图片') || lower.includes('视频')) return '去「创作工作室」可以生成视频和图片。';
    if (lower.includes('提示词')) return '「提示词生成」可以帮你写提示词，「提示词中心」有模板库。';
    if (lower.includes('素材')) return '「我的资产」管理你的图片/视频/音频素材。';
    if (lower.includes('agent') || lower.includes('智能体')) return '「智能体中心」可以创建和管理 Agent，「Agent 群聊」可以和它们对话。';
    if (lower.includes('自动')) return '「AutoControl」是自动化任务调度中心。';
    return '你可以说「去剪辑」「去生成」「去素材库」等，我帮你导航。';
  }

  // Teach current page
  if (lower.includes('怎么用') || lower.includes('不会用') || lower.includes('教我') || lower.includes('怎么玩') || lower.includes('做什么')) {
    if (!pk) return `你当前在「${pageName}」。这个页面的功能我还在学习中。`;
    const features = pk.features.map((f, i) => `${i + 1}. ${f}`).join('\n');
    const tips = pk.tips.map((t) => `• ${t}`).join('\n');
    return `「${pk.name}」功能介绍：\n\n${pk.desc}\n\n主要功能：\n${features}\n\n使用技巧：\n${tips}`;
  }

  // Features of current page
  if (lower.includes('功能') || lower.includes('能做什么') || lower.includes('有什么')) {
    if (!pk) return `你当前在「${pageName}」，问我「怎么用」我可以详细介绍。`;
    return `「${pk.name}」的功能：\n${pk.features.map((f, i) => `${i + 1}. ${f}`).join('\n')}`;
  }

  // Tips
  if (lower.includes('技巧') || lower.includes('提示') || lower.includes('建议')) {
    if (!pk) return '每个页面都有使用技巧，问我「怎么用」即可看到。';
    return `「${pk.name}」使用技巧：\n${pk.tips.map((t) => '• ' + t).join('\n')}`;
  }

  // Greeting
  if (lower.includes('你好') || lower.includes('嗨') || lower.includes('hi') || lower.includes('hello')) {
    return `你好！我是 Vision Engine 的智能助手。你当前在「${pageName}」，问我「怎么用」我可以教你怎么操作这个页面。`;
  }

  // Help
  if (lower.includes('帮助') || lower.includes('help') || lower.includes('?') || lower.includes('什么')) {
    return `我可以帮你：\n• 问「怎么用」——了解当前页面功能\n• 问「能做什么」——列出所有功能\n• 问「有什么技巧」——获取使用建议\n• 说「带我去剪辑/生成/素材」——页面导航\n• 直接描述需求——我会推荐最合适的工具`;
  }

  // Default: context-aware response
  return `收到！你当前在「${pageName}」。\n\n如果你需要了解这个页面的功能，问我「怎么用」。\n\n关于你的问题「${input}」，建议你在「${pageName}」中按照以下步骤操作：\n1. 先确认所需素材已准备好\n2. 根据右侧参数面板调整配置\n3. 点击生成/运行按钮\n\n有更具体的问题随时问我！`;
}

/* Get LLM config by index from store */
function getLLMConfig(apiModels: ApiModelConfig[], idx: number) {
  if (apiModels.length === 0) return null;
  if (idx >= apiModels.length) idx = 0;
  const m = apiModels[idx];
  return { provider: m.providerId, apiKey: m.apiKey, baseUrl: m.baseUrl, model: m.modelName };
}

export default function FloatingAgent() {
  const { chatMessages, addMessage, selectedAgent, setSelectedAgent, currentPage, setCurrentPage, agents: storeAgents, apiModels } = useAppStore();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [showAgents, setShowAgents] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModelIdx, setSelectedModelIdx] = useState(0);
  const [backendOk, setBackendOk] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  // Check backend connection on open
  useEffect(() => {
    if (!isOpen) return;
    import('@/services/veApi').then(({ checkBackend }) => {
      checkBackend().then(ok => setBackendOk(ok)).catch(() => setBackendOk(false));
    });
  }, [isOpen]);
  const [pos, setPos] = useState({ x: typeof window !== 'undefined' ? window.innerWidth - 72 : 0, y: typeof window !== 'undefined' ? window.innerHeight - 180 : 0 });
  const [dragging, setDragging] = useState(false);
  const dragOff = useRef({ x: 0, y: 0 });

  const allAgents = storeAgents.length > 0 ? storeAgents : [
    { id: 'zhou', name: '周导', icon: 'D', color: '#F97316', skills: ['脚本创作', '分镜设计'] },
    { id: 'baokuan', name: '爆款拆解师', icon: 'B', color: '#F97316', skills: ['爆款拆解', '数据分析'] },
    { id: 'data', name: '数据分析师', icon: 'A', color: '#22c55e', skills: ['数据报表', '竞品分析'] },
    { id: 'jianji', name: '剪辑助手', icon: 'E', color: '#FFD700', skills: ['智能剪辑', '字幕生成'] },
  ];
  const curA = allAgents.find((a: any) => a.id === selectedAgent) || allAgents[0];
  const pk = pageKnowledge[currentPage] || null;
  const pageName = pk?.name || currentPage;
  const quick = quickActions[currentPage] || [];

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMessages]);

  const onMD = useCallback((e: React.MouseEvent) => {
    dragOff.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    setDragging(true); e.preventDefault();
  }, [pos]);

  useEffect(() => {
    if (!dragging) return;
    const onMM = (e: MouseEvent) => {
      setPos({ x: Math.max(0, Math.min(window.innerWidth - 48, e.clientX - dragOff.current.x)), y: Math.max(0, Math.min(window.innerHeight - 48, e.clientY - dragOff.current.y)) });
    };
    const onMU = () => setDragging(false);
    window.addEventListener('mousemove', onMM); window.addEventListener('mouseup', onMU);
    return () => { window.removeEventListener('mousemove', onMM); window.removeEventListener('mouseup', onMU); };
  }, [dragging]);

  const handleSend = async () => {
    const m = input.trim();
    if (!m) return;
    const userMsgId = Date.now().toString();
    addMessage({ id: userMsgId, role: 'user', content: m, timestamp: Date.now() });
    setInput('');
    setIsLoading(true);

    // Check for navigation commands
    const lower = m.toLowerCase();
    let navTarget: string | null = null;
    if (lower.includes('剪辑')) navTarget = 'capcut-mate';
    else if (lower.includes('生成') || lower.includes('图片') || lower.includes('视频')) navTarget = 'video-studio';
    else if (lower.includes('提示词')) navTarget = 'prompt-builder';
    else if (lower.includes('素材')) navTarget = 'my-assets';
    else if (lower.includes('agent') || lower.includes('智能体')) navTarget = 'agents-center';
    else if (lower.includes('自动')) navTarget = 'automation';
    else if (lower.includes('工具')) navTarget = 'ai-tools';
    else if (lower.includes('设置')) navTarget = 'settings';

    // Try real LLM first, fallback to rule engine
    const llmCfg = getLLMConfig(apiModels, selectedModelIdx);
    let resp = '';
    let usedLLM = false;

    if (!backendOk) {
      resp = '⚠️ 后端服务未连接。请确保后端已启动（运行 start.bat 或 cd backend && npm start）。\n\n使用本地规则引擎回复：\n\n';
    } else if (llmCfg) {
      try {
        const result = await chatWithLLM({
          ...llmCfg,
          messages: [
            { role: 'system', content: `你是 Vision Engine 的智能助手「${curA.name}」。用户当前在「${pageName}」页面。这个页面的功能包括：${pk?.features?.join('、') || '未知'}。你的职责是帮助用户了解页面功能、提供操作建议、协助导航。请用中文回复，保持简洁友好。` },
            { role: 'user', content: m },
          ],
        });
        if (result?.reply) { resp = result.reply; usedLLM = true; }
        else if (result?.content) { resp = result.content; usedLLM = true; }
      } catch (err: any) {
        resp = `⚠️ LLM 调用失败：${err.message || '未知错误'}\n\n使用本地规则引擎回复：\n\n`;
      }
    } else {
      resp = '⚠️ 未配置 LLM 模型。请在「设置 → API 模型管理」中添加模型。\n\n使用本地规则引擎回复：\n\n';
    }

    // Fallback to rule engine
    if (!usedLLM) {
      const ruleResp = generateResponse(m, currentPage, pageName, allAgents as any[]);
      resp = resp ? resp + ruleResp : ruleResp;
    }

    setIsLoading(false);
    addMessage({
      id: (Date.now() + 1).toString(), role: 'agent', content: resp,
      agentName: curA.name, agentColor: (curA as any).color || '#F97316', agentIcon: (curA as any).icon || 'A',
      timestamp: Date.now(),
    });

    // If navigation detected, offer to navigate
    if (navTarget && navTarget !== currentPage) {
      setTimeout(() => {
        const targetPk = pageKnowledge[navTarget!];
        addMessage({
          id: (Date.now() + 2).toString(), role: 'agent',
          content: `需要我带你跳转到「${targetPk?.name || navTarget}」吗？点击下方按钮即可跳转。`,
          agentName: curA.name, agentColor: (curA as any).color || '#F97316', agentIcon: (curA as any).icon || 'A',
          timestamp: Date.now(),
        });
      }, 300);
    }
  };

  const navigateTo = (page: string) => {
    setCurrentPage(page as any);
    setIsOpen(false);
  };

  if (!isOpen) return (
    <button onMouseDown={onMD} onClick={() => { if (!dragging) setIsOpen(true); }} className="fixed z-[80]" style={{ left: pos.x, top: pos.y }}>
      <div className="w-12 h-12 flex items-center justify-center transition-transform hover:scale-110"
        style={{ borderRadius: '50%', background: 'linear-gradient(135deg, #FF6B35, #C41E3A)', boxShadow: '0 0 20px rgba(255,107,53,0.4), 0 0 40px rgba(255,107,53,0.2)' }}>
        <Bot className="w-6 h-6" style={{ color: '#FFFFFF' }} />
        <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center text-[7px] font-bold"
          style={{ borderRadius: '50%', background: '#000000', color: '#FF6B35', border: '1px solid rgba(255,107,53,0.3)' }}>AI</span>
      </div>
    </button>
  );

  const lastMsg = chatMessages[chatMessages.length - 1];
  const showNav = lastMsg?.role === 'agent' && lastMsg.content.includes('跳转');

  return (
    <div className="fixed z-[80]" style={{ left: Math.min(pos.x, window.innerWidth - 380), top: Math.min(pos.y, window.innerHeight - 520) }}>
      <div className="w-[360px] h-[480px] flex flex-col overflow-hidden"
        style={{ borderRadius: '24px', background: 'rgba(10,10,10,0.98)', border: '1px solid rgba(255,107,53,0.15)', boxShadow: '0 0 30px rgba(255,107,53,0.15)', backdropFilter: 'blur(24px)' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 cursor-move shrink-0" style={{ borderBottom: '1px solid #222222' }}
          onMouseDown={onMD}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center"
              style={{ borderRadius: '50%', background: 'linear-gradient(135deg, rgba(255,107,53,0.2), rgba(196,30,58,0.15))', border: '1px solid rgba(255,107,53,0.2)' }}>
              <Bot className="w-4 h-4" style={{ color: '#FF6B35' }} />
            </div>
            <div>
              <div className="text-[13px] font-semibold text-white flex items-center gap-1.5">
                {curA.name}
                <span className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>
                  {pk?.name || '全局'}
                </span>
              </div>
              <div className="text-[10px] flex items-center gap-1" style={{ color: '#64748B' }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#22c55e', boxShadow: '0 0 4px #22c55e' }} />
                可识别页面 · 教用户使用
              </div>
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} className="p-1 transition-colors hover:text-[#FFFFFF]" style={{ color: '#64748B' }}><X className="w-4 h-4" /></button>
        </div>

        {/* Current page indicator */}
        {pk && (
          <div className="shrink-0 px-4 py-2 flex items-center gap-2" style={{ borderBottom: '1px solid #1A1A1A', background: 'rgba(255,107,53,0.02)' }}>
            <MapPin className="w-3 h-3" style={{ color: '#FF6B35' }} />
            <span className="text-[11px]" style={{ color: '#A0AEC0' }}>当前页面：</span>
            <span className="text-[11px] font-medium text-white">{pk.name}</span>
            <span className="text-[10px] ml-auto" style={{ color: '#64748B' }}>{pk.features.length} 个功能</span>
          </div>
        )}

        {/* Chat messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
          {isLoading && chatMessages.length > 0 && chatMessages[chatMessages.length - 1].role === 'user' && (
            <div className="flex gap-2">
              <div className="w-7 h-7 flex items-center justify-center shrink-0 mt-0.5" style={{ borderRadius: '8px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <div className="px-3 py-2 text-[12px]" style={{ borderRadius: '12px', background: '#111111', border: '1px solid #222222', color: '#64748B' }}>
                思考中...
              </div>
            </div>
          )}
          {chatMessages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center py-4">
              <div className="w-12 h-12 flex items-center justify-center mb-3" style={{ borderRadius: '14px', background: 'rgba(255,107,53,0.06)', border: '1px solid rgba(255,107,53,0.1)' }}>
                <Lightbulb className="w-6 h-6" style={{ color: '#FF6B35' }} />
              </div>
              <p className="text-[13px] font-medium text-white mb-1">智能助手</p>
              <p className="text-[11px] max-w-[240px] mb-4" style={{ color: '#64748B' }}>
                我能识别你所在的页面，教你如何使用每个功能。试试问我「怎么用」！
              </p>
              {/* Quick action buttons */}
              <div className="space-y-1.5 w-full">
                {quick.length > 0 ? quick.map((q) => (
                  <button key={q.action} onClick={() => { setInput(q.label); }}
                    className="w-full text-left px-3 py-2 text-[11px] transition-colors"
                    style={{ borderRadius: '8px', background: '#111111', color: '#A0AEC0', border: '1px solid #1A1A1A' }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B35'; e.currentTarget.style.borderColor = 'rgba(255,107,53,0.15)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = '#A0AEC0'; e.currentTarget.style.borderColor = '#1A1A1A'; }}>
                    <Zap className="w-3 h-3 inline mr-1.5" style={{ color: '#FF6B35' }} />{q.label}
                  </button>
                )) : (
                  <>
                    <button onClick={() => setInput('这个页面怎么用？')} className="w-full text-left px-3 py-2 text-[11px] transition-colors" style={{ borderRadius: '8px', background: '#111111', color: '#A0AEC0', border: '1px solid #1A1A1A' }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B35'; }} onMouseLeave={(e) => { e.currentTarget.style.color = '#A0AEC0'; }}>
                      <Compass className="w-3 h-3 inline mr-1.5" style={{ color: '#FF6B35' }} />这个页面怎么用？
                    </button>
                    <button onClick={() => setInput('能做什么？')} className="w-full text-left px-3 py-2 text-[11px] transition-colors" style={{ borderRadius: '8px', background: '#111111', color: '#A0AEC0', border: '1px solid #1A1A1A' }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B35'; }} onMouseLeave={(e) => { e.currentTarget.style.color = '#A0AEC0'; }}>
                      <Wand2 className="w-3 h-3 inline mr-1.5" style={{ color: '#FF6B35' }} />这个页面能做什么？
                    </button>
                    <button onClick={() => setInput('带我去剪辑')} className="w-full text-left px-3 py-2 text-[11px] transition-colors" style={{ borderRadius: '8px', background: '#111111', color: '#A0AEC0', border: '1px solid #1A1A1A' }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B35'; }} onMouseLeave={(e) => { e.currentTarget.style.color = '#A0AEC0'; }}>
                      <Clapperboard className="w-3 h-3 inline mr-1.5" style={{ color: '#FF6B35' }} />带我去 CapCut 剪辑
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {chatMessages.map((m) => (
            <div key={m.id} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              {m.role === 'agent' && (
                <div className="w-7 h-7 flex items-center justify-center shrink-0 mt-0.5" style={{ borderRadius: '8px', background: (m.agentColor || '#F97316') + '12', color: m.agentColor || '#F97316' }}>
                  <span className="text-[10px] font-bold">{m.agentIcon || 'A'}</span>
                </div>
              )}
              <div className="max-w-[80%]">
                {m.role === 'agent' && m.agentName && (
                  <span className="text-[10px] font-bold mb-0.5 block" style={{ color: m.agentColor || '#F97316' }}>{m.agentName}</span>
                )}
                <div className="px-3 py-2 text-[12px] leading-relaxed whitespace-pre-line"
                  style={{ borderRadius: '12px', background: m.role === 'agent' ? '#111111' : 'rgba(255,107,53,0.06)', border: `1px solid ${m.role === 'agent' ? '#222222' : 'rgba(255,107,53,0.12)'}`, color: m.role === 'agent' ? '#A0AEC0' : '#FF6B35' }}>
                  {m.content}
                  {/* Navigation button */}
                  {m.role === 'agent' && showNav && m.content.includes('跳转') && (
                    <div className="mt-2 pt-2" style={{ borderTop: '1px solid #333333' }}>
                      {Object.entries(pageKnowledge).filter(([id]) => lastMsg?.content.includes(pageKnowledge[id]?.name || '')).map(([id, pk]) => (
                        <button key={id} onClick={() => navigateTo(id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] mt-1"
                          style={{ borderRadius: '8px', background: 'rgba(255,107,53,0.1)', color: '#FF6B35', border: '1px solid rgba(255,107,53,0.2)' }}>
                          <MapPin className="w-3 h-3" />跳转至 {pk.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {m.role === 'user' && (
                <div className="w-7 h-7 flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold" style={{ borderRadius: '8px', background: '#222222', color: '#FF6B35' }}>U</div>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Agent selector */}
        <div className="shrink-0 px-4 py-1.5 relative" style={{ borderTop: '1px solid #222222' }}>
          <button onClick={() => setShowAgents(!showAgents)} className="flex items-center gap-1 px-2 py-1 text-[10px]"
            style={{ borderRadius: '6px', color: (curA as any).color || '#FF6B35', background: 'rgba(255,107,53,0.04)' }}>
            <span>@{curA.name}</span><ChevronDown className="w-2.5 h-2.5" />
          </button>
          {showAgents && (
            <div className="absolute bottom-full left-4 mb-1 w-40 py-1 z-[90]"
              style={{ borderRadius: '12px', background: 'rgba(10,10,10,0.98)', border: '1px solid rgba(255,107,53,0.15)' }}>
              {allAgents.map((a: any) => (
                <button key={a.id} onClick={() => { setSelectedAgent(a.id); setShowAgents(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-[11px] hover:bg-white/[0.03] transition-colors text-left">
                  <span className="w-5 h-5 flex items-center justify-center text-[10px] font-bold" style={{ borderRadius: '6px', background: a.color + '12', color: a.color }}>{a.icon}</span>
                  <span style={{ color: '#A0AEC0' }}>{a.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Model selector + Backend status */}
        <div className="shrink-0 px-4 pt-2 pb-1 flex items-center gap-2">
          {/* Backend status */}
          <div className="flex items-center gap-1 text-[10px]" style={{ color: backendOk ? '#22c55e' : '#ef4444' }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: backendOk ? '#22c55e' : '#ef4444', boxShadow: backendOk ? '0 0 4px #22c55e' : '0 0 4px #ef4444' }} />
            {backendOk ? '后端已连接' : '后端未连接'}
          </div>
          {/* Model selector */}
          {apiModels.length > 0 && (
            <select
              value={selectedModelIdx}
              onChange={(e) => setSelectedModelIdx(Number(e.target.value))}
              className="text-[10px] px-1.5 py-0.5 rounded cursor-pointer"
              style={{ background: '#111111', color: '#A0AEC0', border: '1px solid #222222' }}
            >
              {apiModels.map((m, i) => (
                <option key={m.id} value={i}>{m.modelName} ({m.providerLabel})</option>
              ))}
            </select>
          )}
          {apiModels.length === 0 && (
            <span className="text-[10px]" style={{ color: '#64748B' }}>未配置模型</span>
          )}
        </div>

        {/* Input */}
        <div className="shrink-0 px-4 pb-4 pt-1">
          <div className="flex gap-2">
            <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleSend()}
              placeholder={isLoading ? '等待回复...' : apiModels.length === 0 ? '请先配置 LLM 模型（设置 → API 模型管理）' : `问「怎么用」了解 ${pageName}...`}
              disabled={isLoading}
              className="ve-input flex-1 px-4 py-2.5 text-[12px]" style={{ opacity: isLoading ? 0.5 : 1 }} />
            <button onClick={handleSend} disabled={!input.trim() || isLoading || apiModels.length === 0} className="px-3 py-2.5 flex items-center justify-center shrink-0"
              style={{ borderRadius: '12px', background: !input.trim() || isLoading || apiModels.length === 0 ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, #FF6B35, #C41E3A)', boxShadow: !input.trim() || isLoading || apiModels.length === 0 ? 'none' : '0 0 15px rgba(255,107,53,0.3)' }}>
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#64748B' }} /> : <Send className="w-4 h-4" style={{ color: !input.trim() || apiModels.length === 0 ? '#A0AEC0' : '#FFFFFF' }} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
