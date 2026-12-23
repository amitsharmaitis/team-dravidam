import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_MENU_ITEMS, MENU_CATEGORIES } from '../data/menu';
import {
  aggregateTeamOrders,
  buildSummaryRows,
  calculateGst,
  calculateSubtotal,
  calculateTotalCount,
  clampCustomerName,
  filterMenuCategories,
  formatIndividualBreakdownText,
  formatSummaryAsCsv,
  formatSummaryAsText,
  MAX_ORDER_TOTAL_COUNT,
  nameToOrderId,
  parseStoredOrder,
  setItemQuantity,
  validateOrder,
  type IndividualOrderInput,
} from './order';

test('menu contains all 9 categories and 67 items with unique IDs', () => {
  assert.equal(MENU_CATEGORIES.length, 9);
  assert.equal(ALL_MENU_ITEMS.length, 67);
  const ids = new Set(ALL_MENU_ITEMS.map((item) => item.id));
  assert.equal(ids.size, ALL_MENU_ITEMS.length);
  for (const item of ALL_MENU_ITEMS) {
    assert.ok(item.price > 0, `Item ${item.name} must have a positive price`);
  }
});

test('setItemQuantity adds, updates, caps at 99, and removes zero entries', () => {
  let q = setItemQuantity({}, 'plain-dosa', 1);
  assert.deepEqual(q, { 'plain-dosa': 1 });

  q = setItemQuantity(q, 'plain-dosa', 150);
  assert.equal(q['plain-dosa'], 99);

  q = setItemQuantity(q, 'jamun-kala-khattan', 2);
  assert.equal(calculateTotalCount(q), 101);

  q = setItemQuantity(q, 'plain-dosa', 0);
  assert.equal('plain-dosa' in q, false);
  assert.deepEqual(q, { 'jamun-kala-khattan': 2 });
});

test('summary rows match prompt example (Plain Dosa 1, Jamun Kala Khattan 1 -> Total 2)', () => {
  const q = { 'plain-dosa': 1, 'jamun-kala-khattan': 1 };
  const rows = buildSummaryRows(q, ALL_MENU_ITEMS);
  assert.deepEqual(rows, [
    { id: 'plain-dosa', name: 'Plain Dosa', count: 1 },
    { id: 'jamun-kala-khattan', name: 'Jamun Kala Khattan', count: 1 },
  ]);
  const total = calculateTotalCount(q);
  assert.equal(total, 2);

  // Prices are excluded from summary text and CSV
  const text = formatSummaryAsText('Aman', rows, total);
  assert.ok(text.includes('Plain Dosa'));
  assert.ok(text.includes('Jamun Kala Khattan'));
  assert.ok(text.includes('Total'));
  assert.ok(!text.includes('160'));
  assert.ok(!text.includes('120'));

  const csv = formatSummaryAsCsv(rows, total);
  assert.equal(csv, 'Item,Count\r\nPlain Dosa,1\r\nJamun Kala Khattan,1\r\nTotal,2');
});

test('subtotal and 5% GST calculation are accurate', () => {
  const q = { 'plain-dosa': 1, 'jamun-kala-khattan': 2 }; // 160 + 240 = 400
  const subtotal = calculateSubtotal(q, ALL_MENU_ITEMS);
  assert.equal(subtotal, 400);
  assert.equal(calculateGst(subtotal), 20);
});

test('validateOrder catches blank name and empty selection', () => {
  const bothBad = validateOrder('   ', 0);
  assert.equal(bothBad.valid, false);
  assert.ok(bothBad.nameError);
  assert.ok(bothBad.itemsError);

  const nameOnly = validateOrder('Priya', 0);
  assert.equal(nameOnly.valid, false);
  assert.equal(nameOnly.nameError, null);
  assert.ok(nameOnly.itemsError);

  const itemsOnly = validateOrder('', 2);
  assert.equal(itemsOnly.valid, false);
  assert.ok(itemsOnly.nameError);
  assert.equal(itemsOnly.itemsError, null);

  const ok = validateOrder('Priya', 2);
  assert.equal(ok.valid, true);
});

test('filterMenuCategories matches item name, group label, and category id', () => {
  const specials = filterMenuCategories(MENU_CATEGORIES, 'dravidam special', 'all');
  assert.equal(specials.length, 1);
  assert.equal(specials[0].items.length, 3);

  const healthy = filterMenuCategories(MENU_CATEGORIES, '', 'healthy-menu');
  assert.equal(healthy.length, 1);
  assert.equal(healthy[0].items.length, 3);

  const none = filterMenuCategories(MENU_CATEGORIES, 'zzznonexistent', 'all');
  assert.equal(none.length, 0);
});

test('aggregateTeamOrders sums multiple individual orders accurately without prices', () => {
  const orders: IndividualOrderInput[] = [
    { customerName: 'Aman', quantities: { 'plain-dosa': 1, 'jamun-kala-khattan': 1 } },
    { customerName: 'Priya', quantities: { 'plain-dosa': 2, 'masala-dosa': 1 } },
  ];
  const combined = aggregateTeamOrders(orders, ALL_MENU_ITEMS);
  assert.equal(combined.orderCount, 2);
  assert.equal(combined.totalCount, 5);
  assert.deepEqual(combined.rows, [
    { id: 'plain-dosa', name: 'Plain Dosa', count: 3 },
    { id: 'masala-dosa', name: 'Masala Dosa', count: 1 },
    { id: 'jamun-kala-khattan', name: 'Jamun Kala Khattan', count: 1 },
  ]);

  const breakdown = formatIndividualBreakdownText(orders, ALL_MENU_ITEMS);
  assert.ok(breakdown.includes('Aman (Total: 2)'));
  assert.ok(breakdown.includes('Priya (Total: 3)'));
  assert.ok(!breakdown.includes('₹'));
});

test('clampCustomerName trims and enforces 80-char maximum', () => {
  assert.equal(clampCustomerName('  Aman  '), 'Aman');
  assert.equal(clampCustomerName('A'.repeat(120)).length, 80);
});

test('parseStoredOrder safely handles malformed JSON, unknown IDs, and invalid submitted flag', () => {
  const validIds = new Set(ALL_MENU_ITEMS.map((item) => item.id));
  const broken = parseStoredOrder('{bad json', validIds);
  assert.deepEqual(broken, {
    customerName: '',
    quantities: {},
    submitted: false,
    submittedAt: null,
  });

  const withUnknown = parseStoredOrder(
    JSON.stringify({
      customerName: 'Rohan',
      quantities: { 'plain-dosa': 2, 'deleted-dish': 5, 'bad-qty': 'two' },
      submitted: true,
      submittedAt: '2026-12-22T10:00:00.000Z',
    }),
    validIds
  );
  assert.equal(withUnknown.customerName, 'Rohan');
  assert.deepEqual(withUnknown.quantities, { 'plain-dosa': 2 });
  assert.equal(withUnknown.submitted, true);

  const submittedWithoutName = parseStoredOrder(
    JSON.stringify({ customerName: '   ', quantities: { 'plain-dosa': 1 }, submitted: true }),
    validIds
  );
  assert.equal(submittedWithoutName.submitted, false);
});

test('nameToOrderId produces deterministic Firestore-safe IDs', () => {
  assert.equal(nameToOrderId('Aman Munjal'), 'aman-munjal');
  assert.equal(nameToOrderId('  Priya  Nair!  '), 'priya-nair');
  assert.equal(nameToOrderId('A'.repeat(120)).length, 80);
  assert.match(nameToOrderId('***'), /^guest-\d+$/);
});

test('setItemQuantity enforces maximum 4 total items per order when maxTotal is set', () => {
  assert.equal(MAX_ORDER_TOTAL_COUNT, 4);

  // Up to four items allowed, fifth blocked
  let q = setItemQuantity({}, 'plain-dosa', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'masala-dosa', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'curd-rice', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'jamun-kala-khattan', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'lemon-rice', 1, MAX_ORDER_TOTAL_COUNT);
  assert.equal(calculateTotalCount(q), 4);
  assert.equal('lemon-rice' in q, false);

  // Increasing an existing item past total 4 is blocked
  q = setItemQuantity(q, 'plain-dosa', 2, MAX_ORDER_TOTAL_COUNT);
  assert.equal(q['plain-dosa'], 1);

  // Four of the same item allowed, capped at 4
  let same = setItemQuantity({}, 'plain-dosa', 7, MAX_ORDER_TOTAL_COUNT);
  assert.deepEqual(same, { 'plain-dosa': 4 });

  // Reducing lets another item be added
  same = setItemQuantity(same, 'plain-dosa', 3, MAX_ORDER_TOTAL_COUNT);
  same = setItemQuantity(same, 'curd-rice', 1, MAX_ORDER_TOTAL_COUNT);
  assert.deepEqual(same, { 'plain-dosa': 3, 'curd-rice': 1 });
});
