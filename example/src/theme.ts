import { Platform } from "react-native";

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  text: string;
  text2: string;
  text3: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warn: string;
  warnSoft: string;
  neutralSoft: string;
  scrim: string;
};

export const light: Palette = {
  bg: "#F3F4F7",
  surface: "#FFFFFF",
  surface2: "#EEF0F4",
  border: "#E1E4EA",
  borderStrong: "#CDD2DB",
  text: "#0E1116",
  text2: "#545D6B",
  text3: "#8A929F",
  accent: "#3A57F0",
  accentSoft: "#E8ECFE",
  success: "#138A4B",
  successSoft: "#E4F5EB",
  danger: "#D93A40",
  dangerSoft: "#FCEAEA",
  warn: "#B86400",
  warnSoft: "#FDF1DF",
  neutralSoft: "#EEF0F4",
  scrim: "rgba(0,0,0,0.32)",
};

export const dark: Palette = {
  bg: "#0A0C0F",
  surface: "#15181D",
  surface2: "#1D2128",
  border: "#252A32",
  borderStrong: "#343A45",
  text: "#EDEFF3",
  text2: "#A3ABB8",
  text3: "#69717E",
  accent: "#6B84FF",
  accentSoft: "#1B2240",
  success: "#3CCF84",
  successSoft: "#10251A",
  danger: "#FF6A6F",
  dangerSoft: "#2E1517",
  warn: "#F2A33A",
  warnSoft: "#2B1F0E",
  neutralSoft: "#1D2128",
  scrim: "rgba(0,0,0,0.32)",
};

export const mono = Platform.select({ ios: "Menlo", default: "monospace" });

export type Tone = "ok" | "bad" | "warn" | "neutral" | "accent";

export const toneColor = (palette: Palette, tone: Tone): string => {
  switch (tone) {
    case "ok":
      return palette.success;
    case "bad":
      return palette.danger;
    case "warn":
      return palette.warn;
    case "accent":
      return palette.accent;
    default:
      return palette.text2;
  }
};

export const toneSoft = (palette: Palette, tone: Tone): string => {
  switch (tone) {
    case "ok":
      return palette.successSoft;
    case "bad":
      return palette.dangerSoft;
    case "warn":
      return palette.warnSoft;
    case "accent":
      return palette.accentSoft;
    default:
      return palette.neutralSoft;
  }
};
