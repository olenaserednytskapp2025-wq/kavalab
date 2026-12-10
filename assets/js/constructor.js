/*
 * constructor.js — головний інтерактивний віджет «Конструктор напою».
 *
 * Потік даних:
 *   data.json (builder) → renderOptions() → користувач змінює форму
 *   → readSelection() → applyRules() (вимикає неможливі поєднання)
 *   → validateNumbers() → calculate() → renderSummary()
 *
 * Формула ціни за порцію:
 *   (основа + молоко) × коефіцієнт розміру + сиропи + шоти + топінги + подача з льодом
 *
 * Також тут: список замовлення (кошик), промокоди та демонстраційне оформлення.
 */
'use strict';

(() => {
  const { loadData, escapeHTML, formatPrice, toast } = KavaLab;
  const PROMO_KEY = 'kavalab-promo';

  const form = document.getElementById('builder');
  const errorBox = document.getElementById('builder-error');
  const el = (id) => document.getElementById(id);

  let B = null;          // data.builder
  let promoCodes = {};   // data.promoCodes
  let lastCalc = null;   // останній коректний розрахунок

  /* =====================================================================
   * 1. Рендеринг варіантів
   * ===================================================================== */

  function tile({ type, name, value, title, sub, checked = false }) {
    return `
      <label class="option-tile">
        <input type="${type}" name="${name}" value="${escapeHTML(value)}" ${checked ? 'checked' : ''}>
        <span class="tile">
          <span class="font-semibold">${escapeHTML(title)}</span>
          ${sub ? `<span class="text-xs text-coffee-700 dark:text-coffee-300">${escapeHTML(sub)}</span>` : ''}
        </span>
      </label>`;
  }

  const plus = (price) => (price > 0 ? `+${price} ₴` : 'безкоштовно');

  function renderOptions() {
    el('opt-base').innerHTML = B.bases.map((b, i) => tile({
      type: 'radio', name: 'base', value: b.id, title: b.name, sub: `від ${b.price} ₴`, checked: i === 3
    })).join('');

    el('opt-size').innerHTML = B.sizes.map((s, i) => tile({
      type: 'radio', name: 'size', value: s.id, title: s.name, sub: `${s.ml} мл`, checked: i === 0
    })).join('');

    el('opt-temp').innerHTML = [
      tile({ type: 'radio', name: 'temp', value: 'hot', title: 'Гарячий', sub: '🔥', checked: true }),
      tile({ type: 'radio', name: 'temp', value: 'iced', title: 'З льодом', sub: plus(B.icedPrice) })
    ].join('');

    el('opt-milk').innerHTML = B.milks.map((m) => tile({
      type: 'radio', name: 'milk', value: m.id, title: m.name,
      sub: m.id === 'none' ? '' : `${plus(m.price)}${m.vegan ? ' · веган' : ''}`,
      checked: m.id === 'cow'
    })).join('');

    el('opt-syrups').innerHTML = B.syrups.map((s) => tile({
      type: 'checkbox', name: 'syrups', value: s.id, title: s.name, sub: plus(s.price)
    })).join('');

    el('opt-toppings').innerHTML = B.toppings.map((t) => tile({
      type: 'checkbox', name: 'toppings', value: t.id, title: t.name, sub: plus(t.price)
    })).join('');

    document.querySelectorAll('[data-max-syrups]').forEach((n) => { n.textContent = B.maxSyrups; });
    document.querySelectorAll('[data-max-shots]').forEach((n) => { n.textContent = B.extraShot.max; });
    document.querySelectorAll('[data-max-qty]').forEach((n) => { n.textContent = B.maxQty; });
  }

  /* =====================================================================
   * 2. Зчитування вибору та бізнес-правила
   * ===================================================================== */

  const byId = (list, id) => list.find((x) => x.id === id);
  const checkedValue = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value;
  const checkedValues = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);

  function readSelection() {
    return {
      base: byId(B.bases, checkedValue('base')) || B.bases[0],
      size: byId(B.sizes, checkedValue('size')) || B.sizes[0],
      temp: checkedValue('temp') || 'hot',
      milk: byId(B.milks, checkedValue('milk')) || B.milks[0],
      syrups: checkedValues('syrups').map((id) => byId(B.syrups, id)).filter(Boolean),
      toppings: checkedValues('toppings').map((id) => byId(B.toppings, id)).filter(Boolean),
      shotsRaw: el('shots').value.trim(),
      qtyRaw: el('qty').value.trim(),
      cupName: el('cup-name').value.trim()
    };
  }

  function setRadio(name, value) {
    const input = form.querySelector(`input[name="${name}"][value="${value}"]`);
    if (input) input.checked = true;
  }

  /**
   * Вимикає неможливі поєднання та автоматично виправляє вибір.
   * Повертає пояснення, які показуються біля відповідних блоків.
   */
  function applyRules() {
    const base = byId(B.bases, checkedValue('base')) || B.bases[0];
    const notes = { size: '', temp: '', milk: '', syrup: '' };

    // Розміри
    form.querySelectorAll('input[name="size"]').forEach((input) => {
      input.disabled = !base.sizes.includes(input.value);
    });
    if (!base.sizes.includes(checkedValue('size'))) setRadio('size', base.sizes[0]);
    if (base.sizes.length < B.sizes.length) {
      notes.size = base.fixedMl
        ? `${base.name} готуємо однієї порції — ${base.fixedMl} мл.`
        : `${base.name} доступний у розмірах: ${base.sizes.join(', ')}.`;
    }

    // Подача
    const iced = form.querySelector('input[name="temp"][value="iced"]');
    iced.disabled = !base.iced;
    if (!base.iced) {
      setRadio('temp', 'hot');
      notes.temp = `${base.name} подаємо лише гарячим.`;
    }

    // Молоко
    form.querySelectorAll('input[name="milk"]').forEach((input) => {
      if (base.milk === 'none') input.disabled = input.value !== 'none';
      else if (base.milk === 'required') input.disabled = input.value === 'none';
      else input.disabled = false;
    });
    if (base.milk === 'none') {
      setRadio('milk', 'none');
      notes.milk = `${base.name} подаємо без молока.`;
    } else if (base.milk === 'required') {
      if (checkedValue('milk') === 'none') setRadio('milk', 'cow');
      notes.milk = `Для напою «${base.name}» молоко обов'язкове.`;
    }

    // Сиропи: не більше maxSyrups
    const syrupInputs = [...form.querySelectorAll('input[name="syrups"]')];
    const chosen = syrupInputs.filter((i) => i.checked).length;
    syrupInputs.forEach((i) => { i.disabled = !i.checked && chosen >= B.maxSyrups; });
    if (chosen >= B.maxSyrups) notes.syrup = `Обрано максимум сиропів (${B.maxSyrups}). Зніміть один, щоб обрати інший.`;

    // Шоти — лише для кавових основ
    const shots = el('shots');
    const shotsBtns = document.querySelectorAll('[data-step="shots"]');
    shots.disabled = !base.coffee;
    shotsBtns.forEach((b) => { b.disabled = !base.coffee; });
    if (!base.coffee) shots.value = '0';
    el('shots-hint').textContent = base.coffee
      ? `+${B.extraShot.price} ₴ за шот, від 0 до ${B.extraShot.max}`
      : `${base.name} — напій без кави, шот додати не можна`;

    el('size-note').textContent = notes.size;
    el('temp-note').textContent = notes.temp;
    el('milk-note').textContent = notes.milk;
    el('syrup-note').textContent = notes.syrup;
  }

  /* =====================================================================
   * 3. Валідація числових полів та підпису
   * ===================================================================== */

  const CUP_NAME = /^[\p{L}\d][\p{L}\d '’ʼ-]{0,19}$/u;

  /** Повертає { shots, qty, cupName } або null, якщо є помилки (повідомлення показуються біля полів). */
  function validateInputs(sel) {
    let ok = true;

    let shots = 0;
    if (!Validation.PATTERNS.integer.test(sel.shotsRaw)) {
      ok = Validation.setError(el('shots'), 'Введіть ціле число без знаків, наприклад 1') && ok;
    } else {
      shots = Number(sel.shotsRaw);
      ok = Validation.setError(el('shots'), shots > B.extraShot.max ? `Максимум ${B.extraShot.max} шоти` : '') && ok;
    }

    let qty = 1;
    if (!Validation.PATTERNS.integer.test(sel.qtyRaw)) {
      ok = Validation.setError(el('qty'), 'Введіть ціле число від 1') && ok;
    } else {
      qty = Number(sel.qtyRaw);
      let msg = '';
      if (qty < 1) msg = 'Мінімум 1 порція';
      else if (qty > B.maxQty) msg = `За один раз — не більше ${B.maxQty} порцій`;
      ok = Validation.setError(el('qty'), msg) && ok;
    }

    const cupMsg = sel.cupName && !CUP_NAME.test(sel.cupName)
      ? 'До 20 символів: літери, цифри, пробіл, дефіс, апостроф'
      : '';
    ok = Validation.setError(el('cup-name'), cupMsg) && ok;

    return ok ? { shots, qty, cupName: sel.cupName } : null;
  }

  /* =====================================================================
   * 4. Розрахунок
   * ===================================================================== */

  const sum = (list, field) => list.reduce((acc, x) => acc + (Number(x[field]) || 0), 0);

  function calculate(sel, nums) {
    const factor = sel.size.factor;
    const basePart = (sel.base.price + sel.milk.price) * factor;
    const extras = sum(sel.syrups, 'price')
      + sum(sel.toppings, 'price')
      + nums.shots * B.extraShot.price
      + (sel.temp === 'iced' ? B.icedPrice : 0);
    const unit = Math.round(basePart + extras);

    const kcal = Math.round((sel.base.kcal + sel.milk.kcal) * factor
      + sum(sel.syrups, 'kcal') + sum(sel.toppings, 'kcal') + nums.shots * B.extraShot.kcal);

    const ml = sel.base.fixedMl || sel.size.ml;
    return { unit, total: unit * nums.qty, kcal, ml };
  }

  /* =====================================================================
   * 5. Підсумок і візуалізація стаканчика
   * ===================================================================== */

  function describe(sel, nums) {
    const parts = [];
    parts.push(sel.base.fixedMl ? `${sel.base.fixedMl} мл` : `${sel.size.name}, ${sel.size.ml} мл`);
    if (sel.temp === 'iced') parts.push('з льодом');
    if (sel.milk.id !== 'none') parts.push(sel.milk.name.toLowerCase());
    sel.syrups.forEach((s) => parts.push(`сироп «${s.name}»`));
    sel.toppings.forEach((t) => parts.push(t.name.toLowerCase()));
    if (nums.shots) parts.push(`+${nums.shots} шот`);
    if (nums.cupName) parts.push(`підпис: ${nums.cupName}`);
    return parts.join(', ');
  }

  function renderSummary(sel, nums, calc) {
    const rows = [
      ['Основа', sel.base.name],
      ['Об\'єм', `${calc.ml} мл`],
      ['Подача', sel.temp === 'iced' ? 'з льодом' : 'гарячий'],
      ['Молоко', sel.milk.name],
      ['Сиропи', sel.syrups.map((s) => s.name).join(', ') || '—'],
      ['Топінги', sel.toppings.map((t) => t.name).join(', ') || '—'],
      ['Дод. шоти', String(nums.shots)]
    ];
    el('summary-lines').innerHTML = rows.map(([k, v]) => `
      <div class="flex justify-between gap-3">
        <dt class="text-coffee-700 dark:text-coffee-300">${k}</dt>
        <dd class="text-right font-medium">${escapeHTML(v)}</dd>
      </div>`).join('');
    el('unit-price').textContent = formatPrice(calc.unit);
    el('total-price').textContent = formatPrice(calc.total);
    el('kcal').textContent = `≈ ${calc.kcal} ккал за порцію`;
    renderCup(sel, nums);
  }

  /** Малює шари напою у SVG-стаканчику. */
  function renderCup(sel, nums) {
    const top = 52;
    const bottom = 181;
    const fill = { S: 0.68, M: 0.82, L: 0.94 }[sel.size.id] ?? 0.7;
    const height = (bottom - top) * (sel.base.fixedMl ? 0.35 : fill);

    const coffeeColor = { matcha: '#7aa64b', cocoa: '#6b3e26', americano: '#4a2c1a' }[sel.base.id] || '#3f2618';
    const hasMilk = sel.milk.id !== 'none';
    const foamShare = { cappuccino: 0.3, latte: 0.1, flatwhite: 0.06, raf: 0.12, cocoa: 0.08, matcha: 0.08 }[sel.base.id] || 0;
    const coffeeShare = hasMilk ? Math.min(0.6, 0.3 + nums.shots * 0.08) : 1;
    const milkShare = hasMilk ? 1 - coffeeShare - foamShare : 0;
    const creamH = sel.toppings.some((t) => t.id === 'cream') ? 14 : 0;

    let y = bottom;
    const place = (name, h, color) => {
      const rect = form.ownerDocument.querySelector(`#cup-preview [data-layer="${name}"]`);
      y -= h;
      rect.setAttribute('y', String(y));
      rect.setAttribute('height', String(Math.max(0, h)));
      if (color) rect.setAttribute('fill', color);
    };
    place('coffee', height * coffeeShare, coffeeColor);
    place('milk', height * milkShare, sel.base.id === 'matcha' ? '#b9d18f' : '#d9b88f');
    place('foam', height * (hasMilk ? foamShare : 0));
    place('cream', creamH);
    document.querySelector('#cup-preview [data-layer="ice"]').setAttribute('opacity', sel.temp === 'iced' ? '1' : '0');
  }

  function renderInvalid() {
    lastCalc = null;
    el('unit-price').textContent = '—';
    el('total-price').textContent = '—';
    el('kcal').textContent = 'Виправте помилки у формі, щоб побачити ціну';
    el('add-btn').disabled = true;
  }

  /** Головний цикл: правила → валідація → розрахунок → відображення. */
  function update() {
    applyRules();
    const sel = readSelection();
    const nums = validateInputs(sel);
    if (!nums) { renderInvalid(); return; }
    const calc = calculate(sel, nums);
    if (!Number.isFinite(calc.total) || calc.total <= 0) { renderInvalid(); return; }
    lastCalc = { sel, nums, calc };
    el('add-btn').disabled = false;
    renderSummary(sel, nums, calc);
  }

  /* =====================================================================
   * 6. Події конструктора
   * ===================================================================== */

  function bindBuilder() {
    form.addEventListener('change', update);
    form.addEventListener('input', (e) => {
      if (e.target.matches('#shots, #qty, #cup-name')) update();
    });

    document.querySelectorAll('[data-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = el(btn.dataset.step);
        const min = btn.dataset.step === 'qty' ? 1 : 0;
        const max = btn.dataset.step === 'qty' ? B.maxQty : B.extraShot.max;
        const current = Validation.PATTERNS.integer.test(input.value) ? Number(input.value) : min;
        input.value = String(Math.max(min, Math.min(max, current + Number(btn.dataset.delta))));
        update();
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      update();
      if (!lastCalc) {
        toast('Перевірте поля з помилками', 'error');
        form.querySelector('[aria-invalid="true"]')?.focus();
        return;
      }
      const { sel, nums, calc } = lastCalc;
      const key = `custom:${JSON.stringify({
        b: sel.base.id, s: sel.size.id, t: sel.temp, m: sel.milk.id,
        sy: sel.syrups.map((x) => x.id).sort(), tp: sel.toppings.map((x) => x.id).sort(),
        sh: nums.shots, n: nums.cupName
      })}`;
      KavaLab.addToCart({
        key,
        title: `${sel.base.name} (власний)`,
        details: describe(sel, nums),
        unitPrice: calc.unit,
        qty: nums.qty
      });
    });

    el('reset-btn').addEventListener('click', () => {
      form.reset();
      ['shots', 'qty', 'cup-name'].forEach((id) => Validation.setError(el(id), ''));
      update();
    });
  }

  /* =====================================================================
   * 7. Замовлення (кошик) і промокоди
   * ===================================================================== */

  let appliedPromo = null;
  try { appliedPromo = localStorage.getItem(PROMO_KEY); } catch { appliedPromo = null; }

  function discountFor(subtotal) {
    const promo = appliedPromo && promoCodes[appliedPromo];
    if (!promo || subtotal <= 0) return { amount: 0, message: '' };
    if (promo.minTotal && subtotal < promo.minTotal) {
      return { amount: 0, message: `Код ${appliedPromo} діє від ${formatPrice(promo.minTotal)}` };
    }
    const raw = promo.type === 'percent' ? subtotal * (promo.value / 100) : promo.value;
    return { amount: Math.min(subtotal, Math.round(raw)), message: `✓ ${promo.label}` };
  }

  function renderOrder() {
    const items = KavaLab.readCart();
    const list = el('order-list');

    if (items.length === 0) {
      list.innerHTML = `
        <li class="card p-8 text-center">
          <p class="text-lg font-semibold">Замовлення порожнє</p>
          <p class="mt-1 text-sm text-coffee-700 dark:text-coffee-300">Зберіть напій вище або додайте позиції з <a class="font-semibold underline" href="menu.html">меню</a>.</p>
        </li>`;
    } else {
      list.innerHTML = items.map((i) => `
        <li class="card flex flex-wrap items-center gap-4 p-4" data-id="${escapeHTML(i.id)}">
          <div class="min-w-0 flex-1">
            <p class="font-semibold">${escapeHTML(i.title)}</p>
            <p class="text-sm text-coffee-700 dark:text-coffee-300">${escapeHTML(i.details || '')}</p>
            <p class="text-sm">${formatPrice(i.unitPrice)} × ${i.qty}</p>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" class="icon-btn" data-act="dec" aria-label="Менше: ${escapeHTML(i.title)}">−</button>
            <span class="w-6 text-center font-semibold" aria-label="Кількість">${i.qty}</span>
            <button type="button" class="icon-btn" data-act="inc" aria-label="Більше: ${escapeHTML(i.title)}">+</button>
          </div>
          <p class="w-20 text-right font-bold">${formatPrice(i.unitPrice * i.qty)}</p>
          <button type="button" class="icon-btn" data-act="remove" aria-label="Видалити: ${escapeHTML(i.title)}">🗑</button>
        </li>`).join('');
    }

    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
    const { amount, message } = discountFor(subtotal);
    el('order-subtotal').textContent = formatPrice(subtotal);
    el('order-discount').textContent = amount ? `−${formatPrice(amount)}` : '0 ₴';
    el('order-total').textContent = formatPrice(subtotal - amount);
    el('checkout-sum').textContent = formatPrice(subtotal - amount);
    if (appliedPromo) {
      const msg = el('promo-msg');
      msg.textContent = message;
      msg.className = `mt-1 min-h-[1.25rem] text-sm ${amount ? 'text-mint-700 dark:text-[#8fe0cc]' : 'text-coffee-700 dark:text-coffee-300'}`;
    }
    el('checkout-btn').disabled = items.length === 0;
    el('clear-btn').disabled = items.length === 0;
  }

  function bindOrder() {
    el('order-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const id = btn.closest('[data-id]').dataset.id;
      const item = KavaLab.readCart().find((i) => i.id === id);
      if (!item) return;
      if (btn.dataset.act === 'inc') KavaLab.updateQty(id, item.qty + 1);
      if (btn.dataset.act === 'dec') {
        if (item.qty > 1) KavaLab.updateQty(id, item.qty - 1);
        else KavaLab.removeFromCart(id);
      }
      if (btn.dataset.act === 'remove') KavaLab.removeFromCart(id);
    });

    el('clear-btn').addEventListener('click', () => {
      if (window.confirm('Очистити все замовлення?')) KavaLab.clearCart();
    });

    el('promo-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = el('promo');
      const msg = el('promo-msg');
      const code = input.value.trim().toUpperCase();
      input.value = code;
      const fail = (text) => {
        input.setAttribute('aria-invalid', 'true');
        msg.textContent = text;
        msg.className = 'field-error mt-1 min-h-[1.25rem]';
      };
      if (!code) return fail('Введіть промокод');
      if (!Validation.PATTERNS.promo.test(code)) return fail('Код: 4–12 латинських літер або цифр');
      if (!promoCodes[code]) return fail('Такого промокоду не існує');
      input.removeAttribute('aria-invalid');
      appliedPromo = code;
      try { localStorage.setItem(PROMO_KEY, code); } catch { /* ignore */ }
      renderOrder();
      return undefined;
    });

    document.addEventListener('cart:change', renderOrder);
  }

  /* =====================================================================
   * 8. Оформлення (демонстраційне)
   * ===================================================================== */

  const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const toMinutes = (hhmm) => {
    const [, h, m] = hhmm.match(TIME);
    return Number(h) * 60 + Number(m);
  };

  function bindCheckout() {
    const dialog = el('checkout-dialog');
    const coForm = el('checkout-form');
    const success = el('checkout-success');
    Validation.attachPhoneMask(el('co-phone'));

    const rules = {
      name: Validation.rules.name,
      phone: (v) => Validation.rules.phone(v),
      time: (v) => {
        if (!v) return 'Оберіть час';
        if (!TIME.test(v)) return 'Формат часу: ГГ:ХХ';
        const t = toMinutes(v);
        const now = new Date();
        const earliest = now.getHours() * 60 + now.getMinutes() + 15;
        if (t < 8 * 60 || t > 21 * 60 + 30) return 'Ми працюємо з 08:00 до 21:30';
        if (earliest > 21 * 60 + 30) return 'Сьогодні вже не встигнемо 😔 Замовте завтра з 08:00';
        if (t < earliest) return 'Потрібно щонайменше 15 хвилин на приготування';
        return '';
      }
    };
    Validation.liveValidate(coForm, rules);

    el('checkout-btn').addEventListener('click', () => {
      coForm.classList.remove('hidden');
      success.classList.add('hidden');
      dialog.showModal();
    });

    dialog.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-dialog]') || e.target === dialog) dialog.close();
    });

    coForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!Validation.validateForm(coForm, rules)) return;
      const number = `KL-${String(Date.now()).slice(-5)}`;
      el('order-number').textContent = number;
      el('order-time').textContent = coForm.elements.time.value;
      KavaLab.clearCart();
      appliedPromo = null;
      try { localStorage.removeItem(PROMO_KEY); } catch { /* ignore */ }
      el('promo').value = '';
      el('promo-msg').textContent = '';
      coForm.reset();
      coForm.classList.add('hidden');
      success.classList.remove('hidden');
      success.focus();
    });
  }

  /* =====================================================================
   * Старт
   * ===================================================================== */

  async function init() {
    errorBox.innerHTML = '';
    try {
      const data = await loadData();
      if (!data.builder || !Array.isArray(data.builder.bases)) throw new Error('У даних немає налаштувань конструктора');
      B = data.builder;
      promoCodes = data.promoCodes || {};
      renderOptions();
      bindBuilder();
      update();
      renderOrder();
    } catch (err) {
      KavaLab.renderError(errorBox, err.message, init);
      el('add-btn').disabled = true;
    }
  }

  bindOrder();
  bindCheckout();
  renderOrder();
  init();
})();
