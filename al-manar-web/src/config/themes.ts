/**
 * V9 navy design tokens for the development-only Design Studio. These are PROPOSED
 * design tokens for client review, not verified official brand colours. The default
 * preset ("midnight") is also written into src/styles/tokens.css, so production needs
 * no JavaScript to style the page. Each preset art-directs both modes separately.
 */
export type Mode = "dark" | "light";

export const colorTokens = [
  "bg", "bg2", "surface", "interactive", "card", "well", "light",
  "gold", "goldMuted", "heading", "text", "muted", "border", "button", "buttonText",
] as const;
export type ColorToken = (typeof colorTokens)[number];
export type Palette = Record<ColorToken, string>;

/** CSS custom property for each colour token. */
export const cssVar: Record<ColorToken, string> = {
  bg: "--c-bg", bg2: "--c-bg-2", surface: "--c-surface", interactive: "--c-interactive", card: "--c-card",
  well: "--c-well", light: "--c-light", gold: "--c-gold", goldMuted: "--c-gold-muted", heading: "--c-heading",
  text: "--c-text", muted: "--c-muted", border: "--c-border", button: "--c-button", buttonText: "--c-button-text",
};

export type Theme = { id: string; name: string; dark: Palette; light: Palette };

const midnightDark: Palette = {
  bg: "#050B16", bg2: "#0A1426", surface: "#101D33", interactive: "#182C49", card: "#0C1729", well: "#13233D", light: "#2B4670",
  gold: "#D4B478", goldMuted: "#A78B58", heading: "#F5F7FC", text: "#D2DBEA", muted: "#94A3BD", border: "#243550",
  button: "#D4B478", buttonText: "#07101F",
};
const platinumLight: Palette = {
  bg: "#F4F6FA", bg2: "#E8EDF5", surface: "#FFFFFF", interactive: "#DCE5F1", card: "#FFFFFF", well: "#E9EEF5", light: "#FFFFFF",
  gold: "#8A672F", goldMuted: "#A88A55", heading: "#0A1426", text: "#243550", muted: "#52647C", border: "#D2DAE6",
  button: "#0A1426", buttonText: "#F5F7FC",
};

export const themes: Theme[] = [
  { id: "midnight", name: "Midnight / Platinum (proposed default)", dark: midnightDark, light: platinumLight },
  {
    id: "sapphire", name: "Sapphire night",
    dark: { ...midnightDark, bg: "#040A18", bg2: "#09152D", surface: "#0F1F3D", interactive: "#173058", card: "#0B1834", well: "#122749", light: "#2F5590" },
    light: { ...platinumLight, bg: "#F2F5FB", bg2: "#E4EBF7", well: "#E6EDF8", interactive: "#D6E2F3" },
  },
  {
    id: "graphite-navy", name: "Graphite navy",
    dark: { ...midnightDark, bg: "#07090F", bg2: "#0D121C", surface: "#141B29", interactive: "#1E2939", card: "#10161F", well: "#18202E", light: "#38465E", border: "#2A3446", gold: "#CDB283" },
    light: { ...platinumLight, bg: "#F5F6F8", bg2: "#EAECF0", well: "#ECEEF2", interactive: "#E0E4EB", border: "#D5D9E0" },
  },
];

export const defaultTheme = themes[0];

/** Non-colour design controls. Each maps to one CSS custom property. */
export const scales = {
  headingScale: { var: "--heading-scale", min: 0.8, max: 1.3, step: 0.01, value: 1, unit: "" },
  contentWidth: { var: "--max", min: 1080, max: 1760, step: 10, value: 1480, unit: "px" },
  sectionSpace: { var: "--section-k", min: 0.6, max: 1.6, step: 0.01, value: 1, unit: "" },
  cardMin: { var: "--card-min", min: 190, max: 360, step: 5, value: 250, unit: "px" },
  radius: { var: "--radius", min: 0, max: 20, step: 1, value: 4, unit: "px" },
  shadow: { var: "--shadow-k", min: 0, max: 2, step: 0.05, value: 1, unit: "" },
  motion: { var: "--motion-k", min: 0, max: 1.5, step: 0.05, value: 1, unit: "" },
} as const;
export type ScaleKey = keyof typeof scales;

/** Licensed (SIL OFL) font pairings loaded by the layout. Values are CSS font-family stacks. */
export const displayFonts = [
  { id: "cormorant-alexandria", label: "Cormorant Garamond + Alexandria", stack: "var(--f-cormorant), var(--f-alexandria), serif" },
  { id: "cormorant-plex", label: "Cormorant Garamond + IBM Plex Sans Arabic", stack: "var(--f-cormorant), var(--f-plex), serif" },
  { id: "bodoni-kufi", label: "Bodoni Moda + Noto Kufi Arabic", stack: "var(--f-bodoni), var(--f-kufi), serif" },
  { id: "cormorant-messiri", label: "Cormorant Garamond + El Messiri", stack: "var(--f-cormorant), var(--f-messiri), serif" },
  { id: "jost-alexandria", label: "Jost + Alexandria", stack: "var(--f-jost), var(--f-alexandria), sans-serif" },
] as const;
export const bodyFonts = [
  { id: "jost-plex", label: "Jost + IBM Plex Sans Arabic", stack: "var(--f-jost), var(--f-plex), sans-serif" },
  { id: "jost-notosans", label: "Jost + Noto Sans Arabic", stack: "var(--f-jost), var(--f-notosans), sans-serif" },
  { id: "jost-tajawal", label: "Jost + Tajawal", stack: "var(--f-jost), var(--f-tajawal), sans-serif" },
] as const;
