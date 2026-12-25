@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0portable\node.exe" (
  echo This shortcut needs the Windows portable package.
  echo For GitHub source, install Node.js 24 and run these commands:
  echo   cd web-project
  echo   npm ci
  echo   npm run dev
  if not defined MINDGAP_NO_PAUSE pause
  exit /b 1
)
set "PATH=%~dp0portable;%PATH%"
"%~dp0portable\node.exe" "%~dp0portable\workbench.mjs" dev
set "STUDY_RESULT=%ERRORLEVEL%"
if not "%STUDY_RESULT%"=="0" if not defined MINDGAP_NO_PAUSE pause
exit /b %STUDY_RESULT%
