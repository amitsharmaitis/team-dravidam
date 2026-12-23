import { AlertCircle, Image as ImageIcon, Search, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MenuCategorySection } from './components/MenuCategorySection';
import { MenuPhotoModal } from './components/MenuPhotoModal';
import { OrderBasket } from './components/OrderBasket';
import { OrderSummary } from './components/OrderSummary';
import { StickyHeader, type AppView } from './components/StickyHeader';
import { TeamOrdersView } from './components/TeamOrdersView';
import { ALL_MENU_ITEMS, MENU_CATEGORIES } from './data/menu';
import {
  deleteTeamOrder,
  fetchTeamOrdersFromServer,
  MAX_ORDER_TOTAL_COUNT,
  saveOrderByName,
  subscribeToTeamOrders,
  type StoredTeamOrder,
} from './services/orders';
import {
  buildSummaryRows,
  calculateTotalCount,
  clampCustomerName,
  createEmptyOrderState,
  CUSTOMER_NAME_MAX_LENGTH,
  filterMenuCategories,
  nameToOrderId,
  parseStoredOrder,
  setItemQuantity,
  STORAGE_KEY,
  validateOrder,
  type PersistedOrderState,
} from './utils/order';

const VALID_ITEM_IDS = new Set(ALL_MENU_ITEMS.map((item) => item.id));
const ACTIVE_ORDER_ID_KEY = 'dravidam_active_order_id_v1';

function toFriendlyError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      return fallback;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

function loadInitialState(): PersistedOrderState {
  if (typeof window === 'undefined') {
    return createEmptyOrderState();
  }
  try {
    return parseStoredOrder(window.localStorage.getItem(STORAGE_KEY), VALID_ITEM_IDS);
  } catch {
    return createEmptyOrderState();
  }
}

function loadInitialActiveOrderId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(ACTIVE_ORDER_ID_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [draft, setDraft] = useState<PersistedOrderState>(loadInitialState);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(loadInitialActiveOrderId);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>('order');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [menuPhotoOpen, setMenuPhotoOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const savedOwnDraftRef = useRef<PersistedOrderState | null>(null);

  const editingOtherOrder = Boolean(
    isEditing && editingOrderId && editingOrderId !== activeOrderId
  );

  // Live team orders (publicly readable)
  const [teamOrders, setTeamOrders] = useState<StoredTeamOrder[]>([]);
  const [teamLoading, setTeamLoading] = useState(true);
  const [teamError, setTeamError] = useState<string | null>(null);

  // Save status
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  // Persist user's own local draft (never overwrite it while editing another teammate's order)
  useEffect(() => {
    if (editingOtherOrder) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...draft, submitted: false }));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [draft, editingOtherOrder]);

  // Persist active submitted order ID locally
  useEffect(() => {
    try {
      if (activeOrderId) {
        window.localStorage.setItem(ACTIVE_ORDER_ID_KEY, activeOrderId);
      } else {
        window.localStorage.removeItem(ACTIVE_ORDER_ID_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeOrderId]);

  // Subscribe to live /team_orders
  useEffect(() => {
    setTeamLoading(true);
    const unsubscribe = subscribeToTeamOrders({
      onOrders: (nextOrders) => {
        setTeamOrders(nextOrders);
        setTeamLoading(false);
        setTeamError(null);
      },
      onError: (message) => {
        setTeamError(message);
        setTeamLoading(false);
      },
    });
    return unsubscribe;
  }, []);

  // Automatically clear stale activeOrderId if someone deleted it from the server
  useEffect(() => {
    if (teamLoading || !activeOrderId) return;
    if (!teamOrders.some((o) => o.id === activeOrderId)) {
      setActiveOrderId(null);
    }
  }, [teamLoading, activeOrderId, teamOrders]);

  // Resolve current user's submitted order from live Firestore list
  const myOrder = useMemo(() => {
    if (!activeOrderId) return null;
    return teamOrders.find((o) => o.id === activeOrderId) ?? null;
  }, [activeOrderId, teamOrders]);

  const totalCount = useMemo(
    () => calculateTotalCount(draft.quantities),
    [draft.quantities]
  );
  const remainingSlots = Math.max(0, MAX_ORDER_TOTAL_COUNT - totalCount);
  const selectedRows = useMemo(
    () => buildSummaryRows(draft.quantities, ALL_MENU_ITEMS),
    [draft.quantities]
  );
  const myOrderRows = useMemo(
    () => (myOrder ? buildSummaryRows(myOrder.quantities, ALL_MENU_ITEMS) : []),
    [myOrder]
  );
  const visibleCategories = useMemo(
    () => filterMenuCategories(MENU_CATEGORIES, searchQuery, activeCategory),
    [searchQuery, activeCategory]
  );

  const validation = useMemo(() => {
    const base = validateOrder(draft.customerName, totalCount);
    if (!base.itemsError && totalCount > MAX_ORDER_TOTAL_COUNT) {
      return {
        valid: false,
        nameError: base.nameError,
        itemsError: `Maximum ${MAX_ORDER_TOTAL_COUNT} items allowed per person.`,
      };
    }
    if (base.itemsError && isEditing) {
      return {
        valid: false,
        nameError: base.nameError,
        itemsError: 'Select at least one item, or use Delete on Team Total to remove this order.',
      };
    }
    return base;
  }, [draft.customerName, totalCount, isEditing]);

  const displayedNameError = attemptedSubmit ? validation.nameError : null;
  const displayedItemsError = attemptedSubmit ? validation.itemsError : null;

  const restoreOwnDraftIfSaved = () => {
    if (savedOwnDraftRef.current) {
      setDraft(savedOwnDraftRef.current);
      savedOwnDraftRef.current = null;
    }
  };

  const handleNameChange = (value: string) => {
    setDraft((prev) => ({
      ...prev,
      customerName: value.slice(0, CUSTOMER_NAME_MAX_LENGTH),
    }));
  };

  const handleQuantityChange = (itemId: string, nextQty: number) => {
    setDraft((prev) => ({
      ...prev,
      quantities: setItemQuantity(prev.quantities, itemId, nextQty, MAX_ORDER_TOTAL_COUNT),
    }));
  };

  const handleClearItems = () => {
    setDraft((prev) => ({ ...prev, quantities: {} }));
    setAttemptedSubmit(false);
  };

  const handleStartEdit = (orderToEdit?: StoredTeamOrder) => {
    const target = orderToEdit ?? myOrder;
    if (!target) return;

    if (target.id !== activeOrderId) {
      savedOwnDraftRef.current = { ...draft, quantities: { ...draft.quantities } };
    } else {
      savedOwnDraftRef.current = null;
    }

    setDraft({
      customerName: target.customerName,
      quantities: { ...target.quantities },
      submitted: false,
      submittedAt: null,
    });
    setEditingOrderId(target.id);
    setAttemptedSubmit(false);
    setSaveState('idle');
    setSaveError(null);
    setSearchQuery('');
    setActiveCategory('all');
    setIsEditing(true);
    setActiveView('order');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    const wasOther = editingOtherOrder;
    restoreOwnDraftIfSaved();
    setIsEditing(false);
    setEditingOrderId(null);
    setAttemptedSubmit(false);
    setSaveState('idle');
    setSaveError(null);
    if (wasOther) {
      setActiveView('team');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewOrder = () => {
    savedOwnDraftRef.current = null;
    setActiveOrderId(null);
    setEditingOrderId(null);
    setIsEditing(false);
    setAttemptedSubmit(false);
    setSaveState('idle');
    setSaveError(null);
    setSearchQuery('');
    setActiveCategory('all');
    setDraft(createEmptyOrderState());
    setActiveView('order');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 60);
  };

  const handleDeleteOrder = async (orderId: string) => {
    await deleteTeamOrder(orderId);
    // Remove locally immediately and confirm fresh list from server
    setTeamOrders((prev) => prev.filter((o) => o.id !== orderId));
    try {
      const fresh = await fetchTeamOrdersFromServer();
      setTeamOrders(fresh);
    } catch {
      // Live onSnapshot listener will keep state synced
    }

    if (orderId === activeOrderId) {
      setActiveOrderId(null);
    }
    if (orderId === editingOrderId) {
      restoreOwnDraftIfSaved();
      setEditingOrderId(null);
      setIsEditing(false);
    }
    // Clear matching local draft quantities so an accidental Submit won't recreate the deleted order
    if (!editingOtherOrder && draft.customerName.trim() && nameToOrderId(draft.customerName) === orderId) {
      setDraft((prev) => ({
        ...prev,
        quantities: {},
        submitted: false,
        submittedAt: null,
      }));
    }
  };

  const handleSubmit = async () => {
    setAttemptedSubmit(true);
    if (!validation.valid) {
      if (validation.nameError && nameInputRef.current) {
        nameInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        nameInputRef.current.focus();
      }
      return;
    }

    const cleanName = clampCustomerName(draft.customerName);
    const snapshotQuantities = { ...draft.quantities };
    const wasEditingOther = editingOtherOrder;
    setSaveState('saving');
    setSaveError(null);

    try {
      const savedId = await saveOrderByName({
        orderId: isEditing ? editingOrderId : null,
        customerName: cleanName,
        quantities: snapshotQuantities,
      });

      try {
        const fresh = await fetchTeamOrdersFromServer();
        setTeamOrders(fresh);
      } catch {
        // Live onSnapshot listener will keep state synced
      }

      setEditingOrderId(null);
      setSaveState('saved');
      setIsEditing(false);
      setAttemptedSubmit(false);

      if (wasEditingOther) {
        // Preserve the current user's own saved name/order and return to Team Total
        restoreOwnDraftIfSaved();
        setActiveView('team');
      } else {
        savedOwnDraftRef.current = null;
        setActiveOrderId(savedId);
        setDraft({
          customerName: cleanName,
          quantities: snapshotQuantities,
          submitted: false,
          submittedAt: null,
        });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSaveState('error');
      setSaveError(toFriendlyError(err, 'Could not save your order. Please try again.'));
    }
  };

  const handleViewTeamOrders = () => {
    setActiveView('team');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showSummary = Boolean(myOrder && !isEditing);

  return (
    <div className="min-h-screen bg-cream text-espresso flex flex-col">
      <StickyHeader
        customerName={
          editingOtherOrder
            ? savedOwnDraftRef.current?.customerName ?? ''
            : showSummary && myOrder
              ? myOrder.customerName
              : draft.customerName
        }
        totalCount={
          editingOtherOrder
            ? calculateTotalCount(savedOwnDraftRef.current?.quantities ?? {})
            : showSummary && myOrder
              ? myOrder.totalCount
              : totalCount
        }
        activeView={activeView}
        teamOrdersCount={teamOrders.length}
        hasExistingOrder={Boolean(myOrder)}
        isEditing={isEditing}
        onSelectView={(view) => {
          if (editingOtherOrder && view === 'team') {
            handleCancelEdit();
            return;
          }
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onEditClick={() => handleStartEdit()}
      />

      <main className="flex-1">
        {activeView === 'team' ? (
          <TeamOrdersView
            loading={teamLoading}
            errorMessage={teamError}
            orders={teamOrders}
            activeOrderId={activeOrderId}
            onBackToMenu={() => {
              setActiveView('order');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEditOrder={(order) => handleStartEdit(order)}
            onDeleteStoredOrder={handleDeleteOrder}
          />
        ) : showSummary && myOrder ? (
          <OrderSummary
            customerName={myOrder.customerName}
            rows={myOrderRows}
            totalCount={myOrder.totalCount}
            createdAtMs={myOrder.createdAtMs}
            updatedAtMs={myOrder.updatedAtMs}
            saveState={saveState}
            saveError={saveError}
            teamOrdersCount={teamOrders.length}
            onEditOrder={() => handleStartEdit()}
            onViewTeamOrders={handleViewTeamOrders}
            onStartNewOrder={handleStartNewOrder}
          />
        ) : (
          <div className="mx-auto max-w-6xl px-4 pb-24 pt-7 sm:px-6 sm:pt-10 lg:px-8 lg:pb-16">
            {/* Hero Intro & Name Field */}
            <section className="border-b border-border-warm pb-7">
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div className="max-w-xl">
                  <p className="text-sm font-medium text-umber">
                    Dravidam Café · Team Party Pre-Order
                  </p>
                  <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-espresso sm:text-4xl text-balance">
                    {editingOtherOrder
                      ? `Edit ${draft.customerName.trim() || 'teammate'}’s order`
                      : isEditing
                        ? 'Edit your team order'
                        : 'Pick your dishes for the team order'}
                  </h1>
                  <p className="mt-2 text-[15px] leading-relaxed text-umber">
                    {editingOtherOrder
                      ? `Adjust quantities (up to ${MAX_ORDER_TOTAL_COUNT} items) and click Save changes to update this order.`
                      : isEditing
                        ? `Update the name or quantities below (max ${MAX_ORDER_TOTAL_COUNT} items) and save your changes.`
                        : `Enter your name and pick up to ${MAX_ORDER_TOTAL_COUNT} items for the shared team list.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start md:self-end">
                  <button
                    type="button"
                    onClick={handleViewTeamOrders}
                    className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-roast/30 bg-parchment px-3.5 py-2 text-sm font-semibold text-espresso transition-colors hover:bg-parchment/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap"
                  >
                    <Users className="h-4 w-4 text-roast" aria-hidden="true" />
                    View order item by team
                    {teamOrders.length > 0 && (
                      <span className="tabular-nums text-umber">({teamOrders.length})</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setMenuPhotoOpen(true)}
                    className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-border-warm bg-white px-3.5 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap"
                  >
                    <ImageIcon className="h-4 w-4 text-umber" aria-hidden="true" />
                    View original menu
                  </button>
                </div>
              </div>

              {saveState === 'error' && saveError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>{saveError}</p>
                </div>
              )}

              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,22rem)_1fr] md:items-end">
                <div>
                  <label
                    htmlFor="attendee-name"
                    className="block text-sm font-medium text-espresso"
                  >
                    Your Name <span className="text-red-700" aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id="attendee-name"
                    type="text"
                    required
                    maxLength={CUSTOMER_NAME_MAX_LENGTH}
                    autoComplete="name"
                    placeholder="e.g. Aman Munjal"
                    value={draft.customerName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    aria-invalid={Boolean(displayedNameError)}
                    aria-describedby={displayedNameError ? 'attendee-name-error' : undefined}
                    className={`mt-1.5 h-11 w-full rounded-lg border bg-white px-3.5 text-[15px] text-espresso placeholder:text-umber/60 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-roast ${
                      displayedNameError ? 'border-red-500' : 'border-border-warm'
                    }`}
                  />
                  {displayedNameError && (
                    <p
                      id="attendee-name-error"
                      role="alert"
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {displayedNameError}
                    </p>
                  )}
                </div>

                {/* Search dishes */}
                <div>
                  <label htmlFor="menu-search" className="block text-sm font-medium text-espresso">
                    Search menu
                  </label>
                  <div className="relative mt-1.5">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-umber"
                      aria-hidden="true"
                    />
                    <input
                      id="menu-search"
                      type="search"
                      placeholder="Search dosa, idli, filter coffee, jamun..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-11 w-full rounded-lg border border-border-warm bg-white pl-9 pr-10 text-[15px] text-espresso placeholder:text-umber/60 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-roast"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-umber hover:bg-parchment hover:text-espresso"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Interactive Category Filter Bar */}
            <nav
              aria-label="Menu categories"
              className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-2"
            >
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                aria-pressed={activeCategory === 'all'}
                className={`min-h-9 shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast ${
                  activeCategory === 'all'
                    ? 'bg-roast text-white'
                    : 'bg-parchment/80 text-espresso hover:bg-parchment'
                }`}
              >
                All
              </button>
              {MENU_CATEGORIES.map((category) => {
                const isActive = activeCategory === category.id;
                const isHealthy = category.accent === 'healthy';
                const catCount = category.items.reduce(
                  (sum, item) => sum + (draft.quantities[item.id] ?? 0),
                  0
                );
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setActiveCategory(category.id)}
                    aria-pressed={isActive}
                    className={`min-h-9 shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast ${
                      isActive
                        ? isHealthy
                          ? 'bg-leaf text-white'
                          : 'bg-roast text-white'
                        : isHealthy
                          ? 'bg-leaf-soft text-leaf-dark hover:bg-leaf/15'
                          : 'bg-parchment/80 text-espresso hover:bg-parchment'
                    }`}
                  >
                    {category.title}
                    {catCount > 0 && (
                      <span className="ml-1.5 tabular-nums opacity-85">
                        ({catCount})
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Mobile validation alert */}
            {(displayedNameError || displayedItemsError) && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 lg:hidden"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="space-y-0.5">
                  {displayedNameError && <p>{displayedNameError}</p>}
                  {displayedItemsError && <p>{displayedItemsError}</p>}
                </div>
              </div>
            )}

            {/* Main Menu + Desktop Sticky Basket */}
            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
              <div className="space-y-6">
                {visibleCategories.length === 0 ? (
                  <div className="rounded-xl border border-border-warm bg-white px-6 py-12 text-center">
                    <p className="font-display text-lg font-medium text-espresso">
                      No dishes match &ldquo;{searchQuery}&rdquo;
                    </p>
                    <p className="mt-1 text-sm text-umber">
                      Try searching for another dish or clear your filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveCategory('all');
                      }}
                      className="mt-4 rounded-lg border border-border-warm bg-cream px-4 py-2 text-sm font-medium text-espresso hover:bg-parchment"
                    >
                      Show full menu
                    </button>
                  </div>
                ) : (
                  visibleCategories.map((category) => (
                    <MenuCategorySection
                      key={category.id}
                      category={category}
                      quantities={draft.quantities}
                      remainingSlots={remainingSlots}
                      onChangeQuantity={handleQuantityChange}
                    />
                  ))
                )}

                <p className="pt-2 text-xs text-umber">
                  Submitted summaries show item counts only.
                </p>
              </div>

              <OrderBasket
                customerName={draft.customerName}
                selectedRows={selectedRows}
                totalCount={totalCount}
                isEditing={isEditing}
                saving={saveState === 'saving'}
                nameError={displayedNameError}
                itemsError={displayedItemsError}
                onRemoveItem={(id) => handleQuantityChange(id, 0)}
                onClearAll={handleClearItems}
                onSubmit={() => void handleSubmit()}
                onCancelEdit={handleCancelEdit}
              />
            </div>

            {/* Compact mobile bottom submit bar */}
            <div className="no-print fixed inset-x-0 bottom-0 z-20 flex h-14 items-center justify-between gap-3 border-t border-border-warm bg-cream/95 px-4 backdrop-blur-sm lg:hidden">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-espresso tabular-nums whitespace-nowrap">
                  {totalCount} / {MAX_ORDER_TOTAL_COUNT} items
                </p>
                <p className="text-xs text-umber truncate">
                  {totalCount >= MAX_ORDER_TOTAL_COUNT
                    ? `Limit reached (${MAX_ORDER_TOTAL_COUNT} max)`
                    : draft.customerName.trim() || 'Enter your name'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isEditing && (
                  <button
                    type="button"
                    disabled={saveState === 'saving'}
                    onClick={handleCancelEdit}
                    className="min-h-10 rounded-lg border border-border-warm bg-white px-3 py-2 text-sm font-medium text-espresso whitespace-nowrap"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  disabled={saveState === 'saving'}
                  onClick={() => void handleSubmit()}
                  className="min-h-10 rounded-lg bg-roast px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-roast-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap disabled:opacity-60"
                >
                  {saveState === 'saving'
                    ? 'Saving...'
                    : isEditing
                      ? 'Save'
                      : 'Submit Order'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <MenuPhotoModal
        open={menuPhotoOpen}
        onClose={() => setMenuPhotoOpen(false)}
      />
    </div>
  );
}
