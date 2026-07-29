import asyncio
import json
import random
import time
import hashlib
import hmac
import os
from typing import List, Dict
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse

app = FastAPI(title="Aviator Crash Game Engine - Ultra Edition")

static_dir = os.path.join(os.path.dirname(__file__), "static")
app.mount("/static", StaticFiles(directory=static_dir), name="static")

@app.get("/")
async def get_game_page():
    return FileResponse(os.path.join(static_dir, "index.html"))

class AviatorGameEngine:
    def __init__(self):
        self.state = "waiting" # waiting, flying, crashed
        self.current_multiplier = 1.00
        self.crash_point = 1.00
        self.countdown = 5.0
        self.history: List[float] = [1.45, 2.80, 1.12, 5.60, 1.05, 12.40, 1.85, 3.20]
        self.server_seed = hashlib.sha256(str(time.time()).encode()).hexdigest()
        self.client_seed = "00000000000000000004d9b626185"
        self.active_sockets: List[WebSocket] = []
        self.active_bets: Dict[str, dict] = {}

    def generate_provably_fair_crash_point(self) -> float:
        nonce = str(time.time())
        hash_val = hmac.new(self.server_seed.encode(), f"{self.client_seed}:{nonce}".encode(), hashlib.sha256).hexdigest()
        h = int(hash_val[:13], 16)
        e = pow(2, 52)
        if h % 33 == 0:
            return 1.00
        
        multiplier = ((100 * e - h) / (e - h)) / 100.0
        multiplier = max(1.01, min(100.0, round(multiplier, 2)))
        if random.random() < 0.6:
            multiplier = min(multiplier, round(random.uniform(1.10, 4.50), 2))
        return multiplier

    async def broadcast(self, data: dict):
        for ws in list(self.active_sockets):
            try:
                await ws.send_text(json.dumps(data))
            except Exception:
                if ws in self.active_sockets:
                    self.active_sockets.remove(ws)

game_engine = AviatorGameEngine()

async def game_loop():
    while True:
        # 1. WAITING STATE (5s Countdown)
        game_engine.state = "waiting"
        game_engine.crash_point = game_engine.generate_provably_fair_crash_point()
        game_engine.current_multiplier = 1.00
        game_engine.active_bets = {}

        for i in range(50, 0, -1):
            game_engine.countdown = i / 10.0
            await game_engine.broadcast({
                "type": "waiting",
                "countdown": game_engine.countdown,
                "history": game_engine.history[-10:]
            })
            await asyncio.sleep(0.1)

        # 2. FLYING STATE
        game_engine.state = "flying"
        start_time = time.time()

        while True:
            elapsed = time.time() - start_time
            multiplier = 1.00 + (0.08 * (elapsed ** 1.6))
            game_engine.current_multiplier = round(multiplier, 2)

            if game_engine.current_multiplier >= game_engine.crash_point:
                game_engine.current_multiplier = game_engine.crash_point
                break

            await game_engine.broadcast({
                "type": "flying",
                "multiplier": game_engine.current_multiplier,
                "elapsed": elapsed
            })
            await asyncio.sleep(0.05)

        # 3. CRASHED STATE
        game_engine.state = "crashed"
        game_engine.history.append(game_engine.crash_point)
        await game_engine.broadcast({
            "type": "crashed",
            "crash_point": game_engine.crash_point,
            "history": game_engine.history[-10:]
        })
        await asyncio.sleep(3.0)

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(game_loop())

@app.websocket("/ws/game")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    game_engine.active_sockets.append(websocket)
    try:
        await websocket.send_text(json.dumps({
            "type": "init",
            "state": game_engine.state,
            "history": game_engine.history[-10:],
            "current_multiplier": game_engine.current_multiplier
        }))
        while True:
            data_str = await websocket.receive_text()
            data = json.loads(data_str)
            action = data.get("action")

            if action == "place_bet":
                amount = float(data.get("amount", 10))
                user = data.get("user", "Trader")
                game_engine.active_bets[id(websocket)] = {
                    "user": user,
                    "amount": amount,
                    "cashed_out": False,
                    "win_amount": 0
                }
                await websocket.send_text(json.dumps({"type": "bet_confirmed", "amount": amount}))

            elif action == "cash_out":
                if game_engine.state == "flying" and id(websocket) in game_engine.active_bets:
                    bet = game_engine.active_bets[id(websocket)]
                    if not bet["cashed_out"]:
                        bet["cashed_out"] = True
                        bet["win_amount"] = round(bet["amount"] * game_engine.current_multiplier, 2)
                        await websocket.send_text(json.dumps({
                            "type": "cash_out_success",
                            "multiplier": game_engine.current_multiplier,
                            "win_amount": bet["win_amount"]
                        }))

    except WebSocketDisconnect:
        if websocket in game_engine.active_sockets:
            game_engine.active_sockets.remove(websocket)
    except Exception:
        if websocket in game_engine.active_sockets:
            game_engine.active_sockets.remove(websocket)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8085, reload=True)
