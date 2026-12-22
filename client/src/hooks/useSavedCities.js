import { useCallback, useEffect, useState } from "react";
import { cities as api } from "../api/client";

const EMPTY = { userId: null, cities: [], error: null };

export function useSavedCities(user, onSessionExpired) {
  const [state, setState] = useState(EMPTY);
  const userId = user?.id ?? null;

  const load = useCallback(async () => {
    try {
      const cities = await api.listWithWeather();
      setState({ userId, cities, error: null });
    } catch (err) {
      if (err.status === 401) onSessionExpired();
      setState((prev) => ({
        userId,
        cities: prev.userId === userId ? prev.cities : [],
        error: err.message,
      }));
    }
  }, [userId, onSessionExpired]);

  useEffect(() => {
    if (userId) load();
  }, [userId, load]);

  const current = state.userId === userId ? state : EMPTY;
  return {
    cities: current.cities,
    error: current.error,
    status: current.userId ? "ready" : "loading",
    save: async (city) => {
      await api.save(city);
      await load();
    },
    remove: async (id) => {
      await api.remove(id);
      await load();
    },
  };
}
