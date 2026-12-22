import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { mockApi } from "./helpers";

let events;

async function open(url = "/?city=Recife,BR", options) {
  window.history.replaceState(null, "", url);
  const api = mockApi(options);
  const { default: App } = await import("../src/App");
  render(<App />);
  return api;
}

const button = (name) => screen.findByRole("button", { name });
const cityHeading = (name) => screen.findByRole("heading", { level: 1, name });

beforeEach(() => {
  vi.resetModules();
  events = userEvent.setup();
});
afterEach(cleanup);

test("mostra o clima da cidade da URL", async () => {
  await open();
  await cityHeading("Recife");
  expect(screen.getByText("Sensação de 31°")).toBeTruthy();
  expect(screen.getByText("18 km/h")).toBeTruthy();
  expect(screen.getByText("Vem do nordeste")).toBeTruthy();
  expect(screen.getByText("Chuva esperada para hoje.")).toBeTruthy();
  expect(document.title).toBe("28° em Recife");
});

test("pesquisar troca a cidade e a URL", async () => {
  await open();
  await cityHeading("Recife");
  await events.click(await button("Pesquisar cidade"));
  await events.type(screen.getByLabelText("Nome da cidade"), "Natal, BR{Enter}");
  await cityHeading("Natal");
  expect(new URLSearchParams(window.location.search).get("city")).toBe("Natal, BR");
  expect(screen.queryByLabelText("Nome da cidade")).toBeNull();
});

test("a lupa abre o campo com foco, e Esc fecha sem pesquisar", async () => {
  await open();
  await cityHeading("Recife");
  expect(screen.queryByLabelText("Nome da cidade")).toBeNull();
  await events.click(await button("Pesquisar cidade"));
  expect(document.activeElement).toBe(screen.getByLabelText("Nome da cidade"));

  await events.keyboard("Natal{Escape}");
  expect(screen.queryByLabelText("Nome da cidade")).toBeNull();
  expect(document.activeElement).toBe(await button("Pesquisar cidade"));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Recife");
});

test("a folha da conta credita a foto de fundo", async () => {
  await open();
  await cityHeading("Recife");
  await events.click(await button("Entrar"));
  expect(screen.getByRole("link", { name: "Bia" }).href).toBe("https://unsplash.com/@bia");
  expect(screen.getByRole("link", { name: "Unsplash" })).toBeTruthy();
});

test("cidade inexistente explica o que fazer", async () => {
  await open("/?city=Xyz");
  await cityHeading("Cidade não encontrada");
  await events.click(await button("Pesquisar outra cidade"));
  expect(screen.getByLabelText("Nome da cidade")).toBeTruthy();
});

test("visitante que toca na estrela é levado a entrar", async () => {
  await open();
  await events.click(await button("Salvar cidade"));
  expect(screen.getByRole("heading", { name: "Conta" })).toBeTruthy();
});

test("cadastro mostra o erro no campo e depois entra", async () => {
  await open();
  await cityHeading("Recife");
  await events.click(await button("Entrar"));
  await events.click(await button("Criar uma conta"));
  await events.type(screen.getByLabelText("Nome"), "Ana");
  await events.type(screen.getByLabelText("E-mail"), "ana@example.com");
  await events.type(screen.getByLabelText("Senha"), "curta");
  await events.click(await button("Criar conta"));
  await screen.findByText("Senha deve ter pelo menos 8 caracteres.");
  expect(screen.getByLabelText("Senha").getAttribute("aria-invalid")).toBe("true");

  await events.type(screen.getByLabelText("Senha"), "-agora-longa");
  await events.click(await button("Criar conta"));
  await button("Conta de Ana");
});

test("login com senha errada mostra a mensagem da API", async () => {
  await open();
  await cityHeading("Recife");
  await events.click(await button("Entrar"));
  const dialog = within(screen.getByRole("dialog"));
  await events.type(dialog.getByLabelText("E-mail"), "ana@example.com");
  await events.type(dialog.getByLabelText("Senha"), "senha-errada");
  await events.click(dialog.getByRole("button", { name: "Entrar" }));
  await dialog.findByText("E-mail ou senha incorretos.");
});

test("usuário salva, vê na lista e remove a cidade", async () => {
  const api = await open("/?city=Recife,BR", { loggedIn: true });
  await button("Conta de Ana");
  await events.click(await button("Salvar cidade"));
  await button("Remover das cidades salvas");
  expect(api.saved).toHaveLength(1);
  await screen.findByRole("heading", { name: "Suas cidades" });

  await events.click(await button("Remover Recife, Brasil"));
  await waitFor(() => expect(api.saved).toHaveLength(0));
  await waitFor(() => expect(screen.queryByText("Suas cidades")).toBeNull());
});

test("trocar pelas cidades salvas muda o clima, a URL e a cidade marcada", async () => {
  const api = await open("/?city=Recife,BR", { loggedIn: true });
  await button("Conta de Ana");
  await events.click(await button("Salvar cidade"));
  await button("Remover das cidades salvas");
  api.saved.push({ ...api.saved[0], id: "c9", city: "Oslo", country: "NO", temperature: -4 });
  await events.click(await button("Remover das cidades salvas"));
  await waitFor(() => expect(screen.queryByRole("button", { name: /^Oslo/ })).toBeTruthy());

  expect(screen.getByRole("button", { name: /^Oslo\s*Noruega/ })).toBeTruthy();
  await events.click(await button(/^Oslo/));
  await cityHeading("Oslo");
  expect(new URLSearchParams(window.location.search).get("city")).toBe("Oslo,NO");
  expect((await button(/^Oslo/)).getAttribute("aria-current")).toBe("true");
  expect(document.title).toBe("28° em Oslo");
});

test("sair encerra a sessão na API", async () => {
  const api = await open("/?city=Recife,BR", { loggedIn: true });
  await events.click(await button("Conta de Ana"));
  await events.click(await button("Sair"));
  await button("Entrar");
  expect(api.calls).toContain("POST /auth/logout");
});
