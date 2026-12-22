import { useEffect, useRef } from "react";
import { animate, prefersReducedMotion } from "../lib/motion";
import { CityPhoto } from "./CityPhoto";
import { FRAGMENT, VERTEX } from "../lib/sceneryShader";

const UNIFORMS = ["sun", "clouds", "gloom", "mist", "snow"];
const MAX_PIXELS = 1_600_000;

function createRenderer(canvas) {
  const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "position");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "position"), 2, gl.FLOAT, false, 0, 0);

  const locate = (name) => gl.getUniformLocation(program, name);
  const resolution = locate("resolution");
  const uniforms = UNIFORMS.map((name) => [name, locate(name)]);

  return (scene, quality = 1) => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * quality;
    const width = canvas.clientWidth * ratio;
    const height = canvas.clientHeight * ratio;
    const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (width * height)));
    const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
    if (canvas.width !== size.width || canvas.height !== size.height) Object.assign(canvas, size);
    gl.viewport(0, 0, size.width, size.height);
    gl.uniform2f(resolution, size.width, size.height);
    for (const [name, location] of uniforms) gl.uniform1f(location, scene[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

const MORPH_MS = 1400;
const SLOW_FRAME_MS = 34;

// Só desenha quando algo muda: ao trocar o clima, a paisagem desliza de um para o outro.
// Sem WebGL, fica o degradê do CSS
function Landscape({ scene }) {
  const canvasRef = useRef(null);
  const renderRef = useRef(null);
  const shownRef = useRef(null);

  useEffect(() => {
    renderRef.current ??= createRenderer(canvasRef.current);
    const render = renderRef.current;
    if (!render) return undefined;

    const from = shownRef.current;
    const show = (next, quality) => {
      shownRef.current = next;
      render(next, quality);
    };
    const resize = () => render(shownRef.current);
    window.addEventListener("resize", resize);

    let cancel = () => {};
    // A cada minuto o sol anda um pouco: isso não pede animação
    if (from && UNIFORMS.some((name) => Math.abs(scene[name] - from[name]) > 0.03)) {
      let quality = 1;
      let last = performance.now();
      cancel = animate(MORPH_MS, (progress) => {
        const now = performance.now();
        // Aparelho lento: menos pixels durante o movimento, nitidez total no fim
        if (now - last > SLOW_FRAME_MS) quality = Math.max(0.35, quality * 0.7);
        last = now;
        if (progress === 1) return show(scene);
        const mix = (name) => from[name] + (scene[name] - from[name]) * progress;
        return show(Object.fromEntries(UNIFORMS.map((name) => [name, mix(name)])), quality);
      });
    } else {
      show(scene);
    }

    return () => {
      cancel();
      window.removeEventListener("resize", resize);
    };
  }, [scene]);

  return <canvas ref={canvasRef} className="scenery-canvas" />;
}

const FADE_MS = 1200; // igual à transição de .precipitation no CSS

function Precipitation({ snow, active }) {
  const canvasRef = useRef(null);
  const stopRef = useRef(() => {});

  useEffect(() => {
    if (!active) return undefined;
    stopRef.current();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const still = prefersReducedMotion();
    const drops = Array.from({ length: snow ? 70 : 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: 0.35 + Math.random() * 0.65,
    }));
    let frame;
    let last = performance.now();

    const draw = (now) => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      const elapsed = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (const drop of drops) {
        drop.y += elapsed * drop.depth * (snow ? 0.07 : 1.1);
        if (drop.y > 1.05) Object.assign(drop, { x: Math.random(), y: -0.05 });
        const x = drop.x * width;
        const y = drop.y * height;
        ctx.beginPath();
        if (snow) {
          ctx.fillStyle = `rgb(255 255 255 / ${drop.depth * 0.7})`;
          ctx.arc(x + Math.sin(drop.y * 9 + drop.x * 20) * 10, y, drop.depth * 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgb(214 228 242 / ${drop.depth * 0.32})`;
          ctx.lineWidth = drop.depth * 1.3;
          ctx.moveTo(x, y);
          ctx.lineTo(x - 3 * drop.depth, y + 24 * drop.depth);
          ctx.stroke();
        }
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const stop = () => cancelAnimationFrame(frame);
    stopRef.current = stop;
    // Continua caindo enquanto some
    return () => {
      const timer = setTimeout(stop, FADE_MS);
      stopRef.current = () => {
        clearTimeout(timer);
        stop();
      };
    };
  }, [active, snow]);

  return (
    <canvas ref={canvasRef} className={`scenery-canvas precipitation${active ? " is-active" : ""}`} />
  );
}

export function Scenery({ scene, photo }) {
  return (
    <div className="scenery" aria-hidden="true">
      <Landscape scene={scene} />
      <CityPhoto photo={photo} scene={scene} />
      <Precipitation active={scene.kind === "rain" || scene.kind === "storm"} />
      <Precipitation snow active={scene.kind === "snow"} />
    </div>
  );
}
