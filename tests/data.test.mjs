// Перевірка цілісності data/data.json: помилка в даних ламає сайт, тож ловимо її в CI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../data/data.json', import.meta.url), 'utf8'));

test('меню: унікальні id, відомі категорії, додатні ціни', () => {
  const categories = new Set(data.categories.map((c) => c.id));
  const ids = new Set();
  for (const item of data.menu) {
    assert.ok(!ids.has(item.id), `дубль id ${item.id}`);
    ids.add(item.id);
    assert.ok(categories.has(item.category), `невідома категорія в ${item.id}`);
    assert.ok(Number.isFinite(item.price) && item.price > 0, `ціна ${item.id}`);
    assert.equal(typeof item.name, 'string');
  }
});

test('конструктор: розміри основ існують, у кожної основи є допустиме молоко', () => {
  const b = data.builder;
  const sizes = new Set(b.sizes.map((s) => s.id));
  for (const base of b.bases) {
    assert.ok(base.sizes.length > 0 && base.sizes.every((s) => sizes.has(s)), `розміри ${base.id}`);
    assert.ok(['none', 'optional', 'required'].includes(base.milk), `молоко ${base.id}`);
    assert.ok(base.price > 0);
  }
  assert.ok(b.milks.some((m) => m.id === 'none'), 'потрібен варіант «без молока»');
  assert.ok(b.milks.some((m) => m.id === 'cow'), 'потрібне молоко за замовчуванням (cow)');
  assert.ok(b.maxSyrups >= 1 && b.maxQty >= 1 && b.extraShot.max >= 0);
});

test('промокоди у верхньому регістрі й з коректним типом', () => {
  for (const [code, promo] of Object.entries(data.promoCodes)) {
    assert.match(code, /^[A-Z0-9]{4,12}$/);
    assert.ok(['percent', 'fixed'].includes(promo.type));
    assert.ok(promo.value > 0);
  }
});
