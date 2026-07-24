import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseQuantity,
  parseCount,
  matchProducts,
  addToCart,
  cartTotal,
} from '../services/conversation.js';

const CATALOG = [
  { id: 1, name: 'National Biryani Masala 39g', unit_price: 150 },
  { id: 2, name: 'National Tikka Masala 39g', unit_price: 150 },
  { id: 3, name: 'National Chaat Masala 50g', unit_price: 140 },
  { id: 4, name: 'Danedar Black Tea 190g', unit_price: 600 },
];

test('parseQuantity: leading number', () => {
  assert.deepEqual(parseQuantity('3 tikka'), { qty: 3, query: 'tikka' });
  assert.deepEqual(parseQuantity('3 x tikka masala'), { qty: 3, query: 'tikka masala' });
});

test('parseQuantity: trailing number only with explicit x', () => {
  assert.deepEqual(parseQuantity('tikka masala x 2'), { qty: 2, query: 'tikka masala' });
});

test('parseQuantity: not fooled by pack sizes in names', () => {
  // "50g" must NOT be read as a quantity of 50.
  assert.deepEqual(parseQuantity('National Chaat Masala 50g'), {
    qty: null,
    query: 'National Chaat Masala 50g',
  });
});

test('parseQuantity: bare item name has no quantity', () => {
  assert.deepEqual(parseQuantity('biryani'), { qty: null, query: 'biryani' });
});

test('parseCount: extracts a positive integer, else null', () => {
  assert.equal(parseCount('5'), 5);
  assert.equal(parseCount('x5'), 5);
  assert.equal(parseCount('none'), null);
  assert.equal(parseCount('0'), null);
});

test('matchProducts: unique substring match', () => {
  const m = matchProducts(CATALOG, 'biryani');
  assert.equal(m.length, 1);
  assert.equal(m[0].id, 1);
});

test('matchProducts: ambiguous query returns several', () => {
  assert.equal(matchProducts(CATALOG, 'masala').length, 3);
});

test('matchProducts: unknown item returns none', () => {
  assert.equal(matchProducts(CATALOG, 'chocolate').length, 0);
});

test('matchProducts: exact name beats substring', () => {
  const m = matchProducts(CATALOG, 'National Tikka Masala 39g');
  assert.equal(m.length, 1);
  assert.equal(m[0].id, 2);
});

test('addToCart: adds new and tops up existing lines', () => {
  const cart = [];
  addToCart(cart, CATALOG[0], 2);
  addToCart(cart, CATALOG[1], 3);
  addToCart(cart, CATALOG[0], 4); // top up product 1
  assert.equal(cart.length, 2);
  assert.equal(cart.find((i) => i.product_id === 1).quantity, 6);
  assert.equal(cartTotal(cart), 6 * 150 + 3 * 150);
});
