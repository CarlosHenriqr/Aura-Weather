import { useState } from "react";
import { Sheet } from "./Sheet";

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
  const [sending, setSending] = useState(false);
  const registering = mode === "register";
  const fieldError = (name) => error?.details?.find((d) => d.field === name)?.message;

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setError(null);
    try {
      await (registering ? auth.register(values) : auth.login(values));
      onDone();
    } catch (err) {
      setError(err);
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="account-form">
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

      <button type="submit" className="primary-button" disabled={sending}>
        {registering ? "Criar conta" : "Entrar"}
      </button>
      <button
        type="button"
        className="text-button"
        onClick={() => {
          setMode(registering ? "login" : "register");
          setError(null);
        }}
      >
        {registering ? "Já tenho conta" : "Criar uma conta"}
      </button>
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
