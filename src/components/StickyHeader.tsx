export type AppView = 'order' | 'team';

interface StickyHeaderProps {
  customerName: string;
  totalCount: number;
  activeView: AppView;
  teamOrdersCount: number;
  hasExistingOrder: boolean;
  isEditing: boolean;
  signedIn: boolean;
  signingIn: boolean;
  onSelectView: (view: AppView) => void;
  onEditClick: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function StickyHeader({
  customerName,
  totalCount,
  activeView,
  teamOrdersCount,
  hasExistingOrder,
  isEditing,
  signedIn,
  signingIn,
  onSelectView,
  onEditClick,
  onSignIn,
  onSignOut,
}: StickyHeaderProps) {
  const displayName = customerName.trim();
  const countLabel = totalCount === 1 ? '1 item' : `${totalCount} items`;

  return (
    <header className="no-print sticky top-0 z-30 h-12 sm:h-14 border-b border-border-warm bg-cream/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectView('order')}
          className="flex min-w-0 items-center gap-2 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 28 20"
            className="h-4 w-6 shrink-0 text-saffron"
            fill="currentColor"
          >
            <path d="M14 2C12 6.5 11.2 11 14 16.5C16.8 11 16 6.5 14 2Z" />
            <path d="M7.5 5.5C7.2 10.2 9.2 14 13 17C12.2 12 10.6 8.2 7.5 5.5Z" opacity="0.82" />
            <path d="M20.5 5.5C20.8 10.2 18.8 14 15 17C15.8 12 17.4 8.2 20.5 5.5Z" opacity="0.82" />
            <path d="M2.5 10.5C4.5 14.3 7.8 16.8 12 17.6C9.5 14.2 6.4 11.8 2.5 10.5Z" opacity="0.62" />
            <path d="M25.5 10.5C23.5 14.3 20.2 16.8 16 17.6C18.5 14.2 21.6 11.8 25.5 10.5Z" opacity="0.62" />
          </svg>
          <span className="font-display text-lg font-semibold tracking-tight text-espresso whitespace-nowrap">
            Dravidam
          </span>
        </button>

        <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onSelectView('order')}
            aria-current={activeView === 'order' ? 'page' : undefined}
            className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeView === 'order'
                ? 'border-roast text-espresso'
                : 'border-transparent text-umber hover:text-espresso'
            }`}
          >
            {hasExistingOrder && !isEditing ? 'My Order' : 'Order Form'}
          </button>
          <button
            type="button"
            onClick={() => onSelectView('team')}
            aria-current={activeView === 'team' ? 'page' : undefined}
            className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 tabular-nums ${
              activeView === 'team'
                ? 'border-roast text-espresso'
                : 'border-transparent text-umber hover:text-espresso'
            }`}
          >
            Team Total{teamOrdersCount > 0 ? ` (${teamOrdersCount})` : ''}
          </button>
        </nav>

        <div className="hidden sm:flex min-w-0 items-center gap-3 shrink-0">
          {signedIn && (
            <>
              <div
                className="flex min-w-0 items-center gap-2 text-sm text-umber"
                aria-live="polite"
              >
                <span className="truncate font-medium text-espresso max-w-[140px]">
                  {displayName || 'Signed in'}
                </span>
                <span aria-hidden="true" className="text-border-warm">
                  ·
                </span>
                <span className="tabular-nums whitespace-nowrap shrink-0">
                  {countLabel}
                </span>
              </div>

              {hasExistingOrder && !isEditing && activeView === 'order' && (
                <button
                  type="button"
                  onClick={onEditClick}
                  className="rounded-md border border-border-warm bg-white px-3 py-1.5 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap shrink-0"
                >
                  Edit Order
                </button>
              )}

              <button
                type="button"
                onClick={onSignOut}
                className="text-xs font-medium text-umber hover:text-espresso underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                Sign out
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
