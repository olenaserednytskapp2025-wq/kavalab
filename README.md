# ☕ КаваLab — кав'ярня з конструктором напоїв

Навчальний вебпроєкт (MVP) за темою №11 «Кав'ярня «КаваLab»» самостійної роботи з дисципліни
«Технології веброзробки та дизайну». Кав'ярня, адреса й контакти вигадані.

**Сайт:** https://kavalab-lviv.netlify.app  
**Код:** https://github.com/olenaserednytskapp2025-wq/kavalab  
**Звіт:** [docs/REPORT.md](docs/REPORT.md)

## Можливості

- **Конструктор напою** (головний віджет): 8 основ, 3 розміри, гарячий/з льодом, 6 варіантів молока,
  до 3 сиропів, топінги, додаткові шоти, кількість, підпис на стаканчику. Ціна, об'єм і калорійність
  перераховуються миттєво, неможливі поєднання вимикаються з поясненням.
- **Замовлення**: кошик у `localStorage` (спільний для всіх сторінок і вкладок), зміна кількості,
  промокоди (`LAB10`, `FIRSTCUP`), демонстраційне оформлення з перевіркою часу самовивозу.
- **Меню з фільтрами**: категорія, пошук, максимальна ціна, «лише веган», сортування; стан у URL.
- **Форма зворотного зв'язку**: валідація регулярними виразами (ім'я, e-mail, телефон), маска телефону
  `+38 (0XX) XXX-XX-XX`, лічильник символів, honeypot від ботів, надсилання через Netlify Forms.
- **Темна/світла тема** (`dark:` утиліти Tailwind) зі збереженням вибору в `localStorage`.
- **Дані в `data/data.json`**, завантаження через `fetch` + `async/await`, повідомлення про помилку з кнопкою повтору.
- **Карусель відгуків** — бібліотека Swiper через CDN.
- **SEO**: мета-описи, Open Graph і Twitter Card, `sitemap.xml`, `robots.txt`, канонічні URL.
- **Аналітика**: Google Analytics 4 вмикається, щойно в `<meta name="ga-id">` вписати ID виду `G-XXXXXXX`.

## Технології

HTML5 · Tailwind CSS 3.4 · JavaScript (ES2020, без фреймворків) · Swiper 11 (CDN) ·
Node.js (лише для збірки й тестів у CI) · GitHub Actions · Netlify.

## Структура

```
index.html, menu.html, constructor.html, about.html, contacts.html, 404.html
assets/css/styles.css        компонентні класи (кнопки, поля, картки)
assets/js/tw-config.js       тема Tailwind (кольори coffee/mint, darkMode: 'class')
assets/js/common.js          тема, меню, fetch data.json, кошик, toast, аналітика
assets/js/validation.js      регулярні вирази, маска телефону, показ помилок
assets/js/menu-card.js       картка позиції меню
assets/js/home.js | menu.js | constructor.js | contacts.js — логіка сторінок
assets/img/                  SVG-ілюстрації та og-image.png
data/data.json               меню, параметри конструктора, промокоди, відгуки
scripts/build.mjs            production-збірка в dist/ (Tailwind CLI замість CDN)
tests/                       модульні тести (node --test)
.github/workflows/ci-cd.yml  тести → збірка → Lighthouse → деплой на Netlify
```

## Локальний запуск

Сайт завантажує `data.json` через `fetch`, тому відкривайте його через локальний сервер, а не подвійним кліком по файлу.

- Без додаткових програм (Windows): подвійний клік по `start.bat` — сервер знайде вільний порт (від 5500) і сам відкриє браузер. Не закривайте чорне вікно, поки переглядаєте сайт.
- Або з Node.js: `npx serve .`
- Або розширення **Live Server** у VS Code.

Production-збірка й тести (потрібен Node.js 20+):

```bash
npm install
npm test
npm run build      # результат у dist/
```

## Деплой (Netlify + GitHub Actions)

1. Створіть репозиторій на GitHub і завантажте код у гілку `main`.
2. На [netlify.com](https://app.netlify.com) створіть сайт (*Add new site → Deploy manually* або *Import from Git*)
   і задайте назву субдомену (*Site configuration → Change site name*), наприклад `kavalab-<прізвище>`.
3. У GitHub: *Settings → Secrets and variables → Actions* додайте `NETLIFY_AUTH_TOKEN` і `NETLIFY_SITE_ID`.
4. Кожен `git push` у `main` запускає тести, збірку, аудит Lighthouse і деплой.
5. Замініть `kavalab-lviv.netlify.app` на свою адресу в `<head>` сторінок, `robots.txt` і `sitemap.xml`.
6. У Netlify увімкніть *Forms → Enable form detection*, щоб приходили повідомлення з форми контактів.

## Ліцензія та джерела

Код і SVG-ілюстрації створено для навчального проєкту. Swiper — MIT, Tailwind CSS — MIT.
Карта — © учасники OpenStreetMap.
