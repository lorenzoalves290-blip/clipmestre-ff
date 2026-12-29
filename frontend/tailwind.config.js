/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#06060b',
        surface: '#0d0d16',
        panel: '#131322',
        electric: '#00d4ff',
        violet: '#7c3aed',
      },
    },
  },
  plugins: [],
};