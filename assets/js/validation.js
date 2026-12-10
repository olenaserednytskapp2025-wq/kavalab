/*
 * validation.js — клієнтська валідація на регулярних виразах і маска телефону.
 * Використовується у формі контактів і в оформленні замовлення.
 * Увага: клієнтська перевірка лише покращує UX; на реальному сервері дані треба перевіряти ще раз.
 */
'use strict';

const Validation = (() => {
  const PATTERNS = {
    // Ім'я: 2–40 символів, літери будь-якого алфавіту, між словами — пробіл, дефіс або апостроф.
    name: /^(?=.{2,40}$)\p{L}+(?:[ '’ʼ-]\p{L}+)*$/u,
    // E-mail: локальна частина, @, домен з точкою і доменною зоною з 2+ літер.
    email: /^[A-Za-z0-9](?:[A-Za-z0-9._%+-]{0,62}[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/,
    // Телефон після маски: +38 (0XX) XXX-XX-XX, код оператора не починається з 0.
    phone: /^\+38 \(0[1-9]\d\) \d{3}-\d{2}-\d{2}$/,
    // Ціле невід'ємне число (для кількостей)
    integer: /^\d{1,3}$/,
    // Промокод: латиниця і цифри, 4–12 символів
    promo: /^[A-Z0-9]{4,12}$/
  };

  /**
   * Маска телефону: з будь-якого введення формує «+38 (0XX) XXX-XX-XX».
   * Приймає 0671234567, 380671234567, +38 067 123 45 67 тощо.
   */
  function formatPhone(raw) {
    let digits = String(raw).replace(/\D/g, '');
    if (digits.startsWith('380')) digits = digits.slice(2);
    else if (digits.startsWith('38')) digits = digits.slice(2);
    if (digits.length && !digits.startsWith('0')) digits = `0${digits}`;
    digits = digits.slice(0, 10);
    if (!digits) return '';

    let out = `+38 (${digits.slice(0, 3)}`;
    if (digits.length >= 3) out += ')';
    if (digits.length > 3) out += ` ${digits.slice(3, 6)}`;
    if (digits.length > 6) out += `-${digits.slice(6, 8)}`;
    if (digits.length > 8) out += `-${digits.slice(8, 10)}`;
    return out;
  }

  function attachPhoneMask(input) {
    input.addEventListener('input', (e) => {
      const formatted = formatPhone(input.value);
      // Під час видалення не повертаємо службові символи в кінці («)», «-», пробіл),
      // інакше Backspace «застрягав» би на них.
      input.value = e.inputType && e.inputType.startsWith('delete')
        ? formatted.replace(/\D+$/, '')
        : formatted;
    });
    input.addEventListener('focus', () => {
      if (!input.value) input.value = '+38 (0';
    });
    input.addEventListener('blur', () => {
      if (input.value === '+38 (0') input.value = '';
    });
  }

  /** Показує або прибирає помилку для поля (aria-invalid + текст у #<id>-error). */
  function setError(input, message) {
    const errorEl = document.getElementById(`${input.id}-error`);
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      if (errorEl) errorEl.textContent = message;
    } else {
      input.removeAttribute('aria-invalid');
      if (errorEl) errorEl.textContent = '';
    }
    return !message;
  }

  /**
   * Валідує форму за набором правил { fieldName: (value, input) => 'помилка' | '' }.
   * Повертає true, якщо все гаразд; фокусує перше поле з помилкою.
   */
  function validateForm(form, rules) {
    let firstInvalid = null;
    Object.entries(rules).forEach(([name, rule]) => {
      const input = form.elements[name];
      if (!input) return;
      const value = input.type === 'checkbox' ? input.checked : input.value.trim();
      const ok = setError(input, rule(value, input));
      if (!ok && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  /** Перевірка поля «на льоту» після першої взаємодії (blur), щоб не лякати помилками одразу. */
  function liveValidate(form, rules) {
    Object.entries(rules).forEach(([name, rule]) => {
      const input = form.elements[name];
      if (!input) return;
      const check = () => {
        const value = input.type === 'checkbox' ? input.checked : input.value.trim();
        setError(input, rule(value, input));
      };
      input.addEventListener('blur', () => { input.dataset.touched = '1'; check(); });
      input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', () => {
        if (input.dataset.touched) check();
      });
    });
  }

  /* Готові правила */
  const rules = {
    name: (v) => {
      if (!v) return "Вкажіть ім'я";
      if (!PATTERNS.name.test(v)) return "Ім'я: 2–40 літер, можна пробіл, дефіс або апостроф";
      return '';
    },
    email: (v) => {
      if (!v) return 'Вкажіть e-mail';
      if (v.length > 254 || v.includes('..') || !PATTERNS.email.test(v)) return 'Некоректний e-mail, приклад: name@example.com';
      return '';
    },
    phone: (v, required = true) => {
      if (!v) return required ? 'Вкажіть номер телефону' : '';
      if (!PATTERNS.phone.test(v)) return 'Номер у форматі +38 (0XX) XXX-XX-XX';
      return '';
    }
  };

  return { PATTERNS, formatPhone, attachPhoneMask, setError, validateForm, liveValidate, rules };
})();
