import { useState } from "react";
import { GoogleButton } from "./GoogleButton";
import { Sheet } from "./Sheet";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

function Field({ id, label, hint, error, ...input }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...input} />
      {error ? (
        <p id={`${id}-error`} className="form-error">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function AccountForm({ auth, onDone }) {
  const [mode, setMode] = useState("login");
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(null); // "password", "google" ou null
  const registering = mode === "register";
  const submitLabel =
    sending === "password"
      ? registering ? "Criando conta…" : "Entrando…"
      : registering ? "Criar conta" : "Entrar";
  const fieldError = (name) => error?.details?.find((d) => d.field === name)?.message;

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    enter("password", () => (registering ? auth.register(values) : auth.login(values)));
  }

  async function enter(method, authenticate) {
    setSending(method);
    setError(null);
    try {
      await authenticate();
      onDone();
    } catch (err) {
      setError(err);
      setSending(null);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="account-form" aria-busy={Boolean(sending)}>
      {sending && <div className="progress-bar" role="progressbar" aria-label="Entrando" />}
      {registering && (
        <Field id="name" label="Nome" autoComplete="name" error={fieldError("name")} autoFocus />
      )}
      <Field
        id="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        autoFocus={!registering}
        error={fieldError("email")}
      />
      <Field
        id="password"
        label="Senha"
        type="password"
        autoComplete={registering ? "new-password" : "current-password"}
        hint={registering ? "Pelo menos 8 caracteres." : undefined}
        error={fieldError("password")}
      />

      {error && !error.details?.length && (
        <p className="form-error" role="alert">
          {error.message}
        </p>
      )}

      <button type="submit" className="primary-button" disabled={Boolean(sending)}>
        {submitLabel}
      </button>
      <button
        type="button"
        className="text-button"
        disabled={Boolean(sending)}
        onClick={() => {
          setMode(registering ? "login" : "register");
          setError(null);
        }}
      >
        {registering ? "Já tenho conta" : "Criar uma conta"}
      </button>

      {GOOGLE_CLIENT_ID && (
        <>
          <p className="form-divider" role="status">
            {sending === "google" ? "Entrando com o Google…" : "ou"}
          </p>
          <div inert={Boolean(sending)} className="google-area">
            <GoogleButton
              clientId={GOOGLE_CLIENT_ID}
              onCredential={(credential) => enter("google", () => auth.loginWithGoogle(credential))}
            />
          </div>
        </>
      )}
    </form>
  );
}

function Profile({ auth, onDone }) {
  const [error, setError] = useState(null);

  async function logout() {
    try {
      await auth.logout();
      onDone();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="account-form">
      <p className="profile">
        <strong>{auth.user.name}</strong>
        <span>{auth.user.email}</span>
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="secondary-button" onClick={logout}>
        Sair
      </button>
    </div>
  );
}

// Crédito exigido pelo Unsplash para usar as fotos
function PhotoCredit({ photo }) {
  return (
    <p className="photo-credit">
      Foto de fundo:{" "}
      <a href={photo.author.link} target="_blank" rel="noreferrer">
        {photo.author.name}
      </a>
      , no{" "}
      <a href={photo.link} target="_blank" rel="noreferrer">
        Unsplash
      </a>
    </p>
  );
}

export function AccountSheet({ auth, photo, onClose }) {
  return (
    <Sheet title="Conta" onClose={onClose}>
      {auth.user ? (
        <Profile auth={auth} onDone={onClose} />
      ) : (
        <AccountForm auth={auth} onDone={onClose} />
      )}
      {photo && <PhotoCredit photo={photo} />}
    </Sheet>
  );
}
