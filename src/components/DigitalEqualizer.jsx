import { useEffect, useRef } from 'react';
import { EQ_BANDS, EQ_PRESETS } from '../hooks/useAudioEqualizer.js';

export function DigitalEqualizer({
  isTunedIn,
  gains,
  eqEnabled,
  activePreset,
  analyserRef,
  onBandChange,
  onApplyPreset,
  onToggleEq,
  onResetEq,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const ctx = canvas.getContext('2d');
    const barCount = 32;
    const peaks = new Float32Array(barCount);
    let rafId = 0;
    let phase = 0;

    const renderFrame = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth || 640;
      const height = canvas.clientHeight || 110;

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Fondo negro profundo de analizador digital
      ctx.fillStyle = '#060409';
      ctx.fillRect(0, 0, width, height);

      // Rejilla digital sutil en morado oscuro
      ctx.strokeStyle = 'rgba(116, 26, 158, 0.16)';
      ctx.lineWidth = 1;
      for (let y = 18; y < height; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const analyser = analyserRef.current;
      let freqData = null;
      if (analyser && isTunedIn) {
        freqData = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(freqData);
      }

      phase += 0.045;
      const gap = 4;
      const barWidth = Math.max(4, (width - gap * (barCount + 1)) / barCount);
      const maxBarHeight = height - 16;
      const segmentHeight = 4;
      const segmentGap = 2;

      for (let i = 0; i < barCount; i += 1) {
        let normalized = 0;

        if (freqData && freqData.length > 0) {
          const binIndex = Math.min(
            freqData.length - 1,
            Math.floor((i / barCount) * (freqData.length * 0.85))
          );
          normalized = freqData[binIndex] / 255;
        } else if (isTunedIn) {
          // Respaldo visual suave si AudioContext aún está resumiendo
          normalized = 0.12 + 0.08 * Math.sin(phase + i * 0.45);
        } else {
          // Onda de reposo en standby
          normalized = 0.04 + 0.03 * (Math.sin(phase * 0.6 + i * 0.35) + 1);
        }

        if (normalized > peaks[i]) {
          peaks[i] = normalized;
        } else {
          peaks[i] = Math.max(0.02, peaks[i] - 0.012);
        }

        const x = gap + i * (barWidth + gap);
        const barPx = Math.max(3, normalized * maxBarHeight);
        const segments = Math.floor(barPx / (segmentHeight + segmentGap));

        for (let s = 0; s < segments; s += 1) {
          const ratio = s / Math.max(1, Math.floor(maxBarHeight / (segmentHeight + segmentGap)));
          const segY = height - 6 - (s + 1) * (segmentHeight + segmentGap);

          if (ratio > 0.72) {
            ctx.fillStyle = '#ff1e3c'; // Rojo intenso en picos altos
          } else if (ratio > 0.38) {
            ctx.fillStyle = '#c81038'; // Rojo carmesí medio
          } else {
            ctx.fillStyle = '#621280'; // Morado oscuro en base
          }

          ctx.fillRect(x, segY, barWidth, segmentHeight);
        }

        // Indicador digital peak-hold
        const peakY = height - 8 - peaks[i] * maxBarHeight;
        ctx.fillStyle = isTunedIn ? '#ff5268' : 'rgba(138, 43, 184, 0.55)';
        ctx.fillRect(x, Math.max(4, peakY), barWidth, 2.5);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [analyserRef, isTunedIn]);

  return (
    <div className="eq-rack" aria-label="Ecualizador digital de 7 bandas">
      <div className="eq-rack__header">
        <div className="eq-rack__title-group">
          <span className="eq-rack__eyebrow">DSP DIGITAL EQUALIZER · 7-BAND</span>
          <h3 className="eq-rack__title">Ecualizador y Espectro en Vivo</h3>
        </div>

        <div className="eq-rack__actions">
          <button
            type="button"
            className={`btn btn--chip ${eqEnabled ? 'btn--chip-active' : ''}`}
            onClick={onToggleEq}
            aria-pressed={eqEnabled}
          >
            {eqEnabled ? 'EQ: ON' : 'EQ: BYPASS'}
          </button>
          <button type="button" className="btn btn--chip" onClick={onResetEq}>
            Reset 0 dB
          </button>
        </div>
      </div>

      <div className="eq-spectrum-wrap">
        <canvas
          ref={canvasRef}
          className="eq-spectrum-canvas"
          aria-label="Analizador digital de frecuencias en tiempo real"
        />
      </div>

      <div className="eq-presets" role="group" aria-label="Presets del ecualizador">
        {Object.entries(EQ_PRESETS).map(([key, preset]) => (
          <button
            key={key}
            type="button"
            className={`eq-preset-pill ${activePreset === key && eqEnabled ? 'eq-preset-pill--active' : ''}`}
            onClick={() => onApplyPreset(key)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className={`eq-sliders ${!eqEnabled ? 'eq-sliders--bypassed' : ''}`}>
        {EQ_BANDS.map((band, index) => {
          const val = gains[index];
          const formatted = val > 0 ? `+${val}` : String(val);
          return (
            <div className="eq-band" key={band.id}>
              <span className="eq-band__db">{formatted} dB</span>
              <div className="eq-band__slider-wrap">
                <input
                  type="range"
                  min="-12"
                  max="12"
                  step="1"
                  value={val}
                  disabled={!eqEnabled}
                  aria-label={`Banda ${band.label}`}
                  className="eq-band__slider"
                  onChange={(event) => onBandChange(index, Number(event.target.value))}
                />
              </div>
              <span className="eq-band__freq">{band.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
