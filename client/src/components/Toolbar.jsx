import { useLiquidGlass } from "../hooks/useLiquidGlass";
import { CitySearch } from "./CitySearch";
import { PersonIcon } from "./icons";

export function Toolbar({ user, search, onAccount }) {
  const actionsRef = useLiquidGlass();

  return (
    <header className="toolbar">
      <CitySearch {...search} />
      <div className="glass toolbar-actions" ref={actionsRef}>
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
