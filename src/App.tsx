import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AlertCircle, Image as ImageIcon, LogIn, Search, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MenuCategorySection } from './components/MenuCategorySection';
import { MenuPhotoModal } from './components/MenuPhotoModal';
import { OrderBasket } from './components/OrderBasket';
import { OrderSummary } from './components/OrderSummary';
import { StickyHeader, type AppView } from './components/StickyHeader';
import { TeamOrdersView } from './components/TeamOrdersView';
import { ALL_MENU_ITEMS, MENU_CATEGORIES } from './data/menu';
import { auth, googleProvider } from './firebase';
import {
  checkIsOrganizer,
  createUserOrder,
  deleteTeamOrder,
  getUserProfile,
  MAX_ORDER_TOTAL_COUNT,
  saveUserProfile,
  subscribeToTeamOrders,
  updateUserOrder,
  type SavedUserProfile,
  type StoredTeamOrder,
} from './services/orders';
import {
  buildSummaryRows,
  calculateTotalCount,
  clampCustomerName,
  createEmptyOrderState,
  CUSTOMER_NAME_MAX_LENGTH,
  filterMenuCategories,
  parseStoredOrder,
  setItemQuantity,
  STORAGE_KEY,
  validateOrder,
  type PersistedOrderState,
} from './utils/order';

const VALID_ITEM_IDS = new Set(ALL_MENU_ITEMS.map((item) => item.id));
const PROFILE_CACHE_PREFIX = 'dravidam_profile_v1_';

function readCachedProfile(uid: string): SavedUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedUserProfile>;
    const customerName =
      typeof parsed.customerName === 'string' ? clampCustomerName(parsed.customerName) : '';
    if (!customerName) return null;
    const cleanQuantities: Record<string, number> = {};
    if (parsed.lastQuantities && typeof parsed.lastQuantities === 'object') {
      for (const [id, qty] of Object.entries(parsed.lastQuantities)) {
        if (VALID_ITEM_IDS.has(id) && typeof qty === 'number' && Number.isFinite(qty) && qty > 0) {
          cleanQuantities[id] = Math.min(99, Math.floor(qty));
        }
      }
    }
    return { customerName, lastQuantities: cleanQuantities };
  } catch {
    return null;
  }
}

function writeCachedProfile(uid: string, profile: SavedUserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PROFILE_CACHE_PREFIX}${uid}`, JSON.stringify(profile));
  } catch {
    // Ignore quota / privacy mode errors
  }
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

export default function App() {
  const [draft, setDraft] = useState<PersistedOrderState>(loadInitialState);
  const [activeView, setActiveView] = useState<AppView>('order');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [menuPhotoOpen, setMenuPhotoOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Live team orders (publicly readable, zero PII)
  const [teamOrders, setTeamOrders] = useState<StoredTeamOrder[]>([]);
  const [teamLoading, setTeamLoading] = useState(true);
  const [teamError, setTeamError] = useState<string | null>(null);

  // Save status
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  // Google Auth state (required to submit; enforces one order per account)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const lastSavedNameRef = useRef<string>('');

  // Persist local draft in localStorage so selections survive sign-in / refresh
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...draft, submitted: false }));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [draft]);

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

  // Firebase Auth listener — automatically restores saved name & last order items
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (!nextUser) {
        setIsAdmin(false);
        setIsEditing(false);
        lastSavedNameRef.current = '';
        return;
      }

      // Immediately hydrate from per-UID local cache so returning users see no flicker
      const cached = readCachedProfile(nextUser.uid);
      const googleFallback = nextUser.displayName
        ? clampCustomerName(nextUser.displayName)
        : '';
      if (cached) {
        lastSavedNameRef.current = cached.customerName;
        setDraft((prev) => ({
          ...prev,
          customerName: prev.customerName.trim() ? prev.customerName : cached.customerName,
          quantities:
            Object.keys(prev.quantities).length > 0 ? prev.quantities : cached.lastQuantities,
        }));
      } else if (googleFallback) {
        setDraft((prev) =>
          prev.customerName.trim() ? prev : { ...prev, customerName: googleFallback }
        );
      }

      // Fetch authoritative saved profile from Firestore (works across devices & after delete)
      void getUserProfile(nextUser.uid).then((remote) => {
        if (!active || !remote) return;
        writeCachedProfile(nextUser.uid, remote);
        lastSavedNameRef.current = remote.customerName;
        setDraft((prev) => {
          const currentTrimmed = prev.customerName.trim();
          const canReplaceName =
            !currentTrimmed ||
            currentTrimmed === googleFallback ||
            (cached !== null && currentTrimmed === cached.customerName);
          return {
            ...prev,
            customerName: canReplaceName ? remote.customerName : prev.customerName,
            quantities:
              Object.keys(prev.quantities).length > 0 ? prev.quantities : remote.lastQuantities,
          };
        });
      });

      void checkIsOrganizer(
        nextUser.uid,
        nextUser.email,
        nextUser.emailVerified
      ).then((flag) => {
        if (active) setIsAdmin(flag);
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Check if the signed-in Google user already has their one order
  const myOrder = useMemo(() => {
    if (!user) return null;
    return teamOrders.find((o) => o.ownerId === user.uid || o.id === user.uid) ?? null;
  }, [user, teamOrders]);

  // Ensure users who already submitted an order before profile syncing still get their details saved
  useEffect(() => {
    if (!user || !myOrder) return;
    if (lastSavedNameRef.current === myOrder.customerName) return;
    lastSavedNameRef.current = myOrder.customerName;
    writeCachedProfile(user.uid, {
      customerName: myOrder.customerName,
      lastQuantities: myOrder.quantities,
    });
    void saveUserProfile({
      uid: user.uid,
      customerName: myOrder.customerName,
      lastQuantities: myOrder.quantities,
    });
  }, [user, myOrder]);

  const totalCount = useMemo(
    () => calculateTotalCount(draft.quantities),
    [draft.quantities]
  );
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
        itemsError: `Please keep your order at ${MAX_ORDER_TOTAL_COUNT} items or fewer.`,
      };
    }
    return base;
  }, [draft.customerName, totalCount]);

  const displayedNameError = attemptedSubmit ? validation.nameError : null;
  const displayedItemsError = attemptedSubmit ? validation.itemsError : null;

  const handleNameChange = (value: string) => {
    setDraft((prev) => ({
      ...prev,
      customerName: value.slice(0, CUSTOMER_NAME_MAX_LENGTH),
    }));
  };

  const handleQuantityChange = (itemId: string, nextQty: number) => {
    setDraft((prev) => ({
      ...prev,
      quantities: setItemQuantity(prev.quantities, itemId, nextQty),
    }));
  };

  const handleClearItems = () => {
    setDraft((prev) => ({ ...prev, quantities: {} }));
    setAttemptedSubmit(false);
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user') {
        setAuthError('Could not sign in with Google. Please allow popups and try again.');
      }
      console.error('Google sign-in failed:', err);
    } finally {
      setSigningIn(false);
    }
  };

  const handleNameBlur = () => {
    if (!user) return;
    const cleanName = clampCustomerName(draft.customerName);
    if (!cleanName || cleanName === lastSavedNameRef.current) return;
    lastSavedNameRef.current = cleanName;
    const cached = readCachedProfile(user.uid);
    writeCachedProfile(user.uid, {
      customerName: cleanName,
      lastQuantities: cached?.lastQuantities ?? draft.quantities,
    });
    void saveUserProfile({ uid: user.uid, customerName: cleanName });
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsEditing(false);
    setSaveState('idle');
    setSaveError(null);
    setDraft(createEmptyOrderState());
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleStartEdit = () => {
    if (!myOrder) return;
    setDraft({
      customerName: myOrder.customerName,
      quantities: { ...myOrder.quantities },
      submitted: false,
      submittedAt: null,
    });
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
    setIsEditing(false);
    setAttemptedSubmit(false);
    setSaveState('idle');
    setSaveError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }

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
    setSaveState('saving');
    setSaveError(null);

    try {
      if (myOrder) {
        await updateUserOrder({
          uid: user.uid,
          customerName: cleanName,
          quantities: snapshotQuantities,
        });
      } else {
        await createUserOrder({
          uid: user.uid,
          customerName: cleanName,
          quantities: snapshotQuantities,
        });
      }
      // Save profile name & last order items so re-login auto-fills everything
      lastSavedNameRef.current = cleanName;
      writeCachedProfile(user.uid, {
        customerName: cleanName,
        lastQuantities: snapshotQuantities,
      });
      void saveUserProfile({
        uid: user.uid,
        customerName: cleanName,
        lastQuantities: snapshotQuantities,
      });

      setSaveState('saved');
      setIsEditing(false);
      setAttemptedSubmit(false);
      setDraft({
        customerName: cleanName,
        quantities: snapshotQuantities,
        submitted: false,
        submittedAt: null,
      });
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSaveState('error');
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Could not save your order. Please try again.'
      );
    }
  };

  const handleViewTeamOrders = () => {
    setActiveView('team');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showSummary = Boolean(user && myOrder && !isEditing);

  return (
    <div className="min-h-screen bg-cream text-espresso flex flex-col">
      <StickyHeader
        customerName={showSummary && myOrder ? myOrder.customerName : draft.customerName}
        totalCount={showSummary && myOrder ? myOrder.totalCount : totalCount}
        activeView={activeView}
        teamOrdersCount={teamOrders.length}
        hasExistingOrder={Boolean(myOrder)}
        isEditing={isEditing}
        signedIn={Boolean(user)}
        signingIn={signingIn}
        onSelectView={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onEditClick={handleStartEdit}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1">
        {activeView === 'team' ? (
          <TeamOrdersView
            loading={teamLoading}
            errorMessage={teamError}
            orders={teamOrders}
            signedIn={Boolean(user)}
            currentUserUid={user?.uid ?? null}
            userEmail={user?.email ?? null}
            isAdmin={isAdmin}
            signingIn={signingIn}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onBackToMenu={() => {
              setActiveView('order');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEditMyOrder={handleStartEdit}
            onDeleteStoredOrder={deleteTeamOrder}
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
            onEditOrder={handleStartEdit}
            onViewTeamOrders={handleViewTeamOrders}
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
                    {isEditing
                      ? 'Edit your team order'
                      : 'Pick your dishes for the team order'}
                  </h1>
                  <p className="mt-2 text-[15px] leading-relaxed text-umber">
                    {isEditing
                      ? 'Update your name or quantities below and save your changes.'
                      : 'Sign in with Google to place one order per person. You can edit your order anytime.'}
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

              {/* Clean Google Sign-In prompt strip when signed out (mobile/tablet; desktop uses OrderBasket CTA) */}
              {authReady && !user && (
                <div className="mt-5 flex flex-col gap-3 rounded-xl border border-border-warm bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between lg:hidden">
                  <div className="text-sm text-espresso">
                    <span className="font-semibold">Sign in with Google required to submit.</span>{' '}
                    <span className="text-umber">
                      Each account can submit once and edit anytime.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleSignIn()}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-roast px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-roast-dark disabled:opacity-60 whitespace-nowrap"
                  >
                    <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {signingIn ? 'Signing in...' : 'Sign in with Google'}
                  </button>
                </div>
              )}

              {(authError || (saveState === 'error' && saveError)) && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>{authError || saveError}</p>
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
                    onBlur={handleNameBlur}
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
                signedIn={Boolean(user)}
                isEditing={isEditing}
                saving={saveState === 'saving'}
                signingIn={signingIn}
                nameError={displayedNameError}
                itemsError={displayedItemsError}
                onRemoveItem={(id) => handleQuantityChange(id, 0)}
                onClearAll={handleClearItems}
                onSubmit={() => void handleSubmit()}
                onSignIn={() => void handleSignIn()}
                onCancelEdit={handleCancelEdit}
              />
            </div>

            {/* Compact mobile bottom submit bar */}
            <div className="no-print fixed inset-x-0 bottom-0 z-20 flex h-14 items-center justify-between gap-3 border-t border-border-warm bg-cream/95 px-4 backdrop-blur-sm lg:hidden">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-espresso tabular-nums whitespace-nowrap">
                  {totalCount === 1 ? '1 item' : `${totalCount} items`}
                </p>
                <p className="text-xs text-umber truncate">
                  {user
                    ? draft.customerName.trim() || 'Enter your name'
                    : 'Sign in required to order'}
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
                  disabled={saveState === 'saving' || signingIn}
                  onClick={() => void handleSubmit()}
                  className="min-h-10 rounded-lg bg-roast px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-roast-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap disabled:opacity-60"
                >
                  {user
                    ? saveState === 'saving'
                      ? 'Saving...'
                      : isEditing
                        ? 'Save'
                        : 'Submit Order'
                    : signingIn
                      ? 'Signing in...'
                      : 'Sign in'}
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
