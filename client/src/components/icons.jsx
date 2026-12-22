// Ícones de linha da interface: traço de 1.8 em uma grade de 24
function Icon({ children, size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const SearchIcon = () => (
  <Icon>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.500" />
  </Icon>
);

export const LocationIcon = () => (
  <Icon>
    <path d="M20 4 4 10.800l7.200 2L13.200 20z" />
  </Icon>
);

export const PersonIcon = () => (
  <Icon>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.500 20c.8-3.700 3.800-5.500 7.500-5.500s6.700 1.800 7.500 5.500" />
  </Icon>
);

export const StarIcon = ({ filled }) => (
  <Icon>
    <path
      fill={filled ? "currentColor" : "none"}
      d="m12 3.800 2.500 5.100 5.700.8-4.100 4 1 5.600-5.100-2.700-5.100 2.700 1-5.600-4.100-4 5.700-.8z"
    />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="M6.500 6.500l11 11M17.500 6.500l-11 11" />
  </Icon>
);

export const TrashIcon = () => (
  <Icon size={20}>
    <path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.300 10.500v5.500M13.700 10.500v5.500" />
  </Icon>
);

export const AlertIcon = () => (
  <Icon size={22}>
    <path d="M12 4.500 21 19.500H3zM12 10v4.200M12 16.800v.1" />
  </Icon>
);
