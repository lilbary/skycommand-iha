# SkyCommand - UAV Control System

> **"Koca kamyonun (Yer Kontrol İstasyonu) yaptığı işi küçültüp cebe sığdırdım."**

Network Centric Warfare (NCW) konseptini simüle eden, sahada mobil cihazdan İHA kontrolü sağlayan demo projesi.

---

## Gereksinimler

- Python 3.8+
- Node.js 18+
- Expo Go (mobil test için)

---

## Kurulum ve Çalıştırma

### 1. Projeyi İndir

```bash
git clone https://github.com/lilbary/skycommand-iha.git
cd skycommand-iha
```

### 2. Backend (Python)

```bash
cd backend

# Virtual environment oluştur (opsiyonel ama önerilir)
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # Mac/Linux

# Bağımlılıkları kur
pip install fastapi uvicorn

# Çalıştır
python main.py
```

Backend http://localhost:8000 adresinde çalışacak.

### 3. Frontend (React Web)

Yeni terminal aç:

```bash
cd frontend

# Bağımlılıkları kur
npm install

# Çalıştır
npm start
```

Web arayüzü http://localhost:3000 adresinde açılacak.

### 4. Mobil Uygulama (Expo)

Yeni terminal aç:

```bash
cd mobile

# Bağımlılıkları kur
npm install

# Çalıştır
npx expo start
```

**Önemli:** Mobil uygulamanın backend'e bağlanması için `App.js` dosyasında IP adresini güncelleyin:

```javascript
// App.js satır 8
const BACKEND_URL = 'ws://BILGISAYAR_IP_ADRESI:8000/ws/telemetry';
```

IP adresinizi bulmak için:
- Windows: `ipconfig` komutu, "IPv4 Address" değeri
- Mac/Linux: `ifconfig` komutu

---

## Kullanım

1. **Backend** başlat (10 İHA simülasyonu başlar)
2. **Web** arayüzünü aç: http://localhost:3000
3. **Mobil** için Expo Go ile QR kodu tara

### Web Arayüzü
- Haritada İHA'ları görün
- GOTO COMMAND ile İHA'yı hedefe yönlendirin
- İHA'ya tıklayıp C2 panelini açın

### Mobil Uygulama
- Haritada İHA konumlarını takip edin
- İHA kartlarına tıklayarak detay görün

---

## Proje Yapısı

```
skycommand-iha/
├── backend/
│   └── main.py          # FastAPI + WebSocket + Simülasyon
├── frontend/
│   └── src/
│       ├── pages/
│       │   ├── SituationalAwareness.jsx  # Harita
│       │   └── C2Interface.jsx           # Kontrol paneli
│       └── index.css    # Taktik tema
└── mobile/
    └── App.js           # Expo mobil uygulama
```

---

## Özellikler

| Özellik | Açıklama |
|---------|----------|
| 10 İHA Simülasyonu | TB2, AKINCI, MINI tipleri |
| Gerçek Zamanlı | WebSocket ile 200ms veri akışı |
| GOTO Komutu | Haritadan hedef belirleme |
| RTL/LOITER/LAND | Temel uçuş komutları |
| LINK LOST | Bağlantı kopma uyarısı |
| Taktik Tema | Karanlık, askeri tasarım |

---

## Teknolojiler

- **Backend:** Python, FastAPI, WebSocket, SQLite
- **Frontend:** React, Leaflet, Axios
- **Mobile:** Expo, React Native, React Native Maps
