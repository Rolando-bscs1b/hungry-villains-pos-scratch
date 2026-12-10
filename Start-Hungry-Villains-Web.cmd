@echo off
cd /d "%~dp0"
title Hungry Villains POS Scratch
node scripts\serve-web.mjs --open
pause
