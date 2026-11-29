export interface RendererOptions {
  canvas: HTMLCanvasElement;
}

export interface BlackHoleRenderer {
  ready: Promise<void>;
  dispose: () => void;
}

interface Particle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  opacity: number;
  hue: number;
}

export function createRenderer({ canvas }: RendererOptions): BlackHoleRenderer {
  const ctx = canvas.getContext("2d");
  let animationId = 0;
  let disposed = false;

  const particles: Particle[] = Array.from({ length: 140 }, (_, i) => {
    const t = i / 140;
    return {
      angle: Math.random() * Math.PI * 2,
      radius: 0.24 + t * 0.24 + (Math.random() - 0.5) * 0.04,
      speed: (0.008 + (1 - t) * 0.018) * (Math.random() * 0.4 + 0.8),
      size: Math.random() * 1.6 + 0.5,
      opacity: (1 - t * 0.65) * (Math.random() * 0.5 + 0.4),
      hue: 260 + Math.random() * 40, // violet/indigo to match --accent (#9f7aea)
    };
  });

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(parent.clientWidth));
    const height = Math.max(1, Math.floor(parent.clientHeight));
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  resize();
  window.addEventListener("resize", resize);

  const render = () => {
    if (disposed || !ctx) return;

    const width = canvas.clientWidth || 200;
    const height = canvas.clientHeight || 200;
    const cx = width / 2;
    const cy = height / 2;
    const minDim = Math.min(width, height);
    const horizonRadius = minDim * 0.17;

    ctx.clearRect(0, 0, width, height);

    // Subtle outer gravitational glow
    const outerGlow = ctx.createRadialGradient(
      cx,
      cy,
      horizonRadius * 0.9,
      cx,
      cy,
      minDim * 0.48
    );
    outerGlow.addColorStop(0, "rgba(159, 122, 234, 0.28)");
    outerGlow.addColorStop(0.35, "rgba(120, 80, 210, 0.10)");
    outerGlow.addColorStop(1, "rgba(25, 24, 29, 0)");
    ctx.fillStyle = outerGlow;
    ctx.fillRect(0, 0, width, height);

    // Accretion disk particles (tilted ellipse)
    const tilt = 0.36;
    for (const p of particles) {
      p.angle += p.speed;
      const r = p.radius * minDim;
      const x = cx + Math.cos(p.angle) * r;
      const y = cy + Math.sin(p.angle) * r * tilt;

      // Dopplershift-like brightness boost on approaching side
      const doppler = 0.75 + 0.25 * Math.cos(p.angle);
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue}, 82%, 75%, ${p.opacity * doppler})`;
      ctx.fill();
    }

    // Photon ring
    ctx.beginPath();
    ctx.arc(cx, cy, horizonRadius * 1.12, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(196, 175, 255, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Event horizon (pure black core)
    ctx.beginPath();
    ctx.arc(cx, cy, horizonRadius, 0, Math.PI * 2);
    ctx.fillStyle = "#050507";
    ctx.fill();

    animationId = requestAnimationFrame(render);
  };

  animationId = requestAnimationFrame(render);

  const ready = Promise.resolve();

  return {
    ready,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
    },
  };
}
