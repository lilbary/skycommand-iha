import React, { useEffect, useRef } from 'react';

const ArtificialHorizon3D = ({ pitch, roll }) => {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = 256;
    const height = 256;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = 100;

    const draw = () => {
      // Temizle
      ctx.clearRect(0, 0, width, height);

      // Arka plan - Gökyüzü ve Yer
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate((roll * Math.PI) / 180);

      // Gökyüzü (Mavi)
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-width, -height - pitch * 3, width * 2, height + pitch * 3);

      // Yer (Kahverengi)
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-width, -pitch * 3, width * 2, height * 2);

      // Ufuk Çizgisi
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-width, -pitch * 3);
      ctx.lineTo(width, -pitch * 3);
      ctx.stroke();

      // Pitch Çizgileri (10 derece aralıklarla)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1;
      for (let i = -30; i <= 30; i += 10) {
        if (i === 0) continue;
        const y = -pitch * 3 + i * 3;
        ctx.beginPath();
        ctx.moveTo(-40, y);
        ctx.lineTo(40, y);
        ctx.stroke();

        // Derece yazısı
        ctx.fillStyle = '#fff';
        ctx.font = '10px monospace';
        ctx.fillText(`${i}°`, 45, y + 3);
        ctx.fillText(`${i}°`, -60, y + 3);
      }

      ctx.restore();

      // Merkez İşareti (Sarı Uçak Simgesi)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(centerX - 30, centerY);
      ctx.lineTo(centerX - 10, centerY);
      ctx.moveTo(centerX + 10, centerY);
      ctx.lineTo(centerX + 30, centerY);
      ctx.moveTo(centerX, centerY - 10);
      ctx.lineTo(centerX, centerY + 10);
      ctx.stroke();

      // Dış Çerçeve
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius + 20, 0, Math.PI * 2);
      ctx.stroke();

      // Roll Göstergesi (Üst - Beyaz Üçgen)
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(centerX, centerY - radius - 30);
      ctx.lineTo(centerX - 6, centerY - radius - 20);
      ctx.lineTo(centerX + 6, centerY - radius - 20);
      ctx.closePath();
      ctx.fill();

      // Roll Skalası
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      
      for (let angle = -60; angle <= 60; angle += 10) {
        ctx.save();
        ctx.rotate((angle * Math.PI) / 180);
        ctx.beginPath();
        ctx.moveTo(0, -radius - 25);
        ctx.lineTo(0, -radius - 30);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Bilgi Paneli
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(10, 10, 80, 50);
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`P: ${pitch.toFixed(1)}°`, 15, 28);
      ctx.fillText(`R: ${roll.toFixed(1)}°`, 15, 48);
    };

    const animate = () => {
      draw();
      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [pitch, roll]);

  return (
    <canvas
      ref={canvasRef}
      width={256}
      height={256}
      style={{
        border: '4px solid #374151',
        borderRadius: '50%',
        backgroundColor: '#000'
      }}
    />
  );
};

export default ArtificialHorizon3D;