import asyncio
import random
import math
from datetime import datetime
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database.models import UAV, Telemetry, SessionLocal

class UAVSimulator:
    def __init__(self):
        self.running = False
        
    def calculate_new_position(self, lat, lon, heading, speed, altitude):
        speed_kmh = speed * 1.852
        distance_km = speed_kmh / 3600
        
        lat_change = distance_km * math.cos(math.radians(heading)) / 111.32
        lon_change = distance_km * math.sin(math.radians(heading)) / (111.32 * math.cos(math.radians(lat)))
        
        new_lat = lat + lat_change
        new_lon = lon + lon_change
        new_heading = heading
        new_altitude = altitude
        
        return new_lat, new_lon, new_heading, new_altitude
    
    def update_uav(self, db, uav):
        last_telem = db.query(Telemetry).filter(
            Telemetry.uav_id == uav.id
        ).order_by(Telemetry.timestamp.desc()).first()
        
        if not last_telem:
            return
        
        if uav.uav_type == 'TB2':
            speed = 120 + random.uniform(-5, 5)
            heading = last_telem.heading + random.uniform(-2, 2)
            altitude = 18000 + random.uniform(-100, 100)
            
        elif uav.uav_type == 'AKINCI':
            speed = 250 + random.uniform(-10, 10)
            heading = last_telem.heading + random.uniform(-1, 1)
            altitude = 30000 + random.uniform(-50, 50)
            
        elif uav.uav_type == 'MINI':
            speed = 45
            heading = (last_telem.heading + 3) % 360
            altitude = 500 + random.uniform(-20, 20)
        
        new_lat, new_lon, new_heading, new_alt = self.calculate_new_position(
            last_telem.latitude,
            last_telem.longitude,
            heading,
            speed,
            altitude
        )
        
        battery = max(0, last_telem.battery_percent - 0.00028)
        pitch = random.uniform(-5, 5) if uav.uav_type != 'MINI' else random.uniform(-10, 10)
        roll = random.uniform(-10, 10) if heading != last_telem.heading else 0
        
        new_telem = Telemetry(
            uav_id=uav.id,
            latitude=new_lat,
            longitude=new_lon,
            altitude=new_alt,
            heading=new_heading % 360,
            speed=speed,
            battery_percent=battery,
            pitch=pitch,
            roll=roll,
            timestamp=datetime.utcnow()
        )
        
        db.add(new_telem)
        db.commit()
        
        print(f"📡 {uav.call_sign}: Lat={new_lat:.4f}, Lon={new_lon:.4f}, Alt={new_alt:.0f}ft, Bat={battery:.1f}%")
    
    async def run(self):
        self.running = True
        print("🚁 İHA Simülatörü başlatıldı...")
        
        while self.running:
            db = SessionLocal()
            try:
                uavs = db.query(UAV).filter(UAV.status == 'ACTIVE').all()
                for uav in uavs:
                    self.update_uav(db, uav)
            except Exception as e:
                print(f"❌ Simülatör hatası: {e}")
            finally:
                db.close()
            
            await asyncio.sleep(1)
    
    def stop(self):
        self.running = False