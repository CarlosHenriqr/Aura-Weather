import { useEffect, useMemo, useState } from "react";
import { auth as api } from "../api/client";

// Ao abrir a página, tenta retomar a sessão pelo cookie HttpOnly
export function useAuth() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((me) => active && setUser(me))
      .catch(() => {}) // sem sessão: segue como visitante
      .finally(() => active && setReady(true));
    return () => {
      active = false;
    };
  }, []);

  return useMemo(
    () => ({
      user,
      ready,
      login: async (credentials) => setUser(await api.login(credentials)),
      loginWithGoogle: async (credential) => setUser(await api.loginWithGoogle(credential)),
      register: async (account) => setUser(await api.register(account)),
      logout: async () => {
        await api.logout();
        setUser(null);
      },
      expire: () => setUser(null),
    }),
    [user, ready]
  );
}
