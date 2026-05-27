// // import { useEffect, useState } from "react";

// // export default function Dark() {
// //   const [dark, setDark] = useState(false);

// //   useEffect(() => {
// //     const systemPrefersDark = window.matchMedia(
// //       "(prefers-color-scheme: dark)"
// //     ).matches;
// //     setDark(systemPrefersDark);
// //   }, []);

// //   useEffect(() => {
// //     document.documentElement.classList.toggle("dark", dark);
// //   }, [dark]);

// //   return (
// //     <>

// //       <button
// //         onClick={() => setDark(!dark)}
// //         className={`tw:relative tw:w-8 tw:h-4 tw:rounded-full tw:transition-colors tw:duration-300
// //           ${dark ? "tw:bg-gray-600" : "tw:bg-gray-300/50"}
// //         `}
// //       >
// //         <span
// //           className={`tw:absolute tw:top-1 tw:left-1 tw:w-2 tw:h-2 tw:bg-white tw:rounded-full tw:transition-transform tw:duration-300
// //             ${dark ? "tw:translate-x-4 " : "tw:translate-x-0"}
// //           `}
// //         ></span>
// //       </button>
// //     </>
// //   );
// // }

// import { createContext, useContext, useEffect, useState } from "react";

// type Theme = "light" | "dark";

// interface ThemeContextType {
//   theme: Theme;
//   toggleTheme: () => void;
// }

// const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// export function ThemeProvider({ children }: { children: React.ReactNode }) {
//   const [theme, setTheme] = useState<Theme>(() => {
//     const stored = localStorage.getItem("theme") as Theme;
//     return stored || "light";
//   });

//   useEffect(() => {
//     const root = window.document.documentElement;
//     root.classList.remove("light", "dark");
//     root.classList.add(theme);
//     localStorage.setItem("theme", theme);
//   }, [theme]);

//   const toggleTheme = () => {
//     setTheme((prev) => (prev === "light" ? "dark" : "light"));
//   };

//   return (
//     <ThemeContext.Provider value={{ theme, toggleTheme }}>
//       {children}
//     </ThemeContext.Provider>
//   );
// }

// export function useTheme() {
//   const context = useContext(ThemeContext);
//   if (context === undefined) {
//     throw new Error("useTheme must be used within a ThemeProvider");
//   }
//   return context;
// }
