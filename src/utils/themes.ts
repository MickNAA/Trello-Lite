import type { CSSProperties } from "react";
import type { BoardTheme } from "../types";

interface ThemeColors {
  label: string;
  bg: string; 
  bgSoft: string; // พื้นหลังลิสต์
  line: string; // เส้นขอบ
}

export const BOARD_THEMES: Record<BoardTheme, ThemeColors> = {
  pegboard: { label: "Pegboard", bg: "#1c2620", bgSoft: "#212d26", line: "#3e4a3f" },
  ocean: { label: "Ocean", bg: "#18222e", bgSoft: "#1e2a38", line: "#3a4a5c" },
  dusk: { label: "Dusk", bg: "#241c2a", bgSoft: "#2c2233", line: "#4a3d52" },
  clay: { label: "Clay", bg: "#2a1f1a", bgSoft: "#332620", line: "#53443a" },
  graphite: { label: "Graphite", bg: "#1e1f22", bgSoft: "#26282c", line: "#44474d" },
};

export const THEME_OPTIONS = Object.keys(BOARD_THEMES) as BoardTheme[];

export function themeStyle(theme: BoardTheme = "pegboard"): CSSProperties {
  const t = BOARD_THEMES[theme];
  return {
    "--color-bg": t.bg,
    "--color-bg-soft": t.bgSoft,
    "--color-line": t.line,
  } as CSSProperties;
}