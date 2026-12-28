import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  CONTINENT_PATHS,
  WORLD_CITIES,
  FARIDABAD_SVG,
  INDIA_DETAIL_PATH,
  MAP_VIEWBOX,
  GRID_LINES_H,
  GRID_LINES_V,
  GLOBE_CURVES,
  getCityLights,
} from './worldMapPaths';

// ─── CONSTANTS ────────────────────────────────────────────────────────
const TOTAL_DURATION = 7500; // 7.5s ideal cinematic pacing
const STAGE_BREAKPOINTS = [0, 0.15, 0.35, 0.58, 0.78, 0.90, 1.0];
const STAGE_NAMES = ['INITIALIZING', 'SEARCHING', 'SCANNING', 'FILTERING', 'CONVERGING', 'LOCKING'];
const COLORS = {
  bg: '#020713',
  primary: '#2563eb',
  neon: '#38bdf8',
  glow: '#00d4ff',
  white: '#f8fafc',
  eliminated: '#f43f5e',
};

// ─── HELPERS ──────────────────────────────────────────────────────────
function smoothProgress(t) {
  // Smooth curve that does not stall at the beginning
  return t * (2 - t);
}

function lerp(a, b, t) { return a + (b - a) * t; }
function formatCoord(v) { return v.toFixed(4); }

// ─── ACTIVE NODE (movable, searchable point) ─────────────────────────
class ActiveNode {
  constructor(x, y, cityIdx) {
    this.x = x; this.y = y;
    this.originX = x; this.originY = y;
    this.targetX = x; this.targetY = y;
    this.cityIdx = cityIdx;
    this.radius = 2.2 + Math.random() * 2.2;
    this.opacity = 0.7 + Math.random() * 0.3;
    this.maxOpacity = this.opacity;
    this.phase = Math.random() * Math.PI * 2;
    this.speed = 0.4 + Math.random() * 0.6;
    this.alive = true;
    this.fadeOut = false;
    this.converging = false;
    this.eliminated = false;
    this.eliminateTime = 0;
  }

  update(now) {
    this.phase += 0.02 * this.speed;
    if (this.converging) {
      this.x = lerp(this.x, this.targetX, 0.018);
      this.y = lerp(this.y, this.targetY, 0.018);
      if (Math.hypot(this.x - this.targetX, this.y - this.targetY) < 5) this.alive = false;
    } else if (!this.fadeOut && !this.eliminated) {
      this.x = this.originX + Math.sin(this.phase) * 2.0;
      this.y = this.originY + Math.cos(this.phase * 0.8) * 1.5;
    }
    if (this.eliminated) {
      const elapsed = (now - this.eliminateTime) / 1000;
      this.opacity = this.maxOpacity * Math.max(0, 1 - elapsed * 1.4);
      if (this.opacity <= 0) this.alive = false;
    }
    if (this.fadeOut) {
      this.opacity -= 0.012;
      if (this.opacity <= 0) this.alive = false;
    }
  }

  draw(ctx, ox, oy, sx, sy) {
    if (!this.alive || this.opacity <= 0) return;
    const px = ox + this.x * sx, py = oy + this.y * sy;
    const r = this.radius * Math.min(sx, sy) * 1.6;
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.opacity);

    // Outer glow
    ctx.fillStyle = COLORS.glow;
    ctx.shadowColor = COLORS.glow;
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(px, py, r * 1.8, 0, Math.PI * 2); ctx.fill();

    // Core bright dot
    ctx.shadowBlur = 6;
    ctx.fillStyle = COLORS.neon;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();

    // White center
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.white;
    ctx.globalAlpha = Math.max(0, this.opacity * 0.9);
    ctx.beginPath(); ctx.arc(px, py, r * 0.45, 0, Math.PI * 2); ctx.fill();

    // X marker if eliminated
    if (this.eliminated && this.opacity > 0.08) {
      const s = r * 2.8;
      ctx.globalAlpha = Math.max(0, this.opacity * 0.8);
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px - s, py - s); ctx.lineTo(px + s, py + s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + s, py - s); ctx.lineTo(px - s, py + s); ctx.stroke();
    }

    ctx.restore();
  }
}

// ─── CONNECTION ARC ──────────────────────────────────────────────────
class ConnectionArc {
  constructor(x1, y1, x2, y2) {
    this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2;
    this.drawProgress = 0;
    this.opacity = 0;
    this.maxOpacity = 0.6 + Math.random() * 0.35;
    this.alive = true;
    this.holdTime = 0.8 + Math.random() * 1.2;
    this.elapsed = 0;
  }

  update(dt) {
    this.elapsed += dt;
    if (this.drawProgress < 1) {
      this.drawProgress += 0.024;
      this.opacity = Math.min(this.maxOpacity, this.drawProgress * this.maxOpacity * 2);
    } else if (this.elapsed < this.holdTime + 0.8) {
      // Hold steady
    } else {
      this.opacity -= 0.015;
      if (this.opacity <= 0) this.alive = false;
    }
  }

  draw(ctx, ox, oy, sx, sy) {
    if (!this.alive || this.opacity <= 0) return;
    const ax = ox + this.x1 * sx, ay = oy + this.y1 * sy;
    const bx = ox + this.x2 * sx, by = oy + this.y2 * sy;
    const dist = Math.hypot(bx - ax, by - ay);
    const arcHeight = dist * 0.28 + 18;
    const mx = (ax + bx) / 2, my = Math.min(ay, by) - arcHeight;

    const t = Math.min(1, this.drawProgress);
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.opacity);

    // Outer glow layer
    ctx.strokeStyle = COLORS.glow;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = COLORS.glow;
    ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    const ex = lerp(ax, bx, t), ey = lerp(ay, by, t);
    const cmx = lerp(ax, mx, t), cmy = lerp(ay, my, t);
    ctx.quadraticCurveTo(cmx, cmy, ex, ey);
    ctx.stroke();

    // Bright core line
    ctx.strokeStyle = COLORS.white;
    ctx.lineWidth = 1.2;
    ctx.shadowBlur = 4;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cmx, cmy, ex, ey);
    ctx.stroke();

    // Bright leading head particle
    if (t < 1) {
      ctx.fillStyle = COLORS.white;
      ctx.shadowColor = COLORS.neon;
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }
}

// ─── SCAN RING ───────────────────────────────────────────────────────
class ScanRing {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.radius = 0; this.maxRadius = 22 + Math.random() * 26;
    this.opacity = 0.6; this.alive = true;
  }
  update() {
    this.radius += 0.6;
    this.opacity = 0.6 * (1 - this.radius / this.maxRadius);
    if (this.radius >= this.maxRadius) this.alive = false;
  }
  draw(ctx, ox, oy, sx, sy) {
    if (!this.alive || this.opacity <= 0) return;
    const px = ox + this.x * sx, py = oy + this.y * sy;
    const r = this.radius * Math.min(sx, sy);
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.opacity);
    ctx.strokeStyle = COLORS.neon; ctx.lineWidth = 1.2;
    ctx.shadowColor = COLORS.glow; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// ─── CONVERGENCE STREAMLINE ──────────────────────────────────────────
class ConvergenceLine {
  constructor(fromX, fromY, toX, toY) {
    this.x1 = fromX; this.y1 = fromY;
    this.x2 = toX; this.y2 = toY;
    this.progress = 0; this.opacity = 0; this.alive = true;
  }
  update() {
    this.progress = Math.min(1, this.progress + 0.014);
    this.opacity = Math.min(0.9, this.progress * 1.5);
    if (this.progress >= 1) {
      this.opacity -= 0.03;
      if (this.opacity <= 0) this.alive = false;
    }
  }
  draw(ctx, ox, oy, sx, sy) {
    if (!this.alive || this.opacity <= 0) return;
    const ax = ox + this.x1 * sx, ay = oy + this.y1 * sy;
    const bx = ox + this.x2 * sx, by = oy + this.y2 * sy;
    const dist = Math.hypot(bx - ax, by - ay);
    const arcH = dist * 0.22 + 12;
    const mx = (ax + bx) / 2, my = Math.min(ay, by) - arcH;
    const t = this.progress;
    const ex = lerp(ax, bx, t), ey = lerp(ay, by, t);
    const cmx = lerp(ax, mx, t), cmy = lerp(ay, my, t);

    ctx.save();
    ctx.globalAlpha = Math.max(0, this.opacity);
    // Brilliant glowing stream
    ctx.strokeStyle = COLORS.glow; ctx.lineWidth = 3.8;
    ctx.shadowColor = COLORS.neon; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cmx, cmy, ex, ey); ctx.stroke();
    // Core white beam
    ctx.strokeStyle = COLORS.white; ctx.lineWidth = 1.4;
    ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cmx, cmy, ex, ey); ctx.stroke();
    // Head beacon
    ctx.fillStyle = COLORS.white; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ─── MAIN COMPONENT ──────────────────────────────────────────────────
const CinematicLoader = ({ onFinished }) => {
  const canvasRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInnerRef = useRef(null);
  const animRef = useRef(null);
  const startRef = useRef(null);
  const doneRef = useRef(false);
  const stateRef = useRef({
    nodes: [], arcs: [], rings: [], convLines: [],
    lastNodeTime: 0, lastArcTime: 0, lastRingTime: 0,
    convSpawned: false, filterMarked: 0,
  });

  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [coords, setCoords] = useState({ lat: '28.6139', lng: '77.2090' });
  const [markerState, setMarkerState] = useState({ show: false, opacity: 0, pulseR: 0, beam: 0 });

  const cityLights = useMemo(() => getCityLights(), []);

  const getMapRect = useCallback(() => {
    const svg = mapContainerRef.current?.querySelector('svg');
    return svg ? svg.getBoundingClientRect() : null;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const origOF = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const st = stateRef.current;
    const isMobile = window.innerWidth < 768;
    const maxNodes = isMobile ? 28 : 55;
    startRef.current = performance.now();
    let prevTime = startRef.current;
    let lastRenderUpdate = 0;

    // Spawn initial seed nodes
    for (let i = 0; i < (isMobile ? 12 : 22); i++) {
      const c = WORLD_CITIES[Math.floor(Math.random() * WORLD_CITIES.length)];
      st.nodes.push(new ActiveNode(c.svg.x + (Math.random() - 0.5) * 22, c.svg.y + (Math.random() - 0.5) * 14, i % WORLD_CITIES.length));
    }

    const loop = (now) => {
      if (doneRef.current) return;
      const dt = (now - prevTime) / 1000;
      prevTime = now;
      const elapsed = now - startRef.current;
      const rawP = Math.min(elapsed / TOTAL_DURATION, 1);
      const p = smoothProgress(rawP);

      let si = 0;
      for (let i = STAGE_BREAKPOINTS.length - 2; i >= 0; i--) {
        if (p >= STAGE_BREAKPOINTS[i]) { si = i; break; }
      }

      // Update Map Element Transform directly (bypass React re-render queue for ultra 60fps responsiveness)
      if (mapInnerRef.current) {
        if (si === 0) {
          const mapFade = Math.min(1, 0.4 + (p / STAGE_BREAKPOINTS[1]) * 0.6);
          mapInnerRef.current.style.opacity = String(mapFade);
          mapInnerRef.current.style.transform = 'scale(1) translate(0px, 0px)';
        } else if (si === 5) {
          mapInnerRef.current.style.opacity = '1';
          const sT = (p - STAGE_BREAKPOINTS[5]) / (1 - STAGE_BREAKPOINTS[5]);
          const targetZoom = isMobile ? 3.4 : 4.5;
          const zT = smoothProgress(Math.min(1, sT * 1.25));
          const zoom = lerp(1, targetZoom, zT);
          const targetPanX = -((FARIDABAD_SVG.x / 1000) - 0.5) * 100;
          const targetPanY = -((FARIDABAD_SVG.y / 500) - 0.5) * 100;
          const panX = lerp(0, targetPanX, zT);
          const panY = lerp(0, targetPanY, zT);
          mapInnerRef.current.style.transform = `scale(${zoom.toFixed(4)}) translate(${panX.toFixed(2)}%, ${panY.toFixed(2)}%)`;
        } else {
          mapInnerRef.current.style.opacity = '1';
          mapInnerRef.current.style.transform = 'scale(1) translate(0px, 0px)';
        }
      }

      // ═══════ STAGE 0: INITIALIZING ═══════
      if (si === 0) {
        if (now - st.lastNodeTime > 500 && st.nodes.length < (isMobile ? 18 : 32)) {
          const c = WORLD_CITIES[Math.floor(Math.random() * WORLD_CITIES.length)];
          st.nodes.push(new ActiveNode(c.svg.x + (Math.random() - 0.5) * 18, c.svg.y + (Math.random() - 0.5) * 10, 0));
          st.lastNodeTime = now;
        }
        if (now - st.lastRingTime > 600 && st.nodes.length > 3) {
          const n = st.nodes[Math.floor(Math.random() * st.nodes.length)];
          if (n?.alive) { st.rings.push(new ScanRing(n.x, n.y)); st.lastRingTime = now; }
        }
      }

      // ═══════ STAGE 1: SEARCHING ═══════
      if (si === 1) {
        if (now - st.lastNodeTime > 300 && st.nodes.length < (isMobile ? 24 : 45)) {
          const c = WORLD_CITIES[Math.floor(Math.random() * WORLD_CITIES.length)];
          st.nodes.push(new ActiveNode(c.svg.x + (Math.random() - 0.5) * 30, c.svg.y + (Math.random() - 0.5) * 18, 0));
          st.lastNodeTime = now;
        }
        if (now - st.lastRingTime > 350) {
          const n = st.nodes[Math.floor(Math.random() * st.nodes.length)];
          if (n?.alive) { st.rings.push(new ScanRing(n.x, n.y)); st.lastRingTime = now; }
        }
        if (now - st.lastArcTime > 450 && st.nodes.length > 5) {
          const a = st.nodes[Math.floor(Math.random() * st.nodes.length)];
          const b = st.nodes[Math.floor(Math.random() * st.nodes.length)];
          if (a && b && a !== b && a.alive && b.alive) {
            st.arcs.push(new ConnectionArc(a.x, a.y, b.x, b.y));
            st.lastArcTime = now;
          }
        }
      }

      // ═══════ STAGE 2: SCANNING (Global peak network) ═══════
      if (si === 2) {
        if (now - st.lastNodeTime > 200 && st.nodes.length < maxNodes) {
          const c = WORLD_CITIES[Math.floor(Math.random() * WORLD_CITIES.length)];
          st.nodes.push(new ActiveNode(c.svg.x + (Math.random() - 0.5) * 40, c.svg.y + (Math.random() - 0.5) * 22, 0));
          st.lastNodeTime = now;
        }
        if (now - st.lastRingTime > 220) {
          const n = st.nodes[Math.floor(Math.random() * st.nodes.length)];
          if (n?.alive) { st.rings.push(new ScanRing(n.x, n.y)); st.lastRingTime = now; }
        }
        if (now - st.lastArcTime > 260) {
          const a = st.nodes[Math.floor(Math.random() * st.nodes.length)];
          const b = st.nodes[Math.floor(Math.random() * st.nodes.length)];
          if (a && b && a !== b && a.alive && b.alive) {
            st.arcs.push(new ConnectionArc(a.x, a.y, b.x, b.y));
            st.lastArcTime = now;
          }
        }
      }

      // ═══════ STAGE 3: FILTERING ═══════
      if (si === 3) {
        const sT = (p - STAGE_BREAKPOINTS[3]) / (STAGE_BREAKPOINTS[4] - STAGE_BREAKPOINTS[3]);
        const alive = st.nodes.filter(n => n.alive && !n.eliminated && !n.fadeOut);
        const targetKill = Math.floor(sT * alive.length * 0.75);
        if (st.filterMarked < targetKill && now - st.lastNodeTime > 120) {
          const victim = alive[Math.floor(Math.random() * alive.length)];
          if (victim) {
            victim.eliminated = true;
            victim.eliminateTime = now;
            st.filterMarked++;
          }
          st.lastNodeTime = now;
        }
        st.arcs.forEach(a => { if (a.alive) { a.opacity *= 0.95; if (a.opacity < 0.02) a.alive = false; } });
      }

      // ═══════ STAGE 4: CONVERGING ═══════
      if (si === 4) {
        const sT = (p - STAGE_BREAKPOINTS[4]) / (STAGE_BREAKPOINTS[5] - STAGE_BREAKPOINTS[4]);
        if (sT > 0.04) {
          st.nodes.filter(n => n.alive && !n.eliminated && !n.converging).forEach(n => {
            n.converging = true;
            n.targetX = FARIDABAD_SVG.x + (Math.random() - 0.5) * 8;
            n.targetY = FARIDABAD_SVG.y + (Math.random() - 0.5) * 8;
          });
        }
        if (!st.convSpawned && sT > 0.08) {
          st.convSpawned = true;
          const remaining = st.nodes.filter(n => n.alive && n.converging).slice(0, 10);
          remaining.forEach(n => {
            st.convLines.push(new ConvergenceLine(n.x, n.y, FARIDABAD_SVG.x, FARIDABAD_SVG.y));
          });
        }
        if (sT > 0.65) st.nodes.filter(n => n.alive).forEach(n => { n.fadeOut = true; });
        st.arcs.forEach(a => { a.alive = false; });
      }

      // ═══════ STAGE 5: LOCKING / ZOOMING ═══════
      if (si === 5) {
        const sT = (p - STAGE_BREAKPOINTS[5]) / (1 - STAGE_BREAKPOINTS[5]);
        st.nodes.forEach(n => { if (n.alive) n.fadeOut = true; });
        const mT = Math.max(0, (sT - 0.08) / 0.92);

        setMarkerState({
          show: mT > 0,
          opacity: Math.min(1, mT * 3),
          pulseR: 8 + ((now * 0.04) % 45),
          beam: mT > 0.05 && mT < 0.7 ? Math.sin((mT - 0.05) / 0.65 * Math.PI) * 0.85 : 0,
        });

        if (now - lastRenderUpdate > 40) {
          setCoords({
            lat: formatCoord(lerp(35.2, 28.4089, smoothProgress(Math.min(1, sT * 1.5)))),
            lng: formatCoord(lerp(104.5, 77.3178, smoothProgress(Math.min(1, sT * 1.5)))),
          });
          lastRenderUpdate = now;
        }
      } else {
        if (now - lastRenderUpdate > 60) {
          setCoords({
            lat: formatCoord(lerp(-15, 52, 0.5 + 0.5 * Math.sin(now * 0.0012))),
            lng: formatCoord(lerp(-90, 135, 0.5 + 0.5 * Math.cos(now * 0.0009))),
          });
          lastRenderUpdate = now;
        }
      }

      // Update all canvas particles
      st.nodes.forEach(n => n.update(now));
      st.arcs.forEach(a => a.update(dt));
      st.rings.forEach(r => r.update());
      st.convLines.forEach(l => l.update());
      st.nodes = st.nodes.filter(n => n.alive);
      st.arcs = st.arcs.filter(a => a.alive);
      st.rings = st.rings.filter(r => r.alive);
      st.convLines = st.convLines.filter(l => l.alive);

      // ═══════ DRAW CANVAS OVERLAY ═══════
      const w = window.innerWidth, h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const rect = getMapRect();
      if (rect) {
        const ox = rect.left, oy = rect.top;
        const sx = rect.width / 1000, sy = rect.height / 500;

        // Background city lights glow
        const lightAlpha = si === 0 ? Math.min(1, (p / STAGE_BREAKPOINTS[1]) * 1.4) : 1;
        cityLights.forEach(dot => {
          const px = ox + dot.x * sx, py = oy + dot.y * sy;
          if (px < -10 || px > w + 10 || py < -10 || py > h + 10) return;
          ctx.save();
          ctx.globalAlpha = dot.brightness * lightAlpha * 0.85;
          ctx.fillStyle = COLORS.neon;
          ctx.shadowColor = COLORS.glow;
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.arc(px, py, dot.size * Math.min(sx, sy) * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Arcs & Streamlines
        st.arcs.forEach(a => a.draw(ctx, ox, oy, sx, sy));
        st.convLines.forEach(l => l.draw(ctx, ox, oy, sx, sy));
        st.rings.forEach(r => r.draw(ctx, ox, oy, sx, sy));
        st.nodes.forEach(n => n.draw(ctx, ox, oy, sx, sy));

        // Holographic scanner beam (Stage 2-3)
        if (si === 2 || si === 3) {
          const beamX = ox + ((180 + (now * 0.09) % 640) * sx);
          ctx.save();
          ctx.globalAlpha = si === 2 ? 0.12 : 0.06;
          const grad = ctx.createLinearGradient(beamX - 10, 0, beamX + 10, 0);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(0.5, COLORS.neon);
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.fillRect(beamX - 14, oy, 28, rect.height);
          ctx.restore();
        }
      }

      // ═══════ UPDATE REACT PROGRESS & STAGE ═══════
      setProgress(Math.min(100, Math.floor(p * 100)));
      setStage(si);

      // ═══════ COMPLETION ═══════
      if (p >= 1 && !doneRef.current) {
        doneRef.current = true;
        setTimeout(() => { if (onFinished) onFinished(); }, 1000);
        return;
      }
      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener('resize', resize);
      document.body.style.overflow = origOF;
    };
  }, [onFinished, getMapRect, cityLights]);

  // Loading dots
  const loadingDots = useMemo(() => {
    const dotCounts = ['.', '..', '...', '....', '.....'];
    const idx = Math.floor((progress / 100) * 16) % dotCounts.length;
    return dotCounts[idx];
  }, [progress]);

  return (
    <div className="intro-cinematic-root">
      {/* Background ambient lighting */}
      <div className="intro-topo-bg" />
      <div className="intro-grid-bg" />
      <div className="intro-glow-core" />

      {/* Top Left Stage HUD */}
      <div className="intro-hud intro-hud-tl">
        <div className="intro-hud-bracket-tl" />
        <span className="intro-hud-label">
          <span className="intro-hud-num">{String(stage + 1).padStart(2, '0')}</span>
          <span className="intro-hud-sep">&mdash;</span>
          <span className="intro-hud-stage">{STAGE_NAMES[stage]}</span>
        </span>
      </div>

      {/* Top Right Coordinates HUD */}
      <div className="intro-hud intro-hud-tr">
        <div className="intro-hud-bracket-tr" />
        <span className="intro-hud-label intro-hud-mono">
          {coords.lat}&deg; N<span className="intro-hud-sep">&nbsp;&nbsp;</span>{coords.lng}&deg; E
        </span>
      </div>

      {/* Branding Header */}
      <motion.div
        className="intro-branding"
        initial={{ opacity: 0, y: -18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
      >
        <div className="intro-brand-title-row">
          <span className="intro-brand-dash">&mdash;</span>
          <h1 className="intro-brand-name">A N U J</h1>
          <span className="intro-brand-dash">&mdash;</span>
        </div>
        <p className="intro-brand-sub">PORTFOLIO &bull; DIGITAL EXPERIENCES</p>
      </motion.div>

      {/* World Map SVG Container */}
      <div className="intro-map-wrapper" ref={mapContainerRef}>
        {/* Reticle brackets around map */}
        <div className="intro-reticle intro-reticle-tl" />
        <div className="intro-reticle intro-reticle-tr" />
        <div className="intro-reticle intro-reticle-bl" />
        <div className="intro-reticle intro-reticle-br" />

        <div className="intro-map-inner" ref={mapInnerRef}>
          <svg viewBox={MAP_VIEWBOX} className="intro-map-svg" preserveAspectRatio="xMidYMid meet">
            <defs>
              <filter id="neonGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="megaGlow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="7" result="b1" />
                <feGaussianBlur stdDeviation="15" result="b2" />
                <feMerge>
                  <feMergeNode in="b2" />
                  <feMergeNode in="b1" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Latitude & Longitude Grid Lines */}
            <g className="intro-map-grid">
              {GRID_LINES_H.map((y, i) => (
                <line key={`gh-${i}`} x1="0" y1={y} x2="1000" y2={y} />
              ))}
              {GRID_LINES_V.map((x, i) => (
                <line key={`gv-${i}`} x1={x} y1="0" x2={x} y2="500" />
              ))}
            </g>

            {/* Holographic globe meridian curves */}
            <g className="intro-globe-curves">
              {GLOBE_CURVES.map((d, i) => (
                <path key={`gc-${i}`} d={d} />
              ))}
            </g>

            {/* Orbital Rings */}
            <ellipse cx="500" cy="250" rx="440" ry="215" className="intro-orbit-ring intro-orbit-1" />
            <ellipse cx="500" cy="250" rx="370" ry="175" className="intro-orbit-ring intro-orbit-2" />
            <ellipse cx="500" cy="250" rx="295" ry="135" className="intro-orbit-ring intro-orbit-3" />

            {/* Continents Outline & Translucent Fill */}
            <g className="intro-continents-group">
              {CONTINENT_PATHS.map((d, i) => (
                <path key={`cont-${i}`} d={d} className="intro-continent" />
              ))}
            </g>

            {/* India Highlight Contour */}
            {stage >= 4 && (
              <path
                d={INDIA_DETAIL_PATH}
                className="intro-india-highlight"
                style={{
                  opacity: stage === 5 ? markerState.opacity : 0.6,
                  filter: 'url(#megaGlow)',
                }}
              />
            )}

            {/* Stage 06 Lock Marker & Sonar Rings */}
            {markerState.show && (
              <g className="intro-lock-marker-group">
                {/* Vertical Light Beacon */}
                {markerState.beam > 0 && (
                  <line
                    x1={FARIDABAD_SVG.x}
                    y1={FARIDABAD_SVG.y - 140}
                    x2={FARIDABAD_SVG.x}
                    y2={FARIDABAD_SVG.y + 140}
                    stroke="#38bdf8"
                    strokeWidth="3.5"
                    opacity={markerState.beam}
                    filter="url(#megaGlow)"
                  />
                )}

                {/* Concentric Sonar Pulse Rings */}
                {[1, 0.68, 0.4].map((s, i) => (
                  <circle
                    key={`sonar-${i}`}
                    cx={FARIDABAD_SVG.x}
                    cy={FARIDABAD_SVG.y}
                    r={markerState.pulseR * s}
                    fill="none"
                    stroke={i === 0 ? '#38bdf8' : '#00d4ff'}
                    strokeWidth={1.4}
                    opacity={Math.max(0, (0.7 - i * 0.18) * markerState.opacity * (1 - (markerState.pulseR * s) / 55))}
                    filter="url(#neonGlow)"
                  />
                ))}

                {/* Core Beacon Pulse */}
                <circle
                  cx={FARIDABAD_SVG.x}
                  cy={FARIDABAD_SVG.y}
                  r="10"
                  fill="#00d4ff"
                  opacity={markerState.opacity * 0.45}
                  filter="url(#megaGlow)"
                />
                <circle
                  cx={FARIDABAD_SVG.x}
                  cy={FARIDABAD_SVG.y}
                  r="5.5"
                  fill="#38bdf8"
                  opacity={markerState.opacity}
                  filter="url(#neonGlow)"
                />
                <circle
                  cx={FARIDABAD_SVG.x}
                  cy={FARIDABAD_SVG.y}
                  r="2.8"
                  fill="#ffffff"
                  opacity={markerState.opacity}
                />

                {/* Crosshair Target Reticle */}
                {[
                  [-24, 0, -12, 0],
                  [12, 0, 24, 0],
                  [0, -24, 0, -12],
                  [0, 12, 0, 24],
                ].map(([x1, y1, x2, y2], i) => (
                  <line
                    key={`reticle-${i}`}
                    x1={FARIDABAD_SVG.x + x1}
                    y1={FARIDABAD_SVG.y + y1}
                    x2={FARIDABAD_SVG.x + x2}
                    y2={FARIDABAD_SVG.y + y2}
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    opacity={markerState.opacity * 0.85}
                  />
                ))}

                {/* Target Lock Dashed Ring */}
                <circle
                  cx={FARIDABAD_SVG.x}
                  cy={FARIDABAD_SVG.y}
                  r="14"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  opacity={markerState.opacity * 0.75}
                />
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Canvas Layer for High Speed Arcs and Particles */}
      <canvas ref={canvasRef} className="intro-canvas" />

      {/* Screen Corner Reticle Brackets */}
      <div className="intro-corner intro-corner-bl" />
      <div className="intro-corner intro-corner-br" />

      {/* Futuristic Progress Bar */}
      <div className="intro-loadbar-wrapper">
        <div className="intro-loadbar-header">
          <span className="intro-loadbar-label">
            LOADING <span className="intro-loadbar-dots">{loadingDots}</span>
          </span>
          <span className="intro-loadbar-percent">{progress}%</span>
        </div>
        <div className="intro-loadbar-track">
          <div className="intro-loadbar-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Dark Vignette Overlay */}
      <div className="intro-vignette" />
    </div>
  );
};

export default CinematicLoader;
