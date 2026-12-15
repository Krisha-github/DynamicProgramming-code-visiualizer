import { useEffect, useState } from "react";

export function ThemeButton() {
  // index.html sets the starting theme before the page paints.
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? "light");
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const other = theme === "dark" ? "light" : "dark";
  return (
    <button
      onClick={() => {
        setTheme(other);
        try { localStorage.setItem("dp-lens-theme", other); } catch { /* optional */ }
      }}
    >
      {other === "dark" ? "Dark mode" : "Light mode"}
    </button>
  );
}
