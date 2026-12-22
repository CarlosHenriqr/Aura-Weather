import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Só a PORT do backend, para o proxy apontar para o lugar certo
  const { PORT = "3333" } = loadEnv(mode, "../server", "PORT");

  return {
    plugins: [react()],
    server: {
      // Navegador e API na mesma origem: o cookie de sessão funciona em qualquer porta
      proxy: { "/api": `http://localhost:${PORT}` },
    },
    test: { environment: "happy-dom", include: ["tests/**/*.test.{js,jsx}"] },
  };
});
