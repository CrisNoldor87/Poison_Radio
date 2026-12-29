import { useEffect, useRef } from 'react';
import logoImg from '../assets/image/logo.png';
import { CometDialLoader } from './CometDialLoader.jsx';

/**
 * Extrae una muestra ordenada de puntos de contorno a partir del canal alfa
 * del PNG transparente (`logo.png`) para trazar los filamentos eléctricos y
 * descargar arcos de espectro alrededor de la silueta real.
 */
function extractAlphaContourPoints(img, sampleSize = 140, targetCount = 64) {
  const off = document.createElement('canvas');
  off.width = sampleSize;
  off.height = sampleSize;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  ctx.clearRect(0, 0, sampleSize, sampleSize);
  const ratio = Math.min(sampleSize / img.width, sampleSize / img.height);
  const drawW = img.width * ratio;
  const drawH = img.height * ratio;
  const ox = (sampleSize - drawW) / 2;
  const oy = (sampleSize - drawH) / 2;
  ctx.drawImage(img, ox, oy, drawW, drawH);

  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
  const alphaAt = (x, y) => {
    if (x < 0 || y < 0 || x >= sampleSize || y >= sampleSize) return 0;
    return data[(y * sampleSize + x) * 4 + 3];
  };

  // Muestreo angular desde el centro hacia afuera: garantiza contorno radial limpio
  // mapeable 1:1 con las bandas de frecuencia del ecualizador.
  const cx = sampleSize / 2;
  const cy = sampleSize / 2;
  const maxR = sampleSize * 0.48;
  const points = [];

  for (let i = 0; i < targetCount; i += 1) {
    const theta = (i / targetCount) * Math.PI * 2 - Math.PI / 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    let outerR = maxR * 0.55;
    for (let r = maxR; r >= 8; r -= 1.2) {
      const x = Math.round(cx + cos * r);
      const y = Math.round(cy + sin * r);
      if (alphaAt(x, y) > 45) {
        outerR = r;
        break;
      }
    }

    points.push({
      nx: (cos * outerR) / (sampleSize / 2),
      ny: (sin * outerR) / (sampleSize / 2),
      cos,
      sin,
      theta,
    });
  }

  return points;
}

function drawJaggedBolt(ctx, x1, y1, x2, y2, jitter, segments) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let s = 1; s < segments; s += 1) {
    const t = s / segments;
    const bx = x1 + (x2 - x1) * t;
    const by = y1 + (y2 - y1) * t;
    const spread = Math.sin(t * Math.PI) * jitter;
    const ox = (Math.random() - 0.5) * spread * 2;
    const oy = (Math.random() - 0.5) * spread * 2;
    ctx.lineTo(bx + ox, by + oy);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/**
 * Visualizador de reproducción basado en React Bits `animations/electric-logo`:
 * - Traza el contorno alfa real de `logo.png` con filamentos eléctricos vivos
 * - Dispara arcos radiales de espectro controlados en tiempo real por el `AnalyserNode` del EQ
 * - Responde al puntero atrayendo descargas eléctricas hacia el cursor
 */
export function ElectricLogoVisualizer({
  analyserRef,
  isTunedIn,
  isBuffering,
  isLoading,
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ active: false, x: 0, y: 0 });
  const isTunedRef = useRef(isTunedIn);
  isTunedRef.current = isTunedIn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let contourPoints = [];
    const img = new Image();
    img.src = logoImg;
    img.onload = () => {
      contourPoints = extractAlphaContourPoints(img, 144, 56);
      if (reducedMotion) {
        render(performance.now() + 100);
      }
    };

    const smoothSpectrum = new Float32Array(56);
    const peaks = new Float32Array(56);
    let rafId = 0;
    let lastFrame = 0;
    const frameInterval = 1000 / 40; // Fluido pero eficiente
    let phase = 0;

    const render = (now) => {
      if (!document.hidden && now - lastFrame >= frameInterval) {
        lastFrame = now;
        phase += 0.06;

        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = canvas.clientWidth || 260;
        const h = canvas.clientHeight || 260;

        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h / 2;
        const baseRadius = Math.min(w, h) * 0.34;

        // Leer espectro real del AnalyserNode (post-ecualizador de 7 bandas)
        const analyser = analyserRef?.current;
        const tuned = isTunedRef.current;
        let freqBins = null;
        if (analyser && tuned) {
          freqBins = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(freqBins);
        }

        let bassSum = 0;
        let totalEnergy = 0;
        const count = smoothSpectrum.length;

        for (let i = 0; i < count; i += 1) {
          let target = 0;
          if (freqBins && freqBins.length > 0) {
            // Simetría izquierda/derecha para un aura de espectro balanceada
            const half = count / 2;
            const mirrored = i < half ? i : count - 1 - i;
            const bin = Math.min(
              freqBins.length - 1,
              Math.floor((mirrored / half) * (freqBins.length * 0.82))
            );
            target = freqBins[bin] / 255;
          } else if (tuned) {
            target = 0.22 + 0.16 * Math.sin(phase * 1.4 + i * 0.45);
          } else {
            target = 0.04 + 0.03 * (Math.sin(phase * 0.5 + i * 0.3) + 1);
          }

          smoothSpectrum[i] += (target - smoothSpectrum[i]) * (tuned ? 0.32 : 0.12);
          if (smoothSpectrum[i] > peaks[i]) {
            peaks[i] = smoothSpectrum[i];
          } else {
            peaks[i] = Math.max(0.02, peaks[i] - 0.015);
          }

          if (i < 8 || i > count - 8) {
            bassSum += smoothSpectrum[i];
          }
          totalEnergy += smoothSpectrum[i];
        }

        const bassEnergy = bassSum / 16;
        const avgEnergy = totalEnergy / count;

        // Halo plasma de fondo reactivo a los graves
        const haloRadius = baseRadius * (1.28 + bassEnergy * 0.36);
        const bgGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.25, cx, cy, haloRadius);
        bgGrad.addColorStop(0, `rgba(229, 9, 36, ${(0.22 + bassEnergy * 0.34).toFixed(2)})`);
        bgGrad.addColorStop(0.52, `rgba(98, 18, 128, ${(0.24 + avgEnergy * 0.28).toFixed(2)})`);
        bgGrad.addColorStop(1, 'rgba(5, 4, 8, 0)');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        const points =
          contourPoints.length === count
            ? contourPoints
            : Array.from({ length: count }, (_, idx) => {
                const theta = (idx / count) * Math.PI * 2 - Math.PI / 2;
                return {
                  nx: Math.cos(theta) * 0.78,
                  ny: Math.sin(theta) * 0.78,
                  cos: Math.cos(theta),
                  sin: Math.sin(theta),
                  theta,
                };
              });

        const pulseScale = 1 + bassEnergy * 0.075;
        const logoHalf = baseRadius * pulseScale;

        // 1. Filamentos eléctricos del contorno (2 capas: glow morado/rojo + núcleo brillante)
        const strandCount = tuned ? 3 : 1;
        for (let s = 0; s < strandCount; s += 1) {
          ctx.beginPath();
          for (let i = 0; i <= count; i += 1) {
            const idx = i % count;
            const pt = points[idx];
            const amp = smoothSpectrum[idx];
            const crackle =
              (Math.sin(phase * (2.6 + s) + idx * 1.9 + s * 2.1) +
                (Math.random() - 0.5) * (tuned ? 1.35 : 0.45)) *
              (tuned ? 3.5 + amp * 13 : 1.8);

            let px = cx + pt.nx * logoHalf + pt.cos * crackle;
            let py = cy + pt.ny * logoHalf + pt.sin * crackle;

            // Atracción hacia el puntero si está cerca
            if (pointerRef.current.active) {
              const dx = pointerRef.current.x - px;
              const dy = pointerRef.current.y - py;
              const d = Math.hypot(dx, dy);
              if (d > 4 && d < 110) {
                const pull = (1 - d / 110) * (tuned ? 16 : 9);
                px += (dx / d) * pull;
                py += (dy / d) * pull;
              }
            }

            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }

          ctx.closePath();
          if (s === 0) {
            ctx.strokeStyle = 'rgba(138, 36, 196, 0.65)';
            ctx.lineWidth = 4.2;
            ctx.shadowColor = '#8a24c4';
            ctx.shadowBlur = 16;
          } else if (s === 1) {
            ctx.strokeStyle = 'rgba(255, 30, 60, 0.85)';
            ctx.lineWidth = 2.1;
            ctx.shadowColor = '#ff1e3c';
            ctx.shadowBlur = 14;
          } else {
            ctx.strokeStyle = 'rgba(255, 220, 232, 0.9)';
            ctx.lineWidth = 1.05;
            ctx.shadowColor = '#ff5268';
            ctx.shadowBlur = 8;
          }
          ctx.stroke();
        }

        // 2. Espectro radial de ecualizador eléctrico disparado desde el contorno del logo
        ctx.shadowBlur = 10;
        for (let i = 0; i < count; i += 1) {
          const pt = points[i];
          const val = smoothSpectrum[i];
          const peak = peaks[i];

          const startX = cx + pt.nx * logoHalf;
          const startY = cy + pt.ny * logoHalf;
          const reach = (tuned ? 6 : 2) + val * (Math.min(w, h) * 0.175);
          const endX = startX + pt.cos * reach;
          const endY = startY + pt.sin * reach;

          // Rayo eléctrico para bandas energizadas
          if (val > 0.16 || (tuned && i % 2 === 0)) {
            const isHigh = val > 0.55;
            ctx.strokeStyle = isHigh
              ? 'rgba(255, 42, 74, 0.95)'
              : 'rgba(157, 59, 199, 0.78)';
            ctx.lineWidth = isHigh ? 1.85 : 1.2;
            ctx.shadowColor = isHigh ? '#ff1e3c' : '#7e22ce';

            drawJaggedBolt(ctx, startX, startY, endX, endY, tuned ? 2.5 + val * 7 : 1.2, 4);

            // Chispa de pico (peak-hold del ecualizador)
            const peakReach = (tuned ? 8 : 3) + peak * (Math.min(w, h) * 0.185);
            const pkX = startX + pt.cos * peakReach;
            const pkY = startY + pt.sin * peakReach;
            ctx.fillStyle = isHigh ? '#ffffff' : '#ff6b81';
            ctx.fillRect(pkX - 1.4, pkY - 1.4, 2.8, 2.8);
          }
        }

        // Arco interactivo directo al puntero cuando el usuario acerca el cursor
        if (pointerRef.current.active) {
          const dx = pointerRef.current.x - cx;
          const dy = pointerRef.current.y - cy;
          const distToCenter = Math.hypot(dx, dy);
          if (distToCenter > logoHalf * 0.55 && distToCenter < Math.min(w, h) * 0.52) {
            const angle = Math.atan2(dy, dx);
            const sx = cx + Math.cos(angle) * (logoHalf * 0.85);
            const sy = cy + Math.sin(angle) * (logoHalf * 0.85);

            ctx.strokeStyle = 'rgba(255, 45, 78, 0.92)';
            ctx.lineWidth = 2.2;
            ctx.shadowColor = '#ff1e3c';
            ctx.shadowBlur = 14;
            drawJaggedBolt(ctx, sx, sy, pointerRef.current.x, pointerRef.current.y, 9, 6);

            ctx.strokeStyle = 'rgba(255, 240, 245, 0.95)';
            ctx.lineWidth = 1;
            drawJaggedBolt(ctx, sx, sy, pointerRef.current.x, pointerRef.current.y, 4, 6);
          }
        }

        // 3. Dibujar el logo oficial nítido en el núcleo con brillo reactivo
        if (img.complete && img.naturalWidth > 0) {
          const drawSize = logoHalf * 2;
          ctx.shadowColor = tuned ? 'rgba(229, 9, 36, 0.65)' : 'rgba(107, 29, 143, 0.45)';
          ctx.shadowBlur = tuned ? 18 + bassEnergy * 16 : 10;
          ctx.drawImage(img, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
        }

        ctx.restore();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [analyserRef]);

  const handlePointerMove = (event) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerRef.current = {
      active: true,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
  };

  return (
    <div
      className={`electric-stage ${isTunedIn ? 'electric-stage--live' : ''}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Visualizador eléctrico de espectro de Schizoid Radio"
    >
      <canvas ref={canvasRef} className="electric-stage__canvas" />

      {(isBuffering || isLoading) && (
        <div className="electric-stage__loader-overlay">
          <CometDialLoader
            size={84}
            ticks={28}
            compact
            label={isLoading ? 'Sintonizando' : 'Buffering'}
          />
        </div>
      )}

      <span className="electric-stage__badge">
        {isTunedIn ? (isBuffering ? 'BUFFERING' : 'ON AIR · EQ LIVE') : 'ELECTRIC SPECTRUM'}
      </span>
    </div>
  );
}
