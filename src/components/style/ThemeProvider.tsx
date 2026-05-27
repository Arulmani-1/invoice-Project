import { useEffect, useState } from "react";
import { ThemeContext } from "./ThemeContext.tsx";
import type { Theme } from "./ThemeContext.tsx";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localStorage.getItem("theme") as Theme;
    return stored || "light";
  });

  useEffect(() => {
    const root = window.document.documentElement;

    // Remove both theme classes before adding the new one
    root.classList.remove("light", "dark");
    root.classList.add(theme);

    // Persist in localStorage
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
