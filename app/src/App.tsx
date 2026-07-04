import { useAppStore } from '@/store';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import FloatingAgent from '@/components/FloatingAgent';
import VideoStudioPage from '@/pages/VideoStudioPage';
import PromptBuilderPage from '@/pages/PromptBuilderPage';
import PromptLibPage from '@/pages/PromptLibPage';
import TrendingPage from '@/pages/TrendingPage';
import AIToolsPage from '@/pages/AIToolsPage';
import AgentPage from '@/pages/AgentPage';
import AgentsCenterPage from '@/pages/AgentsCenterPage';
import AgentBuilderPage from '@/pages/AgentBuilderPage';
import AutomationPage from '@/pages/AutomationPage';
import AssetsPage from '@/pages/AssetsPage';
import EcommercePage from '@/pages/EcommercePage';
import KnowledgePage from '@/pages/KnowledgePage';
import SettingsPage from '@/pages/SettingsPage';
import AdminPage from '@/pages/AdminPage';
import CapCutMatePage from '@/pages/CapCutMatePage';
import AgenticHubPage from '@/pages/AgenticHubPage';

const pageMap: Record<string, React.FC> = {
  'video-studio': VideoStudioPage, 'image-studio': VideoStudioPage, 'product-images': VideoStudioPage,
  'prompt-builder': PromptBuilderPage, 'prompt-lib': PromptLibPage, trending: TrendingPage,
  'ai-tools': AIToolsPage, agent: AgentPage, 'agents-center': AgentsCenterPage,
  'agent-builder': AgentBuilderPage, automation: AutomationPage, 'my-assets': AssetsPage,
  ecommerce: EcommercePage, knowledge: KnowledgePage, settings: SettingsPage,
  admin: AdminPage, 'capcut-mate': CapCutMatePage, 'agentic-hub': AgenticHubPage,
};

const agentPages = [
  'video-studio', 'image-studio', 'product-images', 'prompt-builder',
  'trending', 'my-assets', 'agent', 'agents-center', 'agent-builder',
  'automation', 'ai-tools', 'capcut-mate', 'agentic-hub',
];

export default function App() {
  const { currentPage, settings } = useAppStore();
  const PageComponent = pageMap[currentPage] || VideoStudioPage;
  const showAgent = agentPages.includes(currentPage);
  const isDim = settings.theme === 'dim';

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ background: '#000000', filter: isDim ? 'brightness(0.65) contrast(1.1)' : 'none' }}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 relative">
        <TopBar />
        <main className="flex-1 min-h-0 overflow-hidden">
          <PageComponent />
        </main>
        {showAgent && <FloatingAgent />}
      </div>
    </div>
  );
}
