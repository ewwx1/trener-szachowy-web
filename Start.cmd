@echo off
title Trener szachowy
cd /d "%~dp0"
if not exist node_modules call npm install
node scripts\start.ts
if errorlevel 1 pause
