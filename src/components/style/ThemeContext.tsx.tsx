import { createContext } from "react";

export type Theme = "light" | "dark";

export interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

// We initialize with undefined so we can detect misuse in useTheme()
export const ThemeContext = createContext<ThemeContextType | undefined>(
  undefined
);
