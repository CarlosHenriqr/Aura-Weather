// Respostas do Unsplash simulado. A cidade da busca define o cenário
const HERE = { latitude: 10, longitude: 20 }; // as mesmas da OpenWeather simulada
const FAR = { latitude: 15, longitude: 20 };
const NOWHERE = { latitude: 0, longitude: 0 };

const photo = (id, slug, location = {}) => ({
  id,
  slug,
  color: "#8090a0",
  location: { city: null, country: null, position: NOWHERE, ...location },
  urls: { raw: `https://images.unsplash.com/${id}?ixid=1` },
  links: { html: `https://unsplash.com/photos/${id}` },
  user: { name: "Bia", links: { html: "https://unsplash.com/@bia" } },
});

const RESULTS = {
  // A primeira cita a cidade, mas foi tirada longe dela
  Perto: [
    photo("longe", "perto-skyline", { position: FAR }),
    photo("certa", "perto-aerial", { position: HERE }),
  ],
  // Cidade pequena: só fotos genéricas do país
  Pequena: [
    photo("praia", "city-by-the-sea", { city: "Natal", country: "United Kingdom", position: FAR }),
    photo("bandeira", "flag"),
  ],
  // Sem coordenadas: vale o que o texto diz
  PorTexto: [photo("texto", "portexto-united-kingdom-skyline")],
  SemPais: [photo("ambigua", "sempais-skyline")],
  OutroPais: [photo("outra", "outropais-united-kingdom", { country: "Canada" })],
};

const byId = Object.fromEntries(Object.values(RESULTS).flat().map((p) => [p.id, p]));

function respondUnsplash(url) {
  if (url.pathname !== "/search/photos") return [200, byId[url.pathname.split("/").pop()]];
  const [name] = url.searchParams.get("query").split(" ");
  if (name === "Limite") return [403, {}];
  // Como na API real, a busca não traz a localização
  const results = (RESULTS[name] ?? []).map((p) => ({ ...p, location: undefined }));
  return [200, { results }];
}

module.exports = { respondUnsplash };
