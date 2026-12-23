"use client";

import { useEffect, useRef } from "react";

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  palette: string[];
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  twinkle: boolean;
}

interface FireworksCanvasProps {
  active: boolean;
}

const PALETTES: string[][] = [
  ["#FFE082", "#FFD54F", "#FFF8E1", "#FFB300"],
  ["#FF6B8B", "#FF9EAA", "#FFE3E8", "#FFD166"],
  ["#FF7A59", "#FFB085", "#FFF0D6", "#FF4D6D"],
  ["#F7C97E", "#E88D84", "#FFF5EB", "#F5A623"],
  ["#FF5C8A", "#FF8FA3", "#FFF0F3", "#FFE066"],
];

export default function FireworksCanvas({ active }: FireworksCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const startEngineRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    activeRef.current = active;
    if (active && startEngineRef.current) {
      startEngineRef.current();
    }
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const timeouts: number[] = [];

    let rafId = 0;
    let isRunning = false;
    let lastFrameTime = performance.now();
    let lastLaunchTime = 0;
    let nextLaunchDelay = 620;

    const launchRocket = (preferredXRatio?: number) => {
      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const startX =
        preferredXRatio !== undefined
          ? width * preferredXRatio
          : width * (0.14 + Math.random() * 0.72);
      const startY = height + 10;

      const centerBias = (width * 0.5 - startX) * (0.08 + Math.random() * 0.14);
      const targetY = height * (0.16 + Math.random() * 0.34);
      const riseDistance = startY - targetY;
      const gravity = 430;
      const initialVy = -Math.sqrt(2 * gravity * riseDistance * 1.08);
      const flightTime = Math.abs(initialVy) / gravity;

      rockets.push({
        x: startX,
        y: startY,
        vx: centerBias / Math.max(0.5, flightTime) + (Math.random() - 0.5) * 40,
        vy: initialVy,
        targetY,
        color: palette[0],
        palette,
        trail: [{ x: startX, y: startY }],
      });
    };

    const explode = (rocket: Rocket) => {
      const count = 48 + Math.floor(Math.random() * 20);
      const isDoubleRing = Math.random() < 0.45;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
        const speed = 95 + Math.random() * 195;
        const color =
          rocket.palette[Math.floor(Math.random() * rocket.palette.length)];

        sparks.push({
          x: rocket.x,
          y: rocket.y,
          prevX: rocket.x,
          prevY: rocket.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          color,
          size: 1.8 + Math.random() * 2.4,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.65,
          twinkle: Math.random() < 0.55,
        });
      }

      if (isDoubleRing) {
        const innerCount = 20;
        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount;
          const speed = 55 + Math.random() * 45;
          sparks.push({
            x: rocket.x,
            y: rocket.y,
            prevX: rocket.x,
            prevY: rocket.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 10,
            color: "#FFFFFF",
            size: 1.6 + Math.random() * 1.4,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.35,
            twinkle: true,
          });
        }
      }
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      ctx.clearRect(0, 0, width, height);

      if (activeRef.current && now - lastLaunchTime >= nextLaunchDelay) {
        launchRocket();
        if (Math.random() < 0.35) {
          const id = window.setTimeout(() => {
            if (activeRef.current) launchRocket();
          }, 160);
          timeouts.push(id);
        }
        lastLaunchTime = now;
        nextLaunchDelay = 520 + Math.random() * 460;
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += 430 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 12) r.trail.shift();

        if (r.trail.length > 1) {
          for (let j = 1; j < r.trail.length; j++) {
            const p0 = r.trail[j - 1];
            const p1 = r.trail[j];
            const ratio = j / r.trail.length;
            ctx.save();
            ctx.strokeStyle = r.color;
            ctx.globalAlpha = ratio * 0.88;
            ctx.lineWidth = 1.5 + ratio * 2.5;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.save();
        ctx.fillStyle = "#FFFDF5";
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (r.y <= r.targetY || r.vy >= -35) {
          explode(r);
          rockets.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }

        s.prevX = s.x;
        s.prevY = s.y;

        const drag = Math.pow(0.24, dt);
        s.vx *= drag;
        s.vy = s.vy * drag + 165 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const progress = s.life / s.maxLife;
        let alpha = Math.max(0, 1 - Math.pow(progress, 1.5));
        if (s.twinkle && progress > 0.35) {
          alpha *= 0.45 + 0.55 * Math.abs(Math.sin(now * 0.032 + i * 2.1));
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.lineCap = "round";
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(s.prevX, s.prevY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (activeRef.current || rockets.length > 0 || sparks.length > 0) {
        rafId = requestAnimationFrame(render);
      } else {
        isRunning = false;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const startEngine = () => {
      // Opening celebratory salvo shooting up from the bottom edge
      const salvoPositions = [0.2, 0.8, 0.5, 0.34, 0.66];
      salvoPositions.forEach((pos, idx) => {
        const id = window.setTimeout(() => {
          if (activeRef.current) launchRocket(pos);
        }, idx * 165);
        timeouts.push(id);
      });

      lastLaunchTime = performance.now() + 850;
      nextLaunchDelay = 600;

      if (!isRunning) {
        isRunning = true;
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    };

    startEngineRef.current = startEngine;

    if (activeRef.current) {
      startEngine();
    }

    return () => {
      cancelAnimationFrame(rafId);
      timeouts.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("resize", resize);
      startEngineRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="fireworks-canvas"
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100dvh",
        pointerEvents: "none",
        zIndex: 40,
      }}
    />
  );
}
