/**
 * Tauri 桌面环境检测与适配
 * 当在 Tauri 桌面应用中运行时，自动调整后端 API 地址
 */

// 检测是否在 Tauri 环境中
export function isTauri(): boolean {
  return !!(window as any).__TAURI_INTERNALS__ || !!(window as any).__TAURI__;
}

// 获取后端 API 基础 URL
export function getApiBaseUrl(): string {
  // Tauri 环境中后端自动启动在本地端口
  if (isTauri()) {
    // 默认端口，Tauri 启动后会自动更新
    return 'http://127.0.0.1:3456';
  }
  // 浏览器环境：使用相对路径或配置的路径
  return (import.meta as any).env?.VITE_API_URL || 'http://127.0.0.1:3456';
}

// Tauri 文件系统操作（替代原生文件选择）
export async function openFileDialog(options?: {
  multiple?: boolean;
  filters?: { name: string; extensions: string[] }[];
}): Promise<string[]> {
  if (isTauri()) {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const result = await open({
        multiple: options?.multiple ?? false,
        filters: options?.filters,
      });
      if (Array.isArray(result)) return result;
      if (result) return [result];
      return [];
    } catch {
      // 降级到原生文件选择
      return nativeFileSelect(options);
    }
  }
  return nativeFileSelect(options);
}

// 原生文件选择（降级方案）
function nativeFileSelect(options?: {
  multiple?: boolean;
  filters?: { name: string; extensions: string[] }[];
}): Promise<string[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = options?.multiple ?? false;
    if (options?.filters) {
      const accept = options.filters
        .flatMap((f) => f.extensions.map((e) => `.${e}`))
        .join(',');
      input.accept = accept;
    }
    input.onchange = () => {
      const files = Array.from(input.files || []).map((f) => f.name);
      resolve(files);
    };
    input.click();
  });
}

// 打开外部链接（在系统浏览器中打开）
export async function openExternal(url: string): Promise<void> {
  if (isTauri()) {
    try {
      const { open } = await import('@tauri-apps/plugin-shell');
      await open(url);
      return;
    } catch {
      window.open(url, '_blank');
    }
  } else {
    window.open(url, '_blank');
  }
}

// 导出 Tauri 状态
export const tauriState = {
  isDesktop: isTauri(),
  apiUrl: getApiBaseUrl(),
};

if (isTauri()) {
  console.log('[Tauri] Desktop mode detected');
  console.log('[Tauri] API URL:', getApiBaseUrl());
}
