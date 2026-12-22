@echo off
title Loan Origination System
cd /d "%~dp0"
python -c "import flask, sklearn, pandas" 2>nul || python -m pip install -r requirements.txt
python app.py
pause
