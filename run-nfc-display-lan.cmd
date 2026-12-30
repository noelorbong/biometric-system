@echo off
cd /d "%~dp0"
echo Starting the concurrent NFC display server with SSE on port 8003.
echo Keep the existing biometric PHP server running on port 8000.
echo On another computer, open http://THIS-PC-IP:8003/main/nfc/display and sign in.
echo Keep this window open. Press Ctrl+C to stop this display server.
node scripts/nfc-display-server.mjs --host 0.0.0.0 --port 8003 --upstream http://127.0.0.1:8000
if errorlevel 1 pause
