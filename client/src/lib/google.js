const SCRIPT_URL = "https://accounts.google.com/gsi/client";
let loading = null;

// Carrega o script do Google só quando a tela de login abre
export function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.google.accounts.id);
    script.onerror = () => {
      script.remove();
      loading = null; // permite tentar de novo ao reabrir
      reject(new Error("Não foi possível carregar o login do Google."));
    };
    document.head.append(script);
  });
  return loading;
}
