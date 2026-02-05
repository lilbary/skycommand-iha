-- SkyCommand Veritabanı Şeması

CREATE TABLE IF NOT EXISTS uavs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    call_sign TEXT UNIQUE NOT NULL,
    uav_type TEXT NOT NULL,
    status TEXT DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS telemetry (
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
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uav_id) REFERENCES uavs(id)
);

CREATE TABLE IF NOT EXISTS commands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uav_id INTEGER NOT NULL,
    command_type TEXT NOT NULL,
    target_lat REAL,
    target_lon REAL,
    status TEXT DEFAULT 'PENDING',
    issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uav_id) REFERENCES uavs(id)
);

INSERT INTO uavs (call_sign, uav_type, status) VALUES 
    ('TB2-ANK-01', 'TB2', 'ACTIVE'),
    ('AKINCI-IST-01', 'AKINCI', 'ACTIVE'),
    ('MINI-IZM-01', 'MINI', 'LOITER');

INSERT INTO telemetry (uav_id, latitude, longitude, altitude, heading, speed, battery_percent) VALUES
    (1, 39.9334, 32.8597, 18000, 90, 120, 85),
    (2, 41.0082, 28.9784, 30000, 180, 250, 92),
    (3, 38.4237, 27.1428, 500, 270, 45, 65);