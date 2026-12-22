import { useEffect, useRef } from "react";

// Vidro com refração nas bordas, só para controles flutuantes.
// A lente depende de filtro SVG no backdrop-filter; sem ele, fica o vidro fosco do CSS
export function useLiquidGlass() {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    const opaque = window.matchMedia(
      "(prefers-reduced-transparency: reduce), (prefers-contrast: more)"
    ).matches;
    if (opaque || !navigator.userAgentData) return undefined;

    let glass;
    let cancelled = false;
    import("vaso/core")
      .then(({ createGlass, supportsBackdropRefraction }) => {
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
  }, []);

  return ref;
}
