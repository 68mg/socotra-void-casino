/** @type {import('tailwindcss').Config} */
export default {
  content: { relative: true, files: ['./index.html', './src/**/*.{ts,tsx}'] },
  theme: {
    extend: {
      colors: {
        // Socotra Void palette
        bg: '#05030B',
        panel: '#0D0A18',
        panel2: '#151024',
        void: '#B57BFF', // primary accent
        voiddeep: '#6D28D9',
        rift: '#3EE6D2', // End-portal teal
        // Gold is kept only for the in-game currency and gold items
        gold: '#F5C84B',
        darkgold: '#B8860B',
        emerald: '#2EE6A8',
        muted: '#A49CB8',
      },
      fontFamily: {
        pixel: ['"Press Start 2P"', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        void: '0 0 22px rgba(181,123,255,.38)',
        gold: '0 0 18px rgba(245,200,75,.35)',
        emerald: '0 0 18px rgba(46,230,168,.35)',
      },
    },
  },
  plugins: [],
};
