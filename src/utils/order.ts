import { GST_RATE, type MenuCategory, type MenuItem } from '../data/menu';

export type OrderQuantities = Record<string, number>;

export interface SummaryRow {
  id: string;
  name: string;
  count: number;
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
  return items.reduce((sum, item) => {
    const qty = sanitizeQuantity(quantities[item.id] ?? 0);
    return sum + qty * item.price;
  }, 0);
}

export function calculateGst(subtotal: number, rate: number = GST_RATE): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return 0;
  }
  return Math.round(subtotal * rate * 100) / 100;
}

export function buildSummaryRows(quantities: OrderQuantities, items: MenuItem[]): SummaryRow[] {
  const rows: SummaryRow[] = [];
  for (const item of items) {
    const count = sanitizeQuantity(quantities[item.id] ?? 0);
    if (count > 0) {
      rows.push({ id: item.id, name: item.name, count });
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
      rows.push({ id: item.id, name: item.name, count });
      totalCount += count;
    }
  }
  return {
    rows,
    totalCount,
    orderCount: orders.length,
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

export function formatSummaryAsText(
  customerName: string,
  rows: SummaryRow[],
  totalCount: number
): string {
  const lines: string[] = [];
  const cleanName = customerName.trim();
  if (cleanName) {
    lines.push(`Dravidam Team Party Order — ${cleanName}`);
  } else {
    lines.push('Dravidam Team Party Order');
  }
  lines.push('');

  const itemWidth = Math.max('Item'.length, 'Total'.length, ...rows.map((r) => r.name.length));
  lines.push(`${'Item'.padEnd(itemWidth)}  Count`);
  lines.push(`${'-'.repeat(itemWidth)}  -----`);
  for (const row of rows) {
    lines.push(`${row.name.padEnd(itemWidth)}  ${String(row.count).padStart(5)}`);
  }
  lines.push(`${'-'.repeat(itemWidth)}  -----`);
  lines.push(`${'Total'.padEnd(itemWidth)}  ${String(totalCount).padStart(5)}`);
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
    lines.push(`${order.customerName.trim()} (Total: ${total})`);
    for (const row of rows) {
      lines.push(`  - ${row.name}: ${row.count}`);
    }
    lines.push('');
  }
  const combined = aggregateTeamOrders(orders, items);
  lines.push(formatSummaryAsText(`Combined (${combined.orderCount} orders)`, combined.rows, combined.totalCount));
  return lines.join('\n');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatSummaryAsCsv(rows: SummaryRow[], totalCount: number): string {
  const lines = ['Item,Count'];
  for (const row of rows) {
    lines.push(`${escapeCsvCell(row.name)},${row.count}`);
  }
  lines.push(`Total,${totalCount}`);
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

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
