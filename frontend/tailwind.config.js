/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        prose: ["IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        rule: "var(--rule)",
        line: "var(--rule)",
        ink: "var(--text)",
        muted: "var(--muted)",
        "muted-text": "var(--muted-text)",
        accent: "var(--accent)",
        label: {
          stated: "var(--label-stated)",
          assumed: "var(--label-assumed)",
          suggested: "var(--label-suggested)",
          unknown: "var(--label-unknown)",
        },
        severity: {
          low: "var(--sev-low)",
          medium: "var(--sev-medium)",
          high: "var(--sev-high)",
        },
      },
      borderRadius: {
        console: "2px",
      },
    },
  },
  plugins: [],
};
