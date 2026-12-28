import { useEffect, useState } from 'react';
import { EQ_BANDS, EQ_PRESETS } from '../hooks/useAudioEqualizer.js';

/**
 * Ecualizador digital de 7 bandas conectado al grafo Web Audio API.
 * El espectro visual principal vive en `ElectricLogoVisualizer` (evitando
 * doble canvas pesado); aquí mostramos los controles de 7 bandas, presets
 * y micro-medidores LED reactivos por banda con bajo consumo.
 */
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
  const [bandLevels, setBandLevels] = useState(() => new Array(EQ_BANDS.length).fill(0));

  useEffect(() => {
    if (!isTunedIn) {
      setBandLevels(new Array(EQ_BANDS.length).fill(0));
      return undefined;
    }

    // Actualización ligera a ~15 Hz para los micro-medidores de cada banda
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const analyser = analyserRef?.current;
      if (!analyser) return;

      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);

      // Mapeo logarítmico aproximado a las 7 frecuencias del EQ
      const binRanges = [
        [0, 2],
        [2, 5],
        [5, 10],
        [10, 18],
        [18, 30],
        [30, 44],
        [44, Math.max(45, data.length - 1)],
      ];

      const nextLevels = binRanges.map(([start, end]) => {
        let sum = 0;
        let count = 0;
        for (let b = start; b <= end && b < data.length; b += 1) {
          sum += data[b];
          count += 1;
        }
        return count > 0 ? Math.round((sum / count / 255) * 100) : 0;
      });

      setBandLevels(nextLevels);
    }, 66);

    return () => window.clearInterval(timer);
  }, [isTunedIn, analyserRef]);

  return (
    <div className="eq-rack" aria-label="Ecualizador digital de 7 bandas">
      <div className="eq-rack__header">
        <div className="eq-rack__title-group">
          <span className="eq-rack__eyebrow">DSP DIGITAL EQUALIZER · 7-BAND · ELECTRIC SPECTRUM LINKED</span>
          <h3 className="eq-rack__title">Ecualizador Digital</h3>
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
          const meterPct = bandLevels[index] || 0;

          return (
            <div className="eq-band" key={band.id}>
              <span className="eq-band__db">{formatted} dB</span>
              <div className="eq-band__meter" aria-hidden="true">
                <span
                  className="eq-band__meter-fill"
                  style={{ width: `${meterPct}%` }}
                />
              </div>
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
