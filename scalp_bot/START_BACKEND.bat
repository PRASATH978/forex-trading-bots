@echo off
echo Starting Scalp Pro Bot Backend (port 5002)...
cd backend
pip install -r requirements.txt
python server.py
pause
