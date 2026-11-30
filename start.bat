@echo off
setlocal
chcp 65001 >nul
title 方境 Voxel Frontier
cd /d "%~dp0"

if not exist "package.json" (
  echo [错误] 未找到 package.json，请将本文件放在游戏根目录。
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js。
  echo 请先安装 Node.js LTS：https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 npm。
  echo 请重新安装 Node.js LTS 后再运行本文件。
  pause
  exit /b 1
)

netstat -ano | findstr /C:":5175" | findstr /C:"LISTENING" >nul
if not errorlevel 1 (
  echo 游戏服务已在运行，正在打开浏览器...
  start "" "http://127.0.0.1:5175/"
  pause
  exit /b 0
)

if not exist "node_modules\" (
  echo 首次运行，正在安装游戏依赖...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络后重试。
    pause
    exit /b 1
  )
)

echo 正在启动游戏，浏览器将在几秒后自动打开...
echo 关闭此窗口或按 Ctrl+C 可停止游戏服务。
start "" powershell.exe -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:5175/'"
call npm run dev -- --port 5175 --strictPort
if errorlevel 1 (
  echo [错误] 游戏启动失败，请确认 5175 端口未被其他程序占用。
  pause
  exit /b 1
)

pause
