"use client";

import { useEffect, useRef, useState } from "react";

interface PhysicsState {
  rx: number;
  ry: number;
  rz: number;
  tx: number;
  ty: number;
  tz: number;
  shakeAmp: number;
  shakePhase: number;
  px: number;
  py: number;
}

export function HeroCaseCard3D() {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const hoverRef = useRef(false);
  const targetRef = useRef({ rx: 3, ry: -7, rz: 0, tx: 0, ty: 0, tz: 0, px: 0, py: 0 });
  const stateRef = useRef<PhysicsState>({
    rx: 3,
    ry: -7,
    rz: 0,
    tx: 0,
    ty: 0,
    tz: 0,
    shakeAmp: 0,
    shakePhase: 0,
    px: 0,
    py: 0,
  });

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const s = stateRef.current;
      const t = targetRef.current;
      const lerpFactor = 1 - Math.pow(0.0018, dt);

      s.rx += (t.rx - s.rx) * lerpFactor;
      s.ry += (t.ry - s.ry) * lerpFactor;
      s.rz += (t.rz - s.rz) * lerpFactor;
      s.tx += (t.tx - s.tx) * lerpFactor;
      s.ty += (t.ty - s.ty) * lerpFactor;
      s.tz += (t.tz - s.tz) * lerpFactor;
      s.px += (t.px - s.px) * lerpFactor;
      s.py += (t.py - s.py) * lerpFactor;

      // Damped 3D hover micro-shake impulse + subtle continuous hover tremor
      s.shakePhase += dt * 36;
      const sustain = hoverRef.current ? 0.14 : 0;
      s.shakeAmp = Math.max(sustain, s.shakeAmp * Math.pow(0.025, dt));

      const shakeX = Math.sin(s.shakePhase * 1.15) * s.shakeAmp * 3.2;
      const shakeY = Math.cos(s.shakePhase * 1.45) * s.shakeAmp * 2.4;
      const shakeRotZ = Math.sin(s.shakePhase * 1.7) * s.shakeAmp * 1.65;
      const shakeRotX = Math.cos(s.shakePhase * 1.3) * s.shakeAmp * 1.8;
      const shakeRotY = Math.sin(s.shakePhase * 0.95) * s.shakeAmp * 2.1;

      el.style.transform =
        `perspective(1100px) ` +
        `translate3d(${(s.tx + shakeX).toFixed(2)}px, ${(s.ty + shakeY).toFixed(2)}px, ${s.tz.toFixed(2)}px) ` +
        `rotateX(${(s.rx + shakeRotX).toFixed(2)}deg) ` +
        `rotateY(${(s.ry + shakeRotY).toFixed(2)}deg) ` +
        `rotateZ(${(s.rz + shakeRotZ).toFixed(2)}deg)`;

      el.style.setProperty("--px", s.px.toFixed(3));
      el.style.setProperty("--py", s.py.toFixed(3));
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    hoverRef.current = true;
    setHovered(true);
    stateRef.current.shakeAmp = 1.0;
    stateRef.current.shakePhase = 0;
    handlePointerMove(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;

    const lx = e.clientX - r.left;
    const ly = e.clientY - r.top;
    el.style.setProperty("--mx", `${lx.toFixed(1)}px`);
    el.style.setProperty("--my", `${ly.toFixed(1)}px`);

    const nx = Math.max(-1, Math.min(1, (lx / r.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, (ly / r.height - 0.5) * 2));

    targetRef.current = {
      rx: -ny * 8.5,
      ry: nx * 9.5,
      rz: nx * 1.4,
      tx: nx * 7,
      ty: ny * 6 - 4,
      tz: 26,
      px: nx,
      py: ny,
    };
  };

  const handlePointerLeave = () => {
    hoverRef.current = false;
    setHovered(false);
    targetRef.current = { rx: 3, ry: -7, rz: 0, tx: 0, ty: 0, tz: 0, px: 0, py: 0 };
  };

  return (
    <div
      ref={cardRef}
      className={`card glow hero-card${hovered ? " hovered" : ""}`}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="between" style={{ transform: "translateZ(14px)" }}>
        <b>Profit · Sep → Oct</b>
        <span className="tag high">−22.7%</span>
      </div>
      <div
        className="mini-kpis"
        style={{
          marginTop: 12,
          transform: "translate3d(calc(var(--px, 0) * 4px), calc(var(--py, 0) * 4px), 18px)",
        }}
      >
        <div className="mini">
          <small>Biggest contributor</small>
          <b>Laptop · South</b>
        </div>
        <div className="mini">
          <small>Orders in segment</small>
          <b className="down">−72%</b>
        </div>
        <div className="mini">
          <small>Avg discount</small>
          <b className="down">+11.7 pts</b>
        </div>
        <div className="mini">
          <small>Unusual days</small>
          <b>3 flagged</b>
        </div>
      </div>
      <svg
        className="spark"
        viewBox="0 0 400 90"
        preserveAspectRatio="none"
        style={{ transform: "translate3d(calc(var(--px, 0) * 6px), calc(var(--py, 0) * 5px), 24px)" }}
      >
        <defs>
          <linearGradient id="sg" x1="0" x2="1">
            <stop offset="0" stopColor="#c9cdd3" />
            <stop offset="1" stopColor="#ff1a40" />
          </linearGradient>
        </defs>
        <path
          d="M0 60 C40 55 60 30 100 38 S160 62 200 42 S270 14 310 52 S370 70 400 78"
          fill="none"
          stroke="url(#sg)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <span
        className="float-chip c1"
        style={{
          transform: "translate3d(calc(var(--px, 0) * 12px), calc(var(--py, 0) * 10px), 38px)",
        }}
      >
        🚨 Spike on 21 Sep
      </span>
      <span
        className="float-chip c2"
        style={{
          transform: "translate3d(calc(var(--px, 0) * 10px), calc(var(--py, 0) * 9px), 34px)",
        }}
      >
        ✅ Evidence-based
      </span>
    </div>
  );
}
