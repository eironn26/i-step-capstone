/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // PLMUN Brand Colors
        plmun: {
          green: '#0d2a14',
          'green-light': '#1a4a2e',
          'green-pale': '#f0f4f0',
          gold: '#c9a84c',
          'gold-dark': '#b8973b',
          'gold-light': '#e8d5a0',
        },
       primary: {
  50:  '#f0f4f0',
  100: '#d6e8d9',
  200: '#aed1b4',
  300: '#7db88a',
  400: '#4d9e61',
  500: '#2d7a45',
  600: '#1a4a2e',   // plmun green-light — pangunahing kulay
  700: '#0d2a14',   // plmun green — darker
  800: '#091f0f',
  900: '#050f07',
},
        accent: {
          50: '#fff7ed',
          500: '#f97316',
          600: '#ea580c',
        },
        success: { 500: '#22c55e', 600: '#16a34a' },
        warning: { 500: '#f59e0b', 600: '#d97706' },
        danger: { 500: '#ef4444', 600: '#dc2626' },
        surface: {
          light: '#ffffff',
          dark: '#0f172a',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Lexend', 'Plus Jakarta Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'bounce-gentle': 'bounceGentle 2s infinite',
        'pulse-slow': 'pulse 3s infinite',
        'shimmer': 'shimmer 2s infinite',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(20px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        slideInRight: { from: { opacity: 0, transform: 'translateX(20px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
        bounceGentle: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-5px)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
      },
      boxShadow: {
        'card': '0 1px 3px rgba(0,0,0,0.05), 0 4px 12px rgba(0,0,0,0.08)',
        'card-hover': '0 4px 12px rgba(0,0,0,0.1), 0 12px 30px rgba(0,0,0,0.12)',
        'glow-primary': '0 0 20px rgba(99,102,241,0.3)',
        'glow-gold': '0 0 20px rgba(201,168,76,0.3)',
      }
    },
  },
  plugins: [],
};