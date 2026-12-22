import { beforeEach, expect, test, vi } from "vitest";
import { mockApi } from "./helpers";

let client;
beforeEach(async () => {
  vi.resetModules(); // o access token vive no módulo
  client = await import("../src/api/client");
});

test("retoma a sessão pelo cookie, sem token salvo", async () => {
  const api = mockApi({ loggedIn: true });
  expect((await client.auth.me()).name).toBe("Ana");
  expect(api.calls).toEqual(["POST /auth/refresh", "GET /auth/me"]);
});

test("access token vencido é renovado e a chamada repetida uma vez", async () => {
  const api = mockApi({ loggedIn: true });
  await client.auth.me();
  api.token = 99; // o servidor não aceita mais o token em memória
  api.calls.length = 0;
  expect((await client.auth.me()).name).toBe("Ana");
  expect(api.calls).toEqual(["GET /auth/me", "POST /auth/refresh", "GET /auth/me"]);
});

test("chamadas simultâneas compartilham uma única renovação", async () => {
  const api = mockApi({ loggedIn: true });
  await Promise.all([client.auth.me(), client.auth.me(), client.cities.listWithWeather()]);
  expect(api.calls.filter((c) => c === "POST /auth/refresh")).toHaveLength(1);
});

test("nada é gravado no armazenamento do navegador", async () => {
  mockApi();
  await client.auth.login({ email: "ana@example.com", password: "senha-segura" });
  await client.auth.me();
  expect([window.localStorage.length, window.sessionStorage.length, document.cookie]).toEqual([0, 0, ""]); // eslint-disable-line no-restricted-properties
});

test("falha de rede e resposta que não é JSON viram mensagens legíveis", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  await expect(client.getWeather("Recife")).rejects.toThrow("Sem conexão com o servidor");

  vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 502 })));
  await expect(client.getWeather("Recife")).rejects.toMatchObject({ status: 502 });
});
