import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_MENU_ITEMS, MENU_CATEGORIES } from '../data/menu';
import {
  aggregateTeamOrders,
  buildSummaryRows,
  calculateGst,
  calculatePriceBreakdown,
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

test('menu contains all 9 categories and 77 items with unique IDs', () => {
  assert.equal(MENU_CATEGORIES.length, 9);
  assert.equal(ALL_MENU_ITEMS.length, 77);
  const ids = new Set(ALL_MENU_ITEMS.map((item) => item.id));
  assert.equal(ids.size, ALL_MENU_ITEMS.length);
  for (const item of ALL_MENU_ITEMS) {
    assert.ok(
      item.price > 0 || Boolean(item.priceLabel),
      `Item ${item.name} must have a positive price or a priceLabel`
    );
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

test('summary rows include accurate item-wise prices, SGST (2.5%), CGST (2.5%), Total GST (5%), and exports', () => {
  const q = { 'plain-dosa': 1, 'jamun-kala-khattan': 1 }; // 175 + 135 = 310
  const rows = buildSummaryRows(q, ALL_MENU_ITEMS);
  assert.deepEqual(rows, [
    {
      id: 'plain-dosa',
      name: 'Plain Dosa',
      count: 1,
      unitPrice: 175,
      priceLabel: undefined,
      lineTotal: 175,
    },
    {
      id: 'jamun-kala-khattan',
      name: 'Jamun Kala Khatta',
      count: 1,
      unitPrice: 135,
      priceLabel: undefined,
      lineTotal: 135,
    },
  ]);
  const total = calculateTotalCount(q);
  assert.equal(total, 2);

  const pricing = calculatePriceBreakdown(rows);
  assert.deepEqual(pricing, {
    subtotal: 310,
    sgst: 7.75,
    cgst: 7.75,
    totalGst: 15.5,
    estimatedTotal: 325.5,
    hasMrpItems: false,
  });

  const text = formatSummaryAsText('Aman', rows, total, pricing);
  assert.ok(text.includes('Plain Dosa'));
  assert.ok(text.includes('Jamun Kala Khatta'));
  assert.ok(text.includes('SGST (2.5%)'));
  assert.ok(text.includes('CGST (2.5%)'));
  assert.ok(text.includes('Total GST (5%)'));
  assert.ok(text.includes('₹325.50'));

  const csv = formatSummaryAsCsv(rows, total, pricing);
  assert.equal(
    csv,
    [
      'Item,Count,Unit Price,Amount',
      'Plain Dosa,1,175.00,175.00',
      'Jamun Kala Khatta,1,135.00,135.00',
      'Total Items,2,,',
      'Subtotal,,,310.00',
      'SGST (2.5%),,,7.75',
      'CGST (2.5%),,,7.75',
      'Total GST (5%),,,15.50',
      'Estimated Total,,,325.50',
    ].join('\r\n')
  );
});

test('subtotal, SGST/CGST rounding, and MRP exclusion are accurate', () => {
  const q = { 'plain-dosa': 1, 'jamun-kala-khattan': 2 }; // 175 + 270 = 445
  const subtotal = calculateSubtotal(q, ALL_MENU_ITEMS);
  assert.equal(subtotal, 445);
  assert.equal(calculateGst(subtotal), 22.25);

  const rows = buildSummaryRows(q, ALL_MENU_ITEMS);
  const pricing = calculatePriceBreakdown(rows);
  // 445 * 0.025 = 11.125 -> 11.13 each -> total GST 22.26 -> total 467.26 (SGST + CGST === Total GST exactly)
  assert.equal(pricing.sgst, 11.13);
  assert.equal(pricing.cgst, 11.13);
  assert.equal(pricing.totalGst, 22.26);
  assert.equal(pricing.estimatedTotal, 467.26);

  // MRP items excluded from taxable subtotal & flagged
  const withMrp = buildSummaryRows({ 'plain-dosa': 1, 'coca-cola-can': 1 }, ALL_MENU_ITEMS);
  const mrpPricing = calculatePriceBreakdown(withMrp);
  assert.equal(mrpPricing.subtotal, 175);
  assert.equal(mrpPricing.hasMrpItems, true);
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

test('aggregateTeamOrders sums multiple individual orders with exact GST totals', () => {
  const orders: IndividualOrderInput[] = [
    { customerName: 'Aman', quantities: { 'plain-dosa': 1, 'jamun-kala-khattan': 1 } },
    { customerName: 'Priya', quantities: { 'plain-dosa': 2, 'masala-dosa': 1 } },
  ];
  // 3 * 175 (525) + 1 * 195 (195) + 1 * 135 (135) = 855
  const combined = aggregateTeamOrders(orders, ALL_MENU_ITEMS);
  assert.equal(combined.orderCount, 2);
  assert.equal(combined.totalCount, 5);
  assert.equal(combined.pricing.subtotal, 855);
  assert.equal(combined.pricing.sgst, 21.38);
  assert.equal(combined.pricing.cgst, 21.38);
  assert.equal(combined.pricing.totalGst, 42.76);
  assert.equal(combined.pricing.estimatedTotal, 897.76);

  const breakdown = formatIndividualBreakdownText(orders, ALL_MENU_ITEMS);
  assert.ok(breakdown.includes('Aman (Items: 2, Est. Total: ₹325.50)'));
  assert.ok(breakdown.includes('Priya (Items: 3, Est. Total: ₹572.26)'));
  assert.ok(breakdown.includes('SGST (2.5%)'));
  assert.ok(breakdown.includes('CGST (2.5%)'));
  assert.ok(breakdown.includes('₹897.76'));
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

  let q = setItemQuantity({}, 'plain-dosa', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'masala-dosa', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'curd-rice', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'jamun-kala-khattan', 1, MAX_ORDER_TOTAL_COUNT);
  q = setItemQuantity(q, 'lemon-rice', 1, MAX_ORDER_TOTAL_COUNT);
  assert.equal(calculateTotalCount(q), 4);
  assert.equal('lemon-rice' in q, false);

  q = setItemQuantity(q, 'plain-dosa', 2, MAX_ORDER_TOTAL_COUNT);
  assert.equal(q['plain-dosa'], 1);

  let same = setItemQuantity({}, 'plain-dosa', 7, MAX_ORDER_TOTAL_COUNT);
  assert.deepEqual(same, { 'plain-dosa': 4 });

  same = setItemQuantity(same, 'plain-dosa', 3, MAX_ORDER_TOTAL_COUNT);
  same = setItemQuantity(same, 'curd-rice', 1, MAX_ORDER_TOTAL_COUNT);
  assert.deepEqual(same, { 'plain-dosa': 3, 'curd-rice': 1 });
});
