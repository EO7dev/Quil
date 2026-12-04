/** @type {import('tailwindcss').Config} */
// Tailwind is present in the stack but no utility classes are used — Quil chrome
// is styled exclusively with semantic CSS custom properties from src/ui/tokens.css
// (constitution §5.2 rule 4). The former shadcn HSL theme block referenced an
// undefined variable set (--background, --border, …) and was pruned by IMP-003;
// no chrome colour may bypass tokens.css.
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
