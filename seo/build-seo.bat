@echo off
cd /d "%~dp0\.."
python seo\build.py --site %1
pause
