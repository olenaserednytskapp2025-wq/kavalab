/*
 * home.js — Головна сторінка: «Хіти тижня» та карусель відгуків (Swiper).
 * Дані завантажуються асинхронно з data/data.json.
 */
'use strict';

(() => {
  const { loadData, renderError, escapeHTML } = KavaLab;
  const popularList = document.getElementById('popular-list');
  const reviewsList = document.getElementById('reviews-list');

  function renderStars(rating) {
    const r = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return `<p class="text-amber-600 dark:text-amber-400" aria-label="Оцінка ${r} з 5">${'★'.repeat(r)}${'☆'.repeat(5 - r)}</p>`;
  }

  function renderReviews(reviews) {
    reviewsList.innerHTML = reviews.map((r) => `
      <li class="swiper-slide !h-auto">
        <figure class="card flex h-full flex-col gap-3 p-6">
          ${renderStars(r.rating)}
          <blockquote class="flex-1 leading-relaxed">«${escapeHTML(r.text)}»</blockquote>
          <figcaption class="text-sm font-semibold">${escapeHTML(r.name)}
            <span class="font-normal text-coffee-700 dark:text-coffee-300">· ${escapeHTML(r.role)}</span>
          </figcaption>
        </figure>
      </li>`).join('');

    // Swiper підключено через CDN; якщо CDN недоступний — відгуки лишаються звичайним списком.
    if (typeof window.Swiper !== 'function') {
      reviewsList.classList.add('grid', 'gap-4', 'md:grid-cols-2');
      return;
    }
    // eslint-disable-next-line no-new
    new window.Swiper('.reviews-swiper', {
      slidesPerView: 1,
      spaceBetween: 16,
      loop: true,
      autoplay: { delay: 6000, disableOnInteraction: true, pauseOnMouseEnter: true },
      keyboard: { enabled: true },
      a11y: {
        enabled: true,
        prevSlideMessage: 'Попередній відгук',
        nextSlideMessage: 'Наступний відгук',
        paginationBulletMessage: 'Перейти до відгуку {{index}}'
      },
      pagination: { el: '.swiper-pagination', clickable: true },
      breakpoints: { 640: { slidesPerView: 2 }, 1024: { slidesPerView: 3, spaceBetween: 24 } }
    });
  }

  let menu = [];
  MenuCard.bindAddButtons(popularList, () => menu);

  async function init() {
    popularList.setAttribute('aria-busy', 'true');
    try {
      const data = await loadData();
      menu = data.menu;
      const popular = data.menu.filter((m) => m.popular).slice(0, 6);
      popularList.innerHTML = popular.map(MenuCard.html).join('');
      renderReviews(Array.isArray(data.reviews) ? data.reviews : []);

      const statMenu = document.querySelector('[data-stat="menu"]');
      const statMilks = document.querySelector('[data-stat="milks"]');
      if (statMenu) statMenu.textContent = String(data.menu.length);
      if (statMilks && data.builder) statMilks.textContent = String(data.builder.milks.filter((m) => m.id !== 'none').length);
    } catch (err) {
      renderError(popularList, err.message, init);
      reviewsList.innerHTML = '';
    } finally {
      popularList.setAttribute('aria-busy', 'false');
    }
  }

  init();
})();
