import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        nt: {
          bg: '#09090B',
          sidebar: '#111113',
          surface: '#18181B',
          'surface-2': '#1F1F23',
          hover: '#27272A',
          border: '#27272A',
          'border-hover': '#3F3F46',
          text: '#FAFAFA',
          'text-secondary': '#A1A1AA',
          'text-muted': '#71717A',
          'btn-primary': '#F4F4F5',
          'btn-text': '#09090B',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        body: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: [
          'var(--font-mono)',
          'ui-monospace',
          'SFMono-Regular',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
