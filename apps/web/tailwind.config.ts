import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: 'var(--brand-primary, #7655C9)',
          hover: 'var(--brand-strong, #6543B5)',
          soft: 'var(--brand-soft, #F0EBFA)',
          pale: 'var(--brand-pale, #F8F5FF)',
        },
        page: '#F7F6FA',
        card: '#FFFFFF',
        border: {
          DEFAULT: '#EAE7F0',
          soft: '#F0EDF5',
        },
        textPrimary: '#24212D',
        textMuted: '#777386',
        success: {
          DEFAULT: '#25855A',
          soft: '#EAF5EE',
        },
        warning: {
          DEFAULT: '#C88724',
          soft: '#FFF3E4',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      spacing: {
        'sidebar': '240px',
        'header': '72px',
      },
    },
  },
  plugins: [],
};

export default config;
