"use client";

import { useEffect, useRef } from "react";

interface FoamBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  tint: "foam" | "water" | "sparkle";
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
  width: number;
}

interface RinseCanvasProps {
  active: boolean;
  onProgressChange: (progress: number) => void;
  onWashingStart: () => void;
  onWashWaveMove: (waveRatio: number) => void;
  onRinseComplete: () => void;
}

export default function RinseCanvas({
  active,
  onProgressChange,
  onWashingStart,
  onWashWaveMove,
  onRinseComplete,
}: RinseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const callbacksRef = useRef({
    onProgressChange,
    onWashingStart,
    onWashWaveMove,
    onRinseComplete,
  });

  useEffect(() => {
    callbacksRef.current = {
      onProgressChange,
      onWashingStart,
      onWashWaveMove,
      onRinseComplete,
    };
  }, [onProgressChange, onWashingStart, onWashWaveMove, onRinseComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const bubbles: FoamBubble[] = [];
    const trail: TrailPoint[] = [];

    let isDragging = false;
    let activePointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let lastDirX = 0;
    let scrubDistance = 0;
    let lastReportedProgress = 0;
    let isWashing = false;
    let washStartTime = 0;
    let washFinished = false;
    let rafId = 0;
    let lastFrameTime = performance.now();

    const WASH_DURATION_MS = 1150;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const spawnScrubParticles = (x: number, y: number, dx: number, dy: number) => {
      const speed = Math.hypot(dx, dy);
      const count = Math.min(8, Math.max(2, Math.floor(speed / 6)));

      for (let i = 0; i < count; i++) {
        const rand = Math.random();
        const spread = 24;
        const px = x + (Math.random() - 0.5) * spread;
        const py = y + (Math.random() - 0.5) * spread;

        if (rand < 0.62) {
          // Soft soapy foam bubble
          bubbles.push({
            x: px,
            y: py,
            vx: dx * 0.08 + (Math.random() - 0.5) * 28,
            vy: dy * 0.05 - 12 - Math.random() * 26,
            radius: 5 + Math.random() * 14,
            alpha: 0.72 + Math.random() * 0.24,
            life: 0,
            maxLife: 0.7 + Math.random() * 0.75,
            tint: "foam",
          });
        } else if (rand < 0.9) {
          // Glistening water droplet rolling downward
          bubbles.push({
            x: px,
            y: py,
            vx: dx * 0.1 + (Math.random() - 0.5) * 38,
            vy: 30 + Math.random() * 65,
            radius: 2.5 + Math.random() * 5,
            alpha: 0.8 + Math.random() * 0.2,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.65,
            tint: "water",
          });
        } else {
          // Clean sparkle glint
          bubbles.push({
            x: px,
            y: py,
            vx: (Math.random() - 0.5) * 20,
            vy: -18 - Math.random() * 20,
            radius: 3 + Math.random() * 4.5,
            alpha: 0.95,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.35,
            tint: "sparkle",
          });
        }
      }

      if (bubbles.length > 260) {
        bubbles.splice(0, bubbles.length - 260);
      }
    };

    const spawnTapRipple = (x: number, y: number) => {
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.25;
        const spd = 25 + Math.random() * 35;
        bubbles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          radius: 4 + Math.random() * 7,
          alpha: 0.75,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.35,
          tint: i % 2 === 0 ? "foam" : "water",
        });
      }
    };

    const triggerWash = () => {
      if (isWashing) return;
      isWashing = true;
      isDragging = false;
      washStartTime = performance.now();
      callbacksRef.current.onProgressChange(1);
      callbacksRef.current.onWashingStart();
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate([14, 30, 18]);
        } catch {
          // Ignore unsupported vibration errors
        }
      }
    };

    const getLocalPoint = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (isWashing) return;
      e.preventDefault();
      activePointerId = e.pointerId;
      isDragging = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      const pt = getLocalPoint(e);
      lastX = pt.x;
      lastY = pt.y;
      lastDirX = 0;
      spawnTapRipple(pt.x, pt.y);
      trail.push({ x: pt.x, y: pt.y, age: 0, width: 22 });
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging || isWashing) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      e.preventDefault();

      const pt = getLocalPoint(e);
      const dx = pt.x - lastX;
      const dy = pt.y - lastY;
      const moveLen = Math.hypot(dx, dy);

      if (moveLen < 2) return;

      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      // Reward side-to-side horizontal swiping generously
      let contribution = absDx * 1.1 + absDy * 0.32;
      const dirX = dx > 1.5 ? 1 : dx < -1.5 ? -1 : 0;
      if (dirX !== 0 && lastDirX !== 0 && dirX !== lastDirX) {
        // Bonus burst when reversing side-to-side direction
        contribution *= 1.45;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(6);
          } catch {
            // Ignore unsupported vibration
          }
        }
      }
      if (dirX !== 0) lastDirX = dirX;

      scrubDistance += contribution;
      spawnScrubParticles(pt.x, pt.y, dx, dy);
      trail.push({
        x: pt.x,
        y: pt.y,
        age: 0,
        width: Math.min(34, 18 + moveLen * 0.4),
      });

      if (trail.length > 48) {
        trail.shift();
      }

      lastX = pt.x;
      lastY = pt.y;

      const targetDistance = Math.max(980, width * 3.8);
      const nextProgress = Math.min(1, scrubDistance / targetDistance);

      if (nextProgress - lastReportedProgress >= 0.015 || nextProgress >= 1) {
        lastReportedProgress = nextProgress;
        callbacksRef.current.onProgressChange(nextProgress);
      }

      if (nextProgress >= 1) {
        triggerWash();
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      isDragging = false;
      activePointerId = null;
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    };

    canvas.addEventListener("pointerdown", handlePointerDown, { passive: false });
    canvas.addEventListener("pointermove", handlePointerMove, { passive: false });
    canvas.addEventListener("pointerup", handlePointerEnd);
    canvas.addEventListener("pointercancel", handlePointerEnd);

    const drawSparkle = (x: number, y: number, r: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI / 2) * i;
        ctx.lineTo(Math.cos(angle) * r * 1.6, Math.sin(angle) * r * 1.6);
        const midAngle = angle + Math.PI / 4;
        ctx.lineTo(Math.cos(midAngle) * r * 0.35, Math.sin(midAngle) * r * 0.35);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawBubble = (b: FoamBubble, fade: number) => {
      const alpha = b.alpha * fade;
      if (alpha <= 0.01) return;

      if (b.tint === "sparkle") {
        drawSparkle(b.x, b.y, b.radius, alpha);
        return;
      }

      ctx.save();
      ctx.globalAlpha = alpha;

      if (b.tint === "foam") {
        const grad = ctx.createRadialGradient(
          b.x - b.radius * 0.3,
          b.y - b.radius * 0.32,
          b.radius * 0.08,
          b.x,
          b.y,
          b.radius
        );
        grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
        grad.addColorStop(0.55, "rgba(235, 249, 255, 0.72)");
        grad.addColorStop(0.88, "rgba(182, 232, 252, 0.45)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0.05)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();

        // Subtle rim & specular glint
        ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
        ctx.beginPath();
        ctx.arc(
          b.x - b.radius * 0.32,
          b.y - b.radius * 0.32,
          Math.max(1.2, b.radius * 0.22),
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else {
        // Glistening water droplet
        const grad = ctx.createRadialGradient(
          b.x - b.radius * 0.25,
          b.y - b.radius * 0.25,
          0.5,
          b.x,
          b.y,
          b.radius
        );
        grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        grad.addColorStop(0.5, "rgba(165, 229, 255, 0.75)");
        grad.addColorStop(1, "rgba(110, 198, 238, 0.2)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.radius * 0.82, b.radius * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawWashCurtain = (elapsedMs: number) => {
      const t = Math.min(1, elapsedMs / WASH_DURATION_MS);
      // Smooth ease-in-out cubic for natural rushing water curtain
      const eased =
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const waveY = -height * 0.12 + eased * (height * 1.24);
      const clipRatio = Math.max(0, Math.min(1, waveY / height));
      callbacksRef.current.onWashWaveMove(clipRatio);

      // Spawn frothy water bubbles along the rushing wave crest
      if (waveY > -20 && waveY < height + 40 && Math.random() < 0.92) {
        for (let i = 0; i < 4; i++) {
          bubbles.push({
            x: Math.random() * width,
            y: waveY + (Math.random() - 0.5) * 26,
            vx: (Math.random() - 0.5) * 36,
            vy: 90 + Math.random() * 140,
            radius: 3 + Math.random() * 10,
            alpha: 0.85,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.35,
            tint: i === 0 ? "sparkle" : i % 2 === 0 ? "foam" : "water",
          });
        }
      }

      // Draw translucent cascading water sheet around the wave front
      const bandHeight = height * 0.32;
      const topY = waveY - bandHeight;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, topY);
      ctx.lineTo(width, topY);
      ctx.lineTo(width, waveY);

      const segments = 24;
      for (let i = segments; i >= 0; i--) {
        const sx = (width / segments) * i;
        const ripple =
          Math.sin(sx * 0.032 + elapsedMs * 0.012) * 9 +
          Math.cos(sx * 0.065 - elapsedMs * 0.016) * 4;
        ctx.lineTo(sx, waveY + ripple);
      }
      ctx.closePath();

      const sheetGrad = ctx.createLinearGradient(0, topY, 0, waveY + 14);
      sheetGrad.addColorStop(0, "rgba(224, 247, 255, 0)");
      sheetGrad.addColorStop(0.55, "rgba(186, 236, 255, 0.34)");
      sheetGrad.addColorStop(0.84, "rgba(232, 250, 255, 0.72)");
      sheetGrad.addColorStop(0.95, "rgba(255, 255, 255, 0.92)");
      sheetGrad.addColorStop(1, "rgba(255, 255, 255, 0.55)");

      ctx.fillStyle = sheetGrad;
      ctx.fill();

      // Luminous foaming wave crest line
      ctx.beginPath();
      for (let i = 0; i <= segments; i++) {
        const sx = (width / segments) * i;
        const ripple =
          Math.sin(sx * 0.032 + elapsedMs * 0.012) * 9 +
          Math.cos(sx * 0.065 - elapsedMs * 0.016) * 4;
        if (i === 0) ctx.moveTo(sx, waveY + ripple);
        else ctx.lineTo(sx, waveY + ripple);
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = 4;
      ctx.shadowColor = "rgba(155, 224, 255, 0.85)";
      ctx.shadowBlur = 14;
      ctx.stroke();

      ctx.restore();

      if (t >= 1 && !washFinished) {
        washFinished = true;
        callbacksRef.current.onWashWaveMove(1);
        callbacksRef.current.onRinseComplete();
      }
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      ctx.clearRect(0, 0, width, height);

      // Update & draw translucent soapy wipe ribbon
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].age += dt;
        if (trail[i].age > 0.55) {
          trail.splice(i, 1);
        }
      }

      if (trail.length > 1) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 90) continue;
          const alpha = Math.max(0, 1 - p1.age / 0.55) * 0.34;
          ctx.strokeStyle = `rgba(242, 251, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = p1.width * (1 - p1.age * 0.6);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw cascading wash curtain when scrub reaches 100%
      if (isWashing) {
        drawWashCurtain(now - washStartTime);
      }

      // Update & draw foam bubbles and water drops
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          bubbles.splice(i, 1);
          continue;
        }

        if (b.tint === "water") {
          b.vy += 240 * dt;
        } else if (b.tint === "foam") {
          b.vx *= 0.96;
          b.vy += (isWashing ? 260 : -8) * dt;
        } else {
          b.vx *= 0.95;
          b.vy *= 0.95;
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        const progress = b.life / b.maxLife;
        const fade =
          progress < 0.15
            ? progress / 0.15
            : Math.max(0, 1 - (progress - 0.15) / 0.85);
        drawBubble(b, fade);
      }

      if (!washFinished) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerEnd);
      canvas.removeEventListener("pointercancel", handlePointerEnd);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      id="rinse-canvas"
      aria-label="Área interativa para passar o dedo e enxaguar o rosto"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        touchAction: "none",
        cursor: "grab",
        zIndex: 12,
      }}
    />
  );
}
