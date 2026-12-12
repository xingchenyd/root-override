@echo off
setlocal
pushd "%~dp0" || exit /b 1
title ROOT OVERRIDE - Local game
set "NODE=node.exe"
if exist "runtime\node.exe" set "NODE=.\runtime\node.exe"
set "FLAG="
if /i "%~1"=="--check" set "FLAG=--check"
if /i "%~1"=="--no-open" set "FLAG=--no-open"
"%NODE%" launcher.mjs %FLAG%
set "STATUS=%ERRORLEVEL%"
popd
if not "%STATUS%"=="0" if not "%FLAG%"=="--check" pause
exit /b %STATUS%
