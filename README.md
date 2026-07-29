# ✈️ Aviator Pro - HTML5 Canvas & WebSocket Crash Multiplier Game Engine

[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=FastAPI&logoColor=white)](https://fastapi.tiangolo.com/)
[![WebSockets](https://img.shields.io/badge/WebSockets-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://websockets.readthedocs.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

A real-time, 60FPS HTML5 Canvas Aviator-style Crash Multiplier game engine built with FastAPI, WebSockets, Provably Fair HMAC-SHA256 seed calculation, and Web Audio API synthesized sound effects.

---

## 🔥 Key Features

- ✈️ **60FPS HTML5 Canvas Flight Engine**: Exponential flight trajectory curve with particle trail effects.
- 🔒 **Provably Fair HMAC-SHA256**: Cryptographically verifiable crash seed algorithm ensuring 100% transparent and unbiased crash points.
- ⚡ **Real-Time WebSocket Synchronization**: Live game loop (`Waiting 5.0s` -> `Flying 1.00x - 100.00x` -> `Crashed / Flew Away!`).
- 💰 **Virtual Wallet & Betting Panel**: Quick chips (`+10`, `+50`, `+100`, `MAX`), instant bet placement, and cash-out multipliers.
- 🔊 **Web Audio Synthesizer**: Engine acceleration pitch, win chime, and crash explosion SFX.

---

## 🛠️ Quick Start & Installation

```bash
# 1. Clone repository
git clone https://github.com/mrali99233/aviator-crash-game.git
cd aviator-crash-game

# 2. Install dependencies
pip install fastapi uvicorn websockets

# 3. Launch server
python server.py
```

Access Game Engine at `http://127.0.0.1:8085`

---

## 📄 License
Licensed under the [MIT License](LICENSE).
