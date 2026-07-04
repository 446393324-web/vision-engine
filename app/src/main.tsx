import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { isTauri } from '@/lib/tauri'

// Tauri 桌面环境初始化
if (isTauri()) {
  document.documentElement.classList.add('tauri-desktop');
  console.log('[Vision Engine] Desktop mode initialized');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
