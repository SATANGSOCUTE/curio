"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type CurioTheme = "amber" | "paper" | "midnight" | "blush";

export const THEMES: {
  id: CurioTheme;
  label: string;
  swatch: string;
  bgPreview: string;
}[] = [
  { id: "amber", label: "Amber", swatch: "#b8823c", bgPreview: "#faf6f0" },
  { id: "paper", label: "Paper", swatch: "#1d4ed8", bgPreview: "#f8fafc" },
  { id: "midnight", label: "Midnight", swatch: "#e0b060", bgPreview: "#0b1220" },
  { id: "blush", label: "Blush", swatch: "#d46a92", bgPreview: "#fdf6f8" },
];

const STORAGE_KEY = "curio-theme";

interface ThemeContextValue {
  theme: CurioTheme;
  setTheme: (next: CurioTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "amber",
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<CurioTheme>("amber");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as CurioTheme | null;
    const valid = THEMES.some((t) => t.id === saved) ? (saved as CurioTheme) : "amber";
    setThemeState(valid);
    document.documentElement.setAttribute("data-theme", valid);
  }, []);

  const setTheme = (next: CurioTheme) => {
    setThemeState(next);
    document.documentElement.setAttribute("data-theme", next);
    window.localStorage.setItem(STORAGE_KEY, next);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}