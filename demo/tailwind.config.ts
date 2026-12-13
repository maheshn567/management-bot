import type { Config } from "tailwindcss";

// Colours come from CSS variables in src/index.css (and an optional brand file in src/brand/).
const c = (name: string) => `hsl(var(--c-${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: c("paper"), ink: c("ink"), accent: c("accent"), muted: c("muted"),
        label: c("label"), surface: c("surface"), line: c("line"), "line-soft": c("line-soft"),
        track: c("track"), error: c("error"),
      },
      backgroundImage: { flame: "var(--gradient-button)" },
      boxShadow: { card: "var(--shadow-card)" },
    },
  },
} satisfies Config;
