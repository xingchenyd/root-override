@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
if not exist ".\city\launcher.mjs" if exist ".\launcher.mjs" cd ..
title ROOT OVERRIDE - LOST CITY
set "NODE=node.exe"
if exist ".\runtime\node.exe" set "NODE=.\runtime\node.exe"
set "FLAG="
if /i "%~1"=="--check" set "FLAG=--check"
if /i "%~1"=="--no-open" set "FLAG=--no-open"
"%NODE%" ".\city\launcher.mjs" %FLAG%
set "STATUS=%ERRORLEVEL%"
popd
if not "%STATUS%"=="0" if not "%FLAG%"=="--check" pause
exit /b %STATUS%
