import { useState } from 'react';
import { FileText, Globe, Moon, Sun, User, Settings, Shield, X, BookOpen, ChevronDown, Check } from 'lucide-react';
import { useAppStore } from '@/store';
import SettingModal from './SettingModal';

const languages = [
  { code: 'zh', label: '中文' },
  { code: 'en', label: 'English' },
];

/* ===== Built-in docs content ===== */
const docSections = [
  {
    title: '快速入门',
    items: [
      { title: '界面概览', content: 'Vision Engine 采用三栏布局：左侧导航栏、中间主工作区、右侧参数面板。通过顶部栏可切换主题、语言和打开设置。' },
      { title: '工作室切换', content: '创作工作室支持三种模式：视频工作室（Wan 2.7 I2V）、图片工作室（FLUX 商品套图）、3D 工作室（Tripo 3.1）。点击顶部 Tab 即可切换。' },
      { title: '上传参考图', content: '在中间工作区点击「上传商品图」选择本地图片，或直接拖拽图片到上传区域。支持 JPG、PNG、WEBP 格式。' },
    ],
  },
  {
    title: '工作流',
    items: [
      { title: '视频生成', content: '1. 上传商品参考图 → 2. 输入视频描述提示词 → 3. 调整运镜参数和采样设置 → 4. 点击生成视频。使用 Wan 2.7 I2V 模型，支持 720p 输出。' },
      { title: '商品套图', content: '1. 上传商品图 → 2. 选择模板风格（白底图/场景图/海报）→ 3. 编辑提示词 → 4. 生成并下载。支持批量生成 SKU 图片。' },
      { title: '参数说明', content: 'KSampler 参数：步数(20-50)、CFG Scale(5-12)、采样器(dpmpp_2m)。运镜参数：运动类型(push_in/pull_out/orbit)、运动强度(0-1)。' },
    ],
  },
  {
    title: 'Agent 协作',
    items: [
      { title: '智能体中心', content: '在「智能体中心」可以创建、配置和管理多个 AI Agent。每个 Agent 可以设定不同的技能和角色，如创意导演、数据分析师等。' },
      { title: '群聊协作', content: 'Agent 群聊支持多 Agent 同时在线协作。发送消息时可以使用 @Agent名称 来指定某个 Agent 回复。' },
    ],
  },
  {
    title: 'API 连接',
    items: [
      { title: 'ComfyUI 本地服务器', content: '默认连接本地 ComfyUI (http://127.0.0.1:8188)。在设置 → 服务器中可修改地址。确保本地 ComfyUI 已启动并加载所需模型。' },
      { title: 'RunningHub 云端', content: '在设置中输入 RunningHub API Key 并连接，即可使用 RTX 4090 48G 云端算力，无需本地配置。' },
      { title: 'TikTok API', content: '在后台管理 → API 连接中配置 TikTok Business API Token，连接后可使用爆款社区和电商运营功能。' },
    ],
  },
];

export default function TopBar() {
  const [showSettings, setShowSettings] = useState(false);
  const [showDocs, setShowDocs] = useState(false);
  const [docSection, setDocSection] = useState(0);
  const [docItem, setDocItem] = useState<number | null>(null);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const { setCurrentPage, currentPage, settings, updateSettings } = useAppStore();

  const toggleTheme = () => {
    const next = settings.theme === 'dark' ? 'dim' : 'dark';
    updateSettings({ theme: next });
  };

  const setLanguage = (lang: string) => {
    updateSettings({ language: lang });
    setShowLangMenu(false);
  };

  const currentLang = languages.find((l) => l.code === settings.language) || languages[0];
  const isDim = settings.theme === 'dim';

  return (
    <>
      <div
        className="shrink-0 h-[48px] flex items-center justify-between px-5"
        style={{ background: '#000000', borderBottom: '1px solid #111111' }}
      >
        {/* Left: Documentation link */}
        <button
          onClick={() => { setShowDocs(true); setDocSection(0); setDocItem(null); }}
          className="flex items-center gap-2 text-[13px] transition-colors hover:opacity-80"
          style={{ color: '#A0AEC0' }}
        >
          <FileText className="w-4 h-4" />
          <span>使用文档</span>
        </button>

        {/* Right: Lang + Theme + Settings + Admin + Avatar */}
        <div className="flex items-center gap-3">
          {/* Language dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowLangMenu((p) => !p)}
              className="flex items-center gap-1 text-[13px] transition-colors hover:opacity-80"
              style={{ color: '#A0AEC0' }}
            >
              <Globe className="w-4 h-4" />
              <span>{currentLang.label}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {showLangMenu && (
              <>
                <div className="fixed inset-0 z-[90]" onClick={() => setShowLangMenu(false)} />
                <div className="absolute right-0 top-full mt-2 py-1.5 z-[100]"
                  style={{ borderRadius: '10px', background: '#0A0A0A', border: '1px solid #222222', boxShadow: '0 8px 24px rgba(0,0,0,0.5)', minWidth: 140 }}>
                  {languages.map((l) => (
                    <button key={l.code} onClick={() => setLanguage(l.code)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] transition-all"
                      style={{ color: settings.language === l.code ? '#FF6B35' : '#A0AEC0', background: settings.language === l.code ? 'rgba(255,107,53,0.06)' : 'transparent' }}
                      onMouseEnter={(e) => { if (settings.language !== l.code) e.currentTarget.style.background = '#111111'; }}
                      onMouseLeave={(e) => { if (settings.language !== l.code) e.currentTarget.style.background = 'transparent'; }}>
                      {settings.language === l.code && <Check className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />}
                      <span className={settings.language === l.code ? '' : 'pl-5.5'}>{l.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="flex items-center justify-center w-8 h-8 transition-colors hover:opacity-80 relative"
            style={{ color: isDim ? '#FF6B35' : '#A0AEC0', borderRadius: '6px', background: isDim ? 'rgba(255,107,53,0.08)' : 'transparent' }}
            title={isDim ? '切换到正常模式' : '切换到夜间模式'}
          >
            {isDim ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Settings - opens modal */}
          <button
            onClick={() => setShowSettings(true)}
            className="flex items-center justify-center w-8 h-8 transition-colors hover:opacity-80"
            style={{ color: '#A0AEC0', borderRadius: '6px' }}
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Admin link */}
          <button
            onClick={() => setCurrentPage('admin')}
            className="flex items-center justify-center w-8 h-8 transition-colors hover:opacity-80"
            style={{
              color: currentPage === 'admin' ? '#FF6B35' : '#A0AEC0',
              borderRadius: '6px',
              background: currentPage === 'admin' ? 'rgba(255,107,53,0.08)' : 'transparent',
            }}
          >
            <Shield className="w-4 h-4" />
          </button>

          {/* Avatar */}
          <div
            className="w-7 h-7 flex items-center justify-center cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #FF6B35, #C41E3A)',
              borderRadius: '50%',
            }}
          >
            <User className="w-3.5 h-3.5" style={{ color: '#FFFFFF' }} />
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && <SettingModal onClose={() => setShowSettings(false)} />}

      {/* Documentation Panel */}
      {showDocs && (
        <div className="fixed inset-0 z-[100]" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} onClick={() => setShowDocs(false)}>
          <div className="absolute left-0 top-0 bottom-0 w-[420px] flex flex-col"
            style={{ background: '#000000', borderRight: '1px solid #222222', boxShadow: '4px 0 30px rgba(0,0,0,0.5)' }}
            onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="shrink-0 px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4" style={{ color: '#FF6B35' }} />
                <h3 className="text-[14px] font-semibold text-white">使用文档</h3>
              </div>
              <button onClick={() => setShowDocs(false)} className="p-1 transition-colors hover:text-white" style={{ color: '#64748B' }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 flex overflow-hidden">
              {/* Section nav */}
              <div className="w-36 shrink-0 py-3 space-y-0.5" style={{ borderRight: '1px solid #1A1A1A' }}>
                {docSections.map((section, i) => (
                  <button key={i} onClick={() => { setDocSection(i); setDocItem(null); }}
                    className="w-full text-left px-4 py-2 text-[11px] transition-all"
                    style={{
                      color: docSection === i ? '#FF6B35' : '#64748B',
                      background: docSection === i ? 'rgba(255,107,53,0.05)' : 'transparent',
                      borderLeft: `2px solid ${docSection === i ? '#FF6B35' : 'transparent'}`,
                    }}>
                    {section.title}
                  </button>
                ))}
              </div>

              {/* Item list + content */}
              <div className="flex-1 flex flex-col min-w-0">
                {/* Items */}
                <div className="shrink-0 p-3 space-y-1" style={{ borderBottom: '1px solid #1A1A1A' }}>
                  {docSections[docSection].items.map((item, i) => (
                    <button key={i} onClick={() => setDocItem(i)}
                      className="w-full text-left px-3 py-2 text-[11px] transition-all"
                      style={{
                        borderRadius: '8px',
                        color: docItem === i ? '#FFFFFF' : '#A0AEC0',
                        background: docItem === i ? '#1A1A1A' : 'transparent',
                      }}>
                      {item.title}
                    </button>
                  ))}
                </div>
                {/* Detail */}
                <div className="flex-1 overflow-y-auto p-5">
                  {docItem !== null ? (
                    <div>
                      <h4 className="text-[13px] font-semibold text-white mb-3">
                        {docSections[docSection].items[docItem].title}
                      </h4>
                      <p className="text-[12px] leading-relaxed" style={{ color: '#A0AEC0' }}>
                        {docSections[docSection].items[docItem].content}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                      <BookOpen className="w-8 h-8 mb-3" style={{ color: '#222222' }} />
                      <p className="text-[12px]" style={{ color: '#64748B' }}>选择左侧条目查看文档</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
