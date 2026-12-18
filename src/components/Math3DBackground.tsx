import { useEffect, useRef } from "react";

type Vec3 = [number, number, number];

interface Polyhedron {
  vertices: Vec3[];
  edges: [number, number][];
  cx: number;
  cy: number;
  scale: number;
  rx: number;
  ry: number;
  speedX: number;
  speedY: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  sparkle: boolean;
}

function makeOctahedron(cx: number, cy: number, scale: number): Polyhedron {
  return {
    vertices: [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ],
    edges: [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
    ],
    cx, cy, scale, rx: 0.4, ry: 0.7, speedX: 0.0022, speedY: 0.0032,
  };
}

function makeIcosahedron(cx: number, cy: number, scale: number): Polyhedron {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const vertices: Vec3[] = raw.map(([x, y, z]) => {
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len];
  });
  const edges: [number, number][] = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      const d = Math.hypot(
        vertices[i][0] - vertices[j][0],
        vertices[i][1] - vertices[j][1],
        vertices[i][2] - vertices[j][2]
      );
      if (d < 1.15) edges.push([i, j]);
    }
  }
  return { vertices, edges, cx, cy, scale, rx: 0.2, ry: 0.3, speedX: -0.0016, speedY: 0.0026 };
}

function makeTorusWire(cx: number, cy: number, scale: number): Polyhedron {
  const vertices: Vec3[] = [];
  const edges: [number, number][] = [];
  const segU = 14;
  const segV = 8;
  const R = 0.78;
  const r = 0.28;
  for (let i = 0; i < segU; i++) {
    const u = (i / segU) * Math.PI * 2;
    for (let j = 0; j < segV; j++) {
      const v = (j / segV) * Math.PI * 2;
      vertices.push([
        (R + r * Math.cos(v)) * Math.cos(u),
        (R + r * Math.cos(v)) * Math.sin(u),
        r * Math.sin(v),
      ]);
      const cur = i * segV + j;
      edges.push([cur, i * segV + ((j + 1) % segV)], [cur, ((i + 1) % segU) * segV + j]);
    }
  }
  return { vertices, edges, cx, cy, scale, rx: 0.85, ry: 0.25, speedX: 0.0018, speedY: -0.0022 };
}

function drawCrystalFlake(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(167, 139, 250, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1.1;
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI) / 3;
    const dx = Math.cos(ang) * r * 1.6;
    const dy = Math.sin(ang) * r * 1.6;
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.stroke();
  }
  ctx.restore();
}

export function Math3DBackground({
  paused,
  highContrast,
}: {
  paused: boolean;
  highContrast: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (highContrast) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animId = 0;

    const shapes: Polyhedron[] = [
      makeIcosahedron(0.85, 0.23, 115),
      makeTorusWire(0.17, 0.78, 108),
      makeOctahedron(0.89, 0.81, 80),
    ];

    const flakes: Snowflake[] = Array.from({ length: 78 }, (_, idx) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.6 + (idx % 5) * 0.75,
      vy: 0.45 + (idx % 6) * 0.22,
      swayAmp: 0.35 + (idx % 4) * 0.22,
      swayFreq: 0.008 + (idx % 5) * 0.003,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.28 + (idx % 5) * 0.11,
      sparkle: idx % 6 === 0,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let tick = 0;
    const render = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const isDark = document.documentElement.getAttribute("data-theme") === "dark";

      // 1. 3D Mathematical Polyhedra
      for (const s of shapes) {
        if (!paused && !prefersReduced) {
          s.rx += s.speedX;
          s.ry += s.speedY;
        }
        const cosX = Math.cos(s.rx);
        const sinX = Math.sin(s.rx);
        const cosY = Math.cos(s.ry);
        const sinY = Math.sin(s.ry);

        const projected = s.vertices.map(([vx, vy, vz]) => {
          const y1 = vy * cosX - vz * sinX;
          const z1 = vy * sinX + vz * cosX;
          const x2 = vx * cosY + z1 * sinY;
          const z2 = -vx * sinY + z1 * cosY;
          const perspective = 3.2 / (3.2 - z2 * 0.75);
          return {
            x: w * s.cx + x2 * s.scale * perspective,
            y: h * s.cy + y1 * s.scale * perspective,
            z: z2,
          };
        });

        ctx.lineWidth = 1.1;
        for (const [a, b] of s.edges) {
          const pa = projected[a];
          const pb = projected[b];
          const alpha = 0.06 + ((pa.z + pb.z + 2) / 4) * 0.095;
          ctx.strokeStyle = isDark
            ? `rgba(196, 181, 253, ${alpha.toFixed(3)})`
            : `rgba(124, 58, 237, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
        }
      }

      // 2. Gentle Winter Snowfall
      for (const f of flakes) {
        if (!paused && !prefersReduced) {
          f.y += f.vy;
          f.x += Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;
          if (f.y > h + 12) {
            f.y = -10;
            f.x = Math.random() * w;
          }
          if (f.x > w + 10) f.x = -10;
          if (f.x < -10) f.x = w + 10;
        }

        if (f.sparkle) {
          drawCrystalFlake(ctx, f.x, f.y, f.r, isDark ? f.alpha + 0.15 : f.alpha + 0.08);
        } else {
          ctx.beginPath();
          ctx.fillStyle = isDark
            ? `rgba(255, 255, 255, ${(f.alpha + 0.18).toFixed(3)})`
            : `rgba(139, 92, 246, ${(f.alpha * 0.65).toFixed(3)})`;
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();

          // White snowy core even in light mode so snow feels crisp and wintry!
          ctx.beginPath();
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, f.alpha + 0.32).toFixed(3)})`;
          ctx.arc(f.x - 0.4, f.y - 0.4, f.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      tick++;
      if (!paused && !prefersReduced) {
        animId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [paused, highContrast]);

  if (highContrast) return null;

  return <canvas ref={canvasRef} aria-hidden="true" className="math-3d-canvas" />;
}
