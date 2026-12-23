import { Check, Copy, Download, Lock, Pencil, Printer, QrCode, RotateCcw, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  calculatePriceBreakdown,
  formatMoney,
  formatRowAmount,
  formatRowPrice,
  formatSummaryAsCsv,
  formatSummaryAsText,
  type SummaryRow,
} from '../utils/order';
import {
  PAYMENT_QR_IMAGE_PATH,
  PAYMENT_UPI_ID,
  type PaymentModalContext,
} from './PaymentModal';

interface OrderSummaryProps {
  customerName: string;
  rows: SummaryRow[];
  totalCount: number;
  createdAtMs: number;
  updatedAtMs: number;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  saveError: string | null;
  teamOrdersCount: number;
  onEditOrder: () => void;
  onViewTeamOrders: () => void;
  onStartNewOrder: () => void;
  onOpenPay: (context: PaymentModalContext) => void;
  locked?: boolean;
}

export function OrderSummary({
  customerName,
  rows,
  totalCount,
  createdAtMs,
  updatedAtMs,
  saveState,
  saveError,
  teamOrdersCount,
  onEditOrder,
  onViewTeamOrders,
  onStartNewOrder,
  onOpenPay,
  locked = false,
}: OrderSummaryProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [downloaded, setDownloaded] = useState(false);

  const pricing = useMemo(() => calculatePriceBreakdown(rows), [rows]);

  const handleCopy = async () => {
    const text = formatSummaryAsText(customerName, rows, totalCount, pricing);
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('copied');
      window.setTimeout(() => setCopyStatus('idle'), 2400);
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
        setCopyStatus(ok ? 'copied' : 'error');
        window.setTimeout(() => setCopyStatus('idle'), 2400);
      } catch {
        setCopyStatus('error');
        window.setTimeout(() => setCopyStatus('idle'), 2400);
      }
    }
  };

  const handleDownloadCsv = () => {
    const csv = formatSummaryAsCsv(rows, totalCount, pricing);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const safeName = customerName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const filename = `dravidam-order-${safeName || 'summary'}.csv`;

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2400);
  };

  const formattedCreated = new Date(createdAtMs).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const wasEdited = updatedAtMs - createdAtMs > 5000;
  const formattedUpdated = wasEdited
    ? new Date(updatedAtMs).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  return (
    <section
      aria-labelledby="summary-heading"
      className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="no-print mb-6">
        <p className="inline-flex items-center gap-1.5 text-sm font-medium text-leaf-dark">
          {locked ? (
            <>
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Orders & prices are locked
            </>
          ) : saveState === 'saving' ? (
            'Saving changes...'
          ) : saveState === 'error' ? (
            'Could not save changes'
          ) : wasEdited ? (
            'Order updated'
          ) : (
            'Order submitted'
          )}
        </p>
        <h1
          id="summary-heading"
          className="mt-1 font-display text-3xl font-semibold tracking-tight text-espresso text-balance"
        >
          Your order, {customerName.trim()}
        </h1>
        <p className="mt-1.5 text-sm text-umber">
          {locked
            ? 'Finalized and read-only. Estimated total includes SGST (2.5%) and CGST (2.5%).'
            : saveState === 'error'
              ? saveError || 'Please try editing and saving again.'
              : 'Saved under your name. Estimated total includes SGST (2.5%) and CGST (2.5%).'}
        </p>
      </div>

      {/* Individual order summary table with item-wise price & GST breakdown */}
      <div className="print-only-sheet rounded-lg border border-neutral-200 bg-white px-4 py-5 sm:px-8 sm:py-7">
        <div className="mb-5 hidden print:block">
          <p className="text-lg font-semibold text-neutral-900">
            Dravidam Team Party Order — {customerName.trim()}
          </p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {formattedUpdated ? `Updated ${formattedUpdated}` : formattedCreated}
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
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-neutral-200">
                <td className="py-3 pr-2 text-left text-neutral-800 leading-snug">
                  {row.name}
                </td>
                <td className="py-3 px-2 text-right text-neutral-800 tabular-nums whitespace-nowrap">
                  {row.count}
                </td>
                <td className="py-3 px-2 text-right text-neutral-600 tabular-nums whitespace-nowrap">
                  {formatRowPrice(row)}
                </td>
                <td className="py-3 pl-2 text-right text-neutral-900 tabular-nums whitespace-nowrap">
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
                {totalCount}
              </td>
              <td className="py-2.5 px-2 text-right text-neutral-600 whitespace-nowrap" colSpan={1}>
                Subtotal
              </td>
              <td className="py-2.5 pl-2 text-right font-medium text-neutral-900 tabular-nums whitespace-nowrap">
                {formatMoney(pricing.subtotal)}
              </td>
            </tr>
            <tr>
              <th scope="row" colSpan={3} className="pt-2.5 pb-1 pr-2 text-right font-normal text-neutral-600">
                SGST (2.5%)
              </th>
              <td className="pt-2.5 pb-1 pl-2 text-right text-neutral-700 tabular-nums whitespace-nowrap">
                {formatMoney(pricing.sgst)}
              </td>
            </tr>
            <tr>
              <th scope="row" colSpan={3} className="py-1 pr-2 text-right font-normal text-neutral-600">
                CGST (2.5%)
              </th>
              <td className="py-1 pl-2 text-right text-neutral-700 tabular-nums whitespace-nowrap">
                {formatMoney(pricing.cgst)}
              </td>
            </tr>
            <tr className="border-b border-neutral-200">
              <th scope="row" colSpan={3} className="pt-1 pb-2.5 pr-2 text-right font-medium text-neutral-800">
                Total GST (5%)
              </th>
              <td className="pt-1 pb-2.5 pl-2 text-right font-medium text-neutral-800 tabular-nums whitespace-nowrap">
                {formatMoney(pricing.totalGst)}
              </td>
            </tr>
            <tr>
              <th scope="row" colSpan={3} className="pt-3 text-left text-[15px] font-bold text-neutral-950">
                Estimated Total
              </th>
              <td className="pt-3 pl-2 text-right text-[15px] font-bold text-neutral-950 tabular-nums whitespace-nowrap">
                {formatMoney(pricing.estimatedTotal)}
              </td>
            </tr>
          </tfoot>
        </table>

        {pricing.hasMrpItems && (
          <p className="mt-3 text-xs text-neutral-500">
            Items marked MRP are excluded from the estimated subtotal and GST.
          </p>
        )}
      </div>

      {/* Primary Actions */}
      <div className="no-print mt-5 flex flex-col gap-3">
        <button
          type="button"
          onClick={() =>
            onOpenPay({
              payerName: customerName.trim(),
              amount: pricing.estimatedTotal,
            })
          }
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-leaf px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-leaf-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf whitespace-nowrap"
        >
          <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
          {pricing.estimatedTotal > 0
            ? `Pay ${formatMoney(pricing.estimatedTotal)}`
            : 'Pay via UPI'}
        </button>

        <div className={`grid grid-cols-1 gap-2.5 ${locked ? '' : 'sm:grid-cols-2'}`}>
          {!locked && (
            <button
              type="button"
              onClick={onEditOrder}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-roast px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-roast-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap"
            >
              <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
              Edit my order
            </button>
          )}

          <button
            type="button"
            onClick={onViewTeamOrders}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-roast/30 bg-parchment px-5 py-3 text-[15px] font-semibold text-espresso transition-colors hover:bg-parchment/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap"
          >
            <Users className="h-4 w-4 shrink-0 text-roast" aria-hidden="true" />
            View order item by team
            {teamOrdersCount > 0 && (
              <span className="tabular-nums text-umber">({teamOrdersCount})</span>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-warm bg-white px-4 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
          >
            {copyStatus === 'copied' ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                Copy My Order
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-warm bg-white px-4 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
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
            className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-warm bg-white px-4 py-2 text-sm font-medium text-espresso transition-colors hover:bg-parchment whitespace-nowrap"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            Print Summary
          </button>
        </div>

        {/* Inline UPI QR preview card */}
        <div className="mt-1 flex items-center gap-4 rounded-xl border border-border-warm bg-white p-3.5 sm:p-4">
          <button
            type="button"
            onClick={() =>
              onOpenPay({
                payerName: customerName.trim(),
                amount: pricing.estimatedTotal,
              })
            }
            aria-label="Open full payment QR code"
            className="shrink-0 overflow-hidden rounded-lg border border-border-warm bg-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
          >
            <img
              src={PAYMENT_QR_IMAGE_PATH}
              alt={`UPI QR code for ${PAYMENT_UPI_ID}`}
              referrerPolicy="no-referrer"
              className="h-20 w-20 object-contain sm:h-24 sm:w-24"
            />
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-semibold text-espresso">
              Pay via UPI
            </p>
            <p className="mt-0.5 truncate text-sm font-medium text-umber select-all">
              {PAYMENT_UPI_ID}
            </p>
            <button
              type="button"
              onClick={() =>
                onOpenPay({
                  payerName: customerName.trim(),
                  amount: pricing.estimatedTotal,
                })
              }
              className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-md bg-leaf-soft px-3 py-1.5 text-xs font-semibold text-leaf-dark transition-colors hover:bg-leaf/15 whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Open full QR
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-4 text-xs text-umber">
          <span>
            {formattedUpdated
              ? `Submitted ${formattedCreated} · Last updated ${formattedUpdated}`
              : `Submitted · ${formattedCreated}`}
          </span>
          {!locked && (
            <button
              type="button"
              onClick={onStartNewOrder}
              className="inline-flex items-center gap-1.5 font-medium text-espresso hover:underline underline-offset-4"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset / New Order
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
