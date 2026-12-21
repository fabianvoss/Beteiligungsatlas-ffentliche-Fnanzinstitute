import { useEffect, useRef } from "react";

// A fixed seed keeps the dust in place when switching views or resizing.
function drawSky(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  let seed = 391;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const noise = () => random() + random() + random() + random() - 2;
  function glow(x: number, y: number, r: number, rgb: string, alpha: number) {
    const g = ctx!.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + rgb + "," + alpha + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx!.fillStyle = g;
    ctx!.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = "lighter";
  const unit = Math.max(w, h * 0.95);
  ctx.save();
  ctx.translate(w / 2, h * 0.56);
  ctx.rotate(-0.36);
  ctx.scale(unit, unit * 0.42);
  // Wisps of interstellar dust on two curved arms, behind the actual edges.
  for (const sign of [-1, 1]) {
    ctx.globalAlpha = 1;
    const hue = sign < 0 ? "132,84,219" : "70,116,237";
    for (let i = 0; i < 47000; i++) {
      const t = random(),
        theta = t * 3.8 - 1.32 + noise() * 0.115;
      const r = 0.044 + t * 0.62 + noise() * (0.024 + 0.085 * t);
      const x = sign * r * Math.cos(theta),
        y = sign * r * Math.sin(theta);
      const power = Math.sin(t * Math.PI);
      if (i < 420) {
        glow(x, y, 0.035 + random() * 0.102, hue, 0.009 * power);
      } else if (i < 1100) {
        glow(x, y, 0.008 + random() * 0.038, hue, 0.018 * power);
      } else {
        ctx.fillStyle = i % 4 === 0 ? "#bbc7ff" : "#8c91f8";
        ctx.globalAlpha = power * (0.045 + random() ** 3 * 0.48);
        const size = (0.32 + random() ** 3 * 1.06) / unit;
        ctx.fillRect(x, y, size, size * 2.35);
      }
    }
  }
  ctx.restore();
  for (let i = 0; i < Math.max(950, (w * h) / 440); i++) {
    const x = random() * w,
      y = random() * h;
    const intensity = random() ** 5;
    const size = 0.42 + intensity * 1.35;
    ctx.globalAlpha = 0.15 + random() * 0.72;
    if (intensity > 0.95) {
      glow(x, y, 6, "156,175,255", 0.26);
      if (i % 5 === 0) {
        ctx.fillStyle = "#cedcff88";
        ctx.fillRect(x - 0.28, y - 4, 0.56, 8);
        ctx.fillRect(x - 3, y - 0.28, 6, 0.56);
      }
    }
    ctx.fillStyle = i % 3 ? "#eceeff" : "#a7c7ff";
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const sky = ref.current!;
    const resize = new ResizeObserver(() => drawSky(sky));
    resize.observe(sky);
    return () => resize.disconnect();
  }, []);
  return <canvas className="sky" ref={ref} aria-hidden="true" />;
}
