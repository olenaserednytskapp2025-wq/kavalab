/*
 * contacts.js — форма зворотного зв'язку з валідацією на регулярних виразах,
 * маскою телефону, лічильником символів і надсиланням через Netlify Forms (fetch POST).
 * Також показує, чи відкрита кав'ярня зараз (за київським часом).
 */
'use strict';

(() => {
  const form = document.getElementById('contact-form');
  const status = document.getElementById('form-status');
  const message = document.getElementById('message');
  const counter = document.getElementById('message-counter');

  /* ---------- Валідація ---------- */

  const rules = {
    name: Validation.rules.name,
    email: Validation.rules.email,
    phone: (v) => Validation.rules.phone(v, false),
    topic: (v) => (v ? '' : 'Оберіть тему звернення'),
    message: (v) => {
      if (!v) return 'Напишіть повідомлення';
      if (v.length < 10) return `Замало тексту: ще ${10 - v.length} симв. (мінімум 10)`;
      if (v.length > 500) return 'Максимум 500 символів';
      if (/<[^>]*>/.test(v)) return 'HTML-теги в повідомленні не дозволені';
      return '';
    },
    consent: (checked) => (checked ? '' : 'Потрібна згода на обробку даних')
  };

  Validation.attachPhoneMask(form.elements.phone);
  Validation.liveValidate(form, rules);

  message.addEventListener('input', () => {
    counter.textContent = `${message.value.length} / 500`;
  });

  /* ---------- Надсилання ---------- */

  function showStatus(text, ok) {
    status.innerHTML = '';
    const p = document.createElement('p');
    p.className = `mt-2 rounded-lg px-4 py-3 text-sm font-medium ${ok
      ? 'bg-mint-600/10 text-mint-700 dark:bg-mint-500/20 dark:text-[#8fe0cc]'
      : 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200'}`;
    p.textContent = text;
    status.appendChild(p);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.innerHTML = '';
    if (!Validation.validateForm(form, rules)) {
      showStatus('Форму не надіслано: виправте поля, позначені червоним.', false);
      return;
    }
    // Пастка для ботів (honeypot): якщо поле заповнене — тихо ігноруємо
    if (form.elements.company.value) return;

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Надсилаємо…';
    try {
      const body = new URLSearchParams(new FormData(form)).toString();
      const response = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const name = form.elements.name.value.trim();
      form.reset();
      counter.textContent = '0 / 500';
      form.querySelectorAll('[data-touched]').forEach((i) => delete i.dataset.touched);
      showStatus(`Дякуємо, ${name}! Повідомлення надіслано, відповімо протягом робочого дня.`, true);
    } catch (err) {
      showStatus(`Не вдалося надіслати (${err.message}). Перевірте з'єднання й спробуйте ще раз або зателефонуйте нам.`, false);
    } finally {
      button.disabled = false;
      button.textContent = 'Надіслати';
    }
  });

  /* ---------- Чи відкрито зараз ---------- */

  function renderOpenStatus() {
    const el = document.getElementById('open-status');
    if (!el) return;
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Kyiv', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    const get = (type) => parts.find((p) => p.type === type)?.value;
    const weekend = ['Sat', 'Sun'].includes(get('weekday'));
    const minutes = Number(get('hour')) * 60 + Number(get('minute'));
    const opens = weekend ? 9 * 60 : 8 * 60;
    const closes = 21 * 60 + 30;
    const open = minutes >= opens && minutes < closes;
    el.textContent = open
      ? `🟢 Зараз відчинено, працюємо до 21:30`
      : '🔴 Зараз зачинено. Відчиняємося: Пн–Пт о 08:00, Сб–Нд о 09:00';
  }
  renderOpenStatus();
})();
