/** @type {import('tailwindcss').Config} */
// Black theme: the `slate` scale is remapped to a dark palette, so existing slate-* classes render dark.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#121212',
        brand: { 50: '#ecfdf5', 100: '#d1fae5', 500: '#10b981', 600: '#059669', 700: '#047857' },
        slate: {
          50: '#0a0a0a', 100: '#1c1c1c', 200: '#2a2a2a', 300: '#3a3a3a', 400: '#737373',
          500: '#a3a3a3', 600: '#b5b5b5', 700: '#d4d4d4', 800: '#ededed', 900: '#fafafa',
        },
      },
    },
  },
  plugins: [],
};