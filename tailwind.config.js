/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 50: '#eef2fb', 100: '#d9e1f5', 700: '#1c2f63', 800: '#152452', 900: '#0d1838' },
        electric: { 50: '#ecf3ff', 100: '#d6e6ff', 500: '#2f6bff', 600: '#1f55e6', 700: '#1a45bb' },
        violet: { 50: '#f4f0ff', 100: '#e9e1ff', 500: '#7c4dff', 600: '#6a3bea', 700: '#5528c9' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(13,24,56,.06), 0 4px 16px rgba(13,24,56,.05)' },
    },
  },
  plugins: [],
};
