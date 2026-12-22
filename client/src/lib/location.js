import { getNearbyCity } from "../api/client";

const MAX_AGE_MS = 10 * 60 * 1000;
const PERMISSION_DENIED = 1;

// Único ponto que depende do navegador: em um app mobile, só esta função muda
function currentPosition(timeout) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Este navegador não informa a localização. Pesquise a cidade pelo nome."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(coords),
      ({ code }) =>
        reject(
          new Error(
            code === PERMISSION_DENIED
              ? "O acesso à localização está bloqueado. Libere nas permissões do navegador ou pesquise a cidade."
              : "Não foi possível obter sua localização. Tente de novo ou pesquise a cidade."
          )
        ),
      { timeout, maximumAge: MAX_AGE_MS }
    );
  });
}

export async function locateCity({ timeout = 10_000 } = {}) {
  const { latitude, longitude } = await currentPosition(timeout);
  // Duas casas decimais (cerca de 1 km) bastam para a cidade: a posição exata não sai do aparelho
  const { city, country } = await getNearbyCity(latitude.toFixed(2), longitude.toFixed(2));
  return `${city},${country}`;
}

// Diz se dá para localizar sem abrir o pedido de permissão
export async function canLocateSilently() {
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state === "granted";
  } catch {
    return false;
  }
}
