/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['Figtree', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: { DEFAULT: '#172033', soft: '#475268', mute: '#6B7589' },
        paper: '#F5F6F8',
        line: '#E2E5EB',
        brand: { 50: '#EEF2FF', 100: '#DCE4FF', 500: '#2F55E0', 600: '#2441C0', 700: '#1C3399' },
        ok: { 50: '#E6F6EF', 500: '#12A072', 700: '#0B7552' },
        warn: { 50: '#FEF3DC', 500: '#E59A0B', 700: '#8A5900' },
        bad: { 50: '#FCE8E9', 500: '#D64550', 700: '#A12631' },
      },
      boxShadow: { pop: '0 12px 32px -12px rgba(23,32,51,.28)' },
    },
  },
  plugins: [],
};
