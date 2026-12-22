import { useEffect, useState } from "react";
import { getCityPhoto } from "../api/client";

// undefined enquanto busca, null quando a cidade não tem foto confirmada
export function useCityPhoto(city) {
  const [result, setResult] = useState({ city: null });

  useEffect(() => {
    const controller = new AbortController();
    getCityPhoto(city, controller.signal)
      .catch(() => null) // a foto é opcional
      .then((photo) => {
        if (!controller.signal.aborted) setResult({ city, photo });
      });
    return () => controller.abort();
  }, [city]);

  return result.city === city ? result.photo : undefined;
}
