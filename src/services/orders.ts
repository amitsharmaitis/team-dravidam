import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { ALL_MENU_ITEMS } from '../data/menu';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  calculateTotalCount,
  clampCustomerName,
  MAX_ORDER_TOTAL_COUNT,
  nameToOrderId,
  sanitizeQuantity,
  type OrderQuantities,
} from '../utils/order';

const VALID_ITEM_IDS = new Set(ALL_MENU_ITEMS.map((item) => item.id));
const TEAM_ORDERS_COLLECTION = 'team_orders';
const MAX_TEAM_ORDERS_FETCH = 200;
export const ORDERS_LOCKED = true;
const ORDERS_LOCKED_MESSAGE =
  'Orders and prices are locked. Nobody can edit, add, or delete orders now.';
export { MAX_ORDER_TOTAL_COUNT };

export interface StoredTeamOrder {
  id: string;
  customerName: string;
  quantities: OrderQuantities;
  totalCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

function toSanitizedQuantities(raw: unknown): OrderQuantities {
  const clean: OrderQuantities = {};
  if (!raw || typeof raw !== 'object') {
    return clean;
  }
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (VALID_ITEM_IDS.has(key) && typeof val === 'number') {
      const qty = sanitizeQuantity(val);
      if (qty > 0) {
        clean[key] = qty;
      }
    }
  }
  return clean;
}

function timestampToMs(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (value && typeof value === 'object' && 'seconds' in value) {
    const secs = (value as { seconds?: number }).seconds;
    if (typeof secs === 'number') {
      return secs * 1000;
    }
  }
  return Date.now();
}

function mapDocToOrder(id: string, data: Record<string, unknown>): StoredTeamOrder {
  const quantities = toSanitizedQuantities(data.quantities);
  const computedTotal = calculateTotalCount(quantities);
  const createdAtMs = timestampToMs(data.createdAt);
  const updatedAtMs = data.updatedAt ? timestampToMs(data.updatedAt) : createdAtMs;
  return {
    id,
    customerName: typeof data.customerName === 'string' ? data.customerName : 'Guest',
    quantities,
    totalCount: computedTotal,
    createdAtMs,
    updatedAtMs,
  };
}

function validatePayload(customerName: string, quantities: OrderQuantities) {
  const cleanName = clampCustomerName(customerName);
  const cleanQuantities = toSanitizedQuantities(quantities);
  const totalCount = calculateTotalCount(cleanQuantities);

  if (!cleanName) {
    throw new Error('Please enter your name before submitting.');
  }
  if (totalCount <= 0 || Object.keys(cleanQuantities).length === 0) {
    throw new Error(
      'Please select at least one item. To remove the whole order, use Delete on Team Total.'
    );
  }
  if (totalCount > MAX_ORDER_TOTAL_COUNT) {
    throw new Error(
      `Maximum ${MAX_ORDER_TOTAL_COUNT} items allowed per person.`
    );
  }
  return { cleanName, cleanQuantities, totalCount };
}

export async function fetchTeamOrdersFromServer(): Promise<StoredTeamOrder[]> {
  const q = query(
    collection(db, TEAM_ORDERS_COLLECTION),
    limit(MAX_TEAM_ORDERS_FETCH)
  );
  try {
    const snapshot = await getDocsFromServer(q);
    const orders = snapshot.docs.map((docSnap) =>
      mapDocToOrder(docSnap.id, docSnap.data())
    );
    orders.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return orders;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, TEAM_ORDERS_COLLECTION);
  }
}

export async function saveOrderByName(params: {
  orderId?: string | null;
  customerName: string;
  quantities: OrderQuantities;
}): Promise<string> {
  if (ORDERS_LOCKED) {
    throw new Error(ORDERS_LOCKED_MESSAGE);
  }
  const { cleanName, cleanQuantities, totalCount } = validatePayload(
    params.customerName,
    params.quantities
  );
  const targetId = params.orderId?.trim() || nameToOrderId(cleanName);
  const targetPath = `${TEAM_ORDERS_COLLECTION}/${targetId}`;
  const docRef = doc(db, TEAM_ORDERS_COLLECTION, targetId);

  try {
    const existingSnap = await getDocFromServer(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        customerName: cleanName,
        quantities: cleanQuantities,
        totalCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        customerName: cleanName,
        quantities: cleanQuantities,
        totalCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    // Confirm the committed state straight from the server
    const verifiedSnap = await getDocFromServer(docRef);
    if (!verifiedSnap.exists()) {
      throw new Error('Could not verify your saved order on the server. Please try again.');
    }
    return targetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, targetPath);
  }
}

export async function deleteTeamOrder(orderId: string): Promise<void> {
  if (ORDERS_LOCKED) {
    throw new Error(ORDERS_LOCKED_MESSAGE);
  }
  const cleanId = orderId.trim();
  const targetPath = `${TEAM_ORDERS_COLLECTION}/${cleanId}`;
  const docRef = doc(db, TEAM_ORDERS_COLLECTION, cleanId);
  try {
    await deleteDoc(docRef);
    // Double-check against the server so a failed/stale delete never looks successful
    let check = await getDocFromServer(docRef);
    if (check.exists()) {
      await deleteDoc(docRef);
      check = await getDocFromServer(docRef);
      if (check.exists()) {
        throw new Error('Delete could not be confirmed by the server.');
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, targetPath);
  }
}

export function subscribeToTeamOrders(params: {
  onOrders: (orders: StoredTeamOrder[]) => void;
  onError: (message: string) => void;
}): () => void {
  const q = query(
    collection(db, TEAM_ORDERS_COLLECTION),
    limit(MAX_TEAM_ORDERS_FETCH)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs.map((docSnap) =>
        mapDocToOrder(docSnap.id, docSnap.data())
      );
      orders.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      params.onOrders(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, TEAM_ORDERS_COLLECTION);
      } catch (wrapped) {
        const msg =
          error instanceof Error ? error.message : 'Unable to load team orders.';
        params.onError(msg);
        void wrapped;
      }
    }
  );
}
