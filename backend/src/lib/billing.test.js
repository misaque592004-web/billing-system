import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBillTotals, calculateLineTotals, roundMoney } from './billing.js';

test('calculates GST after product discount', () => {
  const totals = calculateLineTotals({
    price: 100,
    discountPercent: 10,
    gstPercent: 5
  }, 2);

  assert.deepEqual(totals, {
    subtotal: 200,
    discountAmount: 20,
    billDiscountAmount: 0,
    taxableAmount: 180,
    taxAmount: 9,
    total: 189
  });
});

test('allocates a bill discount before calculating GST', () => {
  const totals = calculateBillTotals([
    { product: { id: 1, code: 'A', name: 'A', unit: 'Piece', price: 100, discountPercent: 0, gstPercent: 5 }, quantity: 1 },
    { product: { id: 2, code: 'B', name: 'B', unit: 'Piece', price: 100, discountPercent: 0, gstPercent: 18 }, quantity: 1 }
  ], 10, 'PERCENT');

  assert.equal(totals.billDiscountAmount, 20);
  assert.equal(totals.discountTotal, 20);
  assert.equal(totals.taxTotal, 20.7);
  assert.equal(totals.grandTotal, 200.7);
  assert.equal(totals.items.reduce((sum, item) => sum + item.billDiscountAmount, 0), 20);
});

test('caps a fixed bill discount at the remaining taxable amount', () => {
  const totals = calculateBillTotals([
    { product: { id: 1, code: 'A', name: 'A', unit: 'Piece', price: 10, discountPercent: 0, gstPercent: 5 }, quantity: 1 }
  ], 100, 'AMOUNT');

  assert.equal(totals.billDiscountAmount, 10);
  assert.equal(totals.grandTotal, 0);
  assert.equal(totals.items[0].taxableAmount, 0);
});

test('rounds monetary amounts to two decimal places', () => {
  assert.equal(roundMoney(1.005), 1.01);
});
