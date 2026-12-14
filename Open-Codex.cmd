@echo off
cd /d "%~dp0"
where codex >nul 2>&1
if errorlevel 1 (
  echo Install Codex CLI or open this folder in the Codex desktop app.
  pause
  exit /b 1
)
call codex
