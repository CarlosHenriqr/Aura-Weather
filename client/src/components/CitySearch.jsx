import { useRef } from "react";
import { useLiquidGlass } from "../hooks/useLiquidGlass";
import { CloseIcon, SearchIcon } from "./icons";

// Fechada, só a lupa. Ao tocar, o campo cresce no lugar e a lupa passa a enviar a busca
export function CitySearch({ open, onOpenChange, onSelect }) {
  const glassRef = useLiquidGlass(!open);
  const triggerRef = useRef(null);

  function close() {
    onOpenChange(false);
    triggerRef.current.focus();
  }

  function submit(event) {
    event.preventDefault();
    const city = new FormData(event.currentTarget).get("city")?.trim();
    if (city) onSelect(city);
    close();
  }

  return (
    <form
      ref={glassRef}
      role="search"
      className={`glass search${open ? " is-open" : ""}`}
      onSubmit={submit}
      onKeyDown={(event) => event.key === "Escape" && open && close()}
      onBlur={(event) => {
        const leaving = !event.currentTarget.contains(event.relatedTarget);
        if (open && leaving && !new FormData(event.currentTarget).get("city")) onOpenChange(false);
      }}
    >
      <button
        ref={triggerRef}
        type={open ? "submit" : "button"}
        className="toolbar-button"
        aria-label={open ? "Pesquisar" : "Pesquisar cidade"}
        aria-expanded={open}
        onClick={(event) => {
          if (open) return;
          event.preventDefault(); // o botão vira "submit" antes de o clique terminar
          onOpenChange(true);
        }}
      >
        <SearchIcon />
      </button>
      {open && (
        <>
          <input
            name="city"
            type="search"
            aria-label="Nome da cidade"
            placeholder="Recife, BR"
            enterKeyHint="search"
            autoComplete="off"
            autoFocus
            maxLength={100}
          />
          <button
            type="button"
            className="toolbar-button"
            aria-label="Fechar pesquisa"
            onClick={close}
          >
            <CloseIcon />
          </button>
        </>
      )}
    </form>
  );
}
