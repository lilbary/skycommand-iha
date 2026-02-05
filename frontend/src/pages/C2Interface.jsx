import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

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

// 3D Artificial Horizon
const ArtificialHorizon3D = ({ pitch, roll }) => {
  return (
    <div style={{
      position: 'relative',
      width: '260px',
      height: '260px',
      borderRadius: '50%',
      overflow: 'hidden',
      border: '2px solid var(--hud-green)',
      boxShadow: '0 0 15px rgba(0, 255, 65, 0.2), inset 0 0 20px rgba(0, 0, 0, 0.5)',
      background: 'linear-gradient(to bottom, #1a365d 0%, #1a365d 50%, #7c4a03 50%, #7c4a03 100%)'
    }}>
      <div style={{
        position: 'absolute',
        width: '200%',
        height: '200%',
        left: '-50%',
        top: '-50%',
        background: 'linear-gradient(to bottom, #0a1628 0%, #1e40af 45%, #92400e 55%, #451a03 100%)',
        transform: `rotate(${roll}deg) translateY(${pitch * 2}px)`,
        transition: 'transform 0.15s ease-out'
      }} />

      <div style={{
        position: 'absolute',
        width: '100%',
        height: '2px',
        backgroundColor: 'var(--hud-green)',
        top: '50%',
        left: 0,
        transform: `rotate(${roll}deg) translateY(${pitch * 2}px)`,
        boxShadow: '0 0 8px var(--hud-green)',
        transition: 'transform 0.15s ease-out'
      }} />

      {[-20, -10, 10, 20].map(angle => (
        <div key={angle} style={{
          position: 'absolute',
          width: '35%',
          height: '1px',
          backgroundColor: 'rgba(0, 255, 65, 0.4)',
          top: `${50 - angle * 2}%`,
          left: '32.5%',
          transform: `rotate(${roll}deg) translateY(${pitch * 2}px)`,
          transition: 'transform 0.15s ease-out'
        }} />
      ))}

      {/* Aircraft Symbol */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 10
      }}>
        <svg width="70" height="25" viewBox="0 0 70 25">
          <path d="M0 12 L22 12 L27 17 L32 12 L38 12 L43 17 L48 12 L70 12"
            stroke="var(--hud-amber)" strokeWidth="3" fill="none" />
          <circle cx="35" cy="12" r="3" fill="var(--hud-amber)" />
        </svg>
      </div>

      {/* Values */}
      <div style={{
        position: 'absolute',
        bottom: '12px',
        left: '12px',
        fontSize: '10px',
        color: 'var(--hud-green)',
        fontFamily: 'Roboto Mono',
        textShadow: '0 0 5px var(--hud-green)'
      }}>
        P: {pitch.toFixed(1)}
      </div>
      <div style={{
        position: 'absolute',
        bottom: '12px',
        right: '12px',
        fontSize: '10px',
        color: 'var(--hud-green)',
        fontFamily: 'Roboto Mono',
        textShadow: '0 0 5px var(--hud-green)'
      }}>
        R: {roll.toFixed(1)}
      </div>
    </div>
  );
};

// Tape Indicator
const TapeIndicator = ({ label, value, unit, color }) => {
  return (
    <div style={{
      backgroundColor: 'var(--bg-secondary)',
      borderRadius: '4px',
      padding: '10px',
      border: '1px solid var(--border-primary)'
    }}>
      <div style={{ fontSize: '9px', color: 'var(--text-secondary)', marginBottom: '3px', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>{label}</div>
      <div style={{ fontSize: '28px', fontFamily: 'Roboto Mono', fontWeight: 'bold', color: color, textShadow: `0 0 8px ${color}` }}>
        {value.toFixed(0)}
      </div>
      <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'Roboto Mono' }}>{unit}</div>
    </div>
  );
};

// Camera Simulator with HUD
const CameraSimulator = ({ uavId, uavType, telemetry }) => {
  const [imageIndex, setImageIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isRecording, setIsRecording] = useState(true);
  const [irMode, setIrMode] = useState(false);

  useEffect(() => {
    const imageInterval = setInterval(() => setImageIndex(prev => (prev + 1) % 100), 3000);
    const timeInterval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => { clearInterval(imageInterval); clearInterval(timeInterval); };
  }, []);

  const imageUrl = `https://picsum.photos/seed/${uavId * 100 + imageIndex}/640/360`;

  return (
    <div style={{
      backgroundColor: 'var(--bg-secondary)',
      borderRadius: '4px',
      padding: '10px',
      border: '1px solid var(--border-primary)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <div style={{ fontSize: '9px', color: 'var(--text-secondary)', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>
          PAYLOAD CAMERA
        </div>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button onClick={() => setZoom(prev => Math.max(prev - 0.5, 1))} style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)', borderRadius: '2px', padding: '3px 6px', cursor: 'pointer', fontSize: '9px', fontFamily: 'Roboto Mono' }}>-</button>
          <span style={{ color: 'var(--hud-green)', fontSize: '9px', padding: '3px', fontFamily: 'Roboto Mono' }}>{zoom}x</span>
          <button onClick={() => setZoom(prev => Math.min(prev + 0.5, 4))} style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-primary)', border: '1px solid var(--border-primary)', borderRadius: '2px', padding: '3px 6px', cursor: 'pointer', fontSize: '9px', fontFamily: 'Roboto Mono' }}>+</button>
          <button onClick={() => setIrMode(!irMode)} style={{ backgroundColor: irMode ? 'var(--status-warning)' : 'var(--bg-tertiary)', color: irMode ? '#000' : 'var(--text-primary)', border: '1px solid var(--border-primary)', borderRadius: '2px', padding: '3px 6px', cursor: 'pointer', fontSize: '9px', fontFamily: 'Roboto Mono' }}>{irMode ? 'IR' : 'EO'}</button>
          <button onClick={() => setIsRecording(!isRecording)} style={{ backgroundColor: isRecording ? 'var(--status-critical)' : 'var(--bg-tertiary)', color: '#fff', border: 'none', borderRadius: '2px', padding: '3px 6px', cursor: 'pointer', fontSize: '9px', fontFamily: 'Roboto Mono' }}>{isRecording ? 'REC' : 'OFF'}</button>
        </div>
      </div>

      <div style={{ position: 'relative', backgroundColor: '#000', aspectRatio: '16/9', borderRadius: '3px', overflow: 'hidden', border: '1px solid var(--hud-green)' }}>
        <img src={imageUrl} alt="Camera Feed" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`, transition: 'transform 0.2s ease', filter: irMode ? 'grayscale(100%) contrast(1.2) brightness(0.9) sepia(100%) hue-rotate(180deg)' : 'contrast(1.1) saturate(0.9)' }} onError={(e) => { e.target.style.display = 'none'; }} />

        {/* HUD Overlay */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', top: '6px', left: '6px', right: '6px', display: 'flex', justifyContent: 'space-between', fontSize: '9px', fontFamily: 'Roboto Mono', color: 'var(--hud-green)', textShadow: '0 0 4px rgba(0,0,0,0.8)' }}>
            <span>{uavType} | {irMode ? 'FLIR' : 'EO-HD'}</span>
            <span style={{ color: isRecording ? 'var(--status-critical)' : 'var(--hud-green)' }}>{isRecording && 'REC '}{currentTime.toLocaleTimeString('tr-TR')}</span>
          </div>

          {telemetry && (
            <div style={{ position: 'absolute', left: '6px', top: '50%', transform: 'translateY(-50%)', fontSize: '8px', fontFamily: 'Roboto Mono', color: 'var(--hud-green)', textShadow: '0 0 4px rgba(0,0,0,0.8)' }}>
              <div>ALT {telemetry.alt.toFixed(0)}</div>
              <div>SPD {telemetry.speed.toFixed(0)}</div>
              <div>HDG {telemetry.heading.toFixed(0)}</div>
            </div>
          )}

          {/* Crosshair */}
          <svg style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '60px', height: '60px' }}>
            <circle cx="30" cy="30" r="25" fill="none" stroke="var(--hud-green)" strokeWidth="1" opacity="0.5" />
            <circle cx="30" cy="30" r="10" fill="none" stroke="var(--hud-green)" strokeWidth="1" opacity="0.7" />
            <line x1="30" y1="0" x2="30" y2="18" stroke="var(--hud-green)" strokeWidth="1" />
            <line x1="30" y1="42" x2="30" y2="60" stroke="var(--hud-green)" strokeWidth="1" />
            <line x1="0" y1="30" x2="18" y2="30" stroke="var(--hud-green)" strokeWidth="1" />
            <line x1="42" y1="30" x2="60" y2="30" stroke="var(--hud-green)" strokeWidth="1" />
            <circle cx="30" cy="30" r="2" fill="var(--hud-green)" />
          </svg>

          <div style={{ position: 'absolute', bottom: '6px', left: '6px', right: '6px', display: 'flex', justifyContent: 'space-between', fontSize: '8px', fontFamily: 'Roboto Mono', color: 'var(--hud-green)', textShadow: '0 0 4px rgba(0,0,0,0.8)' }}>
            <span>ZOOM {zoom}x</span>
            <span>TRK ACTIVE</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main C2 Interface
const C2Interface = ({ uav, onBack }) => {
  const [telemetry, setTelemetry] = useState(null);
  const [linkStatus, setLinkStatus] = useState('connected');
  const [eventLog, setEventLog] = useState([]);
  const [commandStatus, setCommandStatus] = useState({});
  const lastDataTime = useRef(Date.now());
  const wsRef = useRef(null);

  const addLogEntry = (message, type = 'info') => {
    const time = new Date().toLocaleTimeString('tr-TR');
    setEventLog(prev => [{ time, message, type }, ...prev.slice(0, 14)]);
  };

  useEffect(() => {
    addLogEntry(`${uav.call_sign} C2 arayuzu acildi`, 'info');

    const connectWebSocket = () => {
      const websocket = new WebSocket('ws://localhost:8000/ws/telemetry');
      wsRef.current = websocket;

      websocket.onopen = () => {
        setLinkStatus('connected');
        addLogEntry('Telemetri baglantisi kuruldu', 'info');
      };

      websocket.onmessage = (event) => {
        lastDataTime.current = Date.now();
        setLinkStatus('connected');

        const data = JSON.parse(event.data);
        const currentUAV = data.uavs.find(u => u.id === uav.id);
        if (currentUAV) {
          setTelemetry(currentUAV);
          if (currentUAV.active_command) {
            setCommandStatus({ type: currentUAV.active_command, active: true });
          } else {
            setCommandStatus({});
          }
        }
      };

      websocket.onclose = () => {
        setLinkStatus('disconnected');
        addLogEntry('Baglanti koptu', 'critical');
        setTimeout(connectWebSocket, 3000);
      };
    };

    connectWebSocket();

    const watchdog = setInterval(() => {
      if (Date.now() - lastDataTime.current > 3000) {
        setLinkStatus('lost');
      }
    }, 1000);

    return () => {
      clearInterval(watchdog);
      if (wsRef.current) wsRef.current.close();
    };
  }, [uav.id, uav.call_sign]);

  const sendCommand = async (commandType) => {
    try {
      await axios.post('http://localhost:8000/api/commands', {
        uav_id: uav.id,
        type: commandType
      });
      addLogEntry(`${commandType} komutu gonderildi`, 'info');
      setCommandStatus({ type: commandType, active: true });
    } catch (error) {
      addLogEntry(`${commandType} komutu basarisiz`, 'critical');
    }
  };

  const cancelCommand = async () => {
    try {
      await axios.delete(`http://localhost:8000/api/commands/${uav.id}`);
      addLogEntry('Komut iptal edildi', 'info');
      setCommandStatus({});
    } catch (error) {
      addLogEntry('Komut iptal edilemedi', 'critical');
    }
  };

  if (!telemetry) {
    return (
      <div style={{ height: '100vh', backgroundColor: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: 'var(--hud-green)', fontSize: '18px', fontFamily: 'Roboto Mono', textShadow: '0 0 10px var(--hud-green)' }}>
          TELEMETRI BEKLENIYOR...
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)', padding: '10px', overflowY: 'auto' }}>
      {/* LINK LOST Overlay */}
      {linkStatus === 'lost' && (
        <div className="link-lost-overlay">
          <div style={{ textAlign: 'center' }}>
            <div className="link-lost-text">LINK LOST</div>
            <div style={{ color: '#D50000', fontSize: '14px', marginTop: '12px', fontFamily: 'Roboto Mono' }}>
              Telemetri baglantisi kesildi
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', backgroundColor: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '4px', border: '1px solid var(--border-primary)' }}>
        <button onClick={onBack} style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-primary)', padding: '6px 14px', borderRadius: '3px', border: '1px solid var(--border-primary)', cursor: 'pointer', fontFamily: 'Roboto Mono', fontSize: '11px' }}>
          BACK TO MAP
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <h1 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--hud-green)', margin: 0, fontFamily: 'Roboto Mono', textShadow: '0 0 8px var(--hud-green)', letterSpacing: '1px' }}>
            C2 INTERFACE
          </h1>
          <span style={{ padding: '3px 10px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '3px', fontSize: '12px', fontFamily: 'Roboto Mono', color: 'var(--hud-green)' }}>
            {uav.call_sign}
          </span>
          {commandStatus.active && (
            <span style={{ padding: '3px 10px', backgroundColor: 'var(--hud-blue)', borderRadius: '3px', fontSize: '10px', fontFamily: 'Roboto Mono', color: '#fff' }}>
              {commandStatus.type}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '3px 8px', background: linkStatus === 'connected' ? 'rgba(0, 200, 83, 0.1)' : 'rgba(213, 0, 0, 0.1)', border: `1px solid ${linkStatus === 'connected' ? 'var(--status-ok)' : 'var(--status-critical)'}`, borderRadius: '3px' }}>
            <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: linkStatus === 'connected' ? 'var(--status-ok)' : 'var(--status-critical)' }} />
            <span style={{ fontSize: '9px', fontFamily: 'Roboto Mono', color: linkStatus === 'connected' ? 'var(--status-ok)' : 'var(--status-critical)' }}>
              {linkStatus === 'connected' ? 'LINK OK' : 'LINK LOST'}
            </span>
          </div>

          <div style={{ fontSize: '14px', fontWeight: 'bold', fontFamily: 'Roboto Mono', color: telemetry.battery < 20 ? 'var(--status-critical)' : telemetry.battery < 50 ? 'var(--status-warning)' : 'var(--status-ok)' }}>
            BAT {telemetry.battery.toFixed(0)}%
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>

        {/* Left - Artificial Horizon */}
        <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '4px', padding: '14px', border: '1px solid var(--border-primary)' }}>
          <h2 style={{ fontSize: '10px', fontWeight: '600', color: 'var(--hud-green)', marginBottom: '12px', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>
            ARTIFICIAL HORIZON
          </h2>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <ArtificialHorizon3D pitch={telemetry.pitch} roll={telemetry.roll} />
          </div>

          <div style={{ marginTop: '16px', fontSize: '10px', fontFamily: 'Roboto Mono' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--status-ok)' }} />
              <span>GPS LOCK [12 SAT]</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--status-ok)' }} />
              <span>DATALINK OK</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--status-ok)' }} />
              <span>ENGINE NOMINAL</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: telemetry.battery > 50 ? 'var(--status-ok)' : telemetry.battery > 20 ? 'var(--status-warning)' : 'var(--status-critical)' }} />
              <span>BATTERY {telemetry.battery.toFixed(0)}%</span>
            </div>
          </div>
        </div>

        {/* Center - Flight Data */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ fontSize: '10px', fontWeight: '600', color: 'var(--hud-green)', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>FLIGHT DATA</h2>

          <TapeIndicator label="ALTITUDE" value={telemetry.alt} unit="FEET MSL" color="var(--hud-green)" />
          <TapeIndicator label="AIRSPEED" value={telemetry.speed} unit="KNOTS TAS" color="var(--hud-blue)" />
          <TapeIndicator label="HEADING" value={telemetry.heading} unit="DEGREES MAG" color="var(--hud-amber)" />

          <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '4px', padding: '10px', border: '1px solid var(--border-primary)' }}>
            <div style={{ fontSize: '9px', color: 'var(--text-secondary)', marginBottom: '5px', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>POSITION</div>
            <div style={{ fontSize: '11px', fontFamily: 'Roboto Mono', color: 'var(--hud-green)' }}>
              <div style={{ marginBottom: '3px' }}>{formatMilitaryCoord(telemetry.lat, true)}</div>
              <div>{formatMilitaryCoord(telemetry.lon, false)}</div>
            </div>
          </div>
        </div>

        {/* Right - Commands & Camera */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ fontSize: '10px', fontWeight: '600', color: 'var(--hud-green)', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>COMMANDS</h2>

          {[
            { cmd: 'RTL', label: 'RTL', sub: 'Return to Launch', color: 'var(--status-warning)' },
            { cmd: 'LOITER', label: 'LOITER', sub: 'Hold Position', color: 'var(--hud-blue)' },
            { cmd: 'LAND', label: 'LAND', sub: 'Emergency Landing', color: 'var(--status-critical)' }
          ].map(({ cmd, label, sub, color }) => (
            <button
              key={cmd}
              onClick={() => sendCommand(cmd)}
              disabled={commandStatus.type === cmd}
              style={{
                width: '100%',
                backgroundColor: commandStatus.type === cmd ? 'var(--bg-tertiary)' : color,
                color: '#fff',
                fontWeight: 'bold',
                padding: '10px',
                borderRadius: '4px',
                border: commandStatus.type === cmd ? `2px solid ${color}` : 'none',
                cursor: commandStatus.type === cmd ? 'default' : 'pointer',
                fontSize: '12px',
                fontFamily: 'Roboto Mono',
                textAlign: 'left',
                opacity: commandStatus.type === cmd ? 0.7 : 1
              }}
            >
              {label} {commandStatus.type === cmd && '(ACTIVE)'}<br />
              <span style={{ fontSize: '9px', fontWeight: 'normal', opacity: 0.9 }}>{sub}</span>
            </button>
          ))}

          {commandStatus.active && (
            <button
              onClick={cancelCommand}
              style={{
                width: '100%',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--status-critical)',
                fontWeight: 'bold',
                padding: '8px',
                borderRadius: '4px',
                border: '1px solid var(--status-critical)',
                cursor: 'pointer',
                fontSize: '11px',
                fontFamily: 'Roboto Mono'
              }}
            >
              CANCEL COMMAND
            </button>
          )}

          <CameraSimulator uavId={uav.id} uavType={uav.type} telemetry={telemetry} />
        </div>
      </div>

      {/* Bottom - Status & Log */}
      <div style={{ marginTop: '10px', display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
        <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '4px', padding: '10px', border: '1px solid var(--border-primary)' }}>
          <h3 style={{ fontSize: '9px', fontWeight: '600', color: 'var(--hud-green)', marginBottom: '8px', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>
            MISSION STATUS
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', fontSize: '10px', fontFamily: 'Roboto Mono' }}>
            <div><span style={{ color: 'var(--text-secondary)' }}>TYPE</span><br /><span style={{ color: 'var(--text-primary)' }}>{uav.type}</span></div>
            <div><span style={{ color: 'var(--text-secondary)' }}>STATUS</span><br /><span style={{ color: 'var(--status-ok)' }}>{telemetry.status}</span></div>
            <div><span style={{ color: 'var(--text-secondary)' }}>ENDURANCE</span><br /><span style={{ color: 'var(--text-primary)' }}>{(telemetry.battery / 100 * 8).toFixed(1)} hrs</span></div>
            <div><span style={{ color: 'var(--text-secondary)' }}>RANGE</span><br /><span style={{ color: 'var(--text-primary)' }}>{(telemetry.speed * telemetry.battery / 100 * 8).toFixed(0)} NM</span></div>
            <div><span style={{ color: 'var(--text-secondary)' }}>FUEL</span><br /><span style={{ color: telemetry.battery < 20 ? 'var(--status-critical)' : 'var(--text-primary)' }}>{telemetry.battery.toFixed(0)}%</span></div>
          </div>
        </div>

        <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '4px', padding: '10px', border: '1px solid var(--border-primary)', maxHeight: '100px', overflowY: 'auto' }}>
          <h3 style={{ fontSize: '9px', fontWeight: '600', color: 'var(--hud-green)', marginBottom: '6px', fontFamily: 'Roboto Mono', letterSpacing: '1px' }}>
            EVENT LOG
          </h3>
          <div style={{ fontSize: '8px', fontFamily: 'Roboto Mono' }}>
            {eventLog.map((entry, idx) => (
              <div key={idx} style={{ padding: '2px 0', color: entry.type === 'critical' ? 'var(--status-critical)' : entry.type === 'warning' ? 'var(--status-warning)' : 'var(--hud-green)' }}>
                <span style={{ color: 'var(--text-muted)' }}>[{entry.time}]</span> {entry.message}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default C2Interface;