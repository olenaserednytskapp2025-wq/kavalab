/*
 * menu-card.js — спільний рендеринг картки позиції меню (Головна та Меню)
 * і делегований обробник кнопки «До замовлення».
 */
'use strict';

const MenuCard = (() => {
  const { escapeHTML, formatPrice } = KavaLab;

  const CATEGORY_ICON = {
    espresso: 'assets/img/cat-espresso.svg',
    milk: 'assets/img/cat-milk.svg',
    cold: 'assets/img/cat-cold.svg',
    tea: 'assets/img/cat-tea.svg',
    dessert: 'assets/img/cat-dessert.svg'
  };

  /** HTML однієї картки. Усі дані з JSON екрануються. */
  function html(item) {
    const icon = CATEGORY_ICON[item.category] || CATEGORY_ICON.espresso;
    const tags = (item.tags || [])
      .map((t) => `<li class="rounded-full bg-coffee-100 px-2.5 py-0.5 text-xs font-medium text-coffee-800 dark:bg-coffee-800 dark:text-coffee-100">${escapeHTML(t)}</li>`)
      .join('');
    const vegan = item.vegan
      ? '<li class="rounded-full bg-mint-600/10 px-2.5 py-0.5 text-xs font-medium text-mint-700 dark:bg-mint-500/20 dark:text-[#8fe0cc]">веган</li>'
      : '';

    return `
      <li class="card flex flex-col overflow-hidden">
        <div class="flex items-center justify-center bg-gradient-to-br from-coffee-100 to-coffee-50 py-6 dark:from-coffee-800 dark:to-coffee-900">
          <img src="${icon}" alt="" width="96" height="96" loading="lazy">
        </div>
        <div class="flex flex-1 flex-col gap-2 p-5">
          <div class="flex items-start justify-between gap-3">
            <h3 class="text-lg font-bold leading-snug">${escapeHTML(item.name)}</h3>
            <p class="shrink-0 text-lg font-extrabold text-mint-700 dark:text-[#8fe0cc]">${formatPrice(item.price)}</p>
          </div>
          <p class="text-sm text-coffee-700 dark:text-coffee-300">${escapeHTML(item.volume)} · ~${Number(item.kcal) || 0} ккал</p>
          <p class="text-sm leading-relaxed">${escapeHTML(item.description)}</p>
          <ul class="mt-auto flex flex-wrap gap-1.5 pt-2" aria-label="Мітки">${tags}${vegan}</ul>
          <button type="button" class="btn btn-primary btn-sm mt-3 self-start"
                  data-add-item="${escapeHTML(item.id)}">
            До замовлення <span class="sr-only">: ${escapeHTML(item.name)}</span>
          </button>
        </div>
      </li>`;
  }

  /**
   * Вішає один обробник на список (делегування подій).
   * getMenu — функція, що повертає актуальний масив позицій (дані завантажуються пізніше).
   */
  function bindAddButtons(listEl, getMenu) {
    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-item]');
      if (!btn) return;
      const item = getMenu().find((m) => m.id === btn.dataset.addItem);
      if (!item) return;
      KavaLab.addToCart({
        key: `menu:${item.id}`,
        title: item.name,
        details: item.volume,
        unitPrice: item.price,
        qty: 1
      });
    });
  }

  return { html, bindAddButtons };
})();
