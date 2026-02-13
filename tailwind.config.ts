import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // LPQ Coral 2.0 Palette
        background: '#F7F7F9',
        accent: '#FF5A5F',
        surface: '#FFFFFF',
        primary: '#111111',
        secondary: '#555555',
        border: '#E5E5E5',
        // Status Colors
        success: '#22C55E',
        warning: '#F59E0B',
        error: '#EF4444',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        'h1': ['22px', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.022em' }],
        'body': ['17px', { lineHeight: '1.4', fontWeight: '400' }],
        'caption': ['13px', { lineHeight: '1.3', fontWeight: '400' }],
      },
      borderRadius: {
        'standard': '12px',
        'large': '16px',
        'card': '16px',
      },
      boxShadow: {
        'card': '0 1px 3px rgba(0, 0, 0, 0.04)',
        'elevated': '0 4px 16px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04)',
      },
    },
  },
  plugins: [],
}

export default config

