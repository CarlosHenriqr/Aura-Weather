import { useEffect, useState } from "react";
import { photoGrade } from "../lib/scene";

const FADE_MS = 1400; // igual a .city-photo img no CSS
const MAX_SIDE = 2560;

// Pede a foto já recortada na proporção da tela. Arredonda para reaproveitar o cache
function photoSrc(url) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth * ratio;
  const height = window.innerHeight * ratio;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const size = (side) => Math.ceil((side * scale) / 160) * 160;
  return `${url}&w=${size(width)}&h=${size(height)}&fit=crop&crop=entropy&auto=format&q=75`;
}

// Fica sobre a paisagem desenhada e só aparece depois de carregar.
// Na troca, a foto nova surge por cima da anterior
export function CityPhoto({ photo, scene }) {
  const [layers, setLayers] = useState([]);

  useEffect(() => {
    if (photo === undefined) return undefined;
    let cancelled = false;
    let timer;

    const show = (next) => {
      if (cancelled) return;
      setLayers((shown) => [
        ...shown
          .filter((layer) => layer.id !== next?.id)
          .map((layer) => ({ ...layer, leaving: !next })),
        ...(next ? [next] : []),
      ]);
      timer = setTimeout(() => setLayers(next ? [next] : []), FADE_MS);
    };

    if (photo) {
      const image = new Image();
      image.src = photoSrc(photo.url);
      image.decode().then(
        () => show({ id: photo.id, src: image.src }),
        () => show(null)
      );
    } else {
      show(null);
    }

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [photo]);

  if (layers.length === 0) return null;

  const { brightness, saturation, night, dusk, mist } = photoGrade(scene);
  return (
    <div className="city-photo">
      <div
        className="city-photo-images"
        style={{ filter: `brightness(${brightness}) saturate(${saturation})` }}
      >
        {layers.map(({ id, src, leaving }) => (
          <img key={id} src={src} alt="" className={leaving ? "is-leaving-photo" : undefined} />
        ))}
      </div>
      <div className="city-photo-light is-night" style={{ opacity: night }} />
      <div className="city-photo-light is-dusk" style={{ opacity: dusk }} />
      <div className="city-photo-light is-mist" style={{ opacity: mist }} />
    </div>
  );
}
