import { useState, useEffect } from 'react';
import {
  Play, Square, Plus, Clock, CheckCircle, AlertCircle, Trash2, Edit3, X, Check,
  Globe, Bot, Send, Loader2
} from 'lucide-react';
import { useAppStore } from '@/store';
import type { AutomationTask } from '@/store';
import { createTask, deleteTask } from '@/services/veApi';
import '../App.css';

const statusCfg = {
  running: { color: '#22c55e', bg: '#22c55e12', icon: Play, label: '运行中' },
  paused: { color: '#eab308', bg: '#eab30812', icon: Square, label: '已暂停' },
  completed: { color: '#F97316', bg: '#F9731612', icon: CheckCircle, label: '已完成' },
  error: { color: '#F97316', bg: '#F9731612', icon: AlertCircle, label: '异常' },
};

const scheduleOptions = ['每天 09:00', '每天 12:00, 18:00', '每天 23:00', '每30分钟', '每小时', '手动触发'];

const domesticPlatforms = ['抖音', '小红书', '快手', '淘宝', '京东', '拼多多', 'B站', '微博', '微信视频号'];
const internationalPlatforms = ['TikTok', 'Instagram', 'YouTube', 'Amazon', 'eBay', 'Shopee', 'Facebook', 'X/Twitter', 'Lazada'];

interface TaskForm {
  name: string; desc: string; schedule: string;
  platform: string; platformCustom: string; platformRegion: 'domestic' | 'international';
  agentId: string; reportTo: string;
}

const emptyForm: TaskForm = {
  name: '', desc: '', schedule: '每天 09:00',
  platform: '', platformCustom: '', platformRegion: 'domestic',
  agentId: '', reportTo: '',
};

/* Calculate next run time based on schedule string */
function calcNextRun(schedule: string): string {
  const now = new Date();
  if (schedule === '手动触发') return '手动';
  if (schedule === '每30分钟') {
    const next = new Date(now.getTime() + 30 * 60000);
    return `${next.getHours().toString().padStart(2, '0')}:${next.getMinutes().toString().padStart(2, '0')}`;
  }
  if (schedule === '每小时') {
    const next = new Date(now.getTime() + 60 * 60000);
    return `${next.getHours().toString().padStart(2, '0')}:${next.getMinutes().toString().padStart(2, '0')}`;
  }
  // Extract time from schedules like "每天 09:00"
  const match = schedule.match(/(\d{1,2}):(\d{2})/);
  if (match) {
    const [_, h, m] = match;
    return `${h.padStart(2, '0')}:${m}`;
  }
  return '待定';
}

function getPlatformDisplay(task: AutomationTask): string {
  if (task.platform.startsWith('自定义:')) return task.platform.replace('自定义:', '');
  return task.platform;
}

export default function AutomationPage() {
  const { automationTasks, addAutomationTask, removeAutomationTask, updateAutomationTask, agents: defaultAgents } = useAppStore();
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newForm, setNewForm] = useState<TaskForm>({ ...emptyForm });
  const [editForm, setEditForm] = useState<TaskForm>({ ...emptyForm });
  const [syncingTask, setSyncingTask] = useState<string | null>(null);

  // Sync running task lastRun times periodically
  useEffect(() => {
    const interval = setInterval(() => {
      const runningTasks = automationTasks.filter((t) => t.status === 'running');
      runningTasks.forEach((t) => {
        const now = new Date();
        updateAutomationTask(t.id, { lastRun: `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}` });
      });
    }, 60000);
    return () => clearInterval(interval);
  }, [automationTasks, updateAutomationTask]);

  const toggleStatus = (id: string) => {
    const t = automationTasks.find((x) => x.id === id);
    if (!t) return;
    const next = t.status === 'running' ? 'paused' : t.status === 'paused' ? 'running' : t.status;
    updateAutomationTask(id, { status: next, lastRun: next === 'running' ? '刚刚' : t.lastRun });
  };

  const formToTask = (form: TaskForm) => ({
    name: form.name,
    desc: form.desc,
    schedule: form.schedule,
    platform: form.platform === '自定义' ? `自定义:${form.platformCustom}` : form.platform,
    platformRegion: form.platformRegion,
    agentId: form.agentId,
    reportTo: form.reportTo,
  });

  const taskToForm = (task: AutomationTask): TaskForm => ({
    name: task.name,
    desc: task.desc,
    schedule: task.schedule,
    platform: task.platform.startsWith('自定义:') ? '自定义' : task.platform,
    platformCustom: task.platform.startsWith('自定义:') ? task.platform.replace('自定义:', '') : '',
    platformRegion: task.platformRegion,
    agentId: task.agentId,
    reportTo: task.reportTo,
  });

  const startAdd = () => { setShowAdd(true); setNewForm({ ...emptyForm }); };
  const cancelAdd = () => setShowAdd(false);
  const confirmAdd = async () => {
    if (!newForm.name.trim()) { alert('请输入任务名称'); return; }
    if (!newForm.platform && !newForm.platformCustom) { alert('请选择或输入关联平台'); return; }
    setSyncingTask('creating');
    const base = formToTask(newForm);
    const task: AutomationTask = {
      id: `task-${Date.now()}`,
      name: base.name || '', desc: base.desc || '',
      status: 'paused', schedule: base.schedule || '手动触发',
      lastRun: '从未', nextRun: calcNextRun(base.schedule || '手动触发'),
      platform: base.platform || '', platformRegion: base.platformRegion || 'domestic',
      agentId: base.agentId || '', reportTo: base.reportTo || '',
    };
    addAutomationTask(task);
    // Send to backend for real scheduling
    try {
      await createTask({
        id: task.id,
        name: task.name,
        desc: task.desc,
        schedule: task.schedule,
        platform: task.platform,
        platformRegion: task.platformRegion,
        agentId: task.agentId,
        reportTo: task.reportTo,
      });
    } catch (err: any) {
      alert(`Backend sync failed: ${err.message}\n\nThe task was created locally but could not be synced to the backend. Please check:\n1. Backend server is running on port 3456\n2. Network connection is stable`);
    }
    setSyncingTask(null);
    setShowAdd(false);
  };

  const handleDeleteTask = async (id: string) => {
    if (!window.confirm('确定要删除这个任务吗？')) return;
    setSyncingTask(id);
    removeAutomationTask(id);
    try { await deleteTask(id); } catch (e) { /* silent fail */ }
    setSyncingTask(null);
  };

  const startEdit = (t: AutomationTask) => { setEditingId(t.id); setEditForm(taskToForm(t)); };
  const cancelEdit = () => setEditingId(null);
  const confirmEdit = () => {
    if (!editingId || !editForm.name.trim()) return;
    updateAutomationTask(editingId, formToTask(editForm) as Partial<AutomationTask>);
    setEditingId(null);
  };

  /* handleDeleteTask is defined above with backend sync */

  const platformOptions = newForm.platformRegion === 'domestic' ? domesticPlatforms : internationalPlatforms;
  const editPlatformOptions = editForm.platformRegion === 'domestic' ? domesticPlatforms : internationalPlatforms;

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 px-10 pt-8 pb-5 flex items-center justify-between">
        <div><h1 className="text-[24px] font-bold text-white">AutoControl</h1><p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>自动化任务调度中心 · {automationTasks.length} 个任务</p></div>
        <button onClick={startAdd} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2.5 text-[13px]"><Plus className="w-4 h-4" />新建任务</button>
      </div>

      {/* ===== ADD FORM ===== */}
      {showAdd && (
        <div className="shrink-0 px-10 pb-4">
          <div className="ve-card p-5" style={{ borderRadius: '16px', borderColor: '#FF6B35' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[14px] font-semibold text-white">新建自动化任务</h3>
              <button onClick={cancelAdd} className="p-1" style={{ color: '#64748B' }}><X className="w-4 h-4" /></button>
            </div>

            {/* Row 1: name + schedule + desc */}
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>任务名称 *</label>
                <input value={newForm.name} onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))} placeholder="输入任务名称..." className="ve-input w-full px-3 py-2 text-[13px]" /></div>
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>调度周期</label>
                <select value={newForm.schedule} onChange={(e) => setNewForm((p) => ({ ...p, schedule: e.target.value }))} className="ve-input w-full px-3 py-2 text-[13px]">{scheduleOptions.map((s) => <option key={s}>{s}</option>)}</select></div>
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>描述</label>
                <input value={newForm.desc} onChange={(e) => setNewForm((p) => ({ ...p, desc: e.target.value }))} placeholder="任务描述..." className="ve-input w-full px-3 py-2 text-[13px]" /></div>
            </div>

            {/* Row 2: platform region + platform + custom */}
            <div className="grid grid-cols-4 gap-4 mb-4">
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>平台区域</label>
                <div className="flex" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #333333' }}>
                  <button onClick={() => setNewForm((p) => ({ ...p, platformRegion: 'domestic', platform: '' }))} className="flex-1 py-2 text-[11px] transition-all"
                    style={{ borderRadius: '10px 0 0 10px', background: newForm.platformRegion === 'domestic' ? 'rgba(255,107,53,0.1)' : 'transparent', color: newForm.platformRegion === 'domestic' ? '#FF6B35' : '#64748B' }}>国内</button>
                  <button onClick={() => setNewForm((p) => ({ ...p, platformRegion: 'international', platform: '' }))} className="flex-1 py-2 text-[11px] transition-all"
                    style={{ borderRadius: '0 10px 10px 0', background: newForm.platformRegion === 'international' ? 'rgba(59,130,246,0.1)' : 'transparent', color: newForm.platformRegion === 'international' ? '#3B82F6' : '#64748B' }}>国外</button>
                </div>
              </div>
              <div className="col-span-2"><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>关联平台 *</label>
                <div className="flex gap-2">
                  <select value={newForm.platform} onChange={(e) => setNewForm((p) => ({ ...p, platform: e.target.value }))} className="ve-input flex-1 px-3 py-2 text-[13px]">
                    <option value="">选择平台...</option>
                    {platformOptions.map((p) => <option key={p}>{p}</option>)}
                    <option value="自定义">自定义</option>
                  </select>
                  {newForm.platform === '自定义' && (
                    <input value={newForm.platformCustom} onChange={(e) => setNewForm((p) => ({ ...p, platformCustom: e.target.value }))} placeholder="输入平台名称..." className="ve-input flex-1 px-3 py-2 text-[13px]" />
                  )}
                </div>
              </div>
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>执行 Agent</label>
                <select value={newForm.agentId} onChange={(e) => setNewForm((p) => ({ ...p, agentId: e.target.value }))} className="ve-input w-full px-3 py-2 text-[13px]">
                  <option value="">未分配</option>
                  {defaultAgents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>

            {/* Row 3: report destination */}
            <div className="mb-4">
              <label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>任务完成后汇报位置</label>
              <input value={newForm.reportTo} onChange={(e) => setNewForm((p) => ({ ...p, reportTo: e.target.value }))}
                placeholder="如：Agent 群聊 / 通知中心 / 邮箱 / Webhook URL..." className="ve-input w-full px-3 py-2 text-[13px]" />
            </div>

            <div className="flex gap-2">
              <button onClick={confirmAdd} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[12px]"><Check className="w-3.5 h-3.5" />确认创建</button>
              <button onClick={cancelAdd} className="ve-btn-secondary flex items-center gap-1.5 px-4 py-2 text-[12px]"><X className="w-3.5 h-3.5" />取消</button>
            </div>
          </div>
        </div>
      )}

      {/* ===== TASK LIST ===== */}
      <div className="flex-1 overflow-y-auto px-10 pb-10 space-y-3">
        {automationTasks.map((task) => {
          const cfg = statusCfg[task.status]; const StatusIcon = cfg.icon;
          const isEditing = editingId === task.id;
          const agent = defaultAgents.find((a) => a.id === task.agentId);

          if (isEditing) {
            return (
              <div key={task.id} className="ve-card p-5" style={{ borderRadius: '16px', borderColor: '#3B82F6' }}>
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>任务名称</label>
                    <input value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} className="ve-input w-full px-3 py-2 text-[13px]" /></div>
                  <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>调度周期</label>
                    <select value={editForm.schedule} onChange={(e) => setEditForm((p) => ({ ...p, schedule: e.target.value }))} className="ve-input w-full px-3 py-2 text-[13px]">{scheduleOptions.map((s) => <option key={s}>{s}</option>)}</select></div>
                  <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>描述</label>
                    <input value={editForm.desc} onChange={(e) => setEditForm((p) => ({ ...p, desc: e.target.value }))} className="ve-input w-full px-3 py-2 text-[13px]" /></div>
                </div>
                <div className="grid grid-cols-4 gap-4 mb-4">
                  <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>平台区域</label>
                    <div className="flex" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #333333' }}>
                      <button onClick={() => setEditForm((p) => ({ ...p, platformRegion: 'domestic', platform: '' }))} className="flex-1 py-2 text-[11px] transition-all"
                        style={{ borderRadius: '10px 0 0 10px', background: editForm.platformRegion === 'domestic' ? 'rgba(255,107,53,0.1)' : 'transparent', color: editForm.platformRegion === 'domestic' ? '#FF6B35' : '#64748B' }}>国内</button>
                      <button onClick={() => setEditForm((p) => ({ ...p, platformRegion: 'international', platform: '' }))} className="flex-1 py-2 text-[11px] transition-all"
                        style={{ borderRadius: '0 10px 10px 0', background: editForm.platformRegion === 'international' ? 'rgba(59,130,246,0.1)' : 'transparent', color: editForm.platformRegion === 'international' ? '#3B82F6' : '#64748B' }}>国外</button>
                    </div>
                  </div>
                  <div className="col-span-2"><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>关联平台</label>
                    <div className="flex gap-2">
                      <select value={editForm.platform} onChange={(e) => setEditForm((p) => ({ ...p, platform: e.target.value }))} className="ve-input flex-1 px-3 py-2 text-[13px]">
                        <option value="">选择平台...</option>
                        {editPlatformOptions.map((p) => <option key={p}>{p}</option>)}
                        <option value="自定义">自定义</option>
                      </select>
                      {editForm.platform === '自定义' && (
                        <input value={editForm.platformCustom} onChange={(e) => setEditForm((p) => ({ ...p, platformCustom: e.target.value }))} placeholder="输入平台名称..." className="ve-input flex-1 px-3 py-2 text-[13px]" />
                      )}
                    </div>
                  </div>
                  <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>执行 Agent</label>
                    <select value={editForm.agentId} onChange={(e) => setEditForm((p) => ({ ...p, agentId: e.target.value }))} className="ve-input w-full px-3 py-2 text-[13px]">
                      <option value="">未分配</option>
                      {defaultAgents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="mb-4">
                  <label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>汇报位置</label>
                  <input value={editForm.reportTo} onChange={(e) => setEditForm((p) => ({ ...p, reportTo: e.target.value }))}
                    placeholder="汇报位置..." className="ve-input w-full px-3 py-2 text-[13px]" />
                </div>
                <div className="flex gap-2">
                  <button onClick={confirmEdit} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[12px]"><Check className="w-3.5 h-3.5" />保存</button>
                  <button onClick={cancelEdit} className="ve-btn-secondary flex items-center gap-1.5 px-4 py-2 text-[12px]"><X className="w-3.5 h-3.5" />取消</button>
                </div>
              </div>
            );
          }

          return (
            <div key={task.id} className="ve-card p-5" style={{ borderRadius: '20px' }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center shrink-0" style={{ borderRadius: '12px', background: cfg.bg }}>
                    <StatusIcon className="w-5 h-5" style={{ color: cfg.color }} />
                  </div>
                  <div>
                    <h3 className="text-[13px] font-semibold text-white">{task.name}</h3>
                    <p className="text-[11px]" style={{ color: '#A0AEC0' }}>{task.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-2.5 py-1" style={{ borderRadius: '8px', background: cfg.bg }}>
                    <StatusIcon className="w-3 h-3" style={{ color: cfg.color }} /><span className="text-[11px] font-medium" style={{ color: cfg.color }}>{cfg.label}</span>
                  </div>
                  <button onClick={() => toggleStatus(task.id)} className="p-1.5 transition-colors"
                    style={{ color: task.status === 'running' ? '#F97316' : '#22c55e', borderRadius: '8px', background: task.status === 'running' ? 'rgba(249,115,22,0.06)' : 'rgba(34,197,94,0.06)' }}>
                    {task.status === 'running' ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button onClick={() => startEdit(task)} className="p-1.5 transition-colors hover:text-[#FFFFFF]" style={{ color: '#A0AEC0', borderRadius: '8px' }}><Edit3 className="w-4 h-4" /></button>
                  <button onClick={() => handleDeleteTask(task.id)} disabled={syncingTask === task.id} className="p-1.5 transition-colors hover:text-[#EA580C]" style={{ color: syncingTask === task.id ? '#374151' : '#A0AEC0', borderRadius: '8px' }}>
                    {syncingTask === task.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Task metadata */}
              <div className="flex items-center gap-4 mt-4 pt-4 flex-wrap" style={{ borderTop: '1px solid #222222' }}>
                {/* Platform */}
                {task.platform && (
                  <div className="flex items-center gap-1.5">
                    <Globe className="w-3 h-3" style={{ color: task.platformRegion === 'domestic' ? '#FF6B35' : '#3B82F6' }} />
                    <span className="text-[10px] px-1.5 py-0.5 font-medium" style={{
                      borderRadius: '4px',
                      background: task.platformRegion === 'domestic' ? 'rgba(255,107,53,0.08)' : 'rgba(59,130,246,0.08)',
                      color: task.platformRegion === 'domestic' ? '#FF6B35' : '#3B82F6',
                    }}>
                      {task.platformRegion === 'domestic' ? '国内' : '国外'}
                    </span>
                    <span className="text-[11px] text-white">{getPlatformDisplay(task)}</span>
                  </div>
                )}
                {/* Agent */}
                {task.agentId && agent && (
                  <div className="flex items-center gap-1.5">
                    <Bot className="w-3 h-3" style={{ color: agent.color }} />
                    <span className="w-4 h-4 flex items-center justify-center text-[8px] font-bold" style={{ borderRadius: '4px', background: agent.color + '15', color: agent.color }}>{agent.icon}</span>
                    <span className="text-[11px]" style={{ color: '#A0AEC0' }}>{agent.name}</span>
                  </div>
                )}
                {!task.agentId && (
                  <div className="flex items-center gap-1.5">
                    <Bot className="w-3 h-3" style={{ color: '#64748B' }} />
                    <span className="text-[11px]" style={{ color: '#64748B' }}>未分配 Agent</span>
                  </div>
                )}
                {/* Report to */}
                {task.reportTo && (
                  <div className="flex items-center gap-1.5">
                    <Send className="w-3 h-3" style={{ color: '#22c55e' }} />
                    <span className="text-[11px]" style={{ color: '#A0AEC0' }}>汇报至</span>
                    <span className="text-[11px] text-white">{task.reportTo}</span>
                  </div>
                )}
                {/* Schedule */}
                <div className="flex items-center gap-1.5 text-[11px]" style={{ color: '#A0AEC0' }}><Clock className="w-3 h-3" /><span>{task.schedule}</span></div>
                <div className="text-[11px]" style={{ color: '#A0AEC0' }}>上次: <span className="text-white">{task.lastRun}</span></div>
                <div className="text-[11px]" style={{ color: '#A0AEC0' }}>下次: <span style={{ color: '#F97316' }}>{task.nextRun}</span></div>
              </div>
            </div>
          );
        })}

        {automationTasks.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48">
            <Clock className="w-10 h-10 mb-3" style={{ color: '#222222' }} />
            <p className="text-[14px] font-medium text-white mb-1">暂无自动化任务</p>
            <p className="text-[12px]" style={{ color: '#64748B' }}>点击「新建任务」创建你的第一个自动化任务</p>
          </div>
        )}
      </div>
    </div>
  );
}
