export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

// Chama onFrame com o progresso de 0 a 1. Devolve a função que cancela
export function animate(duration, onFrame) {
  if (prefersReducedMotion()) {
    onFrame(1);
    return () => {};
  }
  const start = performance.now();
  let frame = requestAnimationFrame(function step(now) {
    const progress = Math.min(1, Math.max(0, (now - start) / duration));
    if (progress < 1) frame = requestAnimationFrame(step);
    onFrame(easeInOut(progress));
  });
  return () => cancelAnimationFrame(frame);
}
