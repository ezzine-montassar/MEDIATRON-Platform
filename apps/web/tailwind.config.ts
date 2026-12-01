import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic tokens (CSS vars, flip light/dark in globals.css)
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        card: "hsl(var(--card) / <alpha-value>)",
        "card-foreground": "hsl(var(--card-foreground) / <alpha-value>)",
        border: "hsl(var(--border) / <alpha-value>)",
        muted: "hsl(var(--muted) / <alpha-value>)",
        "muted-foreground": "hsl(var(--muted-foreground) / <alpha-value>)",
        primary: "hsl(var(--primary) / <alpha-value>)",
        "primary-foreground": "hsl(var(--primary-foreground) / <alpha-value>)",
        secondary: "hsl(var(--secondary) / <alpha-value>)",
        "secondary-foreground": "hsl(var(--secondary-foreground) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",

        // Raw brand scales (used sparingly, mostly semantic tokens above win)
        brand: {
          50: "#f7ffe0",
          100: "#ecffb3",
          200: "#ddff80",
          300: "#d0ff54",
          400: "#c6ff18", // reference lime
          500: "#b3e60f",
          600: "#8fbf0a",
          700: "#6b9908",
          800: "#487a00", // reference hover olive
          900: "#367000",
          950: "#234a00",
        },
        signal: {
          50: "#eafdff",
          100: "#d0f9fc",
          200: "#a6f1f7",
          300: "#7ee9f0",
          400: "#62dfe6", // reference cyan
          500: "#3cc4cd",
          600: "#2a9ea6",
          700: "#237e84",
          800: "#1f666b",
          900: "#1c5459",
          950: "#0c2f32",
        },
        abyss: {
          50: "#eef1f5",
          100: "#d7dde6",
          200: "#aeb9c9",
          300: "#8393a8",
          400: "#5c6d84",
          500: "#3d4c62",
          600: "#28374c",
          700: "#182238",
          800: "#0f1729", // reference ink
          900: "#0a1220", // reference ink (exact)
          950: "#071323", // reference navy
        },
        mist: {
          50: "#f6f8f5", // reference paper
          100: "#edf1ed",
          200: "#dce4de", // reference line
          300: "#cbd5cd",
          400: "#b8c5ca",
          500: "#96a5aa",
          600: "#627078", // reference muted
          700: "#4d5a61",
          800: "#3a444a",
          900: "#282f33",
          950: "#181d20",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        "display-1": ["clamp(2.75rem, 6vw, 5.5rem)", { lineHeight: "1.02", letterSpacing: "-0.02em" }],
        "display-2": ["clamp(2.25rem, 4.5vw, 3.75rem)", { lineHeight: "1.05", letterSpacing: "-0.015em" }],
        "heading-1": ["clamp(1.875rem, 3vw, 2.75rem)", { lineHeight: "1.1", letterSpacing: "-0.01em" }],
        "heading-2": ["clamp(1.5rem, 2.2vw, 2rem)", { lineHeight: "1.2" }],
        "heading-3": ["clamp(1.25rem, 1.6vw, 1.5rem)", { lineHeight: "1.3" }],
        "body-lg": ["1.125rem", { lineHeight: "1.65" }],
        body: ["1rem", { lineHeight: "1.65" }],
        "body-sm": ["0.875rem", { lineHeight: "1.55" }],
        label: ["0.75rem", { lineHeight: "1.4", letterSpacing: "0.08em" }],
      },
      borderRadius: {
        sm: "calc(var(--radius) - 0.5rem)",
        md: "calc(var(--radius) - 0.25rem)",
        lg: "var(--radius)",
        xl: "calc(var(--radius) + 0.5rem)",
        "2xl": "calc(var(--radius) + 1rem)",
      },
      maxWidth: {
        // "content" is the narrow frame width — used only for the chrome
        // (navbar, footer) and any element that should stay aligned with them.
        content: "1280px",
        // "wide" is the default width for page content sections, so the site
        // reserves a smaller left/right margin than the header/footer.
        wide: "1800px",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "scroll-cue": {
          "0%, 100%": { transform: "translateY(0)", opacity: "1" },
          "50%": { transform: "translateY(6px)", opacity: "0.5" },
        },
      },
      animation: {
        marquee: "marquee 28s linear infinite",
        "scroll-cue": "scroll-cue 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
