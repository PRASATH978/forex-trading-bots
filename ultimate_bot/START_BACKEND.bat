@echo off
echo Starting Ultimate Bot Backend (port 5003)...
cd backend
pip install -r requirements.txt
python server.py
pause
