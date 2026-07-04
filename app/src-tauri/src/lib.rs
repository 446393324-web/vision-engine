use std::process::Stdio;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, State};
use tokio::process::Command;
use tokio::time::{sleep, Duration};
use tauri_plugin_updater::UpdaterExt;

// 全局状态：后端进程是否运行
struct BackendState {
    running: AtomicBool,
    port: std::sync::Mutex<u16>,
}

/// 启动后端 Express 服务
async fn start_backend(app_handle: &tauri::AppHandle) -> Result<u16, String> {
    let app_dir = app_handle.path().app_data_dir()
        .map_err(|e| format!("无法获取应用目录: {}", e))?;
    
    let backend_dir = app_dir.join("backend");
    let server_js = backend_dir.join("src/server.js");

    // 如果 app_data_dir 中没有后端，尝试从应用包中复制
    if !server_js.exists() {
        let resource_dir = app_handle.path().resource_dir()
            .map_err(|e| format!("无法获取资源目录: {}", e))?;
        let bundled_backend = resource_dir.join("backend");
        
        if bundled_backend.exists() {
            // 复制后端到可写目录
            copy_dir_all(&bundled_backend, &backend_dir)
                .map_err(|e| format!("复制后端失败: {}", e))?;
        } else {
            // 开发模式：直接使用项目目录
            let project_backend = std::env::current_dir()
                .unwrap_or_default()
                .join("backend");
            if project_backend.exists() {
                return start_node_backend(&project_backend).await;
            }
        }
    }

    start_node_backend(&backend_dir).await
}

/// 启动 Node.js 后端进程
async fn start_node_backend(backend_dir: &std::path::Path) -> Result<u16, String> {
    let port = find_free_port(3456).await?;
    
    let server_js = backend_dir.join("src/server.js");
    if !server_js.exists() {
        return Err(format!("后端文件不存在: {:?}", server_js));
    }

    // 检查 node 是否可用
    let node_check = Command::new("node")
        .arg("--version")
        .output()
        .await;
    
    if node_check.is_err() {
        return Err("未检测到 Node.js，请先安装 Node.js (>=18)".to_string());
    }

    // 检查 npm_modules
    let node_modules = backend_dir.join("node_modules");
    if !node_modules.exists() {
        // 尝试安装依赖
        let npm_install = Command::new("npm")
            .arg("install")
            .current_dir(&backend_dir)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .await;
        
        if npm_install.is_err() || !npm_install.unwrap().success() {
            return Err("后端依赖安装失败，请手动运行: cd backend && npm install".to_string());
        }
    }

    // 启动后端进程
    let port_env = format!("VE_PORT={}", port);
    let child = Command::new("node")
        .arg(&server_js)
        .env("VE_PORT", port.to_string())
        .current_dir(&backend_dir)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();

    match child {
        Ok(mut process) => {
            // 等待后端就绪
            let health_url = format!("http://127.0.0.1:{}/api/health", port);
            let mut retries = 0;
            let max_retries = 30;
            
            while retries < max_retries {
                sleep(Duration::from_millis(500)).await;
                
                if let Ok(response) = reqwest::get(&health_url).await {
                    if response.status().is_success() {
                        return Ok(port);
                    }
                }
                
                // 检查进程是否还在运行
                match process.try_wait() {
                    Ok(Some(status)) => {
                        return Err(format!("后端进程退出，状态码: {:?}", status));
                    }
                    _ => {}
                }
                
                retries += 1;
            }
            
            Err("后端启动超时".to_string())
        }
        Err(e) => Err(format!("启动后端失败: {}", e)),
    }
}

/// 查找可用端口
async fn find_free_port(start: u16) -> Result<u16, String> {
    for port in start..(start + 100) {
        if let Ok(listener) = tokio::net::TcpListener::bind(format!("127.0.0.1:{}", port)).await {
            drop(listener);
            return Ok(port);
        }
    }
    Err("无法找到可用端口".to_string())
}

/// 复制目录
fn copy_dir_all(src: &std::path::Path, dst: &std::path::Path) -> std::io::Result<()> {
    if !dst.exists() {
        std::fs::create_dir_all(dst)?;
    }
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        if ty.is_dir() {
            copy_dir_all(&entry.path(), &dst.join(entry.file_name()))?;
        } else {
            std::fs::copy(entry.path(), dst.join(entry.file_name()))?;
        }
    }
    Ok(())
}

#[tauri::command]
async fn get_backend_port(state: State<'_, Arc<BackendState>>) -> Result<u16, String> {
    let port = state.port.lock().unwrap();
    Ok(*port)
}

#[tauri::command]
async fn check_backend_health(state: State<'_, Arc<BackendState>>) -> Result<bool, String> {
    let port = *state.port.lock().unwrap();
    let url = format!("http://127.0.0.1:{}/api/health", port);
    
    match reqwest::get(&url).await {
        Ok(response) => Ok(response.status().is_success()),
        Err(_) => Ok(false),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let backend_state = Arc::new(BackendState {
        running: AtomicBool::new(false),
        port: std::sync::Mutex::new(3456),
    });

    tauri::Builder::default()
        .manage(backend_state.clone())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_log::Builder::default().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            get_backend_port,
            check_backend_health,
            check_update,
            install_update,
        ])
        .setup(move |app| {
            // 启动后端服务
            let app_handle = app.handle().clone();
            let state = backend_state.clone();

            tauri::async_runtime::spawn(async move {
                match start_backend(&app_handle).await {
                    Ok(port) => {
                        let mut p = state.port.lock().unwrap();
                        *p = port;
                        state.running.store(true, Ordering::Relaxed);
                        log::info!("后端服务已启动，端口: {}", port);
                    }
                    Err(e) => {
                        log::error!("后端启动失败: {}", e);
                        // 不阻塞前端，后端可稍后手动启动
                    }
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

/// 检查更新 - 返回 (是否有更新, 版本号, 更新说明)
#[tauri::command]
async fn check_update(app: tauri::AppHandle) -> Result<(bool, String, String), String> {
    match app.updater() {
        Ok(updater) => {
            match updater.check().await {
                Ok(Some(update)) => {
                    let version = update.version.clone();
                    let notes = update.body.clone().unwrap_or_else(|| "有新版本可用".to_string());
                    Ok((true, version, notes))
                }
                Ok(None) => Ok((false, String::new(), String::new())),
                Err(e) => Err(format!("检查更新失败: {}", e)),
            }
        }
        Err(e) => Err(format!("获取更新器失败: {}", e)),
    }
}

/// 下载并安装更新
#[tauri::command]
async fn install_update(app: tauri::AppHandle) -> Result<(), String> {
    match app.updater() {
        Ok(updater) => {
            match updater.check().await {
                Ok(Some(update)) => {
                    let mut downloaded = 0;
                    match update
                        .download_and_install(
                            |chunk_length, content_length| {
                                downloaded += chunk_length;
                                if let Some(total) = content_length {
                                    let percent = (downloaded as f64 / total as f64 * 100.0) as u32;
                                    log::info!("下载进度: {}%", percent);
                                }
                            },
                            || {
                                log::info!("下载完成，开始安装...");
                            },
                        )
                        .await
                    {
                        Ok(_) => Ok(()),
                        Err(e) => Err(format!("安装失败: {}", e)),
                    }
                }
                Ok(None) => Err("没有可用更新".to_string()),
                Err(e) => Err(format!("检查更新失败: {}", e)),
            }
        }
        Err(e) => Err(format!("获取更新器失败: {}", e)),
    }
}
