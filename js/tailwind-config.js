tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace']
      },
      colors: {
        brand: {
          50: 'var(--brand-50)',
          100: 'var(--brand-100)',
          200: 'var(--brand-200)',
          300: 'var(--brand-300)',
          400: 'var(--brand-400)',
          500: 'var(--brand-500)',
          600: 'var(--brand-600)',
          700: 'var(--brand-700)',
          800: 'var(--brand-800)',
          900: 'var(--brand-900)',
          950: 'var(--brand-950)'
        },
        surface: {
          50: 'var(--surface-50)',
          100: 'var(--surface-100)',
          200: 'var(--surface-200)',
          300: 'var(--surface-300)',
          400: 'var(--surface-400)',
          500: 'var(--surface-500)',
          600: 'var(--surface-600)',
          700: 'var(--surface-700)',
          800: 'var(--surface-800)',
          850: 'var(--surface-850)',
          900: 'var(--surface-900)',
          950: 'var(--surface-950)'
        },
        success: {
          400: 'var(--status-success)',
          500: 'var(--status-success)',
          600: 'var(--status-success-border)'
        },
        warn: {
          400: 'var(--status-warn)',
          500: 'var(--status-warn)',
          600: 'var(--status-warn-border)'
        },
        danger: {
          400: 'var(--status-danger)',
          500: 'var(--status-danger)',
          600: 'var(--status-danger-border)'
        },
        pipeline: {
          idle: 'var(--pipeline-idle)',
          active: 'var(--pipeline-active)',
          pending: 'var(--pipeline-pending)',
          success: 'var(--pipeline-success)',
          referral: 'var(--pipeline-referral)',
          closing: 'var(--pipeline-closing)'
        }
      }
    }
  }
};
