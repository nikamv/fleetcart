/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#0d1322',
        brand: { 50: '#eff6ff', 100: '#dbeafe', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8' },
        slate: {
          50: '#060913', 100: '#131b2e', 200: '#1f2b45', 300: '#2c3d61', 400: '#6b7fa6',
          500: '#94a6c8', 600: '#b3c1dc', 700: '#d3dced', 800: '#edf1f8', 900: '#f8fafc',
        },
      },
    },
  },
  plugins: [],
};
