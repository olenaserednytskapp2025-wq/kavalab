/*
 * common.js — спільна логіка для всіх сторінок «КаваLab»:
 *  - перемикач теми (Dark/Light) зі збереженням у localStorage;
 *  - мобільне меню;
 *  - асинхронне завантаження data/data.json (fetch + async/await) з кешуванням;
 *  - кошик замовлення (localStorage) і лічильник у шапці;
 *  - сповіщення (toast) та допоміжні функції;
 *  - підключення Google Analytics, лише якщо в <meta name="ga-id"> вказано справжній ID.
 */
'use strict';

const KavaLab = (() => {
  const THEME_KEY = 'kavalab-theme';
  const CART_KEY = 'kavalab-order';
  const MAX_ITEM_QTY = 20;

  /* ---------- Допоміжні функції ---------- */

  /** Екранує текст перед вставкою в HTML-шаблон (захист від XSS). */
  function escapeHTML(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** 125 -> «125 ₴» */
  function formatPrice(value) {
    return `${Math.round(value).toLocaleString('uk-UA')} ₴`;
  }

  /** Безпечне читання/запис localStorage (може бути недоступним у приватному режимі). */
  const storage = {
    get(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); return true; } catch { return false; }
    }
  };

  /* ---------- Тема ---------- */

  function isDark() {
    return document.documentElement.classList.contains('dark');
  }

  function applyTheme(theme) {
    const dark = theme === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(dark));
      btn.setAttribute('aria-label', dark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему');
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#1d140f' : '#fffaf3');
  }

  function initTheme() {
    applyTheme(isDark() ? 'dark' : 'light');
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = isDark() ? 'light' : 'dark';
        applyTheme(next);
        storage.set(THEME_KEY, next);
      });
    });
  }

  /* ---------- Мобільне меню ---------- */

  function initNav() {
    const button = document.querySelector('[data-menu-button]');
    const menu = document.getElementById('mobile-menu');
    if (!button || !menu) return;

    const setOpen = (open) => {
      menu.classList.toggle('hidden', !open);
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
    };

    button.addEventListener('click', () => setOpen(menu.classList.contains('hidden')));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.classList.contains('hidden')) {
        setOpen(false);
        button.focus();
      }
    });
    window.matchMedia('(min-width: 768px)').addEventListener('change', (e) => {
      if (e.matches) setOpen(false);
    });
  }

  /* ---------- Дані (data.json) ---------- */

  let dataPromise = null;

  /**
   * Завантажує data/data.json один раз на сторінку.
   * У разі помилки кеш скидається, щоб кнопка «Спробувати ще раз» зробила новий запит.
   */
  async function loadData() {
    if (!dataPromise) {
      dataPromise = (async () => {
        const response = await fetch('data/data.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error(`Сервер повернув статус ${response.status}`);
        const data = await response.json();
        if (!data || !Array.isArray(data.menu)) throw new Error('Некоректний формат даних');
        return data;
      })();
      dataPromise.catch(() => { dataPromise = null; });
    }
    return dataPromise;
  }

  /** Показує в контейнері повідомлення про помилку з кнопкою повтору. */
  function renderError(container, message, onRetry) {
    container.innerHTML = `
      <div class="card col-span-full p-6 text-center" role="alert">
        <p class="font-semibold">Не вдалося завантажити дані 😔</p>
        <p class="mt-1 text-sm text-coffee-700 dark:text-coffee-300">${escapeHTML(message)}</p>
        <button type="button" class="btn btn-outline btn-sm mt-4" data-retry>Спробувати ще раз</button>
      </div>`;
    container.querySelector('[data-retry]').addEventListener('click', onRetry);
  }

  /* ---------- Кошик замовлення ---------- */

  function isValidItem(item) {
    return item !== null && typeof item === 'object'
      && typeof item.id === 'string'
      && typeof item.key === 'string'
      && typeof item.title === 'string'
      && Number.isFinite(item.unitPrice) && item.unitPrice > 0
      && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= MAX_ITEM_QTY;
  }

  /** Читає кошик; пошкоджені або підроблені записи відкидаються. */
  function readCart() {
    try {
      const parsed = JSON.parse(storage.get(CART_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter(isValidItem) : [];
    } catch {
      return [];
    }
  }

  function writeCart(items) {
    storage.set(CART_KEY, JSON.stringify(items));
    updateCartBadge();
    document.dispatchEvent(new CustomEvent('cart:change', { detail: items }));
  }

  function makeId() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  /**
   * Додає позицію. Однакові позиції (той самий key) об'єднуються зі збільшенням кількості.
   * item: { key, title, details, unitPrice, qty }
   */
  function addToCart(item) {
    const items = readCart();
    const existing = items.find((i) => i.key === item.key);
    if (existing) {
      existing.qty = Math.min(MAX_ITEM_QTY, existing.qty + item.qty);
    } else {
      items.push({ ...item, id: makeId() });
    }
    writeCart(items);
    toast(`«${item.title}» додано до замовлення`);
  }

  function updateQty(id, qty) {
    const items = readCart();
    const item = items.find((i) => i.id === id);
    if (!item) return;
    item.qty = Math.max(1, Math.min(MAX_ITEM_QTY, qty));
    writeCart(items);
  }

  function removeFromCart(id) {
    writeCart(readCart().filter((i) => i.id !== id));
  }

  function clearCart() {
    writeCart([]);
  }

  function cartCount() {
    return readCart().reduce((sum, i) => sum + i.qty, 0);
  }

  function updateCartBadge() {
    const count = cartCount();
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = String(count);
      el.classList.toggle('hidden', count === 0);
    });
    document.querySelectorAll('[data-cart-link]').forEach((el) => {
      el.setAttribute('aria-label', count ? `Моє замовлення: ${count} поз.` : 'Моє замовлення: порожньо');
    });
  }

  /* ---------- Сповіщення ---------- */

  function toast(message, type = 'success') {
    let region = document.getElementById('toast-region');
    if (!region) {
      region = document.createElement('div');
      region.id = 'toast-region';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      region.className = 'pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4';
      document.body.appendChild(region);
    }
    const el = document.createElement('div');
    const color = type === 'error'
      ? 'bg-red-700 text-white'
      : 'bg-coffee-900 text-cream dark:bg-coffee-100 dark:text-coffee-950';
    el.className = `pointer-events-auto max-w-md rounded-full px-5 py-3 text-sm font-medium shadow-lg ${color}`;
    el.textContent = message;
    region.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  /* ---------- Аналітика ---------- */

  /** Google Analytics 4 вмикається лише за наявності коректного ID у <meta name="ga-id">. */
  function initAnalytics() {
    const id = document.querySelector('meta[name="ga-id"]')?.content?.trim();
    if (!id || !/^G-[A-Z0-9]{6,12}$/.test(id)) return;
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true });
  }

  /* ---------- Старт ---------- */

  function init() {
    initTheme();
    initNav();
    updateCartBadge();
    initAnalytics();
    document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
    // Синхронізація кошика між вкладками
    window.addEventListener('storage', (e) => {
      if (e.key === CART_KEY) {
        updateCartBadge();
        document.dispatchEvent(new CustomEvent('cart:change', { detail: readCart() }));
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    escapeHTML, formatPrice, loadData, renderError, toast,
    readCart, addToCart, updateQty, removeFromCart, clearCart, cartCount
  };
})();
