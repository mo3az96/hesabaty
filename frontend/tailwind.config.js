import animate from 'tailwindcss-animate';

const color = (name) => `hsl(var(--${name}))`;
const pair = (name) => ({ DEFAULT: color(name), foreground: color(`${name}-foreground`) });

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Cairo', 'Tahoma', 'sans-serif'] },
      borderRadius: { xl: '1.125rem', lg: '0.875rem', md: '0.625rem' },
      colors: {
        background: color('background'),
        foreground: color('foreground'),
        border: color('border'),
        input: color('input'),
        ring: color('ring'),
        'chart-1': color('chart-1'),
        'chart-2': color('chart-2'),
        income: color('income'),
        expense: color('expense'),
        warning: color('warning'),
        card: pair('card'),
        primary: pair('primary'),
        muted: pair('muted'),
        accent: pair('accent'),
        destructive: pair('destructive'),
      },
    },
  },
  plugins: [animate],
};
