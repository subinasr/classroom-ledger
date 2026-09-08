import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'media',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        'ink-soft': 'rgb(var(--color-ink-soft) / <alpha-value>)',
        paper: 'rgb(var(--color-paper) / <alpha-value>)',
        'paper-raised': 'rgb(var(--color-paper-raised) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        accent: 'rgb(var(--color-accent) / <alpha-value>)',
        'accent-soft': 'rgb(var(--color-accent-soft) / <alpha-value>)',
        siren: 'rgb(var(--color-siren) / <alpha-value>)',
        'siren-soft': 'rgb(var(--color-siren-soft) / <alpha-value>)',
        verified: 'rgb(var(--color-verified) / <alpha-value>)',
        'verified-soft': 'rgb(var(--color-verified-soft) / <alpha-value>)',
      },
      fontFamily: {
        display: ['var(--font-archivo)', 'sans-serif'],
        sans: ['var(--font-public-sans)', 'sans-serif'],
        mono: ['var(--font-plex-mono)', 'monospace'],
      },
    },
  },
  plugins: [],
}

export default config
