import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, Polyline, Circle } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import 'leaflet/dist/leaflet.css';

// Koordinatlari askeri formata cevir
const formatMilitaryCoord = (decimal, isLat) => {
  const direction = isLat ? (decimal >= 0 ? 'N' : 'S') : (decimal >= 0 ? 'E' : 'W');
  const abs = Math.abs(decimal);
  const degrees = Math.floor(abs);
  const minutesDecimal = (abs - degrees) * 60;
  const minutes = Math.floor(minutesDecimal);
  const seconds = Math.floor((minutesDecimal - minutes) * 60);
  return `${degrees}° ${minutes.toString().padStart(2, '0')}' ${seconds.toString().padStart(2, '0')}" ${direction}`;
};

// Dinamik donen IHA ikonu
const createUAVIcon = (type, battery, heading, status, isSelected) => {
  const baseColor = battery < 20 ? '#D50000' : battery < 50 ? '#FFD600' : '#00C853';
  const statusColor = status === 'GOTO' || status === 'RTL' ? '#00D4FF' : baseColor;
  const size = type === 'MINI' ? 35 : type === 'AKINCI' ? 55 : 45;
  const ringColor = isSelected ? '#FF00FF' : statusColor;
  const ringWidth = isSelected ? '4' : '2';

  const iconSvg = `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="transform: rotate(${heading}deg);">
      <defs>
        <filter id="glow-${type}-${heading}" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <circle cx="50" cy="50" r="45" fill="none" stroke="${ringColor}" stroke-width="${ringWidth}" opacity="${isSelected ? '1' : '0.4'}"/>
      <path d="M50 15 L65 55 L50 48 L35 55 Z" fill="${statusColor}" stroke="#000" stroke-width="1.5" filter="url(#glow-${type}-${heading})"/>
      <path d="M25 45 L50 40 L75 45 L50 42 Z" fill="${statusColor}" stroke="#000" stroke-width="1"/>
      <circle cx="50" cy="42" r="4" fill="#fff"/>
      <text x="50" y="85" text-anchor="middle" font-size="11" font-weight="bold" fill="${statusColor}" font-family="Roboto Mono, monospace">${type}</text>
    </svg>
  `;

  return L.divIcon({ html: iconSvg, className: 'uav-icon', iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
};

// Harita tiklama handler
function MapClickHandler({ gotoMode, gotoUavId, onGotoComplete, addLogEntry }) {
  useMapEvents({
    click: async (e) => {
      if (gotoMode && gotoUavId) {
        const { lat, lng } = e.latlng;
        try {
          await axios.post('http://localhost:8000/api/commands', {
            uav_id: gotoUavId,
            type: 'GOTO',
            target_lat: lat,
            target_lon: lng
          });
          addLogEntry(`GOTO komutu gonderildi: ${formatMilitaryCoord(lat, true)}, ${formatMilitaryCoord(lng, false)}`, 'info');
          onGotoComplete({ lat, lng });
        } catch (error) {
          addLogEntry('GOTO komutu gonderilemedi!', 'critical');
        }
      }
    }
  });
  return null;
}

// Hedef Marker
const TargetMarker = ({ position }) => {
  const targetIcon = L.divIcon({
    html: `
      <svg width="50" height="50" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="45" fill="none" stroke="#FF0000" stroke-width="3" stroke-dasharray="10,5">
          <animateTransform attributeName="transform" type="rotate" from="0 50 50" to="360 50 50" dur="10s" repeatCount="indefinite"/>
        </circle>
        <circle cx="50" cy="50" r="30" fill="none" stroke="#FF0000" stroke-width="2"/>
        <circle cx="50" cy="50" r="15" fill="none" stroke="#FF0000" stroke-width="2"/>
        <circle cx="50" cy="50" r="5" fill="#FF0000"/>
        <line x1="50" y1="0" x2="50" y2="35" stroke="#FF0000" stroke-width="2"/>
        <line x1="50" y1="65" x2="50" y2="100" stroke="#FF0000" stroke-width="2"/>
        <line x1="0" y1="50" x2="35" y2="50" stroke="#FF0000" stroke-width="2"/>
        <line x1="65" y1="50" x2="100" y2="50" stroke="#FF0000" stroke-width="2"/>
      </svg>
    `,
    className: 'target-icon',
    iconSize: [50, 50],
    iconAnchor: [25, 25]
  });
  return <Marker position={position} icon={targetIcon} />;
};

// Geofence
const GEOFENCES = [
  { center: [39.5, 33.5], radius: 50000, name: 'RESTRICTED AREA ALFA' },
  { center: [40.5, 29.5], radius: 30000, name: 'RESTRICTED AREA BRAVO' }
];

// GOTO Modal Komponenti
const GotoModal = ({ uavs, onSelect, onClose }) => {
  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2000
    }}>
      <div style={{
        backgroundColor: 'var(--bg-secondary)',
        border: '2px solid var(--hud-green)',
        borderRadius: '8px',
        padding: '20px',
        width: '400px',
        maxHeight: '80vh',
        overflowY: 'auto',
        boxShadow: '0 0 40px rgba(0, 255, 65, 0.3)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ color: 'var(--hud-green)', fontFamily: 'Roboto Mono', fontSize: '16px', margin: 0, letterSpacing: '2px' }}>
            GOTO COMMAND
          </h2>
          <button onClick={onClose} style={{
            backgroundColor: 'transparent', border: 'none', color: 'var(--text-secondary)',
            fontSize: '20px', cursor: 'pointer', padding: '0 5px'
          }}>X</button>
        </div>

        <div style={{ color: 'var(--text-secondary)', fontSize: '11px', marginBottom: '16px', fontFamily: 'Roboto Mono' }}>
          Hedef noktaya gondermek istediginiz IHA'yi secin:
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {uavs.map(uav => (
            <button
              key={uav.id}
              onClick={() => onSelect(uav)}
              style={{
                backgroundColor: 'var(--bg-tertiary)',
                border: '1px solid var(--border-primary)',
                borderRadius: '4px',
                padding: '12px',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = 'var(--hud-green)';
                e.currentTarget.style.backgroundColor = 'rgba(0, 255, 65, 0.1)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-primary)';
                e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ color: 'var(--hud-green)', fontFamily: 'Roboto Mono', fontSize: '13px', fontWeight: 'bold' }}>
                    {uav.call_sign}
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '10px', fontFamily: 'Roboto Mono', marginTop: '2px' }}>
                    {uav.type} | {uav.status} | ALT: {uav.alt?.toFixed(0) || 0} ft
                  </div>
                </div>
                <div style={{
                  color: uav.battery < 20 ? 'var(--status-critical)' : uav.battery < 50 ? 'var(--status-warning)' : 'var(--status-ok)',
                  fontFamily: 'Roboto Mono', fontSize: '14px', fontWeight: 'bold'
                }}>
                  {uav.battery?.toFixed(0) || 0}%
                </div>
              </div>
            </button>
          ))}
        </div>

        <div style={{
          marginTop: '16px', padding: '10px',
          backgroundColor: 'rgba(0, 255, 65, 0.1)',
          borderRadius: '4px',
          border: '1px solid var(--hud-green)'
        }}>
          <div style={{ color: 'var(--hud-green)', fontSize: '10px', fontFamily: 'Roboto Mono' }}>
            IHA sectikten sonra haritada hedef noktaya tiklayin.
          </div>
        </div>
      </div>
    </div>
  );
};

// Ana Komponent
const SituationalAwareness = ({ onSelectUAV }) => {
  const [uavs, setUavs] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [showGotoModal, setShowGotoModal] = useState(false);
  const [gotoMode, setGotoMode] = useState(false);
  const [gotoUavId, setGotoUavId] = useState(null);
  const [gotoTarget, setGotoTarget] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState({});
  const [linkStatus, setLinkStatus] = useState('connected');
  const [geofenceViolations, setGeofenceViolations] = useState([]);
  const [eventLog, setEventLog] = useState([]);
  const lastDataTime = useRef(Date.now());
  const wsRef = useRef(null);

  const addLogEntry = (message, type = 'info') => {
    const time = new Date().toLocaleTimeString('tr-TR');
    setEventLog(prev => [{ time, message, type }, ...prev.slice(0, 19)]);
  };

  const checkGeofenceViolation = (uav) => {
    for (const fence of GEOFENCES) {
      const distance = L.latLng(uav.lat, uav.lon).distanceTo(L.latLng(fence.center));
      if (distance < fence.radius) return fence;
    }
    return null;
  };

  useEffect(() => {
    const connectWebSocket = () => {
      const websocket = new WebSocket('ws://localhost:8000/ws/telemetry');
      wsRef.current = websocket;

      websocket.onopen = () => {
        setLinkStatus('connected');
        addLogEntry('Datalink baglantisi kuruldu', 'info');
      };

      websocket.onmessage = (event) => {
        lastDataTime.current = Date.now();
        setLinkStatus('connected');
        const data = JSON.parse(event.data);
        setUavs(data.uavs);

        setBreadcrumbs(prev => {
          const newBreadcrumbs = { ...prev };
          data.uavs.forEach(uav => {
            if (!newBreadcrumbs[uav.id]) newBreadcrumbs[uav.id] = [];
            newBreadcrumbs[uav.id] = [...newBreadcrumbs[uav.id].slice(-100), [uav.lat, uav.lon]];
          });
          return newBreadcrumbs;
        });

        const violations = [];
        data.uavs.forEach(uav => {
          const violation = checkGeofenceViolation(uav);
          if (violation) violations.push({ uav, fence: violation });
        });
        setGeofenceViolations(violations);
      };

      websocket.onerror = () => addLogEntry('Baglanti hatasi!', 'critical');
      websocket.onclose = () => {
        setLinkStatus('disconnected');
        addLogEntry('Datalink koptu', 'critical');
        setTimeout(connectWebSocket, 3000);
      };
    };

    connectWebSocket();
    const watchdog = setInterval(() => {
      if (Date.now() - lastDataTime.current > 3000) setLinkStatus('lost');
    }, 1000);

    return () => {
      clearInterval(watchdog);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const handleGotoClick = () => {
    setShowGotoModal(true);
  };

  const handleGotoUavSelect = (uav) => {
    setShowGotoModal(false);
    setGotoMode(true);
    setGotoUavId(uav.id);
    setSelectedId(uav.id);
    addLogEntry(`GOTO: ${uav.call_sign} secildi - Haritada hedef secin`, 'info');
  };

  const handleGotoComplete = (target) => {
    setGotoTarget([target.lat, target.lng]);
    setGotoMode(false);
    // 10 saniye sonra hedef markeri kaldir
    setTimeout(() => setGotoTarget(null), 10000);
  };

  const cancelGotoMode = () => {
    setGotoMode(false);
    setGotoUavId(null);
    addLogEntry('GOTO modu iptal edildi', 'warning');
  };

  const handleUAVClick = (uav) => {
    setSelectedId(uav.id);
    addLogEntry(`${uav.call_sign} secildi`, 'info');
    onSelectUAV(uav);
  };

  const getTrailColor = (type) => {
    switch (type) {
      case 'TB2': return '#00C853';
      case 'AKINCI': return '#00D4FF';
      case 'MINI': return '#FFD600';
      default: return '#00FF41';
    }
  };

  const selectedUavForGoto = uavs.find(u => u.id === gotoUavId);
  const center = [39.0, 35.0];

  return (
    <div style={{ height: '100vh', width: '100vw', backgroundColor: 'var(--bg-primary)', position: 'relative' }}>

      {/* GOTO Modal */}
      {showGotoModal && (
        <GotoModal
          uavs={uavs}
          onSelect={handleGotoUavSelect}
          onClose={() => setShowGotoModal(false)}
        />
      )}

      {/* LINK LOST Overlay */}
      {linkStatus === 'lost' && (
        <div className="link-lost-overlay">
          <div style={{ textAlign: 'center' }}>
            <div className="link-lost-text">LINK LOST</div>
            <div style={{ color: '#D50000', fontSize: '16px', marginTop: '16px', fontFamily: 'Roboto Mono' }}>
              Veri baglantisi kesildi
            </div>
          </div>
        </div>
      )}

      {/* Geofence Ihlal */}
      {geofenceViolations.length > 0 && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          border: '4px solid #D50000', pointerEvents: 'none', zIndex: 1001,
          animation: 'criticalPulse 0.5s infinite'
        }} />
      )}

      {/* Header */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1000,
        background: 'linear-gradient(180deg, rgba(13, 17, 23, 0.98) 0%, rgba(13, 17, 23, 0.9) 100%)',
        padding: '10px 20px', borderBottom: '1px solid var(--border-primary)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{
              fontSize: '20px', fontWeight: '700', color: 'var(--hud-green)', margin: 0,
              fontFamily: 'Roboto Mono', textShadow: '0 0 10px var(--hud-green)', letterSpacing: '2px'
            }}>SKYCOMMAND</h1>
            <span style={{
              fontSize: '11px', color: 'var(--text-secondary)', padding: '3px 8px',
              background: 'var(--bg-tertiary)', borderRadius: '3px', fontFamily: 'Roboto Mono'
            }}>SITUATIONAL AWARENESS</span>

            <div style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '3px 10px',
              background: linkStatus === 'connected' ? 'rgba(0, 200, 83, 0.1)' : 'rgba(213, 0, 0, 0.1)',
              border: `1px solid ${linkStatus === 'connected' ? 'var(--status-ok)' : 'var(--status-critical)'}`,
              borderRadius: '3px'
            }}>
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%',
                backgroundColor: linkStatus === 'connected' ? 'var(--status-ok)' : 'var(--status-critical)',
                animation: linkStatus !== 'connected' ? 'blink 1s infinite' : 'none'
              }} />
              <span style={{
                fontSize: '10px', fontFamily: 'Roboto Mono',
                color: linkStatus === 'connected' ? 'var(--status-ok)' : 'var(--status-critical)'
              }}>{linkStatus === 'connected' ? 'DATALINK OK' : 'LINK LOST'}</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button
              onClick={handleGotoClick}
              style={{
                padding: '8px 20px',
                backgroundColor: 'var(--hud-blue)',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '12px',
                fontFamily: 'Roboto Mono',
                boxShadow: '0 0 15px rgba(0, 212, 255, 0.4)',
                transition: 'all 0.2s'
              }}
            >
              GOTO COMMAND
            </button>

            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', fontFamily: 'Roboto Mono' }}>
              <span style={{ color: 'var(--status-ok)' }}>ACTIVE: {uavs.filter(u => u.status === 'ACTIVE').length}</span>
              <span style={{ color: 'var(--hud-blue)' }}>MISSION: {uavs.filter(u => ['GOTO', 'RTL'].includes(u.status)).length}</span>
              <span style={{ color: 'var(--status-warning)' }}>LOW BAT: {uavs.filter(u => u.battery < 20).length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* GOTO Mode Banner */}
      {gotoMode && selectedUavForGoto && (
        <div style={{
          position: 'absolute', top: '60px', left: '50%', transform: 'translateX(-50%)', zIndex: 1000,
          backgroundColor: 'var(--hud-blue)', color: '#fff', padding: '12px 24px', borderRadius: '4px',
          fontSize: '13px', fontWeight: 'bold', fontFamily: 'Roboto Mono',
          boxShadow: '0 0 30px rgba(0, 212, 255, 0.6)', display: 'flex', alignItems: 'center', gap: '16px'
        }}>
          <span>HEDEF SEC: {selectedUavForGoto.call_sign}</span>
          <span style={{ fontSize: '11px', opacity: 0.9 }}>Haritada tiklayin</span>
          <button
            onClick={cancelGotoMode}
            style={{
              backgroundColor: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff',
              padding: '4px 12px', borderRadius: '3px', cursor: 'pointer', fontSize: '11px', fontFamily: 'Roboto Mono'
            }}
          >IPTAL</button>
        </div>
      )}

      {/* Geofence Alert */}
      {geofenceViolations.length > 0 && (
        <div style={{
          position: 'absolute', top: '60px', left: '20px', zIndex: 1000,
          backgroundColor: 'rgba(213, 0, 0, 0.95)', color: '#fff', padding: '10px 16px',
          borderRadius: '4px', fontSize: '12px', fontFamily: 'Roboto Mono', animation: 'pulse 0.5s infinite'
        }}>
          GEOFENCE VIOLATION: {geofenceViolations.map(v => v.uav.call_sign).join(', ')}
        </div>
      )}

      {/* Map */}
      <MapContainer center={center} zoom={6} style={{ height: '100%', width: '100%' }} zoomControl={false}>
        <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" attribution='CartoDB' />

        <MapClickHandler
          gotoMode={gotoMode}
          gotoUavId={gotoUavId}
          addLogEntry={addLogEntry}
          onGotoComplete={handleGotoComplete}
        />

        {/* Geofences */}
        {GEOFENCES.map((fence, idx) => (
          <Circle key={idx} center={fence.center} radius={fence.radius}
            pathOptions={{ color: '#D50000', fillColor: '#D50000', fillOpacity: 0.08, weight: 2, dashArray: '10, 5' }}
          />
        ))}

        {/* Breadcrumbs */}
        {uavs.map((uav) => (
          breadcrumbs[uav.id] && breadcrumbs[uav.id].length > 1 && (
            <Polyline key={`trail-${uav.id}`} positions={breadcrumbs[uav.id]}
              pathOptions={{ color: getTrailColor(uav.type), weight: 2, opacity: 0.5 }}
            />
          )
        ))}

        {/* UAV Markers */}
        {uavs.map((uav) => (
          <Marker
            key={uav.id}
            position={[uav.lat, uav.lon]}
            icon={createUAVIcon(uav.type, uav.battery, uav.heading, uav.status, uav.id === gotoUavId)}
            eventHandlers={{ click: () => handleUAVClick(uav) }}
          >
            <Popup>
              <div style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)', padding: '12px', borderRadius: '4px', minWidth: '200px' }}>
                <h3 style={{ fontWeight: 'bold', color: 'var(--hud-green)', margin: '0 0 10px 0', fontFamily: 'Roboto Mono', fontSize: '14px' }}>{uav.call_sign}</h3>
                <div style={{ fontSize: '11px', fontFamily: 'Roboto Mono' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>STATUS</span>
                    <span style={{ color: uav.status === 'GOTO' ? 'var(--hud-blue)' : 'var(--status-ok)' }}>{uav.status}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>ALT</span>
                    <span>{uav.alt.toFixed(0)} ft</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>SPD</span>
                    <span>{uav.speed.toFixed(0)} kts</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>HDG</span>
                    <span>{uav.heading.toFixed(0)}°</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>BAT</span>
                    <span style={{ color: uav.battery < 20 ? 'var(--status-critical)' : uav.battery < 50 ? 'var(--status-warning)' : 'var(--status-ok)', fontWeight: 'bold' }}>
                      {uav.battery.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <button
                  style={{
                    marginTop: '10px', width: '100%', backgroundColor: 'var(--accent-primary)', color: '#fff',
                    padding: '8px', borderRadius: '3px', border: 'none', cursor: 'pointer', fontSize: '11px', fontWeight: '600', fontFamily: 'Roboto Mono'
                  }}
                  onClick={() => handleUAVClick(uav)}
                >OPEN C2 INTERFACE</button>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* GOTO Target */}
        {gotoTarget && <TargetMarker position={gotoTarget} />}
      </MapContainer>

      {/* Right Panel */}
      <div style={{
        position: 'absolute', right: 0, top: '50px', bottom: 0, width: '320px',
        background: 'linear-gradient(270deg, rgba(13, 17, 23, 0.98) 0%, rgba(13, 17, 23, 0.95) 100%)',
        overflowY: 'auto', zIndex: 1000, borderLeft: '1px solid var(--border-primary)', padding: '12px'
      }}>
        <h2 style={{ fontSize: '12px', fontWeight: '600', color: 'var(--hud-green)', marginBottom: '12px', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>
          FLEET STATUS [{uavs.length}]
        </h2>

        {uavs.map((uav) => (
          <div
            key={uav.id}
            style={{
              padding: '10px', marginBottom: '6px', borderRadius: '4px', cursor: 'pointer',
              backgroundColor: selectedId === uav.id ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-secondary)',
              border: selectedId === uav.id ? '1px solid var(--accent-primary)' : '1px solid var(--border-primary)',
              transition: 'all 0.15s'
            }}
            onClick={() => setSelectedId(uav.id)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <div>
                <div style={{ fontWeight: '600', color: 'var(--text-primary)', fontFamily: 'Roboto Mono', fontSize: '12px' }}>{uav.call_sign}</div>
                <div style={{ fontSize: '10px', color: uav.status === 'GOTO' ? 'var(--hud-blue)' : 'var(--text-secondary)' }}>
                  {uav.type} | {uav.status}
                </div>
              </div>
              <div style={{
                fontSize: '12px', fontWeight: 'bold', fontFamily: 'Roboto Mono',
                color: uav.battery < 20 ? 'var(--status-critical)' : uav.battery < 50 ? 'var(--status-warning)' : 'var(--status-ok)'
              }}>{uav.battery.toFixed(0)}%</div>
            </div>

            <div style={{ marginTop: '8px', fontSize: '10px', color: 'var(--text-secondary)', fontFamily: 'Roboto Mono' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                <span>ALT</span><span style={{ color: 'var(--text-primary)' }}>{uav.alt.toFixed(0)} ft</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                <span>SPD</span><span style={{ color: 'var(--text-primary)' }}>{uav.speed.toFixed(0)} kts</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>HDG</span><span style={{ color: 'var(--text-primary)' }}>{uav.heading.toFixed(0)}°</span>
              </div>
            </div>
          </div>
        ))}

        {/* Event Log */}
        <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-primary)', paddingTop: '12px' }}>
          <h3 style={{ fontSize: '10px', color: 'var(--text-secondary)', marginBottom: '8px', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>EVENT LOG</h3>
          <div style={{ maxHeight: '140px', overflowY: 'auto', fontSize: '9px', fontFamily: 'Roboto Mono' }}>
            {eventLog.map((entry, idx) => (
              <div key={idx} style={{
                padding: '3px 0', borderBottom: '1px solid var(--border-primary)',
                color: entry.type === 'critical' ? 'var(--status-critical)' : entry.type === 'warning' ? 'var(--status-warning)' : 'var(--hud-green)'
              }}>
                <span style={{ color: 'var(--text-muted)' }}>[{entry.time}]</span> {entry.message}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SituationalAwareness;