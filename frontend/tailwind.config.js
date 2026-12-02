/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#C82471',
          hover: '#9B1B56',
          soft: '#DB5F84',
        },
        peach: {
          DEFAULT: '#FED7B8',
          light: '#FFF3EB',
        },
        roseSoft: '#D09192',
        appBg: '#FFF9F6',
        wine: '#4A1F2A',
        muted: '#8A606E',
        line: '#F4D3C6',
        success: {
          DEFAULT: '#2E7D52',
          bg: '#E2F5E9',
        },
        danger: {
          DEFAULT: '#C0392B',
          bg: '#FDEDEC',
        },
        warning: {
          DEFAULT: '#B87333',
          bg: '#FFF1E0',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'grad-base': 'linear-gradient(135deg, #DB5F84 0%, #FED7B8 100%)',
        'grad-accent': 'linear-gradient(135deg, #D09192 0%, #C82471 100%)',
        'grad-accent-hover': 'linear-gradient(135deg, #C82471 0%, #9B1B56 100%)',
      },
    },
  },
  plugins: [],
}
