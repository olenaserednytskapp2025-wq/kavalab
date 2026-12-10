// Модульні тести регулярних виразів і маски телефону (node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../assets/js/validation.js', import.meta.url), 'utf8');
const Validation = new Function(`${src}; return Validation;`)();
const { PATTERNS, formatPhone, rules } = Validation;

test('маска телефону приймає різні формати введення', () => {
  assert.equal(formatPhone('0671234567'), '+38 (067) 123-45-67');
  assert.equal(formatPhone('380671234567'), '+38 (067) 123-45-67');
  assert.equal(formatPhone('+38 067 123 45 67'), '+38 (067) 123-45-67');
  assert.equal(formatPhone('671234567'), '+38 (067) 123-45-67');
  assert.equal(formatPhone('06712345678999'), '+38 (067) 123-45-67');
  assert.equal(formatPhone(''), '');
});

test('телефон: повний номер валідний, неповний — ні', () => {
  assert.ok(PATTERNS.phone.test('+38 (067) 123-45-67'));
  assert.ok(!PATTERNS.phone.test('+38 (067) 123-45'));
  assert.ok(!PATTERNS.phone.test('+38 (000) 123-45-67'));
});

test("ім'я", () => {
  for (const ok of ['Олена', "Мар'яна", 'Анна-Марія', 'Іван Франко', 'John']) assert.equal(rules.name(ok), '', ok);
  for (const bad of ['', 'А', 'A1', '<script>', 'Іван  Франко', '-Олег']) assert.notEqual(rules.name(bad), '', bad);
});

test('e-mail', () => {
  for (const ok of ['name@example.com', 'olena.test+cafe@mail.co.ua']) assert.equal(rules.email(ok), '', ok);
  for (const bad of ['', 'name@', '@mail.com', 'olena@@mail.com', 'a..b@mail.com', 'name@mail', 'name@mail.c']) {
    assert.notEqual(rules.email(bad), '', bad);
  }
});

test('ціле число та промокод', () => {
  assert.ok(PATTERNS.integer.test('3'));
  for (const bad of ['-1', '1.5', 'abc', '', '1e3']) assert.ok(!PATTERNS.integer.test(bad), bad);
  assert.ok(PATTERNS.promo.test('LAB10'));
  assert.ok(!PATTERNS.promo.test('lab10'));
  assert.ok(!PATTERNS.promo.test('AB!'));
});
