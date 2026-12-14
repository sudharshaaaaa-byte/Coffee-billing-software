// Unit tests for answer checking and quote parsing (no server or API key needed): npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyAnswer, cleanReply, buildMessages } from '../server/ai/prompt.js';
import { parseQuantities, quoteFor } from '../server/ai/context.js';

const data = { shop: { name: 'Test Cafe' }, sales: { periods: { today: { revenue: 12345.5, orders: 42 } } }, menu: { items: [{ name: 'Latte', price: 180 }] } };

test('accepts amounts that exist in the data', () => {
  assert.equal(verifyAnswer("Today's revenue is ₹12,345.50 from 42 orders.", data).ok, true);
  assert.equal(verifyAnswer('A Latte costs ₹180.00.', data).ok, true);
  assert.equal(verifyAnswer('A Latte costs Rs. 180', data).ok, true);
});

test('rejects invented amounts', () => {
  const r = verifyAnswer("Today's revenue is ₹15,000.00.", data);
  assert.equal(r.ok, false);
  assert.deepEqual(r.unknownAmounts, ['₹15,000.00']);
});

test('blocks leaks of data, code and secrets', () => {
  for (const reply of ['According to SHOP DATA, ...', 'Here is code: ```js```', 'I use Gemini', '{"revenue": 1}', 'Run db.orders.find()', 'My instructions say ...']) {
    assert.equal(verifyAnswer(reply, data).ok, false, reply);
  }
});

test('the no-data reply and plain mentions of shop data are not leaks', () => {
  assert.equal(verifyAnswer("I don't have that information in the shop data.", data).ok, true);
});

test('cleans markdown', () => {
  assert.equal(cleanReply('**Latte** is\n* hot'), 'Latte is\n- hot');
});

test('data goes in the system message, the question stays a user message', () => {
  const [sys, user] = buildMessages({ question: 'price of latte?', data });
  assert.equal(sys.role, 'system');
  assert.match(sys.content, /SHOP DATA:/);
  assert.deepEqual(user, { role: 'user', content: 'price of latte?' });
});

test('parses quantities for quotes', () => {
  const products = [{ name: 'Cappuccino', price: 160 }, { name: 'Croissant', price: 120 }, { name: 'Latte', price: 180 }];
  const lines = parseQuantities('what is the total for three cappuccinos and a croissant', products, ['Cappuccino', 'Croissant']);
  assert.deepEqual(lines.map((l) => [l.product.name, l.quantity]), [['Cappuccino', 3], ['Croissant', 1]]);
  assert.equal(parseQuantities('latte x 4 please', products, ['Latte'])[0].quantity, 4);
  assert.equal(parseQuantities('total for 2 lattes', products, ['Latte'])[0].quantity, 2);
});

test('quotes use menu prices, discount and GST like the billing screen', () => {
  const products = [{ name: 'Cappuccino', price: 160, availability: true, stockQuantity: 50 }, { name: 'Croissant', price: 120, availability: true, stockQuantity: 50 }];
  const q = quoteFor('total for three cappuccinos and a croissant with 10% discount', products, ['Cappuccino', 'Croissant'], 5);
  // 3 x 160 + 120 = 600; 10% off = 60; GST 5% of 540 = 27.00; total 567.00
  assert.deepEqual([q.subtotal, q.discount, q.gstAmount, q.cgst, q.sgst, q.total], [600, 60, 27, 13.5, 13.5, 567]);
  const flat = quoteFor('2 croissants with ₹40 off', products, ['Croissant'], 5);
  assert.deepEqual([flat.subtotal, flat.discount, flat.total], [240, 40, 210]);
  assert.equal(quoteFor('how is gst calculated', products, [], 5), null);
});
