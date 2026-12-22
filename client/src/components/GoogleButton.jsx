import { useEffect, useEffectEvent, useRef, useState } from "react";
import { loadGoogle } from "../lib/google";

const MAX_WIDTH = 400; // limite do próprio botão do Google

export function GoogleButton({ clientId, onCredential }) {
  const ref = useRef(null);
  const [error, setError] = useState(null);
  const handleCredential = useEffectEvent(({ credential }) => onCredential(credential));

  useEffect(() => {
    let active = true;
    loadGoogle()
      .then((google) => {
        if (!active) return;
        google.initialize({
          client_id: clientId,
          callback: (response) => active && handleCredential(response),
        });
        google.renderButton(ref.current, {
          text: "continue_with",
          shape: "pill",
          size: "large",
          locale: "pt-BR",
          width: Math.min(ref.current.clientWidth, MAX_WIDTH) || undefined,
        });
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [clientId]);

  return (
    <>
      <div ref={ref} className="google-button" />
      {error && <p className="form-error">{error}</p>}
    </>
  );
}
