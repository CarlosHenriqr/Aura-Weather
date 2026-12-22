import { useCallback, useEffect, useState } from "react";
import { canLocateSilently, locateCity } from "../lib/location";

const DEFAULT_CITY = "São Paulo,BR";
const START_TIMEOUT_MS = 5000;

function cityFromUrl() {
  return new URLSearchParams(window.location.search).get("city")?.trim() || null;
}

// Cidade mostrada quando a URL não traz nenhuma: a do usuário, se ele já permitiu, ou a padrão.
// null enquanto procura
export function useHomeCity() {
  const [home, setHome] = useState(() => (cityFromUrl() ? DEFAULT_CITY : null));

  useEffect(() => {
    if (home) return;
    let active = true;
    const settle = (city) => active && setHome((prev) => prev ?? city);
    const timer = setTimeout(() => settle(DEFAULT_CITY), START_TIMEOUT_MS);

    canLocateSilently()
      .then((allowed) => (allowed ? locateCity({ timeout: START_TIMEOUT_MS }) : DEFAULT_CITY))
      .catch(() => DEFAULT_CITY)
      .then(settle);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [home]);

  return home;
}

// A cidade fica na URL: dá para recarregar, voltar e compartilhar
export function useCity(home) {
  const [city, setCity] = useState(() => cityFromUrl() ?? home);

  useEffect(() => {
    const sync = () => setCity(cityFromUrl() ?? home);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [home]);

  const select = useCallback((next) => {
    window.history.pushState(null, "", `?city=${encodeURIComponent(next)}`);
    setCity(next);
  }, []);

  return [city, select];
}
