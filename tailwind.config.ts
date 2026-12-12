import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // One type scale, a step smaller on phones: the sizes live in globals.css.
      fontSize: {
        'xs': ['var(--text-xs)', { lineHeight: 'var(--lh-xs)' }],
        'sm': ['var(--text-sm)', { lineHeight: 'var(--lh-sm)' }],
        'base': ['var(--text-base)', { lineHeight: 'var(--lh-base)' }],
        'lg': ['var(--text-lg)', { lineHeight: 'var(--lh-lg)' }],
        'xl': ['var(--text-xl)', { lineHeight: 'var(--lh-xl)' }],
        '2xl': ['var(--text-2xl)', { lineHeight: 'var(--lh-2xl)' }],
        '3xl': ['var(--text-3xl)', { lineHeight: 'var(--lh-3xl)' }],
        '4xl': ['var(--text-4xl)', { lineHeight: 'var(--lh-4xl)' }],
        '5xl': ['var(--text-5xl)', { lineHeight: 'var(--lh-5xl)' }],
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      colors: {
        background: 'rgb(var(--background) / <alpha-value>)',
        foreground: 'rgb(var(--foreground) / <alpha-value>)',
        card: {
          DEFAULT: 'rgb(var(--card) / <alpha-value>)',
          foreground: 'rgb(var(--card-foreground) / <alpha-value>)',
        },
        popover: {
          DEFAULT: 'rgb(var(--popover) / <alpha-value>)',
          foreground: 'rgb(var(--popover-foreground) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'rgb(var(--muted) / <alpha-value>)',
          foreground: 'rgb(var(--muted-foreground) / <alpha-value>)',
        },
        border: 'rgb(var(--border) / <alpha-value>)',
        input: 'rgb(var(--input) / <alpha-value>)',
        ring: 'rgb(var(--ring) / <alpha-value>)',
        brand: {
          DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
          foreground: 'rgb(var(--brand-foreground) / <alpha-value>)',
        },
        positive: 'rgb(var(--positive) / <alpha-value>)',
        negative: 'rgb(var(--negative) / <alpha-value>)',
      },
      keyframes: {
        'slide-in-from-right': {
          '0%': { transform: 'translateX(100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        'slide-out-to-right': {
          '0%': { transform: 'translateX(0)', opacity: '1' },
          '100%': { transform: 'translateX(100%)', opacity: '0' },
        },
      },
      animation: {
        'slide-in-from-right': 'slide-in-from-right 0.5s ease-out',
        'slide-out-to-right': 'slide-out-to-right 0.5s ease-in',
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
