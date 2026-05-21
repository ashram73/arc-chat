/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        sidebar: '#171717',
        chatbg: '#212121',
        userbubble: '#2f2f2f',
        border: '#2a2a2a',
        text: '#ececec',
        muted: '#9b9b9b',
        accent: '#10a37f',
      },
      fontFamily: {
        sans: ['"Söhne"', '"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
