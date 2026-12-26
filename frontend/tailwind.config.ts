import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'negro-carbon': '#2E2C29',      // Carbón del logo: texto principal, headers, footer
        'crema-base': '#F5E6D0',         // Crema del logo: fondo principal
        'blanco-puro': '#FFFFFF',        // Cards, secciones de contraste
        'gris-suave': '#5E5446',         // Textos secundarios (marrón grisáceo de la marca)
        'gris-borde': '#E3CFAE',         // Bordes finos (crema más oscuro)
        'acento-amarillo': 'rgb(var(--acento, 221 195 158) / <alpha-value>)',    // Banner de promo 25% OFF
        // Grises "stone": el panel los cambia por la paleta de marca (ver .panel-ej en globals.css)
        stone: {
          50: 'rgb(var(--stone-50, 250 250 249) / <alpha-value>)',
          100: 'rgb(var(--stone-100, 245 245 244) / <alpha-value>)',
          200: 'rgb(var(--stone-200, 231 229 228) / <alpha-value>)',
          300: 'rgb(var(--stone-300, 214 211 209) / <alpha-value>)',
          400: 'rgb(var(--stone-400, 168 162 158) / <alpha-value>)',
          500: 'rgb(var(--stone-500, 120 113 108) / <alpha-value>)',
          600: 'rgb(var(--stone-600, 87 83 78) / <alpha-value>)',
          700: 'rgb(var(--stone-700, 68 64 60) / <alpha-value>)',
          800: 'rgb(var(--stone-800, 41 37 36) / <alpha-value>)',
          900: 'rgb(var(--stone-900, 28 25 23) / <alpha-value>)',
          950: 'rgb(var(--stone-950, 12 10 9) / <alpha-value>)',
        },
        // EJ Casa: paleta propia, oscura y con acento verde azulado. A propósito NO se parece al admin de EJ.
        casa: {
          fondo: '#0E1B1A',
          panel: '#142625',
          'panel-2': '#1B3231',
          borde: '#244340',
          texto: '#E7F1EF',
          suave: '#8FAAA6',
          acento: '#2DD4BF',
          'acento-fuerte': '#14B8A6',
          alerta: '#F59E0B',
          error: '#F87171',
        },
      },
      fontFamily: {
        playfair: ['var(--font-playfair)', 'serif'],
        manrope: ['var(--font-manrope)', 'sans-serif'],
      },
      letterSpacing: {
        cta: '0.05em',
      },
    },
  },
  plugins: [],
};

export default config;
