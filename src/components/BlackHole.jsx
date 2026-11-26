/*
  ============================================
  🕳️ BlackHole.jsx — TON 618 Gravitational Lensing
  ============================================
  Real-time HTML5 Canvas visualization of an ultramassive
  black hole with gravitationally lensed accretion rings.
*/

import { useEffect, useRef } from 'react';

function BlackHole() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId;
    let time = 0;

    const setupCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.parentElement.getBoundingClientRect();
      const W = Math.floor(rect.width);
      const H = 360;

      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      return { W, H };
    };

    let { W, H } = setupCanvas();

    const handleResize = () => {
      ({ W, H } = setupCanvas());
    };
    window.addEventListener('resize', handleResize);

    const draw = () => {
      const cx = W / 2;
      const cy = H / 2;
      const R = Math.min(W, H) * 0.21;
      const tilt = 0.18;

      time += 0.016 * 0.8;

      ctx.clearRect(0, 0, W, H);

      const primaryRGB = [75, 115, 255];
      const highlightRGB = [200, 225, 255];

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // 1. Gravitationally lensed Einstein rings
      const ringCount = 14;
      for (let i = 0; i < ringCount; i++) {
        const t = i / (ringCount - 1);
        const radius = R * (1.12 + t * 0.58);
        const alpha = (1 - t * 0.65) * 0.28;
        const pulse = 0.85 + 0.15 * Math.sin(time * 1.8 + i * 0.7);

        ctx.beginPath();
        const steps = 140;
        for (let s = 0; s <= steps; s++) {
          const angle = (s / steps) * Math.PI * 2;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const warp = 1 + 0.14 * Math.pow(Math.abs(sinA), 1.6) * (1 - t * 0.4);
          const x = cx + cosA * radius * (1.05 + 0.35 * Math.pow(Math.abs(cosA), 3) * t);
          const y = cy + sinA * radius * warp;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${primaryRGB[0]}, ${primaryRGB[1]}, ${primaryRGB[2]}, ${alpha * pulse})`;
        ctx.lineWidth = 1.2 + (1 - t) * 0.8;
        ctx.stroke();
      }

      // 2. Back half of the horizontal accretion disk
      const diskLines = 18;
      for (let i = 0; i < diskLines; i++) {
        const t = i / (diskLines - 1);
        const rx = R * (1.35 + t * 1.85);
        const ry = rx * tilt;
        const alpha = (1 - t * 0.75) * 0.32;

        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, -0.06, Math.PI, Math.PI * 2);
        ctx.strokeStyle = `rgba(${primaryRGB[0]}, ${primaryRGB[1]}, ${primaryRGB[2]}, ${alpha})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      ctx.restore();

      // 3. Event Horizon
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = '#000000';
      ctx.fill();

      // Subtle photon ring edge
      ctx.beginPath();
      ctx.arc(cx, cy, R + 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${highlightRGB[0]}, ${highlightRGB[1]}, ${highlightRGB[2]}, 0.35)`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 4. Front half of the horizontal accretion disk
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < diskLines; i++) {
        const t = i / (diskLines - 1);
        const rx = R * (1.35 + t * 1.85);
        const ry = rx * tilt;
        const alpha = (1 - t * 0.65) * 0.45;
        const shimmer = 0.8 + 0.2 * Math.sin(time * 2.5 - i * 0.5);

        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, -0.06, 0, Math.PI);
        const grad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
        grad.addColorStop(0, `rgba(${primaryRGB[0]}, ${primaryRGB[1]}, ${primaryRGB[2]}, ${alpha * 0.5 * shimmer})`);
        grad.addColorStop(0.5, `rgba(${highlightRGB[0]}, ${highlightRGB[1]}, ${highlightRGB[2]}, ${alpha * 0.9 * shimmer})`);
        grad.addColorStop(1, `rgba(${primaryRGB[0]}, ${primaryRGB[1]}, ${primaryRGB[2]}, ${alpha * 1.1 * shimmer})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      // 5. Relativistic Doppler bright spot
      const spotX = cx + R * 1.48;
      const spotY = cy + R * 0.08;
      const spotGrad = ctx.createRadialGradient(spotX, spotY, 0, spotX, spotY, R * 0.45);
      spotGrad.addColorStop(0, `rgba(${highlightRGB[0]}, ${highlightRGB[1]}, ${highlightRGB[2]}, 0.55)`);
      spotGrad.addColorStop(0.4, `rgba(${primaryRGB[0]}, ${primaryRGB[1]}, ${primaryRGB[2]}, 0.2)`);
      spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spotGrad;
      ctx.beginPath();
      ctx.arc(spotX, spotY, R * 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <section
      style={{
        position: 'relative',
        width: '100%',
        padding: '2rem 0 1rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ width: '100%', maxWidth: '800px', position: 'relative' }}>
        <canvas ref={canvasRef} style={{ display: 'block', width: '100%' }} />
      </div>
      <span
        style={{
          marginTop: '0.25rem',
          fontSize: '0.7rem',
          letterSpacing: '0.25em',
          textTransform: 'uppercase',
          opacity: 0.45,
          fontFamily: 'monospace',
        }}
      >
        TON 618
      </span>
    </section>
  );
}

export default BlackHole;
