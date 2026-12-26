import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/scene/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--bg-base)',
        surface: {
          DEFAULT: 'var(--bg-surface)',
          elevated: 'var(--bg-surface-elevated)',
          border: 'var(--border-hairline)',
          active: 'var(--border-active)',
        },
        ivory: {
          DEFAULT: 'var(--text-ivory)',
          muted: 'var(--text-muted)',
          dim: 'var(--text-dim)',
        },
        titanium: {
          DEFAULT: 'var(--accent-metal)',
          bright: 'var(--accent-metal-bright)',
        },
        // secondary text; replaces Tailwind's own stone scale, which the palette check bans
        stone: 'var(--text-muted)',
        carpaint: 'var(--car-paint-saturated)',
        scrim: 'var(--scrim)',
      },
      fontFamily: {
        serif: ['var(--font-instrument-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-inter)', '-apple-system', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
      keyframes: {
        fade: { from: { opacity: '0' } },
        rise: { from: { opacity: '0', transform: 'translateY(10px)' } },
        'from-left': { from: { transform: 'translateX(-100%)' } },
        'from-right': { from: { transform: 'translateX(100%)' } },
        'from-below': { from: { transform: 'translateY(100%)' } },
      },
      // One weighted, non-bouncing curve everywhere (soft-close)
      animation: {
        fade: 'fade 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        rise: 'rise 320ms cubic-bezier(0.22, 1, 0.36, 1)',
        'from-left': 'from-left 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        'from-right': 'from-right 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        'from-below': 'from-below 320ms cubic-bezier(0.22, 1, 0.36, 1)',
      },
      letterSpacing: {
        tighter: '-0.04em',
        tight: '-0.02em',
        widest: '0.14em',
      },
    },
  },
  plugins: [],
};

export default config;
