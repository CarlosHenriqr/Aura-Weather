import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../lib/motion";

const LEAVE_MS = 200; // igual à saída dos textos no CSS
const RESIZED = ".cards-column, .card:not(.city-card)";
const RESIZE = { duration: 500, easing: "cubic-bezier(0.3, 0, 0.1, 1)" };

const cityKey = (data) => `${data.current.city},${data.current.country}`;

// Ao mudar de cidade, segura os dados antigos enquanto os textos saem e só então troca.
// Os cartões continuam os mesmos: a altura deles e a das colunas desliza até a nova medida,
// e o que vem abaixo acompanha
export function useCityTransition(data) {
  const [shown, setShown] = useState(data);
  const containerRef = useRef(null);
  const heights = useRef(null);

  const leaving = Boolean(data && shown && cityKey(data) !== cityKey(shown));
  if (!leaving && shown !== data) setShown(data); // primeira carga, atualização ou erro

  useEffect(() => {
    if (!leaving) return undefined;
    const still = prefersReducedMotion();
    const timer = setTimeout(
      () => {
        const boxes = still ? [] : (containerRef.current?.querySelectorAll(RESIZED) ?? []);
        heights.current = new Map([...boxes].map((box) => [box, box.offsetHeight]));
        setShown(data);
      },
      still ? 0 : LEAVE_MS
    );
    return () => clearTimeout(timer);
  }, [leaving, data]);

  useLayoutEffect(() => {
    const before = heights.current;
    heights.current = null;
    if (!before) return;
    // Mede todos antes de animar, para uma animação não alterar a medida da outra
    const changes = [...before]
      .filter(([box]) => box.isConnected)
      .map(([box, height]) => [box, height, box.offsetHeight])
      .filter(([, from, to]) => from !== to);
    for (const [box, from, to] of changes) {
      // O corte evita que o conteúdo novo vaze do cartão que ainda está crescendo
      const overflow = box.matches(".card") ? "clip" : "visible";
      box.animate(
        [
          { height: `${from}px`, overflow },
          { height: `${to}px`, overflow },
        ],
        RESIZE
      );
    }
  }, [shown]);

  return { data: leaving ? shown : data, leaving, containerRef };
}
