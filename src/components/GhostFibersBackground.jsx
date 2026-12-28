import { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

// Shader ligero inspirado en React Bits `backgrounds/ghost-fibers`:
// solo 4 capas de fibras luminosas torsionadas con profundidad suave,
// paleta corporativa Schizoid Radio (negro profundo, rojo carmesí y morado oscuro).
const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_res;
  uniform float u_energy;

  void main() {
    vec2 uv = (v_uv - 0.5) * vec2(u_res.x / max(u_res.y, 1.0), 1.0);
    float t = u_time * 0.22;

    // Base negro profundo con tinte morado abisal
    vec3 col = vec3(0.018, 0.014, 0.028);

    vec3 darkPurple = vec3(0.32, 0.06, 0.48);
    vec3 deepViolet = vec3(0.54, 0.14, 0.72);
    vec3 crimsonRed = vec3(0.88, 0.04, 0.16);
    vec3 hotRed     = vec3(1.00, 0.18, 0.30);

    float accumGlow = 0.0;

    // 4 bandas de fibras con torsión y profundidad (bajo costo GPU)
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float depth = 0.55 + fi * 0.26;
      float speed = t * (0.75 + fi * 0.18);

      // Torsión suave por capa
      float angle = fi * 0.42 + sin(speed * 0.55 + fi) * 0.18;
      float ca = cos(angle);
      float sa = sin(angle);
      vec2 p = mat2(ca, -sa, sa, ca) * uv;

      // Ondulación tipo cinta de fibras finas
      float wave =
        sin(p.x * (2.6 + fi * 0.65) + speed * 1.4 + fi * 1.7) * 0.22 +
        cos(p.x * (4.8 - fi * 0.4) - speed * 0.9 + p.y * 1.6) * 0.085;

      float dist = abs(p.y - wave + (fi - 1.5) * 0.16);

      // Núcleo nítido + halo suave tipo depth-of-field
      float core = exp(-dist * (36.0 - fi * 5.0));
      float ribbon = exp(-dist * (7.5 - fi * 1.1));

      // Micro-fibras internas dentro de la cinta
      float micro = 0.55 + 0.45 * sin((p.y - wave) * 68.0 + p.x * 8.0 - speed * 2.4);
      float fiber = (core * 0.85 + ribbon * 0.32 * micro) / depth;

      // Alternamos tono entre morado oscuro y rojo carmesí
      float mixFactor = 0.5 + 0.5 * sin(p.x * 1.8 + speed + fi * 2.1);
      vec3 bandColor = mix(darkPurple, crimsonRed, mixFactor);
      bandColor = mix(bandColor, mix(deepViolet, hotRed, mixFactor), core);

      col += bandColor * fiber * (0.48 + u_energy * 0.28);
      accumGlow += ribbon * 0.06;
    }

    // Viñeta oscura para mantener legibilidad total del primer plano
    float vignette = smoothstep(1.35, 0.25, length(uv));
    col *= (0.42 + 0.58 * vignette);
    col += darkPurple * accumGlow * 0.18 * vignette;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Fondo animado Ghost Fibers optimizado para bajo consumo:
 * - Escala interna reducida (~0.65x DPR) para ahorrar ~75% de carga GPU
 * - Limitado a ~28 FPS (suave y silencioso)
 * - Se pausa automáticamente si la pestaña está oculta
 * - Respaldo Canvas 2D ligero si WebGL no está disponible
 */
export function GhostFibersBackground({ active = false }) {
  const canvasRef = useRef(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const gl =
      canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
      }) || canvas.getContext('experimental-webgl');

    let rafId = 0;
    let disposed = false;

    const resize = () => {
      // Escala reducida deliberadamente para bajar consumo de GPU y suavizar el depth-of-field
      const scale = 0.65;
      const w = Math.max(320, Math.floor(window.innerWidth * scale));
      const h = Math.max(200, Math.floor(window.innerHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (gl) {
        gl.viewport(0, 0, w, h);
      }
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);

      if (vs && fs) {
        const program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.useProgram(program);

          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );

          const posLoc = gl.getAttribLocation(program, 'a_pos');
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          const uTime = gl.getUniformLocation(program, 'u_time');
          const uRes = gl.getUniformLocation(program, 'u_res');
          const uEnergy = gl.getUniformLocation(program, 'u_energy');

          const frameInterval = 1000 / 28; // Tope 28 FPS para bajo consumo
          let lastRender = 0;
          let elapsed = 0;
          let smoothedEnergy = activeRef.current ? 1 : 0.25;

          const draw = (now) => {
            if (disposed) return;

            if (!document.hidden && now - lastRender >= frameInterval) {
              const dt = lastRender === 0 ? 0.035 : Math.min(0.1, (now - lastRender) / 1000);
              elapsed += dt;
              const targetEnergy = activeRef.current ? 1.0 : 0.3;
              smoothedEnergy += (targetEnergy - smoothedEnergy) * 0.06;

              gl.uniform1f(uTime, elapsed);
              gl.uniform2f(uRes, canvas.width, canvas.height);
              gl.uniform1f(uEnergy, smoothedEnergy);
              gl.drawArrays(gl.TRIANGLES, 0, 6);
              lastRender = now;
            }

            if (!reducedMotion) {
              rafId = window.requestAnimationFrame(draw);
            }
          };

          rafId = window.requestAnimationFrame(draw);

          return () => {
            disposed = true;
            window.cancelAnimationFrame(rafId);
            window.removeEventListener('resize', resize);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
          };
        }
      }
    }

    // Fallback Canvas 2D ultraligero si WebGL no está disponible
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => window.removeEventListener('resize', resize);
    }

    let lastRender = 0;
    let t = 0;
    const frameInterval = 1000 / 24;

    const draw2d = (now) => {
      if (disposed) return;
      if (!document.hidden && now - lastRender >= frameInterval) {
        t += 0.015;
        lastRender = now;
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#050408';
        ctx.fillRect(0, 0, w, h);

        for (let l = 0; l < 4; l += 1) {
          ctx.beginPath();
          const yBase = h * (0.24 + l * 0.17);
          for (let x = 0; x <= w; x += 18) {
            const nx = x / w;
            const y =
              yBase +
              Math.sin(nx * 4.5 + t * (1 + l * 0.25) + l * 1.4) * (h * 0.08) +
              Math.cos(nx * 8.0 - t * 0.7 + l) * (h * 0.03);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = l % 2 === 0 ? 'rgba(229, 9, 36, 0.26)' : 'rgba(124, 30, 168, 0.32)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw2d);
      }
    };

    rafId = window.requestAnimationFrame(draw2d);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ghost-fibers-bg" aria-hidden="true" />;
}
