/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Channel vars (see styles/globals.css) so a subtree — the chat — can
        // re-skin every shield-* utility, opacity modifiers included.
        shield: {
          void: 'rgb(var(--sh-void) / <alpha-value>)',
          deep: 'rgb(var(--sh-deep) / <alpha-value>)',
          canvas: 'rgb(var(--sh-canvas) / <alpha-value>)',
          surface: 'rgb(var(--sh-surface) / <alpha-value>)',
          layer: 'rgb(var(--sh-layer) / <alpha-value>)',
          tier: 'rgb(var(--sh-tier) / <alpha-value>)',
          mist: 'rgb(var(--sh-mist) / <alpha-value>)',
          panel: 'rgb(var(--sh-panel) / <alpha-value>)',
          elevated: 'rgb(var(--sh-elevated) / <alpha-value>)',
          edge: 'rgb(var(--sh-edge) / <alpha-value>)',
          'edge-strong': 'rgb(var(--sh-edge-strong) / <alpha-value>)',
          muted: 'rgb(var(--sh-muted) / <alpha-value>)',
          fg: 'rgb(var(--sh-fg) / <alpha-value>)',
          brand: 'rgb(var(--sh-brand) / <alpha-value>)',
          'brand-dim': 'rgb(var(--sh-brand-dim) / <alpha-value>)',
          accent: 'rgb(var(--sh-accent) / <alpha-value>)',
          'accent-dim': 'rgb(var(--sh-accent-dim) / <alpha-value>)',
          'on-brand': 'rgb(var(--sh-on-brand) / <alpha-value>)',
          danger: 'rgb(var(--sh-danger) / <alpha-value>)',
          success: 'rgb(var(--sh-success) / <alpha-value>)',
          warning: 'rgb(var(--sh-warning) / <alpha-value>)',
        },
        'shield-black': '#000000',
        'shield-white': '#FFFFFF',
        'shield-gray': '#1a1a1a',
        'shield-light-gray': '#2a2a2a',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        scripture: ['Literata', 'Georgia', 'Cambria', 'serif'],
        serif: ['Literata', 'Georgia', 'Cambria', 'serif'],
      },
      backgroundImage: {
        'shield-radial':
          'radial-gradient(ellipse 120% 80% at 50% -30%, rgb(var(--sh-brand) / 0.22) 0%, transparent 55%)',
        'shield-radial-soft':
          'radial-gradient(ellipse 90% 60% at 80% 20%, rgb(var(--sh-brand) / 0.12) 0%, transparent 50%)',
        'shield-mesh':
          'radial-gradient(at 40% 20%, rgb(var(--sh-brand) / 0.08) 0px, transparent 50%), radial-gradient(at 80% 0%, rgb(var(--sh-accent) / 0.06) 0px, transparent 45%), radial-gradient(at 0% 50%, rgb(var(--sh-brand) / 0.05) 0px, transparent 40%)',
        'gradient-shield-brand':
          'linear-gradient(135deg, rgb(var(--sh-brand)) 0%, rgb(var(--sh-brand-dim)) 100%)',
        'gradient-shield-hero':
          'linear-gradient(165deg, rgb(var(--sh-deep)) 0%, rgb(var(--sh-canvas)) 100%)',
        'gradient-shield-footer':
          'linear-gradient(to top, rgb(var(--sh-deep)) 0%, rgb(var(--sh-canvas)) 100%)',
      },
      boxShadow: {
        'shield-glow': '0 0 60px -12px rgb(var(--sh-brand) / 0.35)',
        'shield-glow-sm': '0 0 32px -8px rgb(var(--sh-brand) / 0.28)',
        'shield-card':
          '0 1px 2px rgba(0, 0, 0, 0.04), 0 12px 32px -18px rgba(0, 0, 0, 0.22)',
        'shield-inset': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06)',
      },
      animation: {
        'shield-float': 'shield-float 14s ease-in-out infinite',
      },
      keyframes: {
        'shield-float': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(1%, -1%) scale(1.02)' },
        },
      },
    },
  },
  plugins: [],
}
