import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { ALL_MENU_ITEMS } from '../data/menu';
import {
  db,
  handleFirestoreError,
  OperationType,
  ORGANIZER_EMAIL,
} from '../firebase';
import {
  calculateTotalCount,
  clampCustomerName,
  sanitizeQuantity,
  type OrderQuantities,
} from '../utils/order';

const VALID_ITEM_IDS = new Set(ALL_MENU_ITEMS.map((item) => item.id));
const TEAM_ORDERS_COLLECTION = 'team_orders';
const USER_PROFILES_COLLECTION = 'user_profiles';
const MAX_TEAM_ORDERS_FETCH = 200;
export const MAX_ORDER_TOTAL_COUNT = 200;

export interface SavedUserProfile {
  customerName: string;
  lastQuantities: OrderQuantities;
}

export interface StoredTeamOrder {
  id: string;
  ownerId: string;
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

export async function checkIsOrganizer(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified) return false;
  if (email === ORGANIZER_EMAIL) return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function getUserProfile(uid: string): Promise<SavedUserProfile | null> {
  const targetPath = `${USER_PROFILES_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, USER_PROFILES_COLLECTION, uid));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    const customerName =
      typeof data.customerName === 'string' ? clampCustomerName(data.customerName) : '';
    if (!customerName) {
      return null;
    }
    return {
      customerName,
      lastQuantities: toSanitizedQuantities(data.lastQuantities),
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, targetPath);
    } catch {
      return null;
    }
  }
}

export async function saveUserProfile(params: {
  uid: string;
  customerName: string;
  lastQuantities?: OrderQuantities;
}): Promise<void> {
  const cleanName = clampCustomerName(params.customerName);
  if (!cleanName) return;

  const targetPath = `${USER_PROFILES_COLLECTION}/${params.uid}`;
  const docRef = doc(db, USER_PROFILES_COLLECTION, params.uid);
  const payload: Record<string, unknown> = {
    ownerId: params.uid,
    customerName: cleanName,
    updatedAt: serverTimestamp(),
  };

  if (params.lastQuantities !== undefined) {
    payload.lastQuantities = toSanitizedQuantities(params.lastQuantities);
  }

  try {
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, targetPath);
    } catch {
      // Non-blocking profile save; order save status is surfaced separately.
    }
  }
}

function validatePayload(customerName: string, quantities: OrderQuantities) {
  const cleanName = clampCustomerName(customerName);
  const cleanQuantities = toSanitizedQuantities(quantities);
  const totalCount = calculateTotalCount(cleanQuantities);

  if (!cleanName) {
    throw new Error('Please enter your name before submitting.');
  }
  if (totalCount <= 0 || Object.keys(cleanQuantities).length === 0) {
    throw new Error('Please select at least one item before submitting.');
  }
  if (totalCount > MAX_ORDER_TOTAL_COUNT) {
    throw new Error(
      `Please keep your order at ${MAX_ORDER_TOTAL_COUNT} items or fewer.`
    );
  }
  return { cleanName, cleanQuantities, totalCount };
}

export async function createUserOrder(params: {
  uid: string;
  customerName: string;
  quantities: OrderQuantities;
}): Promise<void> {
  const { cleanName, cleanQuantities, totalCount } = validatePayload(
    params.customerName,
    params.quantities
  );
  const targetPath = `${TEAM_ORDERS_COLLECTION}/${params.uid}`;

  try {
    await setDoc(doc(db, TEAM_ORDERS_COLLECTION, params.uid), {
      ownerId: params.uid,
      customerName: cleanName,
      quantities: cleanQuantities,
      totalCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, targetPath);
  }
}

export async function updateUserOrder(params: {
  uid: string;
  customerName: string;
  quantities: OrderQuantities;
}): Promise<void> {
  const { cleanName, cleanQuantities, totalCount } = validatePayload(
    params.customerName,
    params.quantities
  );
  const targetPath = `${TEAM_ORDERS_COLLECTION}/${params.uid}`;

  try {
    await updateDoc(doc(db, TEAM_ORDERS_COLLECTION, params.uid), {
      customerName: cleanName,
      quantities: cleanQuantities,
      totalCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, targetPath);
  }
}

export async function deleteTeamOrder(userId: string): Promise<void> {
  const targetPath = `${TEAM_ORDERS_COLLECTION}/${userId}`;
  try {
    await deleteDoc(doc(db, TEAM_ORDERS_COLLECTION, userId));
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
      const orders: StoredTeamOrder[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const quantities = toSanitizedQuantities(data.quantities);
        const computedTotal = calculateTotalCount(quantities);
        const createdAtMs = timestampToMs(data.createdAt);
        const updatedAtMs = data.updatedAt
          ? timestampToMs(data.updatedAt)
          : createdAtMs;
        return {
          id: docSnap.id,
          ownerId:
            typeof data.ownerId === 'string' ? data.ownerId : docSnap.id,
          customerName:
            typeof data.customerName === 'string' ? data.customerName : 'Guest',
          quantities,
          totalCount: computedTotal,
          createdAtMs,
          updatedAtMs,
        };
      });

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
