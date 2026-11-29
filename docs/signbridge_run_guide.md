# SignBridge – Run & Demo Guide

## 1. Start the Flask Backend API
From `C:\EDI\EDI_ISL-convertor-project`:
```powershell
.\cv-module\venv\Scripts\python.exe -m pipeline.app
```
The API listens on `http://127.0.0.1:5000`.

## 2. Start the React Web Dashboard
From `C:\EDI\EDI_ISL-convertor-project\frontend`:
```powershell
npm run dev
```
Open `http://localhost:5173` in Chrome or Edge.

## 3. Load the Chrome Extension (Google Meet / Zoom)
1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select `C:\EDI\EDI_ISL-convertor-project\extension`.
4. Ensure the Flask backend is running (`http://127.0.0.1:5000`).
5. Join or open `https://meet.google.com/` or `https://zoom.us/` to see the draggable SignBridge floating panel.

## 4. Run Automated Tests
From `C:\EDI\EDI_ISL-convertor-project`:
```powershell
.\cv-module\venv\Scripts\python.exe -m pytest tests -v
```
