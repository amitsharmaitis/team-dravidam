import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Lock,
  Pencil,
  Printer,
  QrCode,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALL_MENU_ITEMS } from '../data/menu';
import type { StoredTeamOrder } from '../services/orders';
import {
  aggregateTeamOrders,
  buildSummaryRows,
  calculatePriceBreakdown,
  formatIndividualBreakdownText,
  formatMoney,
  formatRowAmount,
  formatRowPrice,
  formatSummaryAsCsv,
  formatSummaryAsText,
} from '../utils/order';
import type { PaymentModalContext } from './PaymentModal';

interface TeamOrdersViewProps {
  loading: boolean;
  errorMessage: string | null;
  orders: StoredTeamOrder[];
  activeOrderId: string | null;
  onBackToMenu: () => void;
  onEditOrder: (order: StoredTeamOrder) => void;
  onDeleteStoredOrder: (orderId: string) => Promise<void>;
  onOpenPay: (context: PaymentModalContext) => void;
  locked?: boolean;
}

export function TeamOrdersView({
  loading,
  errorMessage,
  orders,
  activeOrderId,
  onBackToMenu,
  onEditOrder,
  onDeleteStoredOrder,
  onOpenPay,
  locked = false,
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
    activeOrderId && orders.some((o) => o.id === activeOrderId)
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
    void copyText(
      formatSummaryAsText(label, combined.rows, combined.totalCount, combined.pricing),
      'combined'
    );
  };

  const handleCopyBreakdown = () => {
    void copyText(formatIndividualBreakdownText(orders, ALL_MENU_ITEMS), 'breakdown');
  };

  const handleDownloadCsv = () => {
    const csv = formatSummaryAsCsv(combined.rows, combined.totalCount, combined.pricing);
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

  const formatUserError = (err: unknown, fallback: string): string => {
    if (!(err instanceof Error)) return fallback;
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (/permission/i.test(parsed.error)) {
          return 'Permission denied while deleting this order. Please refresh and try again.';
        }
        return fallback;
      }
    } catch {
      // Plain user-facing error message
    }
    return err.message || fallback;
  };

  const handleConfirmDelete = async (orderId: string) => {
    setDeletingId(orderId);
    setDeleteError(null);
    try {
      await onDeleteStoredOrder(orderId);
      setConfirmDeleteId(null);
    } catch (err) {
      setDeleteError(
        formatUserError(err, 'Unable to delete this order right now. Please try again.')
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
            {combined.orderCount > 0 && (
              <> · Est. {formatMoney(combined.pricing.estimatedTotal)}</>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          <button
            type="button"
            onClick={() =>
              onOpenPay(
                orders.length > 0
                  ? {
                      payerName: 'Dravidam Team Order',
                      amount: combined.pricing.estimatedTotal,
                    }
                  : {}
              )
            }
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-leaf px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-leaf-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf whitespace-nowrap"
          >
            <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
            Pay Now
          </button>

          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border-warm bg-white px-3.5 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {hasOwnOrder ? 'Back to My Order' : locked ? 'View Menu Prices' : 'Back to Order Form'}
          </button>
        </div>
      </div>

      {locked && (
        <div
          role="status"
          className="no-print mt-5 flex items-start gap-2.5 rounded-lg border border-roast/25 bg-parchment/75 px-4 py-3 text-sm text-espresso"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-roast" aria-hidden="true" />
          <p>
            <span className="font-semibold">Orders and prices are locked.</span>{' '}
            Editing, adding, and deleting orders are disabled. Please review the final amounts below and pay via UPI.
          </p>
        </div>
      )}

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
            {locked
              ? 'Orders are currently locked.'
              : 'Enter your name and pick your dishes on the order form to add the first order.'}
          </p>
          {!locked && (
            <button
              type="button"
              onClick={onBackToMenu}
              className="mt-5 rounded-lg bg-roast px-4 py-2.5 text-sm font-semibold text-white hover:bg-roast-dark"
            >
              Go to Order Form
            </button>
          )}
        </div>
      ) : (
        <div className="mt-7 space-y-10">
          {/* Combined Team Total Table with item-wise price & GST breakdown */}
          <div>
            <div className="no-print mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-espresso">
                Total Count & Estimated Price by Item
              </h2>
              <span className="text-xs text-umber tabular-nums">
                {combined.rows.length}{' '}
                {combined.rows.length === 1 ? 'unique dish' : 'unique dishes'}
              </span>
            </div>

            <div className="print-only-sheet rounded-lg border border-neutral-200 bg-white px-4 py-5 sm:px-8 sm:py-7">
              <div className="mb-5 hidden print:block">
                <p className="text-lg font-semibold text-neutral-900">
                  Dravidam Team Party — Total Count & Estimated Price ({combined.orderCount}{' '}
                  {combined.orderCount === 1 ? 'person' : 'people'})
                </p>
              </div>
              <table className="w-full border-collapse font-sans text-sm sm:text-[15px] text-neutral-800">
                <thead>
                  <tr className="border-b border-neutral-200">
                    <th scope="col" className="pb-3 pr-2 text-left font-medium text-neutral-900">
                      Item
                    </th>
                    <th scope="col" className="pb-3 px-2 text-right font-medium text-neutral-900 whitespace-nowrap">
                      Qty
                    </th>
                    <th scope="col" className="pb-3 px-2 text-right font-medium text-neutral-900 whitespace-nowrap">
                      Price
                    </th>
                    <th scope="col" className="pb-3 pl-2 text-right font-medium text-neutral-900 whitespace-nowrap">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {combined.rows.map((row) => (
                    <tr key={row.id} className="border-b border-neutral-200">
                      <td className="py-2.5 pr-2 text-left text-neutral-800 leading-snug">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-2 text-right text-neutral-800 tabular-nums whitespace-nowrap">
                        {row.count}
                      </td>
                      <td className="py-2.5 px-2 text-right text-neutral-600 tabular-nums whitespace-nowrap">
                        {formatRowPrice(row)}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-neutral-900 tabular-nums whitespace-nowrap">
                        {formatRowAmount(row)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="text-sm">
                  <tr className="border-b border-neutral-200">
                    <th scope="row" className="py-2.5 pr-2 text-left font-medium text-neutral-700">
                      Total Items
                    </th>
                    <td className="py-2.5 px-2 text-right font-semibold text-neutral-900 tabular-nums whitespace-nowrap">
                      {combined.totalCount}
                    </td>
                    <td className="py-2.5 px-2 text-right text-neutral-600 whitespace-nowrap">
                      Subtotal
                    </td>
                    <td className="py-2.5 pl-2 text-right font-medium text-neutral-900 tabular-nums whitespace-nowrap">
                      {formatMoney(combined.pricing.subtotal)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" colSpan={3} className="pt-2.5 pb-1 pr-2 text-right font-normal text-neutral-600">
                      SGST (2.5%)
                    </th>
                    <td className="pt-2.5 pb-1 pl-2 text-right text-neutral-700 tabular-nums whitespace-nowrap">
                      {formatMoney(combined.pricing.sgst)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" colSpan={3} className="py-1 pr-2 text-right font-normal text-neutral-600">
                      CGST (2.5%)
                    </th>
                    <td className="py-1 pl-2 text-right text-neutral-700 tabular-nums whitespace-nowrap">
                      {formatMoney(combined.pricing.cgst)}
                    </td>
                  </tr>
                  <tr className="border-b border-neutral-200">
                    <th scope="row" colSpan={3} className="pt-1 pb-2.5 pr-2 text-right font-medium text-neutral-800">
                      Total GST (5%)
                    </th>
                    <td className="pt-1 pb-2.5 pl-2 text-right font-medium text-neutral-800 tabular-nums whitespace-nowrap">
                      {formatMoney(combined.pricing.totalGst)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" colSpan={3} className="pt-3 text-left text-[15px] font-bold text-neutral-950">
                      Estimated Total
                    </th>
                    <td className="pt-3 pl-2 text-right text-[15px] font-bold text-neutral-950 tabular-nums whitespace-nowrap">
                      {formatMoney(combined.pricing.estimatedTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
              {combined.pricing.hasMrpItems && (
                <p className="mt-3 text-xs text-neutral-500">
                  Items marked MRP are excluded from the estimated subtotal and GST.
                </p>
              )}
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
                const pricing = calculatePriceBreakdown(rows);
                const isOwn = Boolean(activeOrderId && order.id === activeOrderId);
                const wasEdited = order.updatedAtMs - order.createdAtMs > 5000;
                const displayDate = new Date(order.updatedAtMs).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                });
                const isConfirmingDelete = confirmDeleteId === order.id;

                return (
                  <article
                    key={order.id}
                    className={`flex flex-col rounded-xl border bg-white p-4 sm:p-5 ${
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
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-espresso tabular-nums whitespace-nowrap">
                          {formatMoney(pricing.estimatedTotal)}
                        </p>
                        <p className="text-xs text-umber tabular-nums whitespace-nowrap">
                          {order.totalCount === 1 ? '1 item' : `${order.totalCount} items`}
                        </p>
                      </div>
                    </div>

                    <table className="mt-2 w-full flex-1 border-collapse font-sans text-xs sm:text-sm text-neutral-800">
                      <thead>
                        <tr className="border-b border-neutral-100 text-xs text-neutral-500">
                          <th scope="col" className="py-1.5 pr-2 text-left font-medium">
                            Item
                          </th>
                          <th scope="col" className="py-1.5 px-1.5 text-right font-medium whitespace-nowrap">
                            Qty
                          </th>
                          <th scope="col" className="py-1.5 pl-1.5 text-right font-medium whitespace-nowrap">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.id} className="border-b border-neutral-100">
                            <td className="py-2 pr-2 text-left leading-snug">
                              <span>{row.name}</span>
                              <span className="ml-1.5 text-[11px] text-neutral-500 tabular-nums whitespace-nowrap">
                                ({formatRowPrice(row)})
                              </span>
                            </td>
                            <td className="py-2 px-1.5 text-right tabular-nums whitespace-nowrap">
                              {row.count}
                            </td>
                            <td className="py-2 pl-1.5 text-right tabular-nums whitespace-nowrap">
                              {formatRowAmount(row)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <dl className="mt-3 space-y-1 border-t border-neutral-200 pt-2.5 text-xs text-neutral-600">
                      <div className="flex justify-between">
                        <dt>Subtotal</dt>
                        <dd className="tabular-nums text-neutral-800">{formatMoney(pricing.subtotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>SGST (2.5%)</dt>
                        <dd className="tabular-nums">{formatMoney(pricing.sgst)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>CGST (2.5%)</dt>
                        <dd className="tabular-nums">{formatMoney(pricing.cgst)}</dd>
                      </div>
                      <div className="flex justify-between font-medium text-neutral-800">
                        <dt>Total GST (5%)</dt>
                        <dd className="tabular-nums">{formatMoney(pricing.totalGst)}</dd>
                      </div>
                      <div className="flex justify-between border-t border-neutral-200 pt-2 text-sm font-bold text-neutral-950">
                        <dt>Estimated Total</dt>
                        <dd className="tabular-nums">{formatMoney(pricing.estimatedTotal)}</dd>
                      </div>
                    </dl>
                    {pricing.hasMrpItems && (
                      <p className="mt-1.5 text-[11px] text-neutral-500">
                        MRP items excluded from subtotal and GST.
                      </p>
                    )}

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-border-warm/80 pt-3">
                      {locked ? (
                        <>
                          <span className="mr-auto inline-flex items-center gap-1 text-xs font-medium text-umber">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            Locked
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPay({
                                payerName: order.customerName,
                                amount: pricing.estimatedTotal,
                              })
                            }
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-leaf px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-leaf-dark whitespace-nowrap"
                          >
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                            Pay {formatMoney(pricing.estimatedTotal)}
                          </button>
                        </>
                      ) : !isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditOrder(order)}
                            className="mr-auto inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-espresso hover:bg-parchment"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPay({
                                payerName: order.customerName,
                                amount: pricing.estimatedTotal,
                              })
                            }
                            className="inline-flex min-h-8 items-center gap-1 rounded-md bg-leaf-soft px-2.5 py-1 text-xs font-semibold text-leaf-dark transition-colors hover:bg-leaf/15 whitespace-nowrap"
                          >
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                            Pay
                          </button>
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
                        </>
                      ) : (
                        <>
                          <span className="mr-auto text-xs font-medium text-red-700">
                            Delete this order?
                          </span>
                          <button
                            type="button"
                            disabled={deletingId === order.id}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setDeleteError(null);
                            }}
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-umber hover:bg-parchment hover:text-espresso disabled:opacity-50"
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
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
