"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

const LIME = "#c6ff18";
const CYAN = "#62dfe6";
const LINE_RGB = "98, 223, 230";
const MAX_DISTANCE = 130;

/**
 * Canvas-based "plexus" particle field — drifting nodes with proximity-based
 * connecting lines. Canvas (not SVG/Framer Motion) so dozens of independently
 * moving points + per-frame distance checks stay cheap outside React's render loop.
 *
 * Shared between the Home hero and the dark PageHero band (Contact); it fills
 * its positioned parent, so wrap it in an `absolute inset-0` layer.
 */
export function HeroNetworkGraph() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let particles: Particle[] = [];
    let width = 0;
    let height = 0;
    let animationFrame = 0;

    function createParticles() {
      // Now that the graph spans the full section (not just a boxed panel),
      // keep it sparse — this is a background texture behind readable text,
      // not the focal point.
      const area = width * height;
      const count = Math.max(35, Math.min(150, Math.round(area / 9000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        radius: Math.random() * 1.8 + 1.8,
        color: Math.random() < 0.28 ? LIME : CYAN,
      }));
    }

    function resize() {
      const rect = canvas!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
    }

    function drawFrame(moving: boolean) {
      ctx!.clearRect(0, 0, width, height);

      if (moving) {
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x <= 0 || p.x >= width) p.vx *= -1;
          if (p.y <= 0 || p.y >= height) p.vy *= -1;
          p.x = Math.max(0, Math.min(width, p.x));
          p.y = Math.max(0, Math.min(height, p.y));
        }
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < MAX_DISTANCE) {
            const opacity = 1 - distance / MAX_DISTANCE;
            ctx!.strokeStyle = `rgba(${LINE_RGB}, ${opacity * 0.4})`;
            ctx!.lineWidth = 1;
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(b.x, b.y);
            ctx!.stroke();
          }
        }
      }

      for (const p of particles) {
        ctx!.beginPath();
        ctx!.fillStyle = p.color;
        ctx!.shadowColor = p.color;
        ctx!.shadowBlur = 8;
        ctx!.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.shadowBlur = 0;
    }

    function loop() {
      drawFrame(!document.hidden);
      animationFrame = requestAnimationFrame(loop);
    }

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    if (prefersReducedMotion) {
      drawFrame(false);
    } else {
      animationFrame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
    };
  }, [prefersReducedMotion]);

  return <canvas ref={canvasRef} aria-hidden className="h-full w-full" />;
}
