import { useCallback, useEffect, useState } from "react";
import { getWeather } from "../api/client";

const REFRESH_MS = 10 * 60 * 1000; // o mesmo tempo do cache da API

export function useWeather(city) {
  const [result, setResult] = useState({ city: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const load = () =>
      getWeather(city, controller.signal)
        .then((data) => setResult({ city, data, error: null }))
        .catch((error) => {
          if (controller.signal.aborted) return;
          // Falha ao atualizar a mesma cidade: mantém os dados que já estão na tela
          setResult((prev) => (prev.city === city && prev.data ? prev : { city, data: null, error }));
        });

    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [city, attempt]);

  const retry = useCallback(() => {
    setResult((prev) => ({ ...prev, city: null, error: null }));
    setAttempt((n) => n + 1);
  }, []);

  const loading = result.city !== city;
  return { data: result.data, error: loading ? null : result.error, loading, retry };
}
