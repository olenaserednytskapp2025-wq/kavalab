/*
 * Конфігурація для production-збірки Tailwind CLI.
 * Єдине джерело налаштувань теми — assets/js/tw-config.js (його ж використовує CDN у режимі розробки),
 * тому тут ми просто виконуємо той файл і додаємо шляхи для пошуку класів.
 */
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, 'assets/js/tw-config.js'), 'utf8');
const tailwind = {};
new Function('tailwind', src)(tailwind);

module.exports = {
  ...tailwind.config,
  content: ['./*.html', './assets/js/**/*.js']
};
