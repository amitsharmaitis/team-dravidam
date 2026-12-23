import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  LogOut,
  Pencil,
  Printer,
  Shield,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALL_MENU_ITEMS } from '../data/menu';
import type { StoredTeamOrder } from '../services/orders';
import {
  aggregateTeamOrders,
  buildSummaryRows,
  formatIndividualBreakdownText,
  formatSummaryAsCsv,
  formatSummaryAsText,
} from '../utils/order';

interface TeamOrdersViewProps {
  loading: boolean;
  errorMessage: string | null;
  orders: StoredTeamOrder[];
  signedIn: boolean;
  currentUserUid: string | null;
  userEmail: string | null;
  isAdmin: boolean;
  signingIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onBackToMenu: () => void;
  onEditMyOrder: () => void;
  onDeleteStoredOrder: (userId: string) => Promise<void>;
}

export function TeamOrdersView({
  loading,
  errorMessage,
  orders,
  signedIn,
  currentUserUid,
  userEmail,
  isAdmin,
  signingIn,
  onSignIn,
  onSignOut,
  onBackToMenu,
  onEditMyOrder,
  onDeleteStoredOrder,
}: TeamOrdersViewProps) {
  const [copyMode, setCopyMode] = useState<'idle' | 'combined' | 'breakdown' | 'error'>('idle');
  const [downloaded, setDownloaded] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const combined = useMemo(
    () => aggregateTeamOrders(orders, ALL_MENU_ITEMS),
    [orders]
  );

  const hasOwnOrder = Boolean(
    currentUserUid && orders.some((o) => o.ownerId === currentUserUid || o.id === currentUserUid)
  );

  const copyText = async (text: string, mode: 'combined' | 'breakdown') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyMode(mode);
      window.setTimeout(() => setCopyMode('idle'), 2400);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopyMode(ok ? mode : 'error');
        window.setTimeout(() => setCopyMode('idle'), 2400);
      } catch {
        setCopyMode('error');
        window.setTimeout(() => setCopyMode('idle'), 2400);
      }
    }
  };

  const handleCopyCombined = () => {
    const label =
      combined.orderCount === 1
        ? 'Combined Team Total (1 person)'
        : `Combined Team Total (${combined.orderCount} people)`;
    void copyText(formatSummaryAsText(label, combined.rows, combined.totalCount), 'combined');
  };

  const handleCopyBreakdown = () => {
    void copyText(formatIndividualBreakdownText(orders, ALL_MENU_ITEMS), 'breakdown');
  };

  const handleDownloadCsv = () => {
    const csv = formatSummaryAsCsv(combined.rows, combined.totalCount);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dravidam-team-order-items.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2400);
  };

  const handleConfirmDelete = async (orderId: string) => {
    setDeletingId(orderId);
    setDeleteError(null);
    try {
      await onDeleteStoredOrder(orderId);
      setConfirmDeleteId(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete this order right now.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-labelledby="team-results-heading"
      className="mx-auto max-w-4xl px-4 py-7 sm:px-6 sm:py-10"
    >
      <div className="no-print flex flex-col gap-3 border-b border-border-warm pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-umber">
            Dravidam Café · Live Team Results
          </p>
          <h1
            id="team-results-heading"
            className="mt-1 font-display text-3xl font-semibold tracking-tight text-espresso text-balance"
          >
            Order Items by Team
          </h1>
          <p className="mt-1 text-sm text-umber tabular-nums">
            {combined.orderCount === 1
              ? '1 team member'
              : `${combined.orderCount} team members`}{' '}
            · {combined.totalCount}{' '}
            {combined.totalCount === 1 ? 'item ordered' : 'items ordered'}
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start rounded-lg border border-border-warm bg-white px-3.5 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment sm:self-end whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {hasOwnOrder ? 'Back to My Order' : 'Back to Order Form'}
        </button>
      </div>

      {(errorMessage || deleteError) && (
        <div
          role="alert"
          className="no-print mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {deleteError || errorMessage}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-umber">
          Loading live team orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border-warm bg-white px-6 py-12 text-center">
          <p className="font-display text-lg font-medium text-espresso">
            No team orders yet
          </p>
          <p className="mt-1 text-sm text-umber">
            Sign in with Google on the order form to place the first order.
          </p>
          <button
            type="button"
            onClick={onBackToMenu}
            className="mt-5 rounded-lg bg-roast px-4 py-2.5 text-sm font-semibold text-white hover:bg-roast-dark"
          >
            Go to Order Form
          </button>
        </div>
      ) : (
        <div className="mt-7 space-y-10">
          {/* Combined Item Count Table matching exact minimalist reference */}
          <div>
            <div className="no-print mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-espresso">
                Total Count by Item
              </h2>
              <span className="text-xs text-umber tabular-nums">
                {combined.rows.length}{' '}
                {combined.rows.length === 1 ? 'unique dish' : 'unique dishes'}
              </span>
            </div>

            <div className="print-only-sheet rounded-lg border border-neutral-200 bg-white px-6 py-6 sm:px-8 sm:py-8">
              <div className="mb-5 hidden print:block">
                <p className="text-lg font-semibold text-neutral-900">
                  Dravidam Team Party — Total Count by Item ({combined.orderCount}{' '}
                  {combined.orderCount === 1 ? 'person' : 'people'})
                </p>
              </div>
              <table className="w-full border-collapse font-sans text-[15px] text-neutral-800">
                <thead>
                  <tr className="border-b border-neutral-200">
                    <th scope="col" className="pb-3.5 text-left font-medium text-neutral-900">
                      Item
                    </th>
                    <th scope="col" className="pb-3.5 text-right font-medium text-neutral-900">
                      Count
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {combined.rows.map((row) => (
                    <tr key={row.id} className="border-b border-neutral-200">
                      <td className="py-3 pr-4 text-left text-neutral-800">{row.name}</td>
                      <td className="py-3 text-right text-neutral-800 tabular-nums">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" className="pt-4 text-left font-bold text-neutral-950">
                      Total
                    </th>
                    <td className="pt-4 text-right font-bold text-neutral-950 tabular-nums">
                      {combined.totalCount}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="no-print mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={handleCopyCombined}
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-roast px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-roast-dark whitespace-nowrap"
              >
                {copyMode === 'combined' ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Copied Total
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Copy Team Total
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyBreakdown}
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-warm bg-white px-3.5 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
              >
                {copyMode === 'breakdown' ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
                    Copied List
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Copy By Person
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-warm bg-white px-3.5 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
              >
                {downloaded ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
                    Downloaded
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Download CSV
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-warm bg-white px-3.5 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                Print Summary
              </button>
            </div>
          </div>

          {/* Individual Responses */}
          <div className="no-print">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-espresso">
                Individual Orders
              </h2>
              <span className="text-xs text-umber tabular-nums">
                {orders.length} {orders.length === 1 ? 'person' : 'people'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {orders.map((order) => {
                const rows = buildSummaryRows(order.quantities, ALL_MENU_ITEMS);
                const isOwn = Boolean(
                  currentUserUid && (order.ownerId === currentUserUid || order.id === currentUserUid)
                );
                const wasEdited = order.updatedAtMs - order.createdAtMs > 5000;
                const displayDate = new Date(order.updatedAtMs).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                });
                const isConfirmingDelete = confirmDeleteId === order.id;

                return (
                  <article
                    key={order.id}
                    className={`flex flex-col rounded-xl border bg-white p-5 ${
                      isOwn ? 'border-roast/45' : 'border-border-warm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-border-warm pb-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-lg font-semibold text-espresso">
                          {order.customerName}
                        </h3>
                        <p className="mt-0.5 text-xs text-umber">
                          {isOwn ? 'Your order · ' : ''}
                          {wasEdited ? `Edited ${displayDate}` : displayDate}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-espresso tabular-nums whitespace-nowrap">
                        {order.totalCount === 1 ? '1 item' : `${order.totalCount} items`}
                      </span>
                    </div>

                    <table className="mt-2 w-full flex-1 border-collapse font-sans text-sm text-neutral-800">
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.id} className="border-b border-neutral-100">
                            <td className="py-2 pr-3 text-left">{row.name}</td>
                            <td className="py-2 text-right tabular-nums">{row.count}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th scope="row" className="pt-2.5 text-left font-bold text-neutral-950">
                            Total
                          </th>
                          <td className="pt-2.5 text-right font-bold text-neutral-950 tabular-nums">
                            {order.totalCount}
                          </td>
                        </tr>
                      </tfoot>
                    </table>

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-border-warm/80 pt-3">
                      {isOwn && !isConfirmingDelete && (
                        <button
                          type="button"
                          onClick={onEditMyOrder}
                          className="mr-auto inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-espresso hover:bg-parchment"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                      )}
                      {isConfirmingDelete ? (
                        <>
                          <span className="mr-auto text-xs font-medium text-red-700">
                            Delete this order?
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setDeleteError(null);
                            }}
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-umber hover:bg-parchment hover:text-espresso"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === order.id}
                            onClick={() => void handleConfirmDelete(order.id)}
                            className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                          >
                            {deletingId === order.id ? 'Deleting...' : 'Confirm'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(order.id);
                            setDeleteError(null);
                          }}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quiet account / organizer strip */}
      <div className="no-print mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-border-warm pt-4 text-xs text-umber">
        <div className="flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {signedIn ? (
            <span>
              {isAdmin ? `Organizer (${userEmail})` : `Signed in as ${userEmail}`}
            </span>
          ) : (
            <span>Sign in with Google to place or edit your one order.</span>
          )}
        </div>
        {signedIn ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1 font-medium text-espresso hover:underline underline-offset-4"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="font-medium text-espresso hover:underline underline-offset-4 disabled:opacity-60"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        )}
      </div>
    </section>
  );
}
