/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Tons escuros táticos (preto/grafite da logo DCE PRISM)
        navy: {
          950: '#070709',
          900: '#0d0e11',
          800: '#141519',
          700: '#1d1f25',
          600: '#272a33',
        },
        graphite: {
          900: '#0f1013',
          800: '#16181d',
          700: '#242730',
          600: '#363a45',
          500: '#525866',
        },
        // Tons prata metálico / aço escovado (destaque da logo DCE PRISM)
        gold: {
          600: '#8a909e',
          500: '#c4c9d4',
          400: '#e2e5ec',
          300: '#f1f3f7',
          200: '#ffffff',
        },
      },
      fontFamily: {
        display: ['Oswald', 'Saira Condensed', 'system-ui', 'sans-serif'],
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.05) inset, 0 10px 30px -12px rgba(0,0,0,0.85)',
        gold: '0 0 0 1px rgba(226,229,236,0.38), 0 8px 24px -10px rgba(226,229,236,0.32)',
      },
      backgroundImage: {
        'grid-tactical':
          'linear-gradient(rgba(226,229,236,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(226,229,236,0.05) 1px, transparent 1px)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pulse-alert': {
          '0%,100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s ease-out both',
        'fade-in': 'fade-in 0.4s ease-out both',
        'pulse-alert': 'pulse-alert 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
