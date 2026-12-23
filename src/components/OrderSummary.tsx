import { Check, Copy, Download, Pencil, Printer, RotateCcw, Users } from 'lucide-react';
import { useState } from 'react';
import {
  formatSummaryAsCsv,
  formatSummaryAsText,
  type SummaryRow,
} from '../utils/order';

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
}: OrderSummaryProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [downloaded, setDownloaded] = useState(false);

  const handleCopy = async () => {
    const text = formatSummaryAsText(customerName, rows, totalCount);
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
    const csv = formatSummaryAsCsv(rows, totalCount);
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
        <p className="text-sm font-medium text-leaf-dark">
          {saveState === 'saving'
            ? 'Saving changes...'
            : saveState === 'error'
              ? 'Could not save changes'
              : wasEdited
                ? 'Order updated'
                : 'Order submitted'}
        </p>
        <h1
          id="summary-heading"
          className="mt-1 font-display text-3xl font-semibold tracking-tight text-espresso text-balance"
        >
          Your order, {customerName.trim()}
        </h1>
        <p className="mt-1.5 text-sm text-umber">
          {saveState === 'error'
            ? saveError || 'Please try editing and saving again.'
            : 'Saved under your name. You can edit your selections anytime before booking.'}
        </p>
      </div>

      {/* Minimalist two-column order summary table matching reference design */}
      <div className="print-only-sheet rounded-lg border border-neutral-200 bg-white px-6 py-6 sm:px-8 sm:py-8">
        <div className="mb-5 hidden print:block">
          <p className="text-lg font-semibold text-neutral-900">
            Dravidam Team Party Order — {customerName.trim()}
          </p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {formattedUpdated ? `Updated ${formattedUpdated}` : formattedCreated}
          </p>
        </div>

        <table className="w-full border-collapse font-sans text-[15px] text-neutral-800">
          <thead>
            <tr className="border-b border-neutral-200">
              <th
                scope="col"
                className="pb-3.5 text-left font-medium text-neutral-900"
              >
                Item
              </th>
              <th
                scope="col"
                className="pb-3.5 text-right font-medium text-neutral-900"
              >
                Count
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-neutral-200">
                <td className="py-3.5 pr-4 text-left text-neutral-800">
                  {row.name}
                </td>
                <td className="py-3.5 text-right text-neutral-800 tabular-nums">
                  {row.count}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="pt-4 text-left font-bold text-neutral-950">
                Total
              </th>
              <td className="pt-4 text-right font-bold text-neutral-950 tabular-nums">
                {totalCount}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Primary Actions */}
      <div className="no-print mt-5 flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onEditOrder}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-roast px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-roast-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-roast whitespace-nowrap"
          >
            <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
            Edit my order
          </button>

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

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-4 text-xs text-umber">
          <span>
            {formattedUpdated
              ? `Submitted ${formattedCreated} · Last updated ${formattedUpdated}`
              : `Submitted · ${formattedCreated}`}
          </span>
          <button
            type="button"
            onClick={onStartNewOrder}
            className="inline-flex items-center gap-1.5 font-medium text-espresso hover:underline underline-offset-4"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset / New Order
          </button>
        </div>
      </div>
    </section>
  );
}
