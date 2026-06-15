@echo off
echo Starting ICT Silver Bullet Bot Backend (port 5001)...
cd backend
pip install -r requirements.txt
python server.py
pause
