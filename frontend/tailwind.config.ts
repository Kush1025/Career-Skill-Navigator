// Tailwind configuration: tells Tailwind which files to scan for class names
// (so unused CSS is purged from the production bundle) and extends the theme.

import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";

const config: Config = {
  // WHY: Tailwind generates CSS only for classes it finds in these files.
  // A component outside these globs would render unstyled in production.
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // WHY: Maps Tailwind's font-sans / font-mono utilities to the CSS
      // variables next/font sets in layout.tsx, with system fonts as fallback.
      // ALTERNATIVE: applying geistSans.className directly on <body> — works,
      // but then Tailwind's font utilities wouldn't know about Geist.
      fontFamily: {
        sans: ["var(--font-geist-sans)", ...defaultTheme.fontFamily.sans],
        mono: ["var(--font-geist-mono)", ...defaultTheme.fontFamily.mono],
      },
    },
  },
  plugins: [],
};
export default config;
