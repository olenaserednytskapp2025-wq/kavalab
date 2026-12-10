/* Конфігурація Tailwind CSS (Play CDN). Підключається одразу після скрипта CDN. */
tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        coffee: {
          50: '#faf6f1',
          100: '#f3e9dc',
          200: '#e6d0b6',
          300: '#d3b08a',
          400: '#bd8c5e',
          500: '#a2703f',
          600: '#865832',
          700: '#6b432a',
          800: '#4f3223',
          900: '#37241a',
          950: '#1d140f'
        },
        cream: '#fffaf3',
        mint: {
          500: '#2f8f7b',
          600: '#23705f',
          700: '#1b5a4c'
        }
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'system-ui', '-apple-system', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif']
      },
      maxWidth: { content: '72rem' }
    }
  }
};
