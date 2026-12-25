/** @type {import('tailwindcss').Config} */
// Black theme: the `slate` scale is remapped to a dark palette, so existing slate-* classes render dark.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#110c0c',
        brand: { 50: '#fef2f2', 100: '#fee2e2', 500: '#ef4444', 600: '#dc2626', 700: '#b91c1c' },
        slate: {
          50: '#070606', 100: '#1a1212', 200: '#2d1c1c', 300: '#3f2727', 400: '#7f7171',
          500: '#a89999', 600: '#c2b6b6', 700: '#ded6d6', 800: '#f2eded', 900: '#fafafa',
        },
      },
    },
  },
  plugins: [],
};