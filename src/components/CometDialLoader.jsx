import { useEffect, useRef, useState } from 'react';

/**
 * Loader animado inspirado en React Bits `micro/comet-dial`:
 * anillo de marcas radiales con cabeza luminosa y estela tipo cometa
 * en rojo carmesí y morado oscuro.
 */
export function CometDialLoader({
  size = 92,
  ticks = 32,
  label = 'Sincronizando…',
  sublabel = '',
  compact = false,
}) {
  const [headAngle, setHeadAngle] = useState(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      return undefined;
    }

    let lastTime = performance.now();
    let angle = 0;

    const step = (now) => {
      if (!document.hidden) {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        // Velocidad con leve modulación orgánica tipo inercia de dial
        const speed = 210 + 75 * Math.sin(now * 0.0032);
        angle = (angle + speed * dt) % 360;
        setHeadAngle(angle);
      }
      lastTime = now;
      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafRef.current);
  }, []);

  const center = size / 2;
  const outerRadius = center - 5;
  const tickLength = compact ? 7 : 10;
  const cometReachDeg = 145;

  const tickElements = [];
  for (let i = 0; i < ticks; i += 1) {
    const deg = (i / ticks) * 360;
    // Distancia angular detrás de la cabeza del cometa (0..360)
    const behind = (headAngle - deg + 360) % 360;
    const isTrail = behind <= cometReachDeg;
    const intensity = isTrail ? Math.pow(1 - behind / cometReachDeg, 1.65) : 0;

    const rad = ((deg - 90) * Math.PI) / 180;
    const extraLen = intensity * (compact ? 2.5 : 4.2);
    const r1 = outerRadius - tickLength - extraLen * 0.4;
    const r2 = outerRadius + extraLen * 0.35;

    const x1 = center + Math.cos(rad) * r1;
    const y1 = center + Math.sin(rad) * r1;
    const x2 = center + Math.cos(rad) * r2;
    const y2 = center + Math.sin(rad) * r2;

    let stroke = 'rgba(138, 43, 184, 0.24)';
    if (intensity > 0.72) {
      stroke = '#ff2a46';
    } else if (intensity > 0.35) {
      stroke = '#d60b34';
    } else if (intensity > 0.04) {
      stroke = `rgba(147, 45, 198, ${(0.35 + intensity * 0.65).toFixed(2)})`;
    }

    tickElements.push(
      <line
        key={i}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={stroke}
        strokeWidth={intensity > 0.75 ? (compact ? 2.4 : 3) : compact ? 1.5 : 2}
        strokeLinecap="round"
      />
    );
  }

  const headRad = ((headAngle - 90) * Math.PI) / 180;
  const headX = center + Math.cos(headRad) * (outerRadius - tickLength * 0.45);
  const headY = center + Math.sin(headRad) * (outerRadius - tickLength * 0.45);

  return (
    <div
      className={`comet-loader ${compact ? 'comet-loader--compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="comet-loader__dial" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="comet-loader__svg"
          aria-hidden="true"
        >
          <defs>
            <filter id="cometHeadGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <circle
            cx={center}
            cy={center}
            r={outerRadius - tickLength - 5}
            fill="rgba(8, 5, 14, 0.72)"
            stroke="rgba(124, 30, 168, 0.3)"
            strokeWidth="1"
          />

          {tickElements}

          <circle
            cx={headX}
            cy={headY}
            r={compact ? 2.7 : 3.8}
            fill="#ffffff"
            stroke="#ff1e3c"
            strokeWidth="1.5"
            filter="url(#cometHeadGlow)"
          />
        </svg>

        {!compact && <span className="comet-loader__core-dot" aria-hidden="true" />}
      </div>

      {(label || sublabel) && (
        <div className="comet-loader__copy">
          {label && <span className="comet-loader__label">{label}</span>}
          {sublabel && <span className="comet-loader__sublabel">{sublabel}</span>}
        </div>
      )}
    </div>
  );
}
