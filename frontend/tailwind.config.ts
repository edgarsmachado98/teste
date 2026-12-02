import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#FFF5F1',
          100: '#FFE8DE',
          200: '#FFD0BC',
          300: '#FFB08E',
          400: '#FF8A5C',
          500: '#E8613C',
          600: '#CC4B28',
          700: '#A83B1F',
          800: '#852F19',
          900: '#6B2614',
        },
        surface: {
          50: '#FDFBF7',
          100: '#F8F4EC',
          200: '#F0EAD6',
          300: '#E5DCC6',
          400: '#D4C9AE',
        },
        sidebar: {
          DEFAULT: '#FFFFFF',
          light: '#F8F9FA',
          accent: '#F9FAFB',
          border: '#E5E7EB',
        },
        success: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#2D9F7A',
          600: '#248C6B',
          700: '#1B6E54',
        },
        warning: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#E5A100',
          600: '#CA8A04',
        },
        danger: {
          50: '#FEF2F2',
          100: '#FEE2E2',
          500: '#D64045',
          600: '#BB2D32',
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        'warm': '0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.03)',
        'warm-md': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.03)',
        'warm-lg': '0 10px 15px -3px rgba(0, 0, 0, 0.06), 0 4px 6px -4px rgba(0, 0, 0, 0.03)',
        'warm-xl': '0 20px 25px -5px rgba(0, 0, 0, 0.07), 0 8px 10px -6px rgba(0, 0, 0, 0.03)',
        'glow': '0 0 20px rgba(232, 97, 60, 0.15)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'count-up': 'countUp 0.6s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(10px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        countUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
