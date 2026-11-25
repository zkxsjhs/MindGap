@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0portable\node.exe" (
  echo Please extract the entire StudyDock ZIP before starting this file.
  if not defined STUDYDOCK_NO_PAUSE pause
  exit /b 1
)
set "PATH=%~dp0portable;%PATH%"
"%~dp0portable\node.exe" "%~dp0portable\workbench.mjs" build
set "STUDY_RESULT=%ERRORLEVEL%"
if not defined STUDYDOCK_NO_PAUSE pause
exit /b %STUDY_RESULT%
