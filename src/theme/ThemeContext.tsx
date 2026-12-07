import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeName = "light" | "dark";

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  accentSoft: string;
  danger: string;
  success: string;
  missed: string;
  rest: string;
  checked: string;
  checkedSoft: string;
  missedSoft: string;
  inputBg: string;
  tabBar: string;
};

export const palettes: Record<ThemeName, Palette> = {
  light: {
    bg: "#F7F7F5",
    surface: "#FFFFFF",
    surfaceAlt: "#EFEFED",
    text: "#1A1A1A",
    textMuted: "#666666",
    border: "#DCDCD8",
    accent: "#5E7A6A",
    accentSoft: "#E6ECE8",
    danger: "#8A4A4A",
    success: "#4E7A5A",
    missed: "#B0B0B0",
    rest: "#FFFFFF",
    checked: "#5E8A6A",
    checkedSoft: "#E7EFE9",
    missedSoft: "#EFEFEF",
    inputBg: "#FFFFFF",
    tabBar: "#FCFCFA",
  },
  dark: {
    bg: "#141414",
    surface: "#1D1D1D",
    surfaceAlt: "#262626",
    text: "#F0F0EE",
    textMuted: "#A3A3A0",
    border: "#333330",
    accent: "#8FAE9B",
    accentSoft: "#24302A",
    danger: "#C47A7A",
    success: "#8FB89A",
    missed: "#5A5A5A",
    rest: "#1D1D1D",
    checked: "#6FA07E",
    checkedSoft: "#223029",
    missedSoft: "#2A2A2A",
    inputBg: "#1A1A1A",
    tabBar: "#181818",
  },
};

type ThemeContextValue = {
  name: ThemeName;
  colors: Palette;
  toggle: () => void;
  setTheme: (n: ThemeName) => void;
  ready: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const KEY = "looplife_theme";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [name, setName] = useState<ThemeName>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(KEY);
        if (saved === "light" || saved === "dark") setName(saved);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const setTheme = (n: ThemeName) => {
    setName(n);
    AsyncStorage.setItem(KEY, n).catch(() => {});
  };

  const value = useMemo(
    () => ({ name, colors: palettes[name], toggle: () => setTheme(name === "light" ? "dark" : "light"), setTheme, ready }),
    [name, ready]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
