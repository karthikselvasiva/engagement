/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        champagne: {
          50: '#FDFBF7',
          100: '#FAF3E3',
          200: '#F3E3BD',
          300: '#E8CC8C',
          400: '#D9B05B',
          500: '#C9983B',
          600: '#A97A28',
        },
        ivory: {
          50: '#FFFDF9',
          100: '#FDF8F0',
          200: '#F7EDE0',
        },
        blush: {
          100: '#FCECEF',
          200: '#F7D7DD',
          300: '#EEBAC5',
          400: '#DF95A5',
        },
        rosegold: {
          200: '#F0D4D0',
          300: '#DFAFA9',
          400: '#CA8B84',
          500: '#B56E68',
          600: '#92524C',
        },
        velvet: {
          800: '#2A1820',
          900: '#1D0F15',
          950: '#12080C',
        },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        script: ['"Great Vibes"', '"Alex Brush"', 'cursive'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
