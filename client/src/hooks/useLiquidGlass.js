import { useEffect, useRef } from "react";

// Vidro com refração nas bordas, só para controles flutuantes.
// A lente depende de filtro SVG no backdrop-filter; sem ele, fica o vidro fosco do CSS
const RESIZE_MS = 450; // um pouco mais que a transição de largura da pesquisa

// A lente não acompanha mudanças de tamanho: desligue com enabled durante elas
export function useLiquidGlass(enabled = true) {
  const ref = useRef(null);
  const wasDisabled = useRef(false);

  useEffect(() => {
    if (!enabled) {
      wasDisabled.current = true;
      return undefined;
    }
    const element = ref.current;
    const opaque = window.matchMedia(
      "(prefers-reduced-transparency: reduce), (prefers-contrast: more)"
    ).matches;
    if (opaque || !navigator.userAgentData) return undefined;

    let glass;
    let cancelled = false;
    const settled = new Promise((resolve) => {
      setTimeout(resolve, wasDisabled.current ? RESIZE_MS : 0);
    });
    Promise.all([import("vaso/core"), settled])
      .then(([{ createGlass, supportsBackdropRefraction }]) => {
        if (cancelled || !supportsBackdropRefraction()) return;
        glass = createGlass(element, { depth: 1.1, blur: 3, dispersion: 0.2, specular: 0.45 });
        element.classList.add("has-lens");
      })
      .catch(() => {}); // sem a biblioteca, o vidro do CSS continua

    return () => {
      cancelled = true;
      glass?.destroy();
      element.classList.remove("has-lens");
    };
  }, [enabled]);

  return ref;
}
