@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv || python -m venv .venv || goto fail
)
if not exist ".venv\installed" (
  ".venv\Scripts\python.exe" -m pip install -r backend\requirements.txt || goto fail
  echo installed > .venv\installed
)
if not exist "frontend\dist\index.html" (
  pushd frontend
  call npm ci || goto fail
  call npm run build || goto fail
  popd
)
echo Open http://127.0.0.1:8000 after the server starts.
".venv\Scripts\python.exe" -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
if errorlevel 1 goto fail
exit /b 0
:fail
echo Setup failed. Check the errors above and the prerequisites in README.md.
pause
exit /b 1
