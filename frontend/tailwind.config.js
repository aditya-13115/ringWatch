/** @type {import('tailwindcss').Config} */

// Casefile design system. Every colour is an HSL triplet in src/index.css
// (light on :root, darkroom on .dark), so opacity modifiers such as
// `bg-card/60` work and both themes switch from one place.
const token = (name) => `hsl(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",

  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],

  theme: {
    extend: {
      colors: {
        border: token("border"),
        background: token("background"),
        foreground: token("foreground"),
        muted: token("muted"),
        "muted-foreground": token("muted-foreground"),
        card: token("card"),
        "card-foreground": token("card-foreground"),
        primary: token("primary"),
        "primary-foreground": token("primary-foreground"),
        accent: token("accent"),
        "accent-foreground": token("accent-foreground"),
        destructive: token("destructive"),
        ring: token("ring"),
        tag: token("tag"),
        "tag-foreground": token("tag-foreground"),
        ok: token("ok"),
        tier: {
          critical: token("tier-critical"),
          high: token("tier-high"),
          medium: token("tier-medium"),
          low: token("tier-low"),
        },
      },

      fontFamily: {
        sans: ["Archivo", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Archivo", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },

      // One small scale replaces the ad-hoc 9/10/11 px sizes.
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },

      // Paper and index cards: tight corners.
      borderRadius: {
        "2xl": "8px",
        xl: "6px",
        lg: "4px",
        md: "3px",
        sm: "2px",
      },

      boxShadow: {
        sm: "var(--shadow-paper)",
        DEFAULT: "var(--shadow-paper)",
        md: "var(--shadow-paper)",
        lg: "var(--shadow-lift)",
        xl: "var(--shadow-lift)",
        "2xl": "var(--shadow-lift)",
      },

      transitionTimingFunction: {
        out: "cubic-bezier(0.2, 0.7, 0.2, 1)",
        settle: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    },
  },

  plugins: [],
};
