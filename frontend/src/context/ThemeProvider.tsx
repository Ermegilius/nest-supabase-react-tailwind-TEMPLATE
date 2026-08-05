import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./ThemeContext";

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    // Check localStorage first
    const storedTheme = localStorage.getItem("appName-theme"); //TODO: replace appName with actual app name
    if (storedTheme === "light" || storedTheme === "dark") {
      return storedTheme;
    }
    // Default to system preference
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  useEffect(() => {
    // Apply theme class to document root
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);

    // Persist to localStorage
    localStorage.setItem("appName-theme", theme); //TODO: replace appName with actual app name
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  // Without useMemo the value object is a new reference on every render, so every consumer
  // re-renders whenever this provider does — regardless of whether `theme` actually changed.
  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};
