import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'IBM Plex Mono'", "monospace"],
        sans: ["'IBM Plex Sans'", "sans-serif"],
      },
      colors: {
        ink: "#0a0a0a",
        paper: "#f5f0e8",
        signal: "#00ff88",
        warn: "#ff4444",
        muted: "#666666",
        border: "#2a2a2a",
      },
      keyframes: {
        pulse_ring: {
          "0%, 100%": { transform: "scale(1)", opacity: "0.6" },
          "50%": { transform: "scale(1.15)", opacity: "0.2" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
        fade_in: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        pulse_ring: "pulse_ring 2s ease-in-out infinite",
        blink: "blink 1s step-end infinite",
        fade_in: "fade_in 0.4s ease forwards",
      },
    },
  },
  plugins: [],
};
export default config;
