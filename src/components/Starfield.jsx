import { useEffect, useRef } from "react";

// Animated star field (particles) on a <canvas> — beneath the globe's
// transparent canvas (visible in the "space" around the sphere). Gentle
// twinkling + a few brighter glowing stars. Density scales with viewport size.
export default function Starfield() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, stars = [], raf = 0;

    const build = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round((w * h) / 5200); // density
      stars = Array.from({ length: count }, () => {
        const glow = Math.random() < 0.06;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: glow ? Math.random() * 1.3 + 1.1 : Math.random() * 1.1 + 0.25,
          base: Math.random() * 0.45 + 0.35,
          spd: Math.random() * 1.4 + 0.4, // twinkle speed
          ph: Math.random() * Math.PI * 2,
          blue: Math.random() < 0.28,
          glow,
        };
      });
    };

    const draw = (t) => {
      const time = t / 1000;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = s.base * (0.55 + 0.45 * Math.sin(time * s.spd + s.ph));
        const col = s.blue ? "180,210,255" : "255,255,255";
        if (s.glow) {
          const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3.5);
          g.addColorStop(0, `rgba(${col},${a})`);
          g.addColorStop(1, `rgba(${col},0)`);
          ctx.fillStyle = g;
          ctx.fillRect(s.x - s.r * 3.5, s.y - s.r * 3.5, s.r * 7, s.r * 7);
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${col},${a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };

    build();
    raf = requestAnimationFrame(draw);
    window.addEventListener("resize", build);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", build);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 0, pointerEvents: "none", display: "block" }}
    />
  );
}
