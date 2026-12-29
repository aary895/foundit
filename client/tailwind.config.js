/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0F2537',
          light: '#193954',
          dark: '#091824',
        },
        teal: {
          DEFAULT: '#0D9488',
          hover: '#0F766E',
          soft: '#CCFBF1',
        },
        coral: {
          DEFAULT: '#EA580C',
          hover: '#C2410C',
          soft: '#FFEDD5',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px rgba(15, 37, 55, 0.06)',
        card: '0 2px 12px rgba(15, 37, 55, 0.05)',
      },
    },
  },
  plugins: [],
};
