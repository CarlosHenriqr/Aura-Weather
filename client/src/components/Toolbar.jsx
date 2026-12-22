import { useLiquidGlass } from "../hooks/useLiquidGlass";
import { PersonIcon, SearchIcon, StarIcon } from "./icons";

export function Toolbar({ user, star, onSearch, onAccount }) {
  const searchRef = useLiquidGlass();
  const actionsRef = useLiquidGlass();

  return (
    <header className="toolbar">
      <div className="glass" ref={searchRef}>
        <button type="button" className="toolbar-button toolbar-search" onClick={onSearch}>
          <SearchIcon />
          <span>Pesquisar cidade</span>
        </button>
      </div>
      <div className="glass" ref={actionsRef}>
        {star && (
          <button
            type="button"
            className="toolbar-button"
            aria-pressed={star.saved}
            aria-label={star.saved ? "Remover das cidades salvas" : "Salvar cidade"}
            disabled={star.busy}
            onClick={star.onToggle}
          >
            <StarIcon filled={star.saved} />
          </button>
        )}
        <button
          type="button"
          className="toolbar-button"
          aria-label={user ? `Conta de ${user.name}` : "Entrar"}
          onClick={onAccount}
        >
          <PersonIcon />
        </button>
      </div>
    </header>
  );
}
