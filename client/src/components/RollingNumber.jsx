import { useEffect, useRef, useState } from "react";
import { animate } from "../lib/motion";

// Conta do valor anterior até o novo
export function RollingNumber({ value }) {
  const [display, setDisplay] = useState(value);
  const displayRef = useRef(value);

  useEffect(() => {
    const from = displayRef.current;
    if (from === value) return undefined;
    return animate(900, (progress) => {
      displayRef.current = Math.round(from + (value - from) * progress);
      setDisplay(displayRef.current);
    });
  }, [value]);

  return display;
}
