from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import asyncio
import json
from datetime import datetime
import sqlite3
import random
import math

app = FastAPI(title="SkyCommand API", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Komut modeli
class Command(BaseModel):
    uav_id: int
    type: str
    target_lat: Optional[float] = None
    target_lon: Optional[float] = None

# Aktif komutlar (bellekte tutulan)
active_commands = {}  # {uav_id: {"type": "GOTO", "target_lat": x, "target_lon": y}}

# Veritabanı başlatma
def init_db():
    conn = sqlite3.connect('skycommand.db')
    conn.execute('''CREATE TABLE IF NOT EXISTS uavs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        call_sign TEXT UNIQUE NOT NULL,
        uav_type TEXT NOT NULL,
        status TEXT DEFAULT 'ACTIVE',
        home_lat REAL DEFAULT 39.9334,
        home_lon REAL DEFAULT 32.8597
    )''')
    
    conn.execute('''CREATE TABLE IF NOT EXISTS telemetry (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uav_id INTEGER NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        altitude REAL NOT NULL,
        heading REAL NOT NULL,
        speed REAL NOT NULL,
        battery_percent REAL DEFAULT 100,
        pitch REAL DEFAULT 0,
        roll REAL DEFAULT 0,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    conn.execute('''CREATE TABLE IF NOT EXISTS command_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uav_id INTEGER NOT NULL,
        command_type TEXT NOT NULL,
        target_lat REAL,
        target_lon REAL,
        status TEXT DEFAULT 'EXECUTED',
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Verileri kontrol et
    cursor = conn.execute("SELECT COUNT(*) FROM uavs")
    if cursor.fetchone()[0] == 0:
        # 10 IHA ekle
        uavs_data = [
            ('TB2-ANK-01', 'TB2', 'ACTIVE', 39.9334, 32.8597),
            ('AKINCI-IST-01', 'AKINCI', 'ACTIVE', 41.0082, 28.9784),
            ('MINI-IZM-01', 'MINI', 'LOITER', 38.4237, 27.1428),
            ('TB2-ANT-02', 'TB2', 'ACTIVE', 36.8969, 30.7133),
            ('AKINCI-ANK-02', 'AKINCI', 'ACTIVE', 39.7767, 32.7927),
            ('MINI-BUR-02', 'MINI', 'ACTIVE', 40.1956, 28.9792),
            ('TB2-TRB-03', 'TB2', 'LOITER', 38.6748, 39.2225),
            ('AKINCI-KON-03', 'AKINCI', 'ACTIVE', 37.8667, 32.4833),
            ('MINI-SAM-03', 'MINI', 'ACTIVE', 41.3500, 36.2167),
            ('TB2-ESK-04', 'TB2', 'ACTIVE', 39.7767, 30.5206)
        ]
        
        for call_sign, uav_type, status, home_lat, home_lon in uavs_data:
            conn.execute("INSERT INTO uavs (call_sign, uav_type, status, home_lat, home_lon) VALUES (?, ?, ?, ?, ?)",
                        (call_sign, uav_type, status, home_lat, home_lon))
        
        # Telemetri verileri
        telemetry_data = [
            (1, 39.9334, 32.8597, 18000, 90, 120, 85),
            (2, 41.0082, 28.9784, 30000, 180, 250, 92),
            (3, 38.4237, 27.1428, 500, 270, 45, 65),
            (4, 36.8969, 30.7133, 17500, 45, 115, 78),
            (5, 39.7767, 32.7927, 28000, 135, 240, 88),
            (6, 40.1956, 28.9792, 450, 315, 42, 55),
            (7, 38.6748, 39.2225, 16000, 220, 118, 71),
            (8, 37.8667, 32.4833, 32000, 60, 255, 95),
            (9, 41.3500, 36.2167, 550, 180, 48, 42),
            (10, 39.7767, 30.5206, 19000, 300, 125, 81)
        ]
        
        for uav_id, lat, lon, alt, heading, speed, battery in telemetry_data:
            conn.execute("INSERT INTO telemetry (uav_id, latitude, longitude, altitude, heading, speed, battery_percent) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        (uav_id, lat, lon, alt, heading, speed, battery))
    
    conn.commit()
    conn.close()
    print("[INIT] Veritabani baslatildi")

# IHA Simulatoru - Gelistirilmis
class UAVSimulator:
    def __init__(self):
        self.running = False
        self.update_interval = 0.2  # 200ms - daha akici
    
    def calculate_heading_to_target(self, current_lat, current_lon, target_lat, target_lon):
        """Hedefe dogru heading hesapla"""
        delta_lon = target_lon - current_lon
        delta_lat = target_lat - current_lat
        heading = math.degrees(math.atan2(delta_lon, delta_lat))
        return heading % 360
    
    def calculate_distance(self, lat1, lon1, lat2, lon2):
        """Iki nokta arasi mesafe (km)"""
        R = 6371  # Dunya yaricapi km
        d_lat = math.radians(lat2 - lat1)
        d_lon = math.radians(lon2 - lon1)
        a = math.sin(d_lat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon/2)**2
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
        return R * c
    
    def update_uav(self, uav_id, uav_type, status, home_lat, home_lon):
        conn = sqlite3.connect('skycommand.db')
        cursor = conn.execute(
            "SELECT latitude, longitude, altitude, heading, speed, battery_percent, pitch, roll FROM telemetry WHERE uav_id=? ORDER BY id DESC LIMIT 1",
            (uav_id,)
        )
        row = cursor.fetchone()
        
        if not row:
            conn.close()
            return
        
        lat, lon, alt, heading, speed, battery, prev_pitch, prev_roll = row
        
        # Komut kontrolu
        cmd = active_commands.get(uav_id)
        target_lat = None
        target_lon = None
        
        if cmd:
            cmd_type = cmd.get("type")
            
            if cmd_type == "GOTO":
                target_lat = cmd.get("target_lat")
                target_lon = cmd.get("target_lon")
                status = "GOTO"
                
            elif cmd_type == "RTL":
                target_lat = home_lat
                target_lon = home_lon
                status = "RTL"
                
            elif cmd_type == "LOITER":
                status = "LOITER"
                speed = 0  # Dur
                
            elif cmd_type == "LAND":
                status = "LANDING"
                speed = max(0, speed - 5)  # Yavasla
                alt = max(0, alt - 500)  # Alcal
                if alt <= 0:
                    status = "LANDED"
                    active_commands.pop(uav_id, None)
        
        # Hedefe yonelme
        if target_lat and target_lon:
            distance = self.calculate_distance(lat, lon, target_lat, target_lon)
            
            if distance < 0.5:  # 500m yakinliga gelince dur
                active_commands.pop(uav_id, None)
                status = "LOITER"
                print(f"[CMD] UAV-{uav_id} hedefe ulasti")
            else:
                # Hedefe dogru don
                target_heading = self.calculate_heading_to_target(lat, lon, target_lat, target_lon)
                # Yumusak donus
                heading_diff = target_heading - heading
                if heading_diff > 180:
                    heading_diff -= 360
                elif heading_diff < -180:
                    heading_diff += 360
                heading = (heading + heading_diff * 0.1) % 360
        
        # Normal ucus davranisi (LOITER ve LANDING disinda)
        if status not in ["LOITER", "LANDING", "LANDED"]:
            # Tip bazli hiz
            if uav_type == 'TB2':
                base_speed = 120
            elif uav_type == 'AKINCI':
                base_speed = 250
            else:  # MINI
                base_speed = 45
            
            # Akici hiz degisimi
            speed = speed + (base_speed - speed) * 0.1 + random.uniform(-1, 1)
            
            # Irtifa kontrolu
            if uav_type == 'TB2':
                target_alt = 18000
            elif uav_type == 'AKINCI':
                target_alt = 30000
            else:
                target_alt = 500
            
            alt = alt + (target_alt - alt) * 0.05 + random.uniform(-20, 20)
            
            # Pozisyon guncelle
            speed_kmh = speed * 1.852
            distance_km = speed_kmh / 3600 * self.update_interval
            lat_change = distance_km * math.cos(math.radians(heading)) / 111.32
            lon_change = distance_km * math.sin(math.radians(heading)) / (111.32 * math.cos(math.radians(lat)))
            lat += lat_change
            lon += lon_change
        
        # Akici pitch/roll (yumusak gecis)
        target_pitch = random.uniform(-3, 3)
        target_roll = random.uniform(-5, 5)
        pitch = prev_pitch + (target_pitch - prev_pitch) * 0.3
        roll = prev_roll + (target_roll - prev_roll) * 0.3
        
        # Batarya tuketimi
        battery = max(0, battery - 0.00005)
        
        # Status guncelle
        conn.execute("UPDATE uavs SET status = ? WHERE id = ?", (status, uav_id))
        
        # Telemetri kaydet
        conn.execute(
            "INSERT INTO telemetry (uav_id, latitude, longitude, altitude, heading, speed, battery_percent, pitch, roll) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (uav_id, lat, lon, alt, heading % 360, speed, battery, pitch, roll)
        )
        conn.commit()
        conn.close()
    
    async def run(self):
        self.running = True
        print("[SIM] IHA Simulatoru baslatildi")
        
        while self.running:
            try:
                conn = sqlite3.connect('skycommand.db')
                cursor = conn.execute("SELECT id, uav_type, status, home_lat, home_lon FROM uavs")
                uav_list = cursor.fetchall()
                conn.close()
                
                for uav_id, uav_type, status, home_lat, home_lon in uav_list:
                    self.update_uav(uav_id, uav_type, status, home_lat, home_lon)
                    
            except Exception as e:
                print(f"[ERROR] Simulator hatasi: {e}")
            
            await asyncio.sleep(self.update_interval)

simulator = UAVSimulator()

@app.on_event("startup")
async def startup():
    print("[START] SkyCommand baslatiliyor...")
    init_db()
    asyncio.create_task(simulator.run())

@app.get("/")
def root():
    return {"message": "SkyCommand API Online", "version": "2.0"}

@app.get("/api/uavs")
def get_uavs():
    conn = sqlite3.connect('skycommand.db')
    cursor = conn.execute("SELECT id, call_sign, uav_type, status FROM uavs")
    uavs = [{"id": row[0], "call_sign": row[1], "type": row[2], "status": row[3]} for row in cursor.fetchall()]
    conn.close()
    return uavs

@app.post("/api/commands")
def send_command(command: Command):
    """Komut gonder - GOTO, RTL, LOITER, LAND"""
    
    # Aktif komut olarak kaydet
    active_commands[command.uav_id] = {
        "type": command.type,
        "target_lat": command.target_lat,
        "target_lon": command.target_lon
    }
    
    # Log'a kaydet
    conn = sqlite3.connect('skycommand.db')
    conn.execute(
        "INSERT INTO command_log (uav_id, command_type, target_lat, target_lon) VALUES (?, ?, ?, ?)",
        (command.uav_id, command.type, command.target_lat, command.target_lon)
    )
    conn.commit()
    conn.close()
    
    print(f"[CMD] UAV-{command.uav_id}: {command.type} komutu alindi")
    
    return {
        "status": "accepted",
        "uav_id": command.uav_id,
        "command": command.type
    }

@app.delete("/api/commands/{uav_id}")
def cancel_command(uav_id: int):
    """Aktif komutu iptal et"""
    if uav_id in active_commands:
        del active_commands[uav_id]
        return {"status": "cancelled", "uav_id": uav_id}
    return {"status": "no_active_command", "uav_id": uav_id}

@app.get("/api/commands")
def get_active_commands():
    """Aktif komutlari listele"""
    return active_commands

@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    await websocket.accept()
    
    try:
        while True:
            conn = sqlite3.connect('skycommand.db')
            cursor = conn.execute("""
                SELECT u.id, u.call_sign, u.uav_type, u.status, 
                       t.latitude, t.longitude, t.altitude, t.heading, t.speed, t.battery_percent, t.pitch, t.roll
                FROM uavs u
                LEFT JOIN telemetry t ON u.id = t.uav_id
                WHERE t.id IN (SELECT MAX(id) FROM telemetry GROUP BY uav_id)
            """)
            
            data = []
            for row in cursor.fetchall():
                uav_id = row[0]
                # Aktif komut var mi kontrol et
                active_cmd = active_commands.get(uav_id)
                
                data.append({
                    "id": uav_id,
                    "call_sign": row[1],
                    "type": row[2],
                    "status": row[3],
                    "lat": row[4],
                    "lon": row[5],
                    "alt": row[6],
                    "heading": row[7],
                    "speed": row[8],
                    "battery": row[9],
                    "pitch": row[10],
                    "roll": row[11],
                    "active_command": active_cmd.get("type") if active_cmd else None
                })
            
            conn.close()
            await websocket.send_json({
                "uavs": data, 
                "timestamp": datetime.utcnow().isoformat(),
                "active_commands": len(active_commands)
            })
            await asyncio.sleep(0.2)  # 200ms - daha akici veri
            
    except Exception as e:
        print(f"[WS] WebSocket hatasi: {e}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)