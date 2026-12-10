/*
 * menu.js — сторінка «Меню»: система фільтрації даних.
 * Фільтри: категорія, текстовий пошук, максимальна ціна, «лише веган»; сортування.
 * Стан фільтрів зберігається в URL (?cat=milk&q=лате), тож посиланням можна поділитися.
 */
'use strict';

(() => {
  const { loadData, renderError, escapeHTML } = KavaLab;

  const form = document.getElementById('filters');
  const chipsBox = document.getElementById('category-chips');
  const search = document.getElementById('search');
  const maxPrice = document.getElementById('max-price');
  const maxPriceOut = document.getElementById('max-price-out');
  const sortSelect = document.getElementById('sort');
  const vegan = document.getElementById('vegan');
  const list = document.getElementById('menu-list');
  const count = document.getElementById('results-count');

  let menu = [];
  const state = { category: 'all', query: '', maxPrice: 120, sort: 'popular', vegan: false };

  /** Нормалізація тексту для пошуку: нижній регістр, без зайвих пробілів, «’» = «'». */
  const normalize = (s) => String(s).toLowerCase().replace(/[’ʼ`]/g, "'").replace(/\s+/g, ' ').trim();

  const SORTERS = {
    popular: (a, b) => Number(b.popular) - Number(a.popular) || a.price - b.price,
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name, 'uk'),
    kcal: (a, b) => a.kcal - b.kcal
  };

  function filtered() {
    const q = normalize(state.query);
    return menu
      .filter((m) => state.category === 'all' || m.category === state.category)
      .filter((m) => m.price <= state.maxPrice)
      .filter((m) => !state.vegan || m.vegan)
      .filter((m) => !q || normalize(`${m.name} ${m.description} ${(m.tags || []).join(' ')}`).includes(q))
      .sort(SORTERS[state.sort] || SORTERS.popular);
  }

  function pluralPositions(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'позиція';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'позиції';
    return 'позицій';
  }

  function render() {
    const items = filtered();
    maxPriceOut.textContent = `${state.maxPrice} ₴`;
    count.textContent = `Знайдено: ${items.length} ${pluralPositions(items.length)}`;

    if (items.length === 0) {
      list.innerHTML = `
        <li class="card col-span-full p-8 text-center">
          <p class="text-lg font-semibold">Нічого не знайдено за запитом${state.query ? ` «${escapeHTML(state.query)}»` : ''}</p>
          <p class="mt-1 text-sm text-coffee-700 dark:text-coffee-300">Спробуйте змінити категорію, підняти ціну або скинути фільтри.</p>
        </li>`;
      return;
    }
    list.innerHTML = items.map(MenuCard.html).join('');
  }

  function syncChips() {
    chipsBox.querySelectorAll('[data-category]').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(chip.dataset.category === state.category));
    });
  }

  function writeUrl() {
    const params = new URLSearchParams();
    if (state.category !== 'all') params.set('cat', state.category);
    if (state.query) params.set('q', state.query);
    const qs = params.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  function readUrl(categories) {
    const params = new URLSearchParams(location.search);
    const cat = params.get('cat');
    if (cat && categories.some((c) => c.id === cat)) state.category = cat;
    const q = (params.get('q') || '').slice(0, 40);
    state.query = q;
    search.value = q;
  }

  function update() {
    syncChips();
    writeUrl();
    render();
  }

  /* ---------- Події ---------- */

  chipsBox.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-category]');
    if (!chip) return;
    state.category = chip.dataset.category;
    update();
  });

  let searchTimer;
  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = search.value.slice(0, 40);
      update();
    }, 200);
  });

  maxPrice.addEventListener('input', () => {
    state.maxPrice = Number(maxPrice.value);
    render();
  });

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value in SORTERS ? sortSelect.value : 'popular';
    render();
  });

  vegan.addEventListener('change', () => {
    state.vegan = vegan.checked;
    render();
  });

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('reset', () => {
    // reset спрацьовує до скидання значень полів, тож оновлюємо стан після нього
    setTimeout(() => {
      Object.assign(state, { category: 'all', query: '', maxPrice: Number(maxPrice.max), sort: 'popular', vegan: false });
      update();
    });
  });

  MenuCard.bindAddButtons(list, () => menu);

  /* ---------- Завантаження ---------- */

  async function init() {
    list.setAttribute('aria-busy', 'true');
    try {
      const data = await loadData();
      menu = data.menu;

      // Межі повзунка ціни — з реальних даних
      const top = Math.ceil(Math.max(...menu.map((m) => m.price)) / 5) * 5;
      maxPrice.max = String(top);
      maxPrice.value = String(top);
      state.maxPrice = top;

      chipsBox.insertAdjacentHTML('beforeend', (data.categories || []).map((c) =>
        `<button type="button" class="chip" data-category="${escapeHTML(c.id)}" aria-pressed="false">${escapeHTML(c.name)}</button>`).join(''));

      readUrl(data.categories || []);
      update();
    } catch (err) {
      count.textContent = '';
      renderError(list, err.message, init);
    } finally {
      list.setAttribute('aria-busy', 'false');
    }
  }

  init();
})();
