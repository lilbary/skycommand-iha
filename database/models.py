from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime

Base = declarative_base()

class UAV(Base):
    __tablename__ = 'uavs'
    
    id = Column(Integer, primary_key=True)
    call_sign = Column(String, unique=True, nullable=False)
    uav_type = Column(String, nullable=False)
    status = Column(String, default='ACTIVE')
    created_at = Column(DateTime, default=datetime.utcnow)
    
    telemetry = relationship("Telemetry", back_populates="uav")
    commands = relationship("Command", back_populates="uav")

class Telemetry(Base):
    __tablename__ = 'telemetry'
    
    id = Column(Integer, primary_key=True)
    uav_id = Column(Integer, ForeignKey('uavs.id'))
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    altitude = Column(Float, nullable=False)
    heading = Column(Float, nullable=False)
    speed = Column(Float, nullable=False)
    battery_percent = Column(Float, default=100)
    pitch = Column(Float, default=0)
    roll = Column(Float, default=0)
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    uav = relationship("UAV", back_populates="telemetry")

class Command(Base):
    __tablename__ = 'commands'
    
    id = Column(Integer, primary_key=True)
    uav_id = Column(Integer, ForeignKey('uavs.id'))
    command_type = Column(String, nullable=False)
    target_lat = Column(Float)
    target_lon = Column(Float)
    status = Column(String, default='PENDING')
    issued_at = Column(DateTime, default=datetime.utcnow)
    
    uav = relationship("UAV", back_populates="commands")

DATABASE_URL = "sqlite:///./skycommand.db"
engine = create_engine(DATABASE_URL, echo=False)
SessionLocal = sessionmaker(bind=engine)

def init_db():
    import sqlite3
    import os
    db_path = 'skycommand.db'
    schema_path = os.path.join('..', 'database', 'schema.sql')
    
    conn = sqlite3.connect(db_path)
    with open(schema_path, 'r', encoding='utf-8') as f:
        conn.executescript(f.read())
    conn.commit()
    conn.close()
    print("✅ Veritabanı başlatıldı!")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()