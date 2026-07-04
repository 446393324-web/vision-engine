# Vision Engine Changelog

## v1.0.1 (2025-07-02)

### Bug Fixes - Hardcoded Data Removed

- **ComfyUI Status**: Removed hardcoded `'connected'` status, now shows `'disconnected'` by default. Added real health check with "Test Connection" button in Settings.
- **TrendingPage**: Removed `mockTiktokVideos` (6 fake videos) and `mockCompetitors` (3 fake competitors). Now empty until user connects real TikTok account.
- **EcommercePage**: Removed `connectTiktok('mock-token')` fake button. Now shows proper message asking for API key.
- **AdminPage**: Removed hardcoded default user `{id:'u1', name:'admin'}`. Now empty until users are added.
- **AutomationPage**: Renamed `defaultAgents` to `agentOptions` to clarify these are selectable options, not hardcoded data.
- **WorkflowPanel**: Removed `Math.random()` fake progress value, now starts at 0.
- **VideoStudioPage**: Improved clientId generation with proper random suffix.
- **Store Defaults**: Cleared all hardcoded default data:
  - `defaultTasks` → `[]` (was 2 fake tasks)
  - `defaultDocs` → `[]` (was 2 fake documents)
  - `defaultAgents` → `[]` (was 3 fake agents)

### New Features

- **One-Click Upgrade**: Added `upgrade.bat` (Windows) and `upgrade.sh` (Linux/Mac)
  - Auto-backup before upgrade
  - Auto-install dependencies
  - Auto-rebuild frontend + Tauri
  - `rollback.bat` / `rollback.sh` to restore if upgrade fails
- **Version Tracking**: Added `.version` file (current: `1.0.1`)

---

## v1.0.0 (2025-06-30)

### Initial Release

- React + TypeScript + Vite + Tailwind CSS + shadcn/ui frontend
- Express backend with LLM proxy, RAG, task scheduling
- Tauri desktop app packaging
- Video Studio with ComfyUI integration
- Image Studio with Stable Diffusion workflows
- 3D Studio with Tripo API
- Prompt Builder with AI generation
- Knowledge Base with RAG Q&A
- Automation Tasks
- AI Tools marketplace
- Settings panel with 11 tabs
- Admin dashboard
