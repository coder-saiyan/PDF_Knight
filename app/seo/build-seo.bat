@echo off
cd /d "%~dp0\..\.."
python app\seo\build.py --site %1
pause
