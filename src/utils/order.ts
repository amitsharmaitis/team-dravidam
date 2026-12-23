import { GST_RATE, type MenuCategory, type MenuItem } from '../data/menu';

export type OrderQuantities = Record<string, number>;

export interface SummaryRow {
  id: string;
  name: string;
  count: number;
  unitPrice: number;
  priceLabel?: string;
  lineTotal: number;
}

export interface PriceBreakdown {
  subtotal: number;
  sgst: number;
  cgst: number;
  totalGst: number;
  estimatedTotal: number;
  hasMrpItems: boolean;
}

export interface PersistedOrderState {
  customerName: string;
  quantities: OrderQuantities;
  submitted: boolean;
  submittedAt: string | null;
}

export interface OrderValidationResult {
  valid: boolean;
  nameError: string | null;
  itemsError: string | null;
}

export const STORAGE_KEY = 'dravidam_team_party_order_v1';
export const MAX_ITEM_QTY = 99;
export const MAX_ORDER_TOTAL_COUNT = 4;
export const CUSTOMER_NAME_MAX_LENGTH = 80;
export const SGST_RATE = 0.025;
export const CGST_RATE = 0.025;
export { GST_RATE };

export function roundCurrency(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function clampCustomerName(name: string): string {
  return name.trim().slice(0, CUSTOMER_NAME_MAX_LENGTH);
}

export function sanitizeQuantity(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.min(MAX_ITEM_QTY, Math.floor(value));
}

export function setItemQuantity(
  quantities: OrderQuantities,
  itemId: string,
  nextQty: number,
  maxTotal?: number
): OrderQuantities {
  let sanitized = sanitizeQuantity(nextQty);
  if (maxTotal !== undefined && sanitized > 0) {
    const currentItemQty = sanitizeQuantity(quantities[itemId] ?? 0);
    const otherTotal = calculateTotalCount(quantities) - currentItemQty;
    const allowedForItem = Math.max(0, Math.floor(maxTotal) - otherTotal);
    sanitized = Math.min(sanitized, allowedForItem);
  }
  if (sanitized === 0) {
    if (!(itemId in quantities)) {
      return quantities;
    }
    const copy = { ...quantities };
    delete copy[itemId];
    return copy;
  }
  return { ...quantities, [itemId]: sanitized };
}

export function calculateTotalCount(quantities: OrderQuantities): number {
  return Object.values(quantities).reduce((sum, qty) => sum + sanitizeQuantity(qty), 0);
}

export function calculateSubtotal(quantities: OrderQuantities, items: MenuItem[]): number {
  return roundCurrency(
    items.reduce((sum, item) => {
      if (item.priceLabel) return sum;
      const qty = sanitizeQuantity(quantities[item.id] ?? 0);
      return sum + qty * item.price;
    }, 0)
  );
}

export function calculateGst(subtotal: number, rate: number = GST_RATE): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return 0;
  }
  return roundCurrency(subtotal * rate);
}

export function calculatePriceBreakdown(rows: SummaryRow[]): PriceBreakdown {
  let subtotal = 0;
  let hasMrpItems = false;

  for (const row of rows) {
    if (row.priceLabel) {
      hasMrpItems = true;
      continue;
    }
    subtotal += row.lineTotal;
  }

  subtotal = roundCurrency(subtotal);
  const sgst = roundCurrency(subtotal * SGST_RATE);
  const cgst = roundCurrency(subtotal * CGST_RATE);
  const totalGst = roundCurrency(sgst + cgst);
  const estimatedTotal = roundCurrency(subtotal + totalGst);

  return {
    subtotal,
    sgst,
    cgst,
    totalGst,
    estimatedTotal,
    hasMrpItems,
  };
}

export function buildSummaryRows(quantities: OrderQuantities, items: MenuItem[]): SummaryRow[] {
  const rows: SummaryRow[] = [];
  for (const item of items) {
    const count = sanitizeQuantity(quantities[item.id] ?? 0);
    if (count > 0) {
      const unitPrice = item.priceLabel ? 0 : item.price;
      rows.push({
        id: item.id,
        name: item.name,
        count,
        unitPrice,
        priceLabel: item.priceLabel,
        lineTotal: roundCurrency(count * unitPrice),
      });
    }
  }
  return rows;
}

export interface IndividualOrderInput {
  customerName: string;
  quantities: OrderQuantities;
}

export interface AggregatedTeamSummary {
  rows: SummaryRow[];
  totalCount: number;
  orderCount: number;
  pricing: PriceBreakdown;
}

export function aggregateTeamOrders(
  orders: IndividualOrderInput[],
  items: MenuItem[]
): AggregatedTeamSummary {
  const combined: Record<string, number> = {};
  for (const order of orders) {
    for (const [itemId, rawQty] of Object.entries(order.quantities)) {
      const qty = sanitizeQuantity(rawQty);
      if (qty > 0) {
        combined[itemId] = (combined[itemId] ?? 0) + qty;
      }
    }
  }

  const rows: SummaryRow[] = [];
  let totalCount = 0;
  for (const item of items) {
    const count = combined[item.id] ?? 0;
    if (count > 0) {
      const unitPrice = item.priceLabel ? 0 : item.price;
      rows.push({
        id: item.id,
        name: item.name,
        count,
        unitPrice,
        priceLabel: item.priceLabel,
        lineTotal: roundCurrency(count * unitPrice),
      });
      totalCount += count;
    }
  }
  return {
    rows,
    totalCount,
    orderCount: orders.length,
    pricing: calculatePriceBreakdown(rows),
  };
}

export function validateOrder(customerName: string, totalCount: number): OrderValidationResult {
  const trimmedName = customerName.trim();
  const nameError = trimmedName.length === 0 ? 'Please enter your name before submitting.' : null;
  const itemsError = totalCount <= 0 ? 'Please select at least one item from the menu.' : null;
  return {
    valid: nameError === null && itemsError === null,
    nameError,
    itemsError,
  };
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatMoney(amount: number): string {
  return `₹${roundCurrency(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRowPrice(row: SummaryRow): string {
  return row.priceLabel ?? formatCurrency(row.unitPrice);
}

export function formatRowAmount(row: SummaryRow): string {
  return row.priceLabel ?? formatMoney(row.lineTotal);
}

export function formatSummaryAsText(
  customerName: string,
  rows: SummaryRow[],
  totalCount: number,
  pricing?: PriceBreakdown
): string {
  const breakdown = pricing ?? calculatePriceBreakdown(rows);
  const lines: string[] = [];
  const cleanName = customerName.trim();
  if (cleanName) {
    lines.push(`Dravidam Team Party Order — ${cleanName}`);
  } else {
    lines.push('Dravidam Team Party Order');
  }
  lines.push('');

  const itemWidth = Math.max('Item'.length, 'Total Items'.length, ...rows.map((r) => r.name.length));
  lines.push(`${'Item'.padEnd(itemWidth)}  Qty    Price    Amount`);
  lines.push(`${'-'.repeat(itemWidth)}  ---  -------  --------`);
  for (const row of rows) {
    lines.push(
      `${row.name.padEnd(itemWidth)}  ${String(row.count).padStart(3)}  ${formatRowPrice(row).padStart(7)}  ${formatRowAmount(row).padStart(8)}`
    );
  }
  lines.push(`${'-'.repeat(itemWidth)}  ---  -------  --------`);
  lines.push(`${'Total Items'.padEnd(itemWidth)}  ${String(totalCount).padStart(3)}`);
  lines.push(`${'Subtotal'.padEnd(itemWidth)}              ${formatMoney(breakdown.subtotal).padStart(8)}`);
  lines.push(`${'SGST (2.5%)'.padEnd(itemWidth)}              ${formatMoney(breakdown.sgst).padStart(8)}`);
  lines.push(`${'CGST (2.5%)'.padEnd(itemWidth)}              ${formatMoney(breakdown.cgst).padStart(8)}`);
  lines.push(`${'Total GST (5%)'.padEnd(itemWidth)}              ${formatMoney(breakdown.totalGst).padStart(8)}`);
  lines.push(`${'Estimated Total'.padEnd(itemWidth)}              ${formatMoney(breakdown.estimatedTotal).padStart(8)}`);
  if (breakdown.hasMrpItems) {
    lines.push('');
    lines.push('Note: Items marked MRP are excluded from the estimated subtotal and GST.');
  }
  return lines.join('\n');
}

export function formatIndividualBreakdownText(
  orders: IndividualOrderInput[],
  items: MenuItem[]
): string {
  const lines: string[] = ['Dravidam Team Party — Individual Orders', ''];
  for (const order of orders) {
    const rows = buildSummaryRows(order.quantities, items);
    const total = calculateTotalCount(order.quantities);
    const pricing = calculatePriceBreakdown(rows);
    lines.push(`${order.customerName.trim()} (Items: ${total}, Est. Total: ${formatMoney(pricing.estimatedTotal)})`);
    for (const row of rows) {
      lines.push(`  - ${row.name} × ${row.count} (${formatRowPrice(row)} each) = ${formatRowAmount(row)}`);
    }
    lines.push(
      `    Subtotal: ${formatMoney(pricing.subtotal)} | SGST (2.5%): ${formatMoney(pricing.sgst)} | CGST (2.5%): ${formatMoney(pricing.cgst)} | Total GST (5%): ${formatMoney(pricing.totalGst)} | Est. Total: ${formatMoney(pricing.estimatedTotal)}`
    );
    lines.push('');
  }
  const combined = aggregateTeamOrders(orders, items);
  lines.push(
    formatSummaryAsText(
      `Combined (${combined.orderCount} orders)`,
      combined.rows,
      combined.totalCount,
      combined.pricing
    )
  );
  return lines.join('\n');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatSummaryAsCsv(
  rows: SummaryRow[],
  totalCount: number,
  pricing?: PriceBreakdown
): string {
  const breakdown = pricing ?? calculatePriceBreakdown(rows);
  const lines = ['Item,Count,Unit Price,Amount'];
  for (const row of rows) {
    const unitCell = row.priceLabel ?? row.unitPrice.toFixed(2);
    const amountCell = row.priceLabel ?? row.lineTotal.toFixed(2);
    lines.push(`${escapeCsvCell(row.name)},${row.count},${escapeCsvCell(unitCell)},${escapeCsvCell(amountCell)}`);
  }
  lines.push(`Total Items,${totalCount},,`);
  lines.push(`Subtotal,,,${breakdown.subtotal.toFixed(2)}`);
  lines.push(`SGST (2.5%),,,${breakdown.sgst.toFixed(2)}`);
  lines.push(`CGST (2.5%),,,${breakdown.cgst.toFixed(2)}`);
  lines.push(`Total GST (5%),,,${breakdown.totalGst.toFixed(2)}`);
  lines.push(`Estimated Total,,,${breakdown.estimatedTotal.toFixed(2)}`);
  return lines.join('\r\n');
}

export function filterMenuCategories(
  categories: MenuCategory[],
  searchQuery: string,
  activeCategoryId: string
): MenuCategory[] {
  const query = searchQuery.trim().toLowerCase();
  return categories
    .filter((cat) => activeCategoryId === 'all' || cat.id === activeCategoryId)
    .map((cat) => {
      if (!query) {
        return cat;
      }
      const matchedItems = cat.items.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          cat.title.toLowerCase().includes(query) ||
          (item.group ? item.group.toLowerCase().includes(query) : false)
      );
      return { ...cat, items: matchedItems };
    })
    .filter((cat) => cat.items.length > 0);
}

export function createEmptyOrderState(): PersistedOrderState {
  return {
    customerName: '',
    quantities: {},
    submitted: false,
    submittedAt: null,
  };
}

export function parseStoredOrder(raw: string | null, validIds: Set<string>): PersistedOrderState {
  if (!raw) {
    return createEmptyOrderState();
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedOrderState>;
    const customerName =
      typeof parsed.customerName === 'string'
        ? parsed.customerName.slice(0, CUSTOMER_NAME_MAX_LENGTH)
        : '';
    const quantities: OrderQuantities = {};
    if (parsed.quantities && typeof parsed.quantities === 'object') {
      for (const [key, val] of Object.entries(parsed.quantities)) {
        if (validIds.has(key) && typeof val === 'number') {
          const clean = sanitizeQuantity(val);
          if (clean > 0) {
            quantities[key] = clean;
          }
        }
      }
    }
    const totalCount = calculateTotalCount(quantities);
    const canBeSubmitted =
      parsed.submitted === true && customerName.trim().length > 0 && totalCount > 0;
    return {
      customerName,
      quantities,
      submitted: canBeSubmitted,
      submittedAt: canBeSubmitted && typeof parsed.submittedAt === 'string' ? parsed.submittedAt : null,
    };
  } catch {
    return createEmptyOrderState();
  }
}

export function nameToOrderId(name: string): string {
  const cleaned = clampCustomerName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || `guest-${Date.now()}`;
}
