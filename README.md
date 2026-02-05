# SkyCommand - UAV Control System

> **"Koca kamyonun (Yer Kontrol İstasyonu) yaptığı işi küçültüp cebe sığdırdım."**

Network Centric Warfare (NCW) konseptini simüle eden, sahada mobil cihazdan İHA kontrolü sağlayan demo projesi.

## Proje Yapısı

```
skycommand_iha/
├── backend/          # Python FastAPI - WebSocket sunucusu
├── frontend/         # React - Web arayüzü
└── mobile/           # Expo React Native - Mobil uygulama
```

## Özellikler

### Backend
- 10 İHA simülasyonu (TB2, AKINCI, MINI)
- WebSocket ile 200ms canlı telemetri
- Komutlar: GOTO, RTL, LOITER, LAND

### Web Arayüzü
- Taktik karanlık tema
- Harita görünümü ve uçuş izleri
- C2 kontrol paneli

### Mobil Uygulama
- Expo/React Native
- Haritada İHA takibi
- Sade, resmi tasarım

## Kurulum

```bash
# Backend
cd backend
pip install fastapi uvicorn
python main.py

# Frontend
cd frontend
npm install
npm start

# Mobile
cd mobile
npm install
npx expo start
```

## Kullanım

1. Backend'i başlat (port 8000)
2. Web arayüzünü aç: http://localhost:3000
3. Mobil için Expo Go ile QR kodu tara

## Teknolojiler

- **Backend**: Python, FastAPI, WebSocket, SQLite
- **Frontend**: React, Leaflet, Axios
- **Mobile**: Expo, React Native, React Native Maps
