/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8FAF8',
        surface: '#FFFFFF',
        subtle: '#F1F5F1',
        edge: '#E2E8E2',
        ink: '#111827',
        muted: '#4B5563',
        harvest: {
          DEFAULT: '#166534',
          hover: '#14532D',
          soft: '#DCFCE7',
          ink: '#E5F5EA',
        },
        accent: {
          DEFAULT: '#D97706',
          soft: '#FEF3C7',
        },
        status: {
          success: '#059669',
          'success-soft': '#D1FAE5',
          danger: '#DC2626',
          'danger-soft': '#FEE2E2',
          info: '#2563EB',
          'info-soft': '#DBEAFE',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(17, 24, 39, 0.05), 0 8px 24px -12px rgba(22, 101, 52, 0.08)',
      },
    },
  },
  plugins: [],
};
