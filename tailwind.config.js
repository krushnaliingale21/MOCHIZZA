/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './public/**/*.html',
    './public/js/**/*.js',
    './api/**/*.js',
    './lib/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        ivory: '#FAF7F2',
        parchment: '#F1EAE0',
        cream: '#F5EFE6',
        espresso: '#1B1714',
        umber: '#655A50',
        obsidian: '#110E0C',
        cocoa: '#1C1714',
        terracotta: {
          DEFAULT: '#C2410C',
          dark: '#9A3412',
          light: '#EA580C'
        },
        gold: {
          DEFAULT: '#C69749',
          light: '#DFB66A',
          dark: '#9E732E'
        },
        matcha: '#4A7C59',
        berry: '#B91C1C'
      },
      fontFamily: {
        display: ['"Fraunces"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif']
      },
      boxShadow: {
        soft: '0 10px 35px -12px rgba(27, 23, 20, 0.10)',
        elevated: '0 22px 55px -15px rgba(27, 23, 20, 0.22)',
        glow: '0 12px 30px -8px rgba(194, 65, 12, 0.42)'
      },
      borderRadius: {
        '4xl': '2rem'
      }
    }
  },
  plugins: []
};
